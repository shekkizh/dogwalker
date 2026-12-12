# Willowbrook · The Last Ferry

Mochi digs up Gran’s ferry bell with Maya’s name scratched inside. The boat is for sale tonight. Follow the clues across Riverbend, Heather Railway and Saltwind Harbor, then come home for one last crossing.

## Playing the adventure

- Start at `/`. Tap a stop to travel there. A distant stop previews the route before you commit. Each dotted trail costs one move. The clock waits for you.
- Find three clues marked **!** and take them to the blue destination. Use **Fetch** to send Mochi for a neighboring clue without moving Maya. He can slip through a closed gate. Walking switches the red and green gates.
- Visit both neighbors for an extra star. Finishing within the move target earns another. Bread gives two extra moves. You can finish even if you go over. The friends you invite turn up in the ending.
- Solve the puzzle at the destination. Read the clues again in the journal or use a hint. The first three chapters let you pick an extra move or an extra fetch for the next map. Your last decision leads to one of two illustrated endings.
- Open the journal to try the **Captain’s challenge**. Earn three stars in the fewest moves on each map. Replaying replaces the journey from that chapter onward and keeps your best results and unlocked endings.
- Use Tab and Enter, **F** to fetch, **Z** to undo, **J** for the journal, **?** for help and **Esc** to cancel. Sound and motion controls are in the menu.

The adventure saves in this browser under `willowbrook-crossing-v1`. It has its own sound and motion preferences. Account backups, file transfers and town resets apply only to Village life.

## Village life

Choose **Village life** from the menu or open `/town` to play the original farming simulation with your existing town. Select **Play The Last Ferry** in Town settings to switch back.

Play Maya and her dog Mochi in a village where your neighbors give you a reason to grow, trade and build. Your first invitation comes from Bea. Harvest wheat, take it to her at the market, then meet her on the green for supper. Choose a community kitchen or a lantern garden and meet the people who use it.

Tap a named resident on the map or open the **Village board** to pick a request. Listen to the invitation, gather what they need, and meet them at their own stop. Take the coins or choose a smaller payment with something from their trade. Ravi’s honey-crust bread, for example, can go toward Iona’s ferry trip. Deliveries, completed crew jobs and memories from greens all help Maya recruit.

Each new district tells a local story. A beekeeper and kite maker share the valley, a net mender and potter work the coast, a signal keeper and fiddler meet at the railway, and a cartographer and dyer follow the river. What you choose to build changes their visits and the gift they leave when both have come.

The first eight districts each have a working neighbor you can visit. Look for Etta weaving baskets in Riverbend or Davy checking his crab pot in Willow Hollow. Each signs a notice at the top of their own Village board. Requests shared across Willowbrook appear below it.

### Playing Village life

- Tap a path to walk Maya and Mochi there. Select a ripe crop or choose a job and Maya walks to the site, works, then collects or spends the goods. You can cancel a job while she’s on the way. Fields, orchards and dairies restart after collection. The bakery uses wheat and the creamery uses milk.
- On the Village board, open **Crew shifts** to check the forecast, choose an available worker and advance to the next bell. Wages and supplies come from the town when you send someone. Every active worker gets the same two hours. The noon bell brings a new request, and a downpour or high winds can hold up outdoor work. If you call someone back early, the request closes for the day. The shift clock waits while you look around or close the game.
- As mayor, choose a three-mandate term in river service or the public pantry. A completed term funds a route shortcut or a pantry contribution, opens regional work, and lets you choose the next priority. Each morning you can cover wages or prepare shelter. Once the crew grows, check when each worker is due elsewhere before making a promise.
- Open **Maya’s journal** to choose a personal outing. Its next step stays pinned on the map, and finishing the story earns a keepsake Maya can wear. **Follow a scent** lets you read Mochi’s clue and choose where to investigate while a batch is baking. His journal collection shows each distinct find and the district where he found it. Two more harvests, deliveries or builds open his next optional trail. When an outing calls for a scent, Mochi can follow it immediately in that district.
- Deliver resident orders or sell surplus goods from Storage. New orders draw on the production chains available in your town.
- Use Build to develop an open plot. Explore opens the district atlas. New districts add six sites and a local production specialty. Town works builds landmarks and permanently increases the local harvest payout.
- Prepare a gathering by collecting or starting production locally. Host a picnic, makers’ fair or lantern walk to change the next four local collections. Each gathering earns its own illustrated scene on the map.
- After claiming a second district, open Regional trade charters on the Village board. Pick a route, load both stops from local production, and dispatch the cargo to train the destination. A new trade can deepen its current specialty or train another industry.
- At freight mastery, keep the full payout or invest in a freight platform. Express platforms speed up new production cycles. Cooperative platforms help supply charter cargo.
- Open the Regional Atlas in Explore to develop links between your districts. Fulfill both local goals and choose what the partners will build together. Canals move irrigation water, guilds supply workshop ingredients, and market ferries bring parcels for resident orders. Each commission opens a new chapter. The ledger preserves your place during time away.
- Each commission adds permanent storage for its service. An irrigated crop left for another growing cycle holds one extra good until collection. After time away, the atlas can take you straight to a waiting harvest. Towns with more than eight districts can search their atlas by name.
- Drag the map or use the zoom controls. With a map control focused, **WASD** walks Maya and the arrow keys pan. Keys **1–5** open the town tools and **6** opens crew shifts. **Escape** closes a panel.

