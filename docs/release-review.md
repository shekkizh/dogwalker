# Willowbrook play and release review

## The Last Ferry

Three independent agent reviewers played the adventure in Chromium. Each scored their own criteria out of five, then played again after changes. These are reviews of a short campaign. They do not measure enjoyment or retention among human players.

| Review | First play | Replay | What changed |
| --- | ---: | ---: | --- |
| Gameplay | 23/25 | 25/25 | The railway and finale originally shared an optimal route. Fresh gates, a new stop layout and an interactive balance puzzle now test different plans. The journal records three-star personal bests. |
| Story | 27/30 | 30/30 | The buyer’s decision now follows from the hospital story. The last scene explains the inscription on the bell. Each invited friend contributes a memory, and Iona’s farewell depends on the invitation. |
| Usability | 20/25 | 25/25 | Portrait paintings replaced stretched maps. The smallest phone now shows all dock choices. Keyboard shortcuts work after Undo loses focus. The objective tracks clues and invitations. |

The gameplay review covered agency, strategy, progression, replay motivation and fairness. The reviewer invited all eight friends in 6, 6, 5 and 7 moves, tested an unbalanced load, then replayed the finale in eight moves. The faster record remained. The story review covered hook, coherence, characters, puzzle integration, player impact and payoff. The reviewer played both endings, including a trip without Iona. The usability review covered onboarding, controls, art, phone play and keyboard operation. It included touch play from the start into chapter two at 320 × 568, 390 × 844, 568 × 320 and 915 × 412, plus a keyboard replay at 1280 × 800.

Run `node --experimental-strip-types --test tests/crossing.test.mjs` to check the routes independently of the interface. Run `npm run test:e2e -- crossing.spec.ts` to play the campaign, test both endings and check travel between games.

## Village life at /town

Independent Codex reviewers played the browser build as a new player, examined movement and web performance, and exercised the economy as a game developer. The scores describe those checks. Long-term human retention still needs observation with players.

## District residents, wildlife and starting over

On the original save, Ravi appeared on five of the first six maps, and the same order portraits led every board. The revised boards open their resident list with a signed local notice. The reviewer visited all eight working neighbors on a phone and checked the opening, notice and conversation at 320 pixels wide. Bea still takes the first wheat delivery and offers the kitchen or lantern garden at supper.

A fixed-camera recording caught Riverbend’s swans crossing the backwater, the pheasant walking and pecking on the southern verge, and coastal gulls flying and landing. The review also compared ripe fields, orchards and undeveloped lots across all four landscapes.

Starting again was tested in two tabs with a delivery already underway. Canceling preserved progress. Confirming returned both tabs to Bea’s opening invitation and cleared old recovery copies. A failed save write preserved the original town and its backups.

After the character and scenery factory conversion, the independent critic repeated the eight criteria below and awarded 5/5 on each. The reviewer followed Bea’s crooked loaf through the handoff, journal page and wearable keepsake, then reloaded. Each habitat showed four distinct wing poses. A separate two-tab replay disabled Web Locks, completed a delivery in the fresh town, resumed an old write, and verified the delivery survived reloading both tabs.

## Following a job on the map

An independent critic fixed eight criteria before the first edit. A 5 means the tested playthroughs met the criterion without a material defect. The critic replayed the same interactions at 1280 × 800, 390 × 844, 320 × 568, 667 × 375 and 568 × 320. For strategy and performance it also used the matched campaigns and the existing production phone benchmark.

| Criterion | Baseline | First replay | Second replay | Final replay |
| --- | ---: | ---: | ---: | ---: |
| First-session clarity | 4 | 5 | 5 | 5 |
| Player agency and reliability | 4 | 5 | 5 | 5 |
| Character and world feedback | 3 | 4 | 4 | 5 |
| Art direction and motion | 4 | 4 | 5 | 5 |
| Mobile controls and accessibility | 3 | 4 | 5 | 5 |
| Strategic depth | 5 | 5 | 5 | 5 |
| Progression and replayability | 4 | 5 | 5 | 5 |
| Web performance | 5 | 5 | 5 | 5 |
| Total out of 40 | **32** | **37** | **39** | **40** |

