// Little shop front for the review card, as black line art in a 100 x 100 box
// (y grows down). Same part format as the card shapes: { d, stroke } is an outline,
// fill: true a small solid dot, fill: 'white' paints over the lines behind it.

const star = (cx, cy, r) => {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
  }
  return `M${pts.join(' L')} Z`;
};

// Striped awning with a scalloped edge: 6 stripes between x 6 and 94.
const AWNING_TOP = 30;
const AWNING_BOTTOM = 42;
const STRIPE = (94 - 6) / 6;
const scallops = Array.from({ length: 6 }, () => `a${STRIPE / 2},5 0 0,1 ${-STRIPE},0`).join(' ');
const stripes = Array.from({ length: 5 }, (_, i) => `M${6 + STRIPE * (i + 1)},${AWNING_TOP} L${6 + STRIPE * (i + 1)},${AWNING_BOTTOM}`).join(' ');

export const SHOP = [
  // ground
  { d: 'M2,96 L98,96', stroke: 2.6 },
  // walls
  { d: 'M12,42 L12,96 M88,42 L88,96', stroke: 3 },
  // sign board on two posts, with three stars
  { d: 'M24,26 L24,30 M76,26 L76,30', stroke: 2.4 },
  { d: 'M14,6 L86,6 L86,26 L14,26 Z', fill: 'white', stroke: 3 },
  { d: `${star(34, 16, 6)} ${star(50, 16, 6)} ${star(66, 16, 6)}`, stroke: 1.8 },
  // awning
  { d: `M6,${AWNING_TOP} L94,${AWNING_TOP} L94,${AWNING_BOTTOM} ${scallops} Z`, fill: 'white', stroke: 3 },
  { d: stripes, stroke: 2 },
  // shop window with two parcels inside
  { d: 'M19,54 L49,54 L49,80 L19,80 Z', stroke: 2.6 },
  { d: 'M23,66 L35,66 L35,80 L23,80 Z M29,66 L29,80 M23,70 L35,70', stroke: 1.8 },
  { d: 'M37,71 L46,71 L46,80 L37,80 Z M41.5,71 L41.5,80', stroke: 1.8 },
  // door with glass pane and knob
  { d: 'M57,56 L80,56 L80,96 L57,96 Z', stroke: 2.8 },
  { d: 'M61,60 L76,60 L76,74 L61,74 Z', stroke: 1.8 },
  { d: 'M62,82 a1.8,1.8 0 1,0 3.6,0 a1.8,1.8 0 1,0 -3.6,0 Z', fill: true },
  // step
  { d: 'M54,96 L54,92 L83,92 L83,96', stroke: 1.8 },
];
