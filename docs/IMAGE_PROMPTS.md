# Image prompts

Paste **the style block and one picture block together** into ChatGPT. Ask for one picture at a time. Start a new chat with the first picture you like attached, and say "same style as this", so the set matches.

The site draws its own pictures in code (`web/src/lib/art.ts`), so they stay sharp and small. A generated picture is best for posts, slides and the video. To use one on the site, export it at the size given and save it as a WebP.

## Style block (use it every time)

> Isometric vector illustration, true 30-degree isometric angle, no perspective. Clean flat shapes with exactly three tones for each colour: light top, middle left side, dark right side. Thin even outline in very dark green (#10372D). Colours only from this list: deep green #0F3A30, green #2F7461, sage #D5E8DC, apricot #F4B27A, burnt apricot #DC8E50, moon gold #FFDF94, white #FFFFFF. Soft single light from the top left. Large simple objects, lots of empty space around them, crisp edges. No gradients on the objects, no texture, no purple, no blue, no neon, no people, no real company logos, no watermark, no extra text.

## Negative line (add if it goes wrong)

> Do not add letters, numbers, currency symbols or logos anywhere except where I quoted them. Do not tilt the camera. Do not crop any object.

## Pictures

**1. Hero: the treasury and the full moon** (1600 × 1400, plain deep green background #0F3A30)

> A small classical treasury building with twelve white columns on three wide steps and an apricot roof. One large white certificate floats flat above the roof. On the certificate: a thick solid dark-green bar that covers the amount, and a round gold moon stamp in the corner. Behind the building, one very large full moon in pale gold with a few soft darker patches and a faint glow. Three stacks of gold coins stand at the right of the steps. The moon is a complete circle, never a crescent.

**2. The sealing box** (1200 × 1200, transparent background)

> A solid apricot cube on a white and sage base. A narrow dark-green slot is cut into its flat white lid. A white order slip floats just above the slot, about to drop in. A thick solid dark-green bar covers the amount on the slip. A round gold full moon is printed on the left side of the cube. The word "Sealed" is printed once on the right side in a high-contrast serif.

**3. Many orders, one total** (1600 × 1100, plain deep green background)

> A printing press seen from above at an angle. On the left, a stack of white slips with covered amounts goes in. In the middle, a tall dark-green press with a gold wheel on top and one white screen that reads "One total". On the right, finished certificates with gold moon stamps come out on a belt.

**4. Stablecoin Vault** (1200 × 1200, transparent background)

> A thick apricot safe on a sage base. A round white vault door with a six-spoke wheel fills its left side. Its right side is plain. Two neat stacks of coins stand on top, one gold and one white. The stacks are different heights.

**5. Funds and bonds** (1200 × 1200, transparent background)

> Three flat rectangular certificates floating one above another with even gaps: apricot at the bottom, sage in the middle, white on top. The top one has a gold full moon stamp and one solid dark bar. Nothing else.

**6. Fixed rate** (1200 × 1200, transparent background)

> A flat calendar page lying on the floor with a dark-green strip and two binding holes along the top edge, and one large "%" sign. A short stack of gold coins stands beside it.

**7. Loop** (1200 × 1200, transparent background)

> Two thick curved arrows, one apricot and one dark green, chase each other in a circle on a round sage base. One gold coin stack stands in the centre.

**8. Logo** (1024 × 1024, transparent background)

> A simple logo mark: one full moon drawn as a thick coin at a slight angle. Pale gold face (#FFDF94) with four soft darker gold patches of different sizes, and a thin apricot edge showing at the lower left. No outline, no crescent, no stars, no green, no text. It must still read clearly at 24 pixels.

## Check before you use one

- Is the moon a full circle?
- Is every word spelled correctly, and is there only the text you asked for?
- Does every object share the same angle and the same three tones?
- Is there any purple or blue? If so, ask again with the negative line.
