# Bot art

The game draws bots from layered images when they exist and falls back to the built-in shapes when they don't, one slot at a time. Art never changes fight results: it is drawing only.

## Two ways to add art
- **Try it (no code):** open `art/lab.html`, pick an image for a slot, then open the game. Images are kept in that browser only (about 5 MB total).
- **Ship it:** put the PNG in this folder and add a line to `art/manifest.js`, e.g. `'chassis/tank': 'chassis/tank.png',`.

## Image rules (every slot)
- Straight **top-down** view, the bot **facing right**.
- Square PNG, **256×256** (512×512 also fine; it is scaled down), transparent background.
- The bot's center is the image center. The image width equals 5× the chassis radius, so the **chassis body fills about the middle 40%** of the image. Armor plates sit just outside it; weapon barrels may reach the right edge.
- Keep shapes bold. In a fight a bot is only about 30–50 pixels wide on a tablet, so fine linework blurs. Heavy dark outline, a few large panels, one yellow accent, a small cyan glow.
- Neutral grey/steel colors. Team color comes from the game (a glow under the bot, plus the optional mask below).

## Slots
| Key | What it is | Rotates with |
|---|---|---|
| `chassis/scout`, `chassis/brawler`, `chassis/tank` | The body, no armor, no weapon. Scout is a triangle, Brawler a square, Tank a hexagon. | body |
| `chassis/<id>-team` | Optional mask: white wherever the team color should show (stripes, panels). Black/transparent elsewhere. | body |
| `chassis/<id>-dmg` | Optional battered version, shown under 50% HP. | body |
| `armor/<light\|comp\|heavy>-<chassis>` | Armor plates for that chassis (center can be transparent). `armor/<tier>` works for all chassis. `-dmg` suffix optional. | body |
| `weapon/<id>` | Turret seen from above, pivot at the image center, barrel pointing right. Ids: mg, fire, saw, jack, cannon, nail, laser, rocket, plasma, tesla, rifle, repair, shield. | turret |
| `weapon/<upgrade id>` | Optional art for an upgrade (e.g. `weapon/sw_twin`). Falls back to its parent upgrade, then the base weapon. | turret |
| `weapon/<id>-spin` | Optional spinning part such as a saw blade. In the manifest give `{src, at:[x,y]}`, the blade center in image pixels from the image center. | spins |

## Fixed style prompt (for an AI image tool)
Use the same prompt for every part and change only the last line, so the set matches:

> Game sprite, strictly top-down orthographic view looking straight down, single combat robot part centered on a plain white background, facing right. Hand-drawn flat 2D sci-fi concept-sketch style: thick dark ink outlines, dense mechanical panel detail, bolts, vents and cables, flat grey and gunmetal shading, one bright yellow hazard accent, a small cyan glowing light. No perspective, no shadow on the ground, no text, no background scenery. Bold readable silhouette that still reads when shrunk to 40 pixels.
> Part: **[e.g. "a heavy six-sided tank robot chassis body, no weapon, no armor, hexagon shaped"]**

Tips: ask for a square image; generate 3–4 and keep the best; the lab's "Remove plain background" option clears a white background for you.