- A single S press at Bea’s market took Maya along 79 map units of road in the baseline. At the same spot, the revised keypress moved her 3.5 units. A held key continued along connected roads, and opening a panel stopped it.
- The critic harvested wheat, followed the marker to Bea, delivered in person and joined supper on the green. Iona’s marker followed her bread through the bakery to the delivery. The marker for Ravi preserved both payment choices.
- On a fresh save, the critic found a picnic bell and a carved bird. The baseline journal could identify only the bird after reload. The revised journal displayed the illustrations and locations of both. Older saves retain their discovery count and their last recorded find.
- The short landscape replays exposed a clipped market reply, followed by a confirmation that covered the supper marker. The final 568 × 320 replay kept Maya, Bea and the whole reply visible. Tapping the marker opened both venue choices.
- At 1.5× zoom on a 667 × 375 screen, Maya appeared 167 pixels above her position on the road. Both movement axes now follow the map as it scales. The landscape regression measures her rendered position at 1×, 1.25× and 1.5× and allows less than one pixel of error.
- The first production candidate transferred 205,378 bytes of opening JavaScript against the 204,800-byte limit. Loading the scent-landmark icons with the hunt brought that to 204,655 bytes. Loading the district expansion controls with the atlas left the shipping build at 204,318 bytes of opening JavaScript. The town decoded in 3.35 seconds, and the 95th-percentile pan frame took 16.8 ms.

## After Bea’s supper

Three agents started with empty saves and followed the visible controls. Their first detours exposed the points where the village stopped giving them direction.

| What the player tried | Where the thread broke | What the player can do now |
| --- | --- | --- |
| Revisit the kitchen after meeting Alma and Otis on a 320 × 568 phone | Both guests offered their first invitations again. | Go to the bakery, start a batch or take up Bea’s journal recipe. Both first visits are in the memory drawer. |
| Choose “Visit Riverbend for wheat” from Otis’s board request in Clover Meadow | Collecting the wheat brought back June’s finished chapter. | Follow Otis from the board through the workshop and delivery, including after reloading the tab. |
| Trade apples with Ravi and bring bread to Iona | Ravi’s replacement wanted another apple picnic. Iona promised a trip to the lost landing, then disappeared after payment. | The next request changes goods when possible. Iona saves a ferry passage in Maya’s journal, where the player can take the trip and chart the landing. |

A separate fresh phone replay followed Ravi’s invitation into Clover Meadow, brought the two apples and continued the blossom count. Back in Riverbend, the player followed Mochi from the lantern garden, found a picnic bell and later used the garden’s shortcut to a neighbor request while Mochi rested.

## Playing as Maya

The first recording showed wheat entering storage while Maya stood more than 300 pixels from the field. The independent player rated agency 1/5. In the revised recording, Maya reached the field in 0.38 seconds, cut the wheat, and received it 1.13 seconds after the click. At the market, she turned toward Bea and handed over the parcel before the wallet changed.

Independent reviewers played on desktop and 320-pixel phones. They redirected Maya with map taps and WASD, canceled a harvest with the crop intact, followed a wrong lead at the bench, and then found a picnic bell on the green. They rated player agency 5/5 on this interaction rubric. Phone replays caught overlapping portraits, clipped dialogue and an obscured coin counter. The final handoff stayed readable at five camera positions.

The director initially rated jobs 4/5 because “Visit the producer” unexpectedly harvested wheat and an apple delivery could finish the bread story. The revised button says “Harvest wheat” when the field is ripe. The director delivered June’s apples, confirmed that Bea was still waiting, then watched Maya give Bea one loaf. The journal page and golden pin persisted after a reload. The director scored the revised jobs, player control and market handoff 5/5 each.

