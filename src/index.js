// Physical sheet geometry only. No DOM, printer, filesystem, or implicit rotation.
function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}
function length(value, name, allowZero = false) {
  if (typeof value !== 'number') throw new TypeError(name + ' must be a number (mm)');
  if (!Number.isFinite(value) || (allowZero ? value < 0 : value <= 0)) {
    throw new RangeError(name + ' is outside its allowed range');
  }
  return value;
}
function distances(value, keys, name) {
  if (value === undefined) value = 0;
  if (typeof value === 'number') {
    return Object.fromEntries(keys.map(k => [k, length(value, name, true)]));
  }
  if (!object(value)) throw new TypeError(name + ' must be a number or an object');
  return Object.fromEntries(keys.map(k => [
    k, length(value[k] === undefined ? 0 : value[k], name + '.' + k, true)
  ]));
}
// Ignore only a few ulps at an edge (e.g. 0.1+0.2 versus 0.3).
function fits(end, limit) {
  return end <= limit || (Number.isFinite(end) &&
    end - limit <= 4 * Number.EPSILON * Math.abs(limit));
}
// Neumaier compensated summation prevents drift across long exact-fit rows and columns
// without widening edge tolerances.
function addComp(acc, v) {
  const t = acc.s + v;
  const c = Math.abs(acc.s) >= Math.abs(v) ? (acc.s - t) + v : (v - t) + acc.s;
  return { s: t, c: acc.c + c };
}
const valComp = acc => acc.s + acc.c;

export function pack(rects, page) {
  if (!Array.isArray(rects) || !object(page)) throw new TypeError('expected rects array and page object');
  const width = length(page.width, 'page.width');
  const height = length(page.height, 'page.height');
  const margin = distances(page.margin, ['left','right','top','bottom'], 'margin');
  const gap = distances(page.gap, ['x','y'], 'gap');
  const usableW = width - margin.left - margin.right;
  const usableH = height - margin.top - margin.bottom;
  if (!(usableW > 0 && usableH > 0)) throw new RangeError('margins leave no printable area');

  const placements = [], issues = [];
  let pageCount = 0;
  // x/y are compensated shelf-local offsets measured from the printable area's top-left.
  let x = { s: 0, c: 0 }, y = { s: 0, c: 0 }, shelfHeight = 0;
  for (const [i, r] of rects.entries()) {
    const row = i + 1;
    const flag = (column, field, code) => issues.push({ row, column, field, code });
    if (!object(r)) { flag(1,'rect','INVALID_RECT'); continue; }
    const before = issues.length;
    if (r.id !== undefined && typeof r.id !== 'string') flag(1,'id','INVALID_ID_TYPE');
    for (const [column, field, limit] of [[2,'width',usableW], [3,'height',usableH]]) {
      const v = r[field];
      if (typeof v !== 'number') flag(column,field,'INVALID_DIMENSION_TYPE');
      else if (!Number.isFinite(v) || v <= 0) flag(column,field,'INVALID_DIMENSION');
      else if (!fits(v,limit)) flag(column,field,'OUT_OF_BOUNDS');
    }
    if (before !== issues.length) continue; // Do not advance the shelf for a rejected label.
    if (pageCount === 0) pageCount = 1;
    if (shelfHeight && !fits(valComp(addComp(x, r.width)), usableW)) {
      y = addComp(y, shelfHeight);
      if (gap.y) y = addComp(y, gap.y);
      x = { s: 0, c: 0 };
      shelfHeight = 0;
    }
    if (!fits(valComp(addComp(y, r.height)), usableH)) {
      pageCount++;
      x = { s: 0, c: 0 }; y = { s: 0, c: 0 }; shelfHeight = 0;
    }
    placements.push({row, ...(r.id === undefined ? {} : {id:r.id}),
      page:pageCount, x:valComp(addComp(x, margin.left)), y:valComp(addComp(y, margin.top)), width:r.width, height:r.height});
    x = addComp(x, r.width);
    if (gap.x) x = addComp(x, gap.x);
    shelfHeight = Math.max(shelfHeight,r.height);
  }
  return {placements,pageCount,issues};
}

/** Pure preflight validator for arbitrary placements: detects out-of-bounds and overlaps separately. */
export function inspectLayout(placements, page) {
  if (!Array.isArray(placements) || !object(page)) {
    throw new TypeError('expected placements array and page object');
  }
  const width = length(page.width, 'page.width');
  const height = length(page.height, 'page.height');
  const margin = distances(page.margin, ['left','right','top','bottom'], 'margin');
  const minX = margin.left;
  const minY = margin.top;
  const maxX = width - margin.right;
  const maxY = height - margin.bottom;
  if (!(maxX > minX && maxY > minY)) throw new RangeError('margins leave no printable area');
  const tol = 4 * Number.EPSILON * Math.max(width, height);

  const issues = [];
  const valid = [];
  for (const [i, p] of placements.entries()) {
    const row = (object(p) && Number.isSafeInteger(p.row) && p.row >= 1) ? p.row : i + 1;
    const before = issues.length;
    if (!object(p)) {
      issues.push({ row, field: 'rect', code: 'INVALID_PLACEMENT' });
      continue;
    }
    if (p.id !== undefined && typeof p.id !== 'string') {
      issues.push({ row, field: 'id', code: 'INVALID_ID_TYPE' });
    }
    if (!Number.isSafeInteger(p.page) || p.page < 1) {
      issues.push({ row, field: 'page', code: 'INVALID_PAGE' });
    }
    for (const field of ['x', 'y']) {
      if (typeof p[field] !== 'number' || !Number.isFinite(p[field])) {
        issues.push({ row, field, code: 'INVALID_COORDINATE' });
      }
    }
    for (const field of ['width', 'height']) {
      const v = p[field];
      if (typeof v !== 'number') issues.push({ row, field, code: 'INVALID_DIMENSION_TYPE' });
      else if (!Number.isFinite(v) || v <= 0) issues.push({ row, field, code: 'INVALID_DIMENSION' });
    }
    if (before !== issues.length) continue;

    valid.push({ row, page: p.page, x: p.x, y: p.y, width: p.width, height: p.height });
    if (p.x < minX - tol || p.y < minY - tol || p.x + p.width > maxX + tol || p.y + p.height > maxY + tol) {
      issues.push({ row, page: p.page, field: 'bounds', code: 'OUT_OF_BOUNDS' });
    }
  }

  for (let i = 0; i < valid.length; i++) {
    const a = valid[i];
    for (let j = i + 1; j < valid.length; j++) {
      const b = valid[j];
      if (a.page !== b.page) continue;
      if (a.x + a.width > b.x + tol && b.x + b.width > a.x + tol &&
          a.y + a.height > b.y + tol && b.y + b.height > a.y + tol) {
        issues.push({ row: b.row, otherRow: a.row, page: b.page, field: 'rect', code: 'OVERLAP' });
      }
    }
  }

  return { ok: issues.length === 0, issues };
}
