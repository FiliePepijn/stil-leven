/* Shared by teken.html (drawing page) and galerij.html (big screen).
   Reconstructed: the original file was lost, so the vase and flower layout
   here are a fresh design that matches how both pages call it. */
const PER_PAINTING = 20;

async function fetchState(version) {
  const r = await fetch('/api/state?v=' + encodeURIComponent(version), { cache: 'no-store' });
  if (!r.ok) throw new Error('state ' + r.status);
  return r.json();
}

async function postFlower(img) {
  const r = await fetch('/api/flowers', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ img }),
  });
  if (!r.ok) throw new Error('post ' + r.status);
  return r.json();
}

/* Flower slots in the order they get filled: [x, y, size, rotation]. Canvas is 600x510. */
const BOUQUET_SLOTS = [
  [300, 250, 130, 0], [200, 190, 120, -8], [400, 190, 120, 8], [300, 120, 115, 4],
  [120, 250, 110, -12], [480, 250, 110, 12], [250, 320, 110, -5], [350, 320, 110, 5],
  [190, 105, 100, -10], [410, 105, 100, 10], [80, 170, 95, -14], [520, 170, 95, 14],
  [300, 55, 90, 0], [150, 320, 95, -10], [450, 320, 95, 10], [60, 250, 85, -16],
  [540, 250, 85, 16], [230, 40, 80, -6], [370, 40, 80, 6], [300, 345, 90, 0],
];
const SVG_NS = 'http://www.w3.org/2000/svg';

function svgEl(name, attrs) {
  const el = document.createElementNS(SVG_NS, name);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  return el;
}

/* Empty vase with a group where the flowers go. */
function makeBouquet(label) {
  const svg = svgEl('svg', { viewBox: '0 0 600 510', role: 'img', 'aria-label': label || 'Boeket' });
  const flowers = svgEl('g', { class: 'flowers' });
  svg.append(flowers);
  const vase = svgEl('g', {});
  vase.append(
    svgEl('path', { d: 'M255 395 C240 400 205 440 205 475 C205 495 235 505 300 505 C365 505 395 495 395 475 C395 440 360 400 345 395 Z', fill: '#cfe3de', 'fill-opacity': '.28', stroke: '#e6f1ee', 'stroke-opacity': '.55', 'stroke-width': '3' }),
    svgEl('path', { d: 'M215 450 C250 462 350 462 385 450 C390 470 385 490 370 495 C340 502 260 502 230 495 C215 490 210 470 215 450 Z', fill: '#9fc7c0', 'fill-opacity': '.3' }),
    svgEl('path', { d: 'M232 430 C228 450 226 470 232 488', fill: 'none', stroke: '#fff', 'stroke-opacity': '.35', 'stroke-width': '5', 'stroke-linecap': 'round' })
  );
  svg.append(vase);
  svg._flowers = flowers;
  return svg;
}

/* Draw the flowers in a vase. Flowers at index >= animateFrom get the
   .new-flower drop-in animation (defined in galerij.html). */
function fillBouquet(svg, list, animateFrom) {
  const g = svg._flowers;
  g.replaceChildren();
  const items = list.slice(0, BOUQUET_SLOTS.length).map((f, i) => ({ f, i, s: BOUQUET_SLOTS[i] }));
  items.sort((a, b) => a.s[1] - b.s[1]); // lower flowers in front
  const stems = svgEl('g', {});
  g.append(stems);
  for (const { f, i, s } of items) {
    const [x, y, size, rot] = s;
    const item = svgEl('g', {});
    if (animateFrom !== undefined && i >= animateFrom) item.setAttribute('class', 'new-flower');
    item.append(svgEl('path', {
      d: `M300 410 Q${(300 + x) / 2} ${(410 + y) / 2 + 30} ${x} ${y + size * 0.35}`,
      fill: 'none', stroke: '#6f9566', 'stroke-width': '4', 'stroke-linecap': 'round',
    }));
    item.append(svgEl('image', {
      href: f.img, x: x - size / 2, y: y - size / 2, width: size, height: size,
      transform: `rotate(${rot} ${x} ${y})`,
    }));
    g.append(item);
  }
}