In the follow-up playtest, tapping Bea during *The crooked loaf* switched the map back to her supper request. The journal button still delivered the loaf. The map now offers the same handoff before and after Bea’s supper request leaves the board. Two browser tests check that tapping Bea takes exactly one loaf, keeps the board orders intact and unlocks the keepsake. The critic also traded apples with Ravi, earned Iona’s ferry passage and returned to Bea with the loaf. Her crooked-heel reply, saved page and golden wheat pin belonged to that delivery.

A new player can also choose the orchard story and finish it by finding Mochi’s clue on the same town map. A simulation played 120 outings across three districts and reached 18 story variants and six wearable keepsakes. Long-term human return rates remain unmeasured.

## Earlier town and ambient movement review

| Criterion | First review | Release review | Evidence |
| --- | --- | --- | --- |
| First-session clarity | 3/5 | 5/5 | A new player harvested and delivered the pinned order in two taps at 320 px. |
| Moment-to-moment feedback | 3/5 | 5/5 | Players traced harvested goods into storage, reserved freight and order deliveries, then found commissioned works on the map. |
| Movement realism and variety | 2/5 | 5/5 | A 155-second observation covered five stops for Maya, five sheep grazing patches and four baker destinations. An accelerated replay sampled 95 completed bird landings across the valley and harbor. |
| Web performance | 5/5 | 5/5 | Three cold starts on the constrained phone profile decoded the town in 3.06–3.08 seconds. The 95th-percentile touch-pan frame interval was 16.7 ms. |

Early movement had synchronized circuits, route changes when other actors disappeared, and a bird that always visited three perches in the same order. Replaying the bakery transition verified that the remaining worker kept the same journey. In the earlier bird build, all 69 eligible landings followed the three-stop circuit. In the revised build, 39 of 89 did. Reduced motion freezes actors, and leaving the tab pauses the animation clock.

The mobile profile used a 390 × 844 CSS-pixel viewport, device pixel ratio 2, fourfold CPU throttling, 4 Mbps download and 100 ms latency. Opening Explore and the regional atlas added 152 kB in the measured session, down from 1.18 MB before district thumbnails. Six desktop and phone atlas views passed automated WCAG A/AA checks. A separate 320 px journey searched a 101-district save, traveled to a matching district and restored it after reload.

## Strategy over time

The economy reviewer played four matched 12-week campaigns. Each began with four districts at tier-three freight mastery and used 20 visits of about 108 seconds, a 24-action budget per visit and an 18-day break. Travel counted against the budget. Holding the number of districts fixed tested what remained worth doing after expansion.

| Existing production | Investment | Chapters | Goods harvested | Resident orders |
| --- | --- | ---: | ---: | ---: |
| Mixed industries | Canal | 20 | 697 | 53 |
| Mixed industries | Guild | 22 | 589 | 63 |
| Farming districts | Canal | 22 | 891 | 69 |
| Farming districts | Ferry | 24 | 860 | 74 |

The guild supplied 54 recipe ingredients in the mixed campaign. The ferry supplied 66 goods toward resident orders in the farming campaign. A once-daily comparison yielded 113 goods with canals and 108 with the guild, across 41 harvests in each campaign. The guild saved six wheat. An irrigated crop left for a simulated year still awarded its one stored bonus.

The first campaigns exposed a repeating freight assignment, a late service-capacity plateau and irrigation that mainly rewarded quick returns. The subsequent campaigns exercised rotating goods and partners, growing storage capacity and the extra good on an untended irrigated batch.

The economy reviewer scored sustainable progression **5/5** and initially held systemic depth at **4/5** because a landlocked creamery could receive a guild with no usable recipe. In the final replay, the same districts received a canal or ferry choice. Adding a dairy opened the guild, and each creamery then made two cheese using one milk and one supply. A separate malformed save resumed an attainable goal at its previous 2/4 progress, completed the chapter and preserved the other district’s deliveries. The reviewer raised systemic depth to **5/5**.

## Crew and mayoral playtests

