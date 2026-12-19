/**
 * The geometry of the practice model: a ring, the domains on it as round
 * buttons, a room at its centre and a label under every node, laid out for
 * the box it has.
 *
 * Pure. Everything is computed in CSS pixels from the box's width and the
 * height it may use, so the connectors are exact at every width: each arc
 * runs between the two points where the ring meets the edges of the nodes
 * it joins. Labels are placed so they never touch the ring, the room, a
 * node or each other; where a label would, it is moved (or the room made
 * smaller) rather than allowed to collide. `checkModel` states those
 * guarantees and the tests hold every width to them.
 */

export interface RingItem {
  id: string;
  /** Degrees clockwise from twelve o'clock. */
  angle: number;
  label: string;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface NodeGeometry {
  id: string;
  angle: number;
  x: number;
  y: number;
  /** The label's box, under the node. */
  label: Box;
}

export interface ArcGeometry {
  from: string;
  to: string;
  /** Degrees clockwise from twelve, `end` > `start` (unwrapped). */
  start: number;
  end: number;
}

export interface ModelGeometry {
  width: number;
  height: number;
  cx: number;
  cy: number;
  /** Ring radius. */
  r: number;
  /** Node diameter. */
  node: number;
  /** Room diameter (the painting, inside its rim). */
  room: number;
  rim: number;
  labelSize: number;
  stroke: number;
  nodes: NodeGeometry[];
  arcs: ArcGeometry[];
  /** "Your practice" under the room, when there is space for it. */
  centreLabel: Box | null;
  centreLabelSize: number;
  /** Where the legend sits: beside the bottom label when it fits, on its own row otherwise. */
  legend: Box;
}

export interface LayoutOptions {
  width: number;
  /** The most height the model may take. */
  maxHeight: number;
  items: RingItem[];
  /** Phones: smaller labels and nodes, no centre label. */
  compact: boolean;
  /** Text for the centre label, or null for none. */
  centreLabel: string | null;
  /** The widest legend the model must make room for, in pixels. */
  legendWidth: number;
  measure?: (text: string, size: number, weight: "semibold" | "display") => number;
}

const RAD = Math.PI / 180;
export const pointAt = (cx: number, cy: number, r: number, deg: number) => ({ x: cx + r * Math.sin(deg * RAD), y: cy - r * Math.cos(deg * RAD) });

// Inter SemiBold advance widths in em, generous where letters vary (a label must never be wider than its box).
const INTER: Record<string, number> = {
  A: 0.7, B: 0.67, C: 0.72, D: 0.74, E: 0.6, F: 0.58, G: 0.76, H: 0.76, I: 0.3, J: 0.52, K: 0.68, L: 0.56, M: 0.9, N: 0.76, O: 0.78, P: 0.64, Q: 0.78, R: 0.66, S: 0.63, T: 0.64, U: 0.74, V: 0.7, W: 0.98, X: 0.68, Y: 0.66, Z: 0.64,
  a: 0.56, b: 0.6, c: 0.53, d: 0.6, e: 0.57, f: 0.36, g: 0.6, h: 0.59, i: 0.27, j: 0.27, k: 0.54, l: 0.27, m: 0.9, n: 0.59, o: 0.59, p: 0.6, q: 0.6, r: 0.38, s: 0.5, t: 0.37, u: 0.59, v: 0.54, w: 0.8, x: 0.53, y: 0.54, z: 0.51, " ": 0.27,
};

/** A text's width, estimated from Inter's advances (Newsreader display runs narrower; the estimate errs wide for both). */
export function estimateWidth(text: string, size: number, weight: "semibold" | "display" = "semibold"): number {
  const em = [...text].reduce((t, ch) => t + (INTER[ch] ?? 0.6), 0);
  return em * size * (weight === "display" ? 0.92 : 1) * 1.08;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Distance from the centre to the nearest and the farthest point of a box. */
function distances(b: Box, cx: number, cy: number) {
  const nx = clamp(cx, b.x, b.x + b.w);
  const ny = clamp(cy, b.y, b.y + b.h);
  const far = Math.max(...[b.x, b.x + b.w].flatMap((x) => [b.y, b.y + b.h].map((y) => Math.hypot(x - cx, y - cy))));
  return { near: Math.hypot(nx - cx, ny - cy), far };
}

export const overlaps = (a: Box, b: Box, pad = 0) => a.x < b.x + b.w + pad && b.x < a.x + a.w + pad && a.y < b.y + b.h + pad && b.y < a.y + a.h + pad;

/** Half the angle a node of diameter `node` covers on a ring of radius `r`: where the ring meets its edge. */
export const edgeAngle = (r: number, node: number) => (2 * Math.asin(Math.min(1, node / 2 / (2 * r)))) / RAD;

export function layoutModel(o: LayoutOptions): ModelGeometry {
  const measure = o.measure ?? estimateWidth;
  const W = Math.max(280, o.width);
  const compact = o.compact;
  // Phones keep 15px labels; a ring shrunk to share a phone screen with the preview sheet takes 14px.
  const labelSize = compact ? (o.maxHeight < 300 ? 14 : 15) : W >= 620 ? 20 : 18;
  const labelH = Math.round(labelSize * 1.3);
  const labelGap = compact ? 4 : 10;
  const stroke = compact ? 1.25 : 1.5;
  const rim = compact ? 3 : 5;
  const margin = compact ? 5 : 7;
  const pad = 4;
  // Phones: 64 to 72 pixel nodes on a full-size ring; a ring shrunk to make room for the preview sheet
  // takes them down to 52, still well above a 44px touch target.
  const nodeOf = (r: number) => (compact ? clamp(0.44 * r, 52, 72) : clamp(0.39 * r, 84, 112));
  const centreSize = 26;
  const centreH = Math.round(centreSize * 1.2);

  // The legend gets a row of its own unless it fits beside the bottom label (or the model shows none).
  const legendRow = o.legendWidth > 0 ? 24 : 0;
  const bottomItem = [...o.items].sort((a, b) => Math.abs(180 - a.angle) - Math.abs(180 - b.angle))[0];
  const bottomW = measure(bottomItem?.label ?? "", labelSize, "semibold");

  // Size the ring: as large as the width and the height allow, nodes in proportion.
  let r = 200;
  let node = nodeOf(r);
  let inlineLegend = false;
  for (let i = 0; i < 6; i++) {
    // Each node and its label must fit across: the ones at the sides decide it.
    const rW = Math.min(
      ...o.items
        .filter((it) => Math.abs(Math.sin(it.angle * RAD)) > 0.2)
        .map((it) => (W / 2 - pad - Math.max(node / 2, measure(it.label, labelSize, "semibold") / 2)) / Math.abs(Math.sin(it.angle * RAD)))
    );
    inlineLegend = o.legendWidth === 0 || (o.legendWidth + 16 < W / 2 - bottomW / 2 && !compact);
    const below = node / 2 + labelGap + labelH + (inlineLegend ? 0 : legendRow) + pad;
    const rH = (o.maxHeight - stroke - pad - below) / 2;
    r = Math.max(compact ? 104 : 150, Math.min(rW, rH, compact ? 200 : 290));
    node = nodeOf(r);
  }
  const cx = W / 2;
  const cy = pad + stroke + r;
  const half = node / 2;

  const nodes: NodeGeometry[] = o.items.map((item) => {
    const p = pointAt(cx, cy, r, item.angle);
    const w = measure(item.label, labelSize, "semibold");
    return { id: item.id, angle: item.angle, x: p.x, y: p.y, label: { x: p.x - w / 2, y: p.y + half + labelGap, w, h: labelH } };
  });

  // Labels above the centre sit inside the ring: moved towards the middle until clear of the line.
  // Labels below it sit outside: moved outwards until clear.
  for (const n of nodes) {
    const inside = n.y < cy - 1;
    const towardCentre = Math.sign(cx - n.x);
    for (let step = 0; step < 60; step++) {
      const d = distances(n.label, cx, cy);
      const clear = inside ? d.far <= r - stroke - margin : d.near >= r + stroke + margin || Math.abs(n.x - cx) < 1;
      if (clear) break;
      if (inside) n.label.x += towardCentre;
      else if (Math.abs(n.x - cx) >= 1) n.label.x -= towardCentre;
      // Never past the box: then the label drops a little lower instead.
      if (n.label.x < 0 || n.label.x + n.label.w > W) {
        n.label.x = clamp(n.label.x, 0, W - n.label.w);
        n.label.y += 1;
      }
    }
  }

  // The room: as large as the ring allows, clear of the nodes and of the labels inside the ring.
  const insideLabels = nodes.filter((n) => n.y < cy - 1).map((n) => n.label);
  const clearOfLabels = Math.min(...insideLabels.map((b) => distances(b, cx, cy).near), Infinity) - rim - margin;
  const clearOfNodes = r - half - rim - margin;
  let room = Math.min(412, 1.3 * r, 2 * clearOfLabels, 2 * clearOfNodes);
  let centreLabel: Box | null = null;
  if (o.centreLabel && !compact) {
    // "Your practice" under the room, above the bottom node.
    const cw = measure(o.centreLabel, centreSize, "display");
    const bottomNodeTop = cy + r - half;
    const roomForLabel = 2 * (bottomNodeTop - cy - 6 - centreH - 8 - rim);
    if (roomForLabel >= 0.9 * r) {
      room = Math.min(room, roomForLabel);
      centreLabel = { x: cx - cw / 2, y: cy + room / 2 + rim + 6, w: cw, h: centreH };
    }
  }
  room = Math.floor(room);

  const order = [...nodes].sort((a, b) => a.angle - b.angle);
  const delta = edgeAngle(r, node);
  const arcs: ArcGeometry[] = o.items.map((item, i) => {
    const next = o.items[(i + 1) % o.items.length];
    let end = next.angle - delta;
    const start = item.angle + delta;
    while (end <= start) end += 360;
    return { from: item.id, to: next.id, start, end };
  });
  void order;

  const labelsBottom = Math.max(...nodes.map((n) => n.label.y + n.label.h));
  const legendY = inlineLegend ? labelsBottom - (legendRow - 4) : labelsBottom + 4;
  const legend: Box = { x: compact ? cx - o.legendWidth / 2 : 0, y: legendY, w: o.legendWidth, h: legendRow - 4 };
  const height = Math.ceil(Math.max(labelsBottom, legend.y + legend.h) + pad);

  return { width: W, height, cx, cy, r, node, room, rim, labelSize, stroke, nodes, arcs, centreLabel, centreLabelSize: centreSize, legend };
}

/** Every guarantee the layout makes, as a list of the ones broken (empty when the layout holds). */
export function checkModel(g: ModelGeometry): string[] {
  const problems: string[] = [];
  const half = g.node / 2;
  const nodeBox = (n: NodeGeometry): Box => ({ x: n.x - half, y: n.y - half, w: g.node, h: g.node });
  const roomR = g.room / 2 + g.rim;
  for (const n of g.nodes) {
    const b = nodeBox(n);
    if (b.x < -0.5 || b.x + b.w > g.width + 0.5) problems.push(`${n.id}: node outside the box`);
    if (n.label.x < -0.5 || n.label.x + n.label.w > g.width + 0.5) problems.push(`${n.id}: label outside the box`);
    if (n.label.y + n.label.h > g.height + 0.5) problems.push(`${n.id}: label below the box`);
    // A node clear of the room.
    if (Math.hypot(n.x - g.cx, n.y - g.cy) - half < roomR) problems.push(`${n.id}: node touches the room`);
    // A label clear of the ring line and the room.
    const d = distances(n.label, g.cx, g.cy);
    const inside = d.far <= g.r - g.stroke;
    const outside = d.near >= g.r + g.stroke;
    if (!inside && !outside) problems.push(`${n.id}: label crosses the ring`);
    if (d.near < roomR) problems.push(`${n.id}: label touches the room`);
    for (const m of g.nodes) {
      if (m === n) continue;
      if (Math.hypot(n.x - m.x, n.y - m.y) < g.node + 4) problems.push(`${n.id}/${m.id}: nodes collide`);
      if (overlaps(n.label, nodeBox(m), 2)) problems.push(`${n.id} label/${m.id} node collide`);
      if (overlaps(n.label, m.label, 4)) problems.push(`${n.id}/${m.id}: labels collide`);
    }
    if (g.centreLabel && overlaps(n.label, g.centreLabel, 4)) problems.push(`${n.id}: label hits the centre label`);
    if (overlaps(g.legend, n.label, 4) || overlaps(g.legend, nodeBox(n), 4)) problems.push(`${n.id}: legend collides`);
  }
  if (g.centreLabel) {
    for (const n of g.nodes) if (overlaps(g.centreLabel, nodeBox(n), 4)) problems.push(`centre label hits ${n.id}`);
    if (g.centreLabel.y < g.cy + g.room / 2 + g.rim) problems.push("centre label overlaps the room");
  }
  // Each arc starts and ends exactly where the ring meets a node's edge.
  for (const a of g.arcs) {
    const from = g.nodes.find((n) => n.id === a.from)!;
    const to = g.nodes.find((n) => n.id === a.to)!;
    const p0 = pointAt(g.cx, g.cy, g.r, a.start);
    const p1 = pointAt(g.cx, g.cy, g.r, a.end);
    if (Math.abs(Math.hypot(p0.x - from.x, p0.y - from.y) - half) > 0.01) problems.push(`${a.from}→${a.to}: arc does not start at the node's edge`);
    if (Math.abs(Math.hypot(p1.x - to.x, p1.y - to.y) - half) > 0.01) problems.push(`${a.from}→${a.to}: arc does not end at the node's edge`);
    if (a.end - a.start <= 0) problems.push(`${a.from}→${a.to}: arc has no length`);
  }
  if (g.room < 0.85 * g.r) problems.push(`room too small (${g.room} for a ring of ${Math.round(g.r)})`);
  return problems;
}

/** An SVG path along the ring, clockwise from `start` to `end` degrees. */
export function arcPath(cx: number, cy: number, r: number, start: number, end: number): string {
  const p0 = pointAt(cx, cy, r, start);
  const p1 = pointAt(cx, cy, r, end);
  const large = end - start > 180 ? 1 : 0;
  return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${large} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
}
