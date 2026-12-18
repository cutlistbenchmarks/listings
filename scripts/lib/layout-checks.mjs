// Layout normalisation and checks for rectangular layouts.
// Coordinates: x along stock length (l), y along width (w), origin bottom-left.
export const CHECKER = 'layout-checks.mjs@1';
const EPS = 0.01;
const round1 = (n) => Math.round(n * 10) / 10;

// SmartCut names the EDGE a trim sits on: w1/w2 are on the width edges and shorten the length (x: left/right),
// l1/l2 are on the length edges and shorten the width (y: bottom/top). SmartCut's own engine: x += w1, y += l1.
export function normTrim(t = {}) {
  return {
    left: t.left ?? t.w1 ?? t.x1 ?? 0,
    right: t.right ?? t.w2 ?? t.x2 ?? 0,
    bottom: t.bottom ?? t.l1 ?? t.y1 ?? 0,
    top: t.top ?? t.l2 ?? t.y2 ?? 0,
  };
}

/** SmartCut-style layout file → standard layout { stock[], parts[] }. */
export function normaliseLayout(raw) {
  const placed = raw.shapes.filter((s) => s.added !== false && s.stockId != null);
  const usedIds = [...new Set(placed.map((s) => String(s.stockId)))];
  const stockById = new Map(raw.stock.map((s) => [String(s.id), s]));
  return {
    stock: usedIds.map((id) => {
      const s = stockById.get(id);
      return { id, l: s.l, w: s.w, trim: normTrim(s.trim), kerf: s.bladeWidth ?? null };
    }),
    parts: placed.map((s) => ({ id: String(s.id), stock: String(s.stockId), x: s.x, y: s.y, l: s.l, w: s.w, rotated: !!s.rotation })),
  };
}

/** Can these rectangles be separated by recursive edge-to-edge cuts? Returns null if yes, else a reason. */
function guillotineBlock(rects) {
  if (rects.length <= 1) return null;
  for (const axis of ['x', 'y']) {
    const len = axis === 'x' ? 'l' : 'w';
    const sorted = [...rects].sort((a, b) => a[axis] - b[axis]);
    let reach = -Infinity;
    for (let i = 0; i < sorted.length - 1; i++) {
      reach = Math.max(reach, sorted[i][axis] + sorted[i][len]);
      // a straight cut fits between everything so far and everything after
      if (reach <= sorted[i + 1][axis] + EPS) {
        return guillotineBlock(sorted.slice(0, i + 1)) ?? guillotineBlock(sorted.slice(i + 1));
      }
    }
  }
  return `${rects.length} parts at (${rects[0].x}, ${rects[0].y}) cannot be separated by a straight edge-to-edge cut`;
}

/**
 * Guillotine cuttability and the fewest cutting phases, for any rectangular sheet layout (whatever its category).
 * A phase is one round of parallel edge-to-edge cuts in one direction; the pieces it makes are cut in the other
 * direction in the next phase. Counted on each sheet's usable area (inside the edge trim), so trim cuts are not
 * counted, and neither is trimming a single part to size within its strip (the usual "non-exact" convention).
 * Making every possible cut of a phase at once never costs a phase, so the count is exact: the minimum over
 * starting with the cuts along the sheet's length or across it.
 * Returns { cuttable, phases (most phases any sheet needs; null if not cuttable), perSheet: [phases | null] }.
 */
