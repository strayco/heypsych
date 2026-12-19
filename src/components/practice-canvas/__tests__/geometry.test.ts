/**
 * The practice model holds its layout at every width: no node, label, room
 * or legend touches another or the ring, and every connector starts and
 * ends exactly at a node's edge.
 */
import { describe, expect, it } from "vitest";
import { checkModel, edgeAngle, layoutModel, pointAt, type RingItem } from "../geometry";

const ITEMS: RingItem[] = [
  { id: "found", angle: 315, label: "Access" },
  { id: "welcome", angle: 45, label: "Intake" },
  { id: "paid", angle: 120, label: "Billing" },
  { id: "run", angle: 180, label: "Operations" },
  { id: "care", angle: 240, label: "Care" },
];

describe("the practice model's layout", () => {
  it("holds on every phone width (phones size the ring by width and scroll when short)", () => {
    for (let width = 288; width <= 560; width += 2) {
      for (const [maxHeight, legendWidth] of [[Math.round(width * 1.25), 0], [width * 2, 0], [Math.round(width * 1.25), 230]]) {
        // Phones show the legend in the sheet (no legend row); a row of its own must hold too.
        const g = layoutModel({ width, maxHeight, items: ITEMS, compact: true, centreLabel: null, legendWidth });
        expect(checkModel(g), `phone ${width}×${maxHeight}`).toEqual([]);
        expect(g.node, `node at ${width}`).toBeGreaterThanOrEqual(width >= 340 ? 64 : 54);
        expect(g.node).toBeLessThanOrEqual(72);
        expect(g.labelSize).toBeGreaterThanOrEqual(15);
      }
    }
  });

  it("holds on a phone while a preview shares the screen: the ring shrinks, nodes stay above 44px", () => {
    for (let width = 343; width <= 398; width += 1) {
      for (let maxHeight = 320; maxHeight <= 420; maxHeight += 5) {
        const g = layoutModel({ width, maxHeight, items: ITEMS, compact: true, centreLabel: null, legendWidth: 0 });
        expect(checkModel(g), `phone ${width}×${maxHeight}`).toEqual([]);
        expect(g.height, `fits ${width}×${maxHeight}`).toBeLessThanOrEqual(maxHeight + 1);
        expect(g.node).toBeGreaterThanOrEqual(52);
        expect(g.labelSize).toBeGreaterThanOrEqual(14);
      }
    }
  });

  it("holds on every desktop column, from a short laptop to a tall monitor", () => {
    for (let width = 480; width <= 980; width += 4) {
      for (const maxHeight of [500, 560, 620, 680, 760, 900]) {
        const g = layoutModel({ width, maxHeight, items: ITEMS, compact: false, centreLabel: "Your practice", legendWidth: 280 });
        expect(checkModel(g), `desktop ${width}×${maxHeight}`).toEqual([]);
        expect(g.height, `fits ${width}×${maxHeight}`).toBeLessThanOrEqual(Math.max(maxHeight, 560) + 1);
        expect(g.room).toBeLessThanOrEqual(412);
      }
    }
  });

  it("joins nodes exactly at their edges", () => {
    const g = layoutModel({ width: 640, maxHeight: 660, items: ITEMS, compact: false, centreLabel: "Your practice", legendWidth: 260 });
    const d = edgeAngle(g.r, g.node);
    for (const a of g.arcs) {
      const from = g.nodes.find((n) => n.id === a.from)!;
      const p = pointAt(g.cx, g.cy, g.r, a.start);
      expect(Math.hypot(p.x - from.x, p.y - from.y)).toBeCloseTo(g.node / 2, 6);
      expect(a.start).toBeCloseTo(from.angle + d, 6);
    }
  });

  it("matches the approved desktop proportions at a 1440 laptop", () => {
    // The model column at 1440 × 900: about 760 wide, about 660 tall.
    const g = layoutModel({ width: 760, maxHeight: 660, items: ITEMS, compact: false, centreLabel: "Your practice", legendWidth: 260 });
    expect(g.r).toBeGreaterThan(240);
    expect(g.node).toBeGreaterThanOrEqual(96);
    expect(g.room).toBeGreaterThan(300);
    expect(g.centreLabel).not.toBeNull();
  });
});
