# Maya and Mochi’s action sprites

Maya and Mochi have eight job animations and one scent-trail interaction. Each uses original GPT Image artwork packed into a transparent 400 × 100 WebP. Read the four 100 × 100 cells from left to right.

| Strip | Frame 1 | Frame 2 | Frame 3 | Frame 4 |
| --- | --- | --- | --- | --- |
| [Harvest wheat](../public/town/life/maya-harvest.webp) | Bend toward the stalks | Crouch and grasp the wheat | Pull the sheaf clear | Lift it to the chest |
| [Pick an apple](../public/town/life/maya-pick.webp) | Reach with an open hand | Pluck the red apple overhead | Bring it to the chest | Lower it into the basket |
| [Bake bread](../public/town/life/maya-bake.webp) | Press the dough | Sprinkle flour | Stretch the dough | Lift and inspect the scored loaf |
| [Make a delivery](../public/town/life/maya-deliver.webp) | Hold the parcel at waist height | Bring it forward | Extend it for the handoff | Open the empty hand |
| [Build](../public/town/life/maya-build.webp) | Kneel beside the timber with the hammer raised | Start the downswing | Strike the timber | Lift the hammer again |
| [Celebrate a gathering](../public/town/life/maya-celebrate.webp) | Stand beside Mochi | Raise a hand as Mochi springs up | Give a thumbs-up while Mochi balances on his hind legs | Lower the hand as Mochi lands |
| [Milk the cow](../public/town/life/maya-milk.webp) | Sit at the udder beside the pail | Lean in and squeeze | Straighten as milk streams into the pail | Lean in for the next squeeze |
| [Make cheese](../public/town/life/maya-churn.webp) | Raise the churn dasher | Press it down | Set it aside and reach into the churn | Lift the golden cheese wheel |
| [Follow a scent](../public/town/life/maya-sniff.webp) | Maya kneels as Mochi lowers his nose | Maya points and Mochi noses along the ground | Mochi scrapes the spot with a forepaw | Mochi sits up and looks back at Maya |

Maya faces right in every strip. Use the same bottom-center map anchor as the [walk](../public/town/life/maya-walk.webp) and [rest](../public/town/life/maya-pause.webp) animations. The shared ground line is around y = 92. For the scent interaction, Maya’s front boot and folded knee stay planted throughout, leaving Mochi’s nose, forepaw and final seated silhouette easy to follow.

## Town crew

June, Theo and Bea carry their work with them when Maya sends them on a shift. The built-in ImageGen tool generated one transparent walk cycle for each recruit. All three runtime strips use the same four 100 × 100 cells, facing right, with boot contact at y = 91–92. The color and costume designs follow their existing resident portraits.

- [June](../public/town/life/crew-june.webp) — June, an East Asian village gardener about 30 with warm beige skin, straight black hair tied in a low bun, olive green kerchief tied over her dark hair, oatmeal linen rolled sleeves, olive bib overalls and earthy boots. One hand steadies a compact wicker trug with two bright orange carrots and green leaves, the free arm swings.
- [Theo](../public/town/life/crew-theo.webp) — Theo, a cheerful sturdy handsome ferryman about 35, olive tan skin, wavy dark brown hair and neatly cropped beard, iconic dark navy peaked boatman's cap, indigo cable-knit sweater over cream sailor neckerchief, rolled slate trousers and brown boots. He holds a short coiled length of golden dock rope at his hip; other arm swings naturally.
- [Bea](../public/town/life/crew-bea.webp) — Bea, an inviting Black village cook about 30, warm brown skin, expressive brown face, dark curly hair in a high puff tied with a bright rust-orange knotted headscarf, white puff-sleeved blouse under honey-yellow full apron, dark russet skirt and practical brown boots. In both hands at waist height she carries a little red enameled soup pot with its lid on, held close to her chest for a compact silhouette.

The three prompts used this shared text with the corresponding character description above.

> Use case: stylized-concept. Asset type: a single four-frame complete walk-cycle sprite sheet for the named recruit in a hand-painted English village game, on actual transparent RGBA canvas. Subject: [character description] Composition: exactly 4 isolated identical-size versions of this ONE character walking toward screen RIGHT, in a strict 2 column by 2 row grid on a SQUARE canvas, each complete head-to-toe full-body figure centered in its own equal square quarter with generous empty transparent gutters. Frame order upper left, upper right, lower left, lower right. Reading order animates a natural rightward walk in place: left heel strikes out in front with separated legs, the right knee passes the standing left leg with feet almost together, the right heel strikes out in front with the left leg trailing, then the left knee passes the planted right leg. Articulate all four poses distinctly. Keep pelvis x, boots ground line y, head height and prop size consistent for registration. Same identity and costume every cel, warm quietly determined expression. Side three-quarter view, slightly from above, nose points to right; adult with head at one sixth of body height. Stylistically crisp fine ink edge, warm painterly gouache watercolor, small readable forms, dimensional folds and faces, a tactile hand-painted miniature that matches an artisanal English pastoral town sim. No landscape, decorative frames, typography, letters, numbers, grid lines, painted backdrop, ground, shadows or white outline. All parts of each figure fit wholly within its quarter and never touch another figure. Transparent exterior and limb gaps throughout.

## Mayor’s portrait

The built-in ImageGen tool edited [Maya’s original portrait](../public/town/ui/maya.webp) for her [mayoral portrait](../public/town/ui/maya-mayor.webp). Both HUD assets are 158 × 160 WebP tokens with transparent corners.

> Use case: identity-preserve. Edit target: the supplied circular gouache portrait of Maya holding Mochi, the Willowbrook game HUD token. Make exactly one change to the existing painting: drape a narrow deep teal mayoral ribbon of office diagonally across Maya’s bib, from the shoulder on the viewer’s left down to the lower right. Pin a clear small gold scalloped medallion with an embossed willow leaf on the ribbon in the lower middle of her chest. Make it visible at 48px thumbnail size. This represents the village electing Maya mayor. Preserve portrait composition, scale, identity, facial features, gaze, bindi, brown skin, dark braid, straw hat with raspberry ribbon, green work overalls, white blouse, golden puppy's expression and paw, light green background, fine circular gold rim, camera, warm colors and original gouache technique. Keep the existing frame intact, preserve the whole round token, no text. Maintain fully transparent exterior outside the gold circle. One single circular portrait on a square transparent canvas, minimal even exterior margins.