export const PHASES_DEFINITION = 'A phase is one round of parallel edge-to-edge cuts in one direction; the pieces it makes are cut in the other direction in the next phase. Counted inside the edge trim; trimming a single part to size is not counted. The fewest possible for the layout, starting in either direction.';
export function guillotinePhases(layout) {
  const len = { x: 'l', y: 'w' };
  function from(rects, box, axis) {
    if (rects.length <= 1) return 0;
    const L = len[axis], lo = axis === 'x' ? box.x0 : box.y0, hi = axis === 'x' ? box.x1 : box.y1;
    const pos = [...new Set(rects.flatMap((r) => [r[axis], r[axis] + r[L]]))].sort((a, b) => a - b);
    const cuts = pos.filter((c) => c > lo + EPS && c < hi - EPS && rects.every((r) => !(r[axis] < c - EPS && c + EPS < r[axis] + r[L])));
    if (!cuts.length) return Infinity;
    const edges = [lo, ...cuts, hi];
    let worst = 0;
    for (let i = 0; i < edges.length - 1; i++) {
      const a = edges[i], b = edges[i + 1];
      const strip = rects.filter((r) => r[axis] >= a - EPS && r[axis] + r[L] <= b + EPS);
      if (strip.length <= 1) continue;
      const sub = axis === 'x' ? { ...box, x0: a, x1: b } : { ...box, y0: a, y1: b };
      worst = Math.max(worst, from(strip, sub, axis === 'x' ? 'y' : 'x'));
    }
    return 1 + worst;
  }
  const perSheet = layout.stock.map((st) => {
    const t = st.trim ?? { left: 0, right: 0, bottom: 0, top: 0 };
    const rects = layout.parts.filter((p) => p.stock === st.id);
    const box = { x0: t.left, y0: t.bottom, x1: st.l - t.right, y1: st.w - t.top };
    const n = Math.min(from(rects, box, 'x'), from(rects, box, 'y'));
    return Number.isFinite(n) ? n : null;
  });
  const cuttable = perSheet.every((n) => n != null);
  return { cuttable, phases: cuttable ? Math.max(0, ...perSheet) : null, perSheet };
}

/**
 * Run the checks a category requires. expect = { stock, parts, efficiency, input? (parts list [{l,w,q}]), fixedOrientation? }.
 * With fixedOrientation, "all placed" also requires every part in its given orientation (no rotation).
 * Returns [{ id, passed, detail }] for every requested check id we can run.
 */
export function runChecks(layout, expect, required) {
  const out = [];
  const want = new Set(required);
  const add = (id, errs) => want.has(id) && out.push({ id, passed: errs.length === 0, detail: errs.length ? errs.slice(0, 3).join('; ') + (errs.length > 3 ? ` (+${errs.length - 3} more)` : '') : null });

  // All placed: the layout's parts must match the job's parts list size for size (rotation allowed),
  // not just in count. Part ids are not compared: tools number repeated parts differently.
  const placedErrs = [];
  if (layout.parts.length !== expect.parts) placedErrs.push(`layout places ${layout.parts.length} parts, job has ${expect.parts}`);
  if (expect.input) {
    const key = expect.fixedOrientation ? (l, w) => `${l}x${w}` : (l, w) => `${Math.max(l, w)}x${Math.min(l, w)}`;
    const need = new Map();
    for (const p of expect.input) need.set(key(p.l, p.w), (need.get(key(p.l, p.w)) ?? 0) + (p.q ?? 1));
    for (const p of layout.parts) need.set(key(p.l, p.w), (need.get(key(p.l, p.w)) ?? 0) - 1);
    for (const [k, n] of need) if (n !== 0) placedErrs.push(n > 0 ? `${n} × ${k} missing${expect.fixedOrientation ? ' (in its given orientation)' : ''}` : `${-n} × ${k} extra`);
  }
  add('all-placed', placedErrs);

  const inside = [], overlap = [], guill = [];
  for (const st of layout.stock) {
    const ps = layout.parts.filter((p) => p.stock === st.id);
    const { left, right, bottom, top } = st.trim;
    for (const p of ps)
      if (p.x < left - EPS || p.y < bottom - EPS || p.x + p.l > st.l - right + EPS || p.y + p.w > st.w - top + EPS)
        inside.push(`part ${p.id} outside usable area of stock ${st.id}`);
    for (let i = 0; i < ps.length; i++)
      for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        if (a.x < b.x + b.l - EPS && b.x < a.x + a.l - EPS && a.y < b.y + b.w - EPS && b.y < a.y + a.w - EPS)
          overlap.push(`parts ${a.id} and ${b.id} overlap on stock ${st.id}`);
      }
    const g = guillotineBlock(ps);
    if (g) guill.push(`stock ${st.id}: ${g}`);
  }
  add('inside-stock', inside);
  add('no-overlap', overlap);
  add('guillotine', guill);

  const partArea = layout.parts.reduce((a, p) => a + p.l * p.w, 0);
  const stockArea = layout.stock.reduce((a, s) => a + s.l * s.w, 0);
  const eff = round1((100 * partArea) / stockArea);
  add('matches-figures', [
    ...(layout.stock.length !== expect.stock ? [`layout uses ${layout.stock.length} stock, result says ${expect.stock}`] : []),
    ...(expect.efficiency != null && Math.abs(eff - expect.efficiency) > 0.15 ? [`layout efficiency ${eff}% vs result ${expect.efficiency}%`] : []),
  ]);
  return out;
}
