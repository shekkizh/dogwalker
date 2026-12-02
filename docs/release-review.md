# Willowbrook play and release review

Independent Codex reviewers played the browser build as a new player, examined movement and web performance, and exercised the economy as a game developer. The scores describe those checks. Long-term human retention still needs observation with players.

## Playing as Maya

The first recording showed wheat entering storage while Maya stood more than 300 pixels from the field. The independent player rated agency 1/5. In the revised recording, Maya reached the field in 0.38 seconds, cut the wheat, and received it 1.13 seconds after the click. At the market, she turned toward Bea and handed over the parcel before the wallet changed.

Independent reviewers played on desktop and 320-pixel phones. They redirected Maya with map taps and WASD, canceled a harvest with the crop intact, followed a wrong lead at the bench, and then found a picnic bell on the green. They rated player agency 5/5 on this interaction rubric. Phone replays caught overlapping portraits, clipped dialogue and an obscured coin counter. The final handoff stayed readable at five camera positions.

The director initially rated jobs 4/5 because “Visit the producer” unexpectedly harvested wheat and an apple delivery could finish the bread story. The revised button says “Harvest wheat” when the field is ripe. The director delivered June’s apples, confirmed that Bea was still waiting, then watched Maya give Bea one loaf. The journal page and golden pin persisted after a reload. The director scored the revised jobs, player control and market handoff 5/5 each.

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

## Replaying the checks

The repository includes game-rule, migration, multi-tab and browser tests. The optional ambient-life check samples actual rendered positions for 52 seconds. The optional release benchmark measures decoded load time, transfer size and touch panning in a throttled phone browser. The README lists the commands. Four illustrated terrains repeat as the map expands. District industry, training, freight choices and regional services persist independently.