Three independent reviewers tested the opening, crew management, and mayoral terms. The strategy reviewer replayed matched campaigns with four town seeds, identical production clocks and different staffing, weather and harvest policies. On the first build, posted-order staffing and deadline-aware staffing both completed all 360 post-election requests. Every matched town built the same five landmarks on the same days.

In the revised campaigns, crew members had posted shifts and outside commitments, and mayors chose which service to fund. Across four river-service campaigns, posted-order assignment earned one grant by day 20. Prioritizing mandates and assigning specialists earned 16. Funding wages kept 320 more coins across the four towns. Sheltering forecast storms finished 311 of 357 requests, up from 300 with wage support. A pantry-first town could use its earlier grants when later harvests stopped. Across four matching seeds it encountered one supply-blocked decision, versus 93 when the towns funded river service first and switched to pantry work.

The strategy reviewer awarded **5/5 for strategic depth** (previously 3/5) after observing competing deadlines, worker availability and specialties, harvest constraints, a weather–wage tradeoff, and the cost of recalling an assignment. **Progression and replayability scored 5/5** (previously 3/5). Earning the first hire, working in parallel, managing shifts and council nominations, signing a mayoral term, and benefiting from earlier grants all changed the available work. Maya took office between days 6 and 16 in the 32 matched 20-day campaigns. Run `node --experimental-strip-types --test tests/crew-campaigns.test.mjs` to reproduce the comparisons, including eight additional runs with a day-11 harvest cutoff.

**First-session clarity rose from 4/5 to 5/5.** On the 320 × 568 phone, the first dispatch moved from y = 622 to y = 429. The player could see the pay, noon deadline and 10 am arrival before advancing the clock. They found the board from the map, saw the result of dispatch, hired June on day one and Theo on day two, and found the optional account without interrupting guest play.

**Mobile controls and accessibility rose from 3/5 to 5/5** on the hands-on rubric. The reviewer hit-tested the HUD at four widths from 320 to 1280 px, checked sheets for overflow, measured dispatch and account targets at 44 px or more, and navigated to the noticeboard and account with the keyboard. Two reduced-motion playthroughs completed both types of term. River service shortened a ferry delivery to two hours. Public pantry paid one apple and one wheat for breakfast parcels. Both assignments survived reload. The full market handoff test also caught a one-pixel overlap between the wallet and story after recentering on a 320 px phone. Reducing the wallet’s vertical padding left seven pixels between them and kept the account and settings targets 44 px tall.

**Character and world feedback rose from 4/5 to 5/5.** The reviewer could distinguish each recruit, follow their journey, recognize their work pose, see when weather held an outdoor worker, and see the result at the destination. Maya kept Mochi with her and a second worker continued indoors through the storm. An independent replay found a plot intercepting a worker’s nameplate. After moving the nameplate above the plot, the same pointer click opened Bea’s assigned request at the civic site.

The player-control reviewer repeated travel, cancellation, concurrent assignments, clock advancement and reload. Two disposable accounts then backed up distinct towns with 240 and 243 coins using real Neon sessions. Closing Chromium completely and relaunching it kept the first login. Switching accounts kept the current local town open, canceling a restore preserved it, and confirming a restore made the previous town recoverable. Both backups stayed separate. **Player control and reliability scored 5/5** (previously 4/5).

The original phone release budget caught 207,615 bytes of opening JavaScript against the 204,800-byte limit. Loading the noticeboard, account, journal and save controls when opened brought the transfer to 203,722 bytes. Three fresh runs decoded the town in 2.870–2.874 seconds. The 95th-percentile touch-pan frame took 16.7–16.8 ms.

## Replaying the checks

The repository includes game-rule, migration, multi-tab and browser tests. The optional ambient-life check samples actual rendered positions for 52 seconds. The optional release benchmark measures decoded load time, transfer size and touch panning in a throttled phone browser. The README lists the commands. Four illustrated terrains repeat as the map expands. District industry, training, freight choices and regional services persist independently.
