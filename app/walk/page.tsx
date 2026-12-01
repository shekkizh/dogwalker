'use client';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { GameRouteLink } from '@/components/game-route-link';
import { ArrowUpRight, ArrowRight, PawPrint, Heart, MapPin, Volume2, VolumeX, Pause, Play, RotateCcw, Flag, Sparkles, Check, Keyboard, Trees, Coffee, Moon, ChevronUp, ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { WalkGame, CITIES, ROUTES, type WalkState } from '@/lib/game/engine';
import { useTown } from '@/lib/town/use-town';
import { registerWalkTools } from '@/lib/game/webmcp';

const initial: WalkState = { mode:'ready', city:0, patience:100, tension:0, stops:0, treats:0, time:0, progress:0, message:'A little walk. A big adventure.', prompt:'', action:0, cooldown:0, light:true, score:0, hits:0, combo:1, heelStamina:1, comboT:0, comboP:0, regen:false, dryPaws:false, nearMisses:0, heels:0, perfects:0, bestCombo:1 };
type Passport = {best: number[]; streak: number};
const emptyPassport = (): Passport => ({best: [0, 0, 0], streak: 0});

function readPassport(fallback: Passport): Passport {
  try {
    const scores: unknown = JSON.parse(localStorage.getItem('sidewalk-best') ?? 'null');
    const savedStreak = localStorage.getItem('sidewalk-win-streak');
    const streak = savedStreak === null ? fallback.streak : Number(savedStreak);
    return {
      best: CITIES.map((_, index) => {
        const score = Array.isArray(scores) ? scores[index] : undefined;
        return Number.isSafeInteger(score) && score >= 0 ? Math.max(score, fallback.best[index]) : fallback.best[index];
      }),
      streak: Number.isSafeInteger(streak) && streak >= 0 ? streak : fallback.streak,
    };
  } catch {
    return fallback;
  }
}

export default function Home() {
 const canvas = useRef<HTMLDivElement>(null);
 const game = useRef<WalkGame|null>(null);
 const [state,setState]=useState<WalkState>(initial);
 const [muted,setMuted]=useState(false);
 const [help,setHelp]=useState(false);
 const [error,setError]=useState('');
 const [passport,setPassport]=useState(emptyPassport);
 const {best,streak:winStreak}=passport;
 const {ready: townReady, perform}=useTown();
 const [townReward,setTownReward]=useState('');
 const [loaded,setLoaded]=useState(false);

 useEffect(() => {
   if (!townReady || !canvas.current) return;
   const host = canvas.current;
   let mounted = true;
   let mode: WalkState['mode'] = 'ready';
   let progress = readPassport(emptyPassport());
   let ticket: {token: string; registered: Promise<{ok: boolean}>} | null = null;
   let unregister: (() => void) | undefined;

   function onState(snapshot: WalkState) {
     setState(snapshot);
     if (snapshot.mode === mode) return;
     const previousMode = mode;
     mode = snapshot.mode;
     if (mode === 'playing' && previousMode !== 'paused') {
       const token = crypto.randomUUID();
       ticket = {token, registered: perform({type: 'beginWalk', token})};
       setTownReward('');
     }
     if (mode === 'won' || mode === 'lost') {
       const saved = readPassport(progress);
       if (mode === 'won') saved.best[snapshot.city] = Math.max(saved.best[snapshot.city], snapshot.score);
       progress = {best: saved.best, streak: mode === 'won' ? saved.streak + 1 : 0};
       try {
         localStorage.setItem('sidewalk-best', JSON.stringify(progress.best));
         localStorage.setItem('sidewalk-win-streak', String(progress.streak));
       } catch { /* Keep this visit’s passport while local storage is unavailable. */ }
       setPassport(progress);
     }
     if (mode === 'won' && ticket) {
       const finished = ticket;
       void finished.registered.then(async result => {
         if (!result.ok) return;
         const reward = await perform({type: 'walkReward', token: finished.token});
         if (mounted && ticket === finished) setTownReward(reward.message);
       }).catch(() => {
         if (mounted && ticket === finished) setTownReward('Your town reward could not be saved.');
       });
     }
     if (mode === 'lost' || mode === 'ready') ticket = null;
   }

   const frame = requestAnimationFrame(() => {
     setPassport(progress);
     try {
       const walk = new WalkGame(host, onState);
       game.current = walk;
       unregister = registerWalkTools(walk);
       setLoaded(true);
     } catch (cause) {
       setError('The 3D view could not start. Please enable hardware acceleration and reload.');
       console.error(cause);
     }
   });
   return () => {
     mounted = false;
     cancelAnimationFrame(frame);
     unregister?.();
     game.current?.dispose();
     game.current = null;
   };
 }, [perform, townReady]);
 const city=CITIES[state.city]; const active=state.mode==='playing';const GOLD=4500,SILVER=3200;const medal=state.score>=GOLD?'Golden paws':state.score>=SILVER?'Silver paws':'Happy paws';
 const choose=(n:number)=>game.current?.load(n);
 const release = (e: PointerEvent<HTMLButtonElement>) => game.current?.key(e.currentTarget.dataset.key!, false);
 const touchHandlers = {
   onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
     e.preventDefault();
     e.currentTarget.setPointerCapture(e.pointerId);
     game.current?.key(e.currentTarget.dataset.key!, true);
   },
   onPointerUp: release, onPointerCancel: release, onLostPointerCapture: release,
 };
 return <main className="game-shell">
  <aside className="journal">
   <GameRouteLink className="brand" href="/walk" aria-label="Sidewalk Stories home"><span className="brand-icon"><PawPrint size={23}/></span><span>sidewalk<span className="brand-second">stories<span className="brand-dot">.</span></span></span></GameRouteLink>
   <div className="journal-intro"><span className="eyebrow">THE EVERYDAY ADVENTURE</span><h1>Small paws.<br/>Big city.</h1><p>Just a girl, her dog, and everything in between.</p></div>
   <div className="section-label"><span>YOUR WALKING PASSPORT</span><span>03 CITIES</span></div>
   <nav className="city-list" aria-label="Choose a city">{CITIES.map((c,i)=>{const Icon=[Trees,Coffee,Moon][i];const locked=i>0&&!best[i-1];return <button key={c.name} onClick={()=>choose(i)} disabled={locked} className={`city-card ${state.city===i?'selected':''}`} aria-pressed={state.city===i} title={locked?'Finish the previous chapter to unlock':undefined}><span className={`city-art city-art-${i}`}><Icon size={27}/></span><span className="city-details"><span className="city-kicker">CHAPTER 0{i+1}{best[i]>0?' · COMPLETE':locked?' · LOCKED':''}</span><strong>{c.name}</strong><span>{locked?'Finish the earlier walk to unlock':best[i]>0?`Best walk · ${best[i].toLocaleString()} pts`:c.subtitle}</span></span>{state.city===i?<span className="selected-dot"/>:best[i]>0?<Check size={17}/>:<ArrowUpRight size={17}/>}</button>})}</nav>
   <div className="city-note"><span className="note-label"><Sparkles size={14}/> EVERY CITY HAS A STORY</span><p>{city.story}</p><div className="difficulty"><span>Walk difficulty</span><span className="difficulty-bars">{[0,1,2].map(i=><i className={i<=state.city?'lit':''} key={i}/>)}</span></div></div>
   <div className="journal-bottom"><span className="mini-paw"><PawPrint size={18}/></span><div><strong>Maya & Mochi</strong><span>{winStreak>0?`🔥 ${winStreak}-walk win streak`:'Taking the scenic route.'}</span></div><button className="icon-button help-button" onClick={()=>{if(active)game.current?.pause();setHelp(true)}} aria-label="How to play"><Keyboard size={18}/></button></div>
  </aside>
  <section className={`play-area theme-${state.city} ${active?'is-playing':''}`} aria-label="Three-dimensional city walking game">
   <div ref={canvas} className="world"/>
   <div className="world-vignette"/>
   {state.hits>0&&<div key={state.hits} className="hit-flash go"/>}{state.mode==='lost'&&<div className="lost-dim"/>}
   <header className="game-header"><GameRouteLink className="walk-home" href="/">← Willowbrook</GameRouteLink><div className="location-label"><span className="live-dot"/><span>{city.name.toUpperCase()}</span><span className="location-divider"/><span>{city.weather}</span></div><div className="game-actions"><button onClick={()=>{const next=!muted;setMuted(next);game.current?.setSound(!next)}} aria-label={muted?'Turn sound on':'Mute sound'} className="icon-button">{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button><button onClick={()=>game.current?.pause()} disabled={state.mode==='ready'||state.mode==='won'||state.mode==='lost'} aria-label={state.mode==='paused'?'Resume walk':'Pause walk'} className="icon-button">{state.mode==='paused'?<Play size={18}/>:<Pause size={18}/>}</button></div></header>
   <div className="scene-title"><span>CHAPTER 0{state.city+1}</span><h2>{city.title}</h2><p>{city.tagline}</p></div>
   {(active||state.mode==='paused')&&<><div className="walk-hud"><div className="meter-label"><span><Heart size={15} fill="currentColor"/> Patience{state.regen?' · recovering…':''}</span><strong>{Math.ceil(state.patience)}%</strong></div><Progress value={state.patience} className={`patience ${state.patience<30?'danger':state.patience<50?'warn':''}`} aria-label="Patience"/><div className="meter-label leash-label"><span>Leash tension</span><strong>{state.heelStamina<.35?'Paws tired — let go a moment':state.tension<45?'Loose & happy':state.tension<65?'Easy, Mochi…':'Hold SPACE!'}</strong></div><Progress value={state.tension} className="tension" aria-label="Leash tension"/><div className="meter-label heel-label" aria-label="Heel energy"><span><Heart size={13} fill="currentColor"/> Heel energy</span><strong>{state.heelStamina<.35?'Paws tired…':'Ready'}</strong></div><Progress value={state.heelStamina*100} className={`heelbar ${state.heelStamina<.35?'low':''}`} aria-label="Heel energy"/><div className="hud-stats"><span><PawPrint size={16}/><b>{state.stops}/3</b> stops</span><span><Sparkles size={16}/><b>{state.treats}</b> treats</span><span><Flag size={16}/><b>{state.score}</b> pts</span></div><div className="combo-meter" aria-label={`Streak times ${state.combo}`}>{state.combo>1?<span className="combo-chip"><Sparkles size={12}/> ×{state.combo} streak{state.combo>=4?' · shielded':''}</span>:<span className="combo-hint">keep earning to grow your streak</span>}<div className="combo-track" aria-hidden title={`Streak progress ${Math.round(state.comboP*100)}%`}><i style={{width:`${Math.round(state.comboP*100)}%`}}/></div><div className={`combo-decay ${state.combo>=4?'at-risk':''}`} aria-hidden><i style={{width:`${Math.round(state.comboT*100)}%`}}/></div></div></div><div className={`crossing-status ${state.light?'safe':'wait'}`}><span className="signal-dot"/>{state.light?'Crossings are clear':'Traffic has right of way'}</div></>}
   {error&&<div className="start-card"><h2>Let’s get the city ready</h2><p>{error}</p><button className="primary-button" onClick={()=>location.reload()}>Reload game</button></div>}
   {!error&&state.mode==='ready'&&<div className="start-card"><span className="pill"><PawPrint size={14}/> A WALK WITH MAYA & MOCHI</span><h2>{city.intro}</h2><p>{city.mission}</p><div className="mission-preview"><span><MapPin size={17}/> 3 sniff stops</span><span><Flag size={17}/> {city.destination}</span></div><button className="primary-button" disabled={!loaded} onClick={()=>game.current?.start()}>Let’s go for a walk <ArrowRight size={19}/></button><div className="start-controls"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move</span><span><kbd>SPACE</kbd> heel</span><span><kbd>E</kbd> sniff</span></div><button className="text-button" onClick={()=>setHelp(true)}>First walk? A few helpful tips <ArrowUpRight size={13}/></button></div>}
   {state.mode==='paused'&&<div className="start-card pause-card"><span className="pill">TAKE A BREATHER</span><h2>The city can wait.</h2><p>Mochi is happy to keep you company.</p><button className="primary-button" onClick={()=>game.current?.pause()}>Keep walking <Play size={18}/></button><button className="secondary-button" onClick={()=>game.current?.load(state.city)}><RotateCcw size={16}/> Start this chapter again</button></div>}
   {(state.mode==='won'||state.mode==='lost')&&<div className="start-card result-card">{townReward&&<GameRouteLink className="walk-reward" href="/">{townReward} · Return to town →</GameRouteLink>}<span className="result-symbol">{state.mode==='won'?<PawPrint size={32}/>:<Heart size={32}/>}</span><span className="eyebrow">{state.mode==='won'?'ONE FOR THE SCRAPBOOK':'SOME DAYS ARE RUFF'}</span><h2>{state.mode==='won'?'Good walk. Great company.':'Let’s take it slower.'}</h2><p>{state.mode==='won'?`You made it to ${city.destination}. Mochi gives this walk five tail wags.`:'The city got a little overwhelming. Stay on the sidewalk, wait for green, and hold Space to keep Mochi close.'}</p>{state.mode==='won'&&<div className="medal-row">{[0,1,2].map(i=><PawPrint key={i} size={22} fill={i<(state.score>=GOLD?3:state.score>=SILVER?2:1)?'currentColor':'none'}/>)}<span>{medal}</span></div>}<div className="result-stats"><div><strong>{state.score}</strong><span>walk score</span></div><div><strong>{state.stops}/3</strong><span>sniff stops</span></div><div><strong>{state.treats}</strong><span>little treats</span></div><div><strong>{Math.floor(state.time/60)}:{String(Math.floor(state.time%60)).padStart(2,'0')}</strong><span>time together</span></div></div><div className="result-breakdown">{state.nearMisses>0&&<span>{state.nearMisses} close call{state.nearMisses===1?'':'s'} · ≈{state.nearMisses*50} pts</span>}{state.heels>0&&<span>{state.heels} good heel{state.heels===1?'':'s'} · ≈{state.heels*100} pts</span>}{state.perfects>0&&<span>{state.perfects} perfect cross{state.perfects===1?'':'es'} · ≈{state.perfects*25} pts</span>}{state.dryPaws&&<span>dry paws · +{100*state.bestCombo} pts</span>}{state.bestCombo>1&&<span>best streak ×{state.bestCombo}</span>}{state.nearMisses+state.heels+state.perfects===0&&!state.dryPaws&&<span>A calm, gentle stroll</span>}</div>{state.mode==='lost'&&state.hits>0&&<p className="loss-note">{state.hits} little {state.hits===1?'mishap':'mishaps'} along the way. Press <kbd>R</kbd> for instant rematch.</p>}{state.mode==='won'&&state.score<GOLD&&<p className="loss-note">{state.score<SILVER?`${SILVER-state.score} pts to Silver paws`:`${GOLD-state.score} pts to Golden paws`} — best streak ×{state.bestCombo} this walk.</p>}{state.mode==='lost'&&<p className="loss-note">{state.score<SILVER?`${SILVER-state.score} pts from Silver paws — `:`That's a ${state.score>=GOLD?'Golden':'Silver'}-paws walk gone wrong — `}best streak ×{state.bestCombo}. Press <kbd>R</kbd> to chase it.</p>}{state.mode==='won'&&state.city<2?<button className="primary-button" onClick={()=>choose(state.city+1)}>Next stop: {CITIES[state.city+1].name}<ArrowRight size={18}/></button>:<button className="primary-button" onClick={()=>game.current?.load(state.city)}>Another little adventure <RotateCcw size={18}/></button>}<button className="text-button" onClick={()=>{game.current?.load(state.city);game.current?.start()}}>Walk this city again</button></div>}
   {active&&<div className="mini-map" aria-label={`Route map. ${state.stops} of 3 sniff stops completed.`}><span>YOUR LITTLE ROUTE</span><svg viewBox="0 0 96 190" aria-label="Route, sniff stops, and your current position"><title>Route, sniff stops, and your current position</title><rect x="4" y="4" width="88" height="177" rx="12" fill="#4c4358"/><rect x="36" y="9" width="24" height="165" fill="#2d2938"/>{[-8,-24].map(z=><rect key={z} x="27" y={25+(z+43)*3.04} width="42" height="5" fill="#a39aaa"/>)}<rect x="10" y="9" width="76" height="20" rx="6" fill="#8eaf88"/><path d={ROUTES[state.city].map((p,i)=>`${i?'L':'M'} ${48+p.x*4.3} ${25+(p.z+43)*3.04}`).join(' ')} fill="none" stroke="#d7bcf5" strokeWidth="1.3" strokeDasharray="3 4"/>{ROUTES[state.city].map((p,i)=><g key={i}><circle cx={48+p.x*4.3} cy={25+(p.z+43)*3.04} r="7" fill={state.stops>i?'#bddea2':state.stops===i?'#f1d080':'#796589'}/><text x={48+p.x*4.3} y={28+(p.z+43)*3.04} textAnchor="middle" fill="#2e2539" fontSize="8" fontWeight="bold">{i+1}</text></g>)}<circle cx={48+(state.position?.x??4.8)*4.3} cy={25+((state.position?.z??5)+43)*3.04} r="4" fill="#faf2ff" stroke="#9d6bc5" strokeWidth="2"/></svg><span><i/> YOU & MOCHI</span></div>}{active&&<div className="bottom-game"><div className="mochi-message"><span className="mochi-avatar"><PawPrint size={20}/></span><div><span>MOCHI’S CURRENT THOUGHT</span><p aria-live="polite">{state.message}</p></div></div>{state.prompt&&<div className="interaction-prompt"><kbd>E</kbd><span>{state.prompt}</span>{state.action>0&&<Progress value={state.action*100} aria-label="Sniff progress"/>}</div>}<div className="route-progress"><span><MapPin size={14}/> {state.stops<3?`Find sniff stop ${state.stops+1}`:`Head to ${city.destination}`}</span><div className="route-track"><i style={{width:`${state.progress}%`}}/>{[0,1,2].map(n=><span key={n} className={state.stops>n?'done':''} style={{left:`${20+n*28}%`}}><PawPrint size={10}/></span>)}</div><Flag size={17}/></div></div>}
   <footer className="game-footer"><span className="footer-mark">{active?<><kbd>WASD</kbd> move <kbd>SPACE</kbd> heel <kbd>E</kbd> sniff <kbd>SHIFT</kbd> jog</>:<><PawPrint size={14}/> LITTLE WALKS, LOVELY STORIES</>}</span><button className="text-button" onClick={()=>{if(active)game.current?.pause();setHelp(true)}}>How to play <Keyboard size={16}/></button></footer>
   {active&&<div className="touch-controls"><div className="dpad"><button aria-label="Move up" data-key="arrowup" {...touchHandlers}><ChevronUp/></button><button aria-label="Move left" data-key="arrowleft" {...touchHandlers}><ChevronLeft/></button><button aria-label="Move down" data-key="arrowdown" {...touchHandlers}><ChevronDown/></button><button aria-label="Move right" data-key="arrowright" {...touchHandlers}><ChevronRight/></button></div><div className="touch-actions"><button data-key=" " {...touchHandlers}>Heel</button><button data-key="e" {...touchHandlers}>Sniff / tidy</button></div></div>}
  </section>
  <Dialog open={help} onOpenChange={setHelp}><DialogContent className="help-dialog"><DialogTitle>A good walk starts here.</DialogTitle><DialogDescription>Reach three glowing sniff stops, tidy up after Mochi, then find the park. The route is yours to choose.</DialogDescription><div className="help-rows"><p><kbd>W A S D</kbd><span>Move Maya. <b>W</b> walks up the street, <b>S</b> back, <b>A</b>/<b>D</b> cross between sidewalks. Arrow keys work too.</span></p><p><kbd>SPACE</kbd><span>Hold to heel — Mochi stays close and leash tension eases. Heel costs energy (it refills when released), and holding it through a squirrel lunge earns bonus points.</span></p><p><kbd>E</kbd><span>Hold near a glowing stop to let Mochi sniff. Hold again to tidy up when he leaves a little surprise.</span></p><p><kbd>SHIFT</kbd><span>Jog — twice the speed, but risky near roads. Collect floating treats and sweep past taxis for “close call” bonuses.</span></p><p><kbd>ESC</kbd><span>Pause. <kbd>R</kbd> restarts instantly after a walk. Your streak grows while you keep earning, fades after 25 quiet seconds — at ×4 it softens every big hit by 20%, and ×5 calms the leash. Guard it.</span></p></div><div className="help-tip">Cross at the striped crossings when the signal turns green. {city.tip}</div><button className="primary-button" onClick={()=>{setHelp(false);if(state.mode==='paused')game.current?.pause()}}>Got it. Let’s walk. <PawPrint size={17}/></button></DialogContent></Dialog>
 </main>;
}
