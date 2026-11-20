// Our own little cartoon character for the review card, in six poses.
// Every part is SVG path data in a 100 x 100 box (y grows down), drawn in black:
// { d, fill: true } is filled, { d, stroke: <width> } is an outline.

const circle = (cx, cy, r) => `M${cx - r},${cy} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0 Z`;

const FACE = { d: circle(50, 42, 31), stroke: 4 };
const BODY = { d: 'M18,100 C22,80 34,74 50,74 C66,74 78,80 82,100', stroke: 4 };
const HAIR = { d: 'M22,34 C26,10 74,10 78,34 C70,24 58,22 50,26 C42,20 30,24 22,34 Z', fill: true };
const DOT_EYES = { d: `${circle(39, 40, 4)} ${circle(61, 40, 4)}`, fill: true };
const BIG_SMILE = { d: 'M35,53 C38,68 62,68 65,53 Z', fill: true };
const SMILE = { d: 'M37,55 C42,63 58,63 63,55', stroke: 3.5 };

const heart = (cx, cy, s) =>
  `M${cx},${cy + s} C${cx - 2 * s},${cy - 0.2 * s} ${cx - s},${cy - 1.6 * s} ${cx},${cy - 0.5 * s} ` +
  `C${cx + s},${cy - 1.6 * s} ${cx + 2 * s},${cy - 0.2 * s} ${cx},${cy + s} Z`;

export const POSES = {
  grin: [BODY, FACE, HAIR, DOT_EYES, BIG_SMILE],
  wink: [
    BODY,
    FACE,
    HAIR,
    { d: circle(39, 40, 4), fill: true },
    { d: 'M55,41 L61,37 L67,41', stroke: 3.5 },
    { d: 'M38,54 C44,64 58,62 64,52', stroke: 3.5 },
  ],
  cool: [
    BODY,
    FACE,
    HAIR,
    { d: 'M27,35 L47,35 L45,46 L30,46 Z M53,35 L73,35 L70,46 L55,46 Z M47,37 L53,37 L53,39 L47,39 Z', fill: true },
    { d: 'M40,57 C48,60 56,59 63,53', stroke: 3.5 },
  ],
  namaste: [
    BODY,
    FACE,
    HAIR,
    { d: 'M33,41 C36,45 42,45 45,41 M55,41 C58,45 64,45 67,41', stroke: 3 },
    SMILE,
    { d: 'M50,70 L42,96 L50,92 L58,96 Z', fill: true },
  ],
  thumbs: [
    BODY,
    FACE,
    HAIR,
    DOT_EYES,
    BIG_SMILE,
    { d: 'M80,70 L80,56 C80,50 86,50 86,56 L86,62 L96,62 C99,62 100,65 99,68 L96,82 C95,85 93,86 90,86 L80,86 Z', fill: true },
  ],
  heart: [
    BODY,
    FACE,
    HAIR,
    { d: `${heart(39, 40, 5)} ${heart(61, 40, 5)}`, fill: true },
    BIG_SMILE,
  ],
};
