// Generate hand-painted game textures with gpt-image-1
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../public/textures/', import.meta.url));
mkdirSync(OUT, { recursive: true });
execFileSync('cwebp', ['-version'], {stdio: 'ignore'});

const SIZE = '1024x1024';
const STYLE = 'Hand-painted stylized mobile-game texture, soft painterly shading, warm and charming, subtle ambient occlusion in crevices, clean edges, evenly lit with no directional shadows, NO text, NO watermark, NO border.';

const JOBS = [
  { name: 'facade-ny-brick', prompt: `${STYLE} Seamless tileable texture of a charming Brooklyn brownstone brick wall facade, warm red-orange bricks with soft mortar lines, two tall rectangular sash windows with cream stone lintels evenly spaced, small window boxes with green plants, painterly style, flat orthographic front view of the wall filling the whole image edge to edge.` },
  { name: 'facade-ny-walkup', prompt: `${STYLE} Seamless tileable texture of a New York tenement apartment building facade, muted sage green painted brick with tall rectangular windows evenly spaced in a grid, cream stone sills, a small fire-escape balcony platform with simple dark railing, painterly stylized game art, flat orthographic view filling the whole frame.` },
  { name: 'facade-paris', prompt: `${STYLE} Seamless tileable texture of a Parisian Haussmann building facade, warm cream limestone with tall French windows with white frames and small wrought-iron Juliet balconies, gently weathered stone, elegant and charming, painterly stylized game art, flat orthographic view filling the entire frame.` },
  { name: 'facade-tokyo', prompt: `${STYLE} Seamless tileable texture of a cozy Tokyo night building facade, dark indigo-blue wall with a grid of warm glowing windows (soft yellow and pink light), small vertical neon sign boards in pink and cyan with abstract glow shapes (no readable letters), painterly stylized game art, flat orthographic view filling the entire frame.` },
  { name: 'roof-gravel', prompt: `${STYLE} Seamless tileable texture of a flat city rooftop covered in light warm gray gravel with subtle tar patches and a low parapet edge hint, painterly stylized game art, even lighting, filling the entire frame.` },
  { name: 'road-asphalt', prompt: `${STYLE} Seamless tileable texture of smooth city asphalt road, warm dark charcoal gray with subtle aggregate speckle and faint tire wear streaks, no lane markings, painterly stylized game art, filling the entire frame.` },
  { name: 'sidewalk-pavers', prompt: `${STYLE} Seamless tileable texture of a city sidewalk made of large square concrete pavers, warm light beige with soft grout lines in a regular grid, tiny speckles and gentle wear, painterly stylized game art, filling the entire frame.` },
  { name: 'sidewalk-tokyo', prompt: `${STYLE} Seamless tileable texture of a wet Tokyo night sidewalk, smooth dark blue-gray stone tiles in a regular grid with subtle rain sheen and soft neon color reflections (pink and cyan) in the damp patches, painterly stylized game art, filling the entire frame.` },
  { name: 'grass-park', prompt: `${STYLE} Seamless tileable texture of a cheerful city park lawn, soft green grass with gentle painterly blade clusters and tiny daisies, even cartoon-friendly lighting, filling the entire frame.` },
  { name: 'plaza-ground', prompt: `${STYLE} Seamless tileable texture of warm sandy city ground with scattered fallen leaves, compacted earth with subtle pebble detail, golden afternoon tone, painterly stylized game art, filling the entire frame.` },
];

async function gen(name, prompt, size = SIZE) {
  const res = await fetch('https://api.openai.com/v1/images/generations', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ model: 'gpt-image-1', prompt, size, quality: 'high', n: 1 }),
  });
  if (!res.ok) {
    console.error(`FAIL ${name}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    return false;
  }
  const data = await res.json();
  const b64 = data.data?.[0]?.b64_json;
  if (!b64) { console.error(`FAIL ${name}: no b64`); return false; }
  writeFileSync(`${OUT}${name}.png`, Buffer.from(b64, 'base64'));
  // Retain the authored source and generate the texture loaded by the game.
  execFileSync('cwebp', ['-quiet', '-resize', '512', '512', '-q', '82', `${OUT}${name}.png`, '-o', `${OUT}${name}.webp`]);
  console.log(`OK ${name}`);
  return true;
}

const jobs = JOBS.map(j => () => gen(j.name, j.prompt));
const results = [];
for (const j of jobs) { results.push(await j()); }
console.log(`done: ${results.filter(Boolean).length}/${JOBS.length}`);