The town saves to this browser after each action. In Settings, players can export a town file or sign in to keep a cloud backup. Choose **Back up this town** on the first device. On another device, sign in, select **Review cloud town**, and confirm the restore. The game keeps the previous local town under **Town save**. Signing out leaves the local town open. Farm production uses real-world time, including time spent away. A completed batch waits for collection.

To start again in Riverbend, open **Settings → Town save → Reset town** and confirm **Erase local town**. This clears progress and recovery copies across open Willowbrook tabs in this browser. It preserves your account, cloud backup, exported files, and sound and motion settings.

## Running locally

Use Node.js 22.13 or later.

```sh
npm ci
npm run dev
```

Open the local address printed by the dev server. The adventure opens at the root page. The farming simulation and its outings share `/town`. For a production build, run `npm run build` followed by `npm start`.

Vercel serves the static town from `dist/client`. To reproduce the export, run `WILLOWBROOK_STATIC=1 npm run build`. Bookmarks for the retired city game redirect to the adventure.

### Optional player accounts

Vercel runs `api/player.ts` alongside the static game. The same endpoint runs under `npm run dev`. Connect a Neon database with Neon Auth enabled, add the game's exact origin to its trusted domains, and apply `db/player-towns.sql` once. Supply `DATABASE_URL` and `NEON_AUTH_BASE_URL` as server environment variables (or in an ignored `.env.local` for development). Guest play and file transfers work without either value.

Neon handles passwords and issues an HTTP-only session cookie. Cloud backups are manual and versioned. To exercise registration, persistence, simultaneous saves and sign-out against a configured test database, run `WILLOWBROOK_LIVE_ACCOUNTS=1 node --env-file=.env.local --experimental-strip-types --test tests/player-account.test.mjs`. The test removes the two disposable players it creates. Set `WILLOWBROOK_ACCOUNT_TEST_ORIGIN` to check a deployed game backed by that same test database.

## Checking a change

```sh
npm run typecheck
npm run lint
npm test
npm run build
npx playwright install chromium
npm run test:e2e
```

The adventure tests check the full campaign, gate timing, shortest paths, all seven starting conditions, both endings and save recovery. Playwright also plays the Captain’s challenge via touch controls and checks switching between games. Village tests cover the economy, regional campaigns, route variety and save recovery. Playwright plays through production, expansion, trade and journal outings. It checks narrow-screen controls, animation timing and conflicts between browser tabs. Set `WILLOWBROOK_E2E_PRODUCTION=1` after building to exercise the production bundle locally. Set `WILLOWBROOK_LIFE_SOAK=1` for the longer movement check and `WILLOWBROOK_PERF=1` for constrained-phone load and touch-pan measurements in Chromium. The CI workflow installs Chromium with its system dependencies on Linux.

The town artwork ships as local WebP assets and the town synthesizes its sound cues in the browser. Source prompts and interface atlas specifications are in [the art notes](docs/art-direction.md).

## Creating sprites and placing characters

Paint each pose on equal-sized transparent cels. Keep the feet or waterline at the same height in every cel. Pack the frames in playback order with `npm run sprite:pack -- public/town/life/my-worker.webp frame-1.png frame-2.png frame-3.png frame-4.png`. The command writes a lossless WebP strip and reports its frame count and native cel dimensions.

Use the original Maya and Mochi beside Riverbend’s fence and boulders as the scale reference. At the initial camera position their cel is 5.2% of the terrain width, with a 48px minimum and a 108px maximum. A 1280px-wide Riverbend map gives them a 66.6px cel. Standing Maya fills 86 of its 100 painted rows, and Mochi fills 34 in the first idle pose. Camera zoom magnifies the terrain and the cast together.

Size each new full-body figure using `--town-person-cell`. Compare its painted head, shoulders, and feet with Maya in the same scene. Crouching should lower a figure’s head while keeping its head size and foot contact believable. For a group or a boat, set `personCellsWide` from the size of the people inside the painting. Check both the normal map and the zoomed view.

`sprite` describes the painted strip. `defineCharacter` gives a character its poses. A spawn has a stable key and its own placement, so two characters can use the same painting and move independently. For example, both sheep in Clover Meadow share a walk cycle and graze at different stops.

```ts
import { defineCharacter, spawnCharacter, sprite } from './lib/town/sprites.ts';

const worker = defineCharacter('my-worker', {
  work: sprite('life/my-worker', 4, 100, 100),
});
const atMarket = spawnCharacter(worker, 'market:west-stall', { point: [31, 48] });
const atStation = spawnCharacter(worker, 'station:platform', { point: [62, 37] });
```

For a new named local, add a household to `lib/town/district-neighbors.ts`, its working strip and portrait under `public/town/neighbors`, and its signed notice and greeting in `NeighborhoodVisit.tsx`. The board and map use that same character. To place a roaming actor, add its definition and route to `lib/town/ambient-cast.ts`. The district renderer mounts each returned spawn by its key. Its controllers handle footsteps, wingbeats, perching and reduced motion. Maya and Mochi share one controllable spawn because their animations are painted together.

Scenery uses the same sprite format. The building catalog supplies both the map and the building panels. A plot keeps its placement key as it changes from furrows to seedlings to ripe wheat. Terrain paintings and atlas thumbnails share a landscape definition.
