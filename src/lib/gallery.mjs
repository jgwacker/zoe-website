import fs from 'node:fs';

/** The gallery's groups, in the order they appear on the page. `key` is the value in the CSV's `group` column. */
export const GROUPS = [
  { key: 'people', label: 'People' },
  { key: 'animals', label: 'Animals' },
  { key: 'landscapes', label: 'Landscapes' },
  { key: 'architecture', label: 'Architecture and details' },
  { key: 'street', label: 'Street and daily life' },
];

/** Minimal CSV parser: quoted fields may hold commas, newlines and "" for a quote. */
function parseCSV(src) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (q) { if (ch === '"' && src[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (ch !== '\r') cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

/** Gallery CSV rows in file order: { n, filename, title, description, date, location, group }. `n` is the portfolio number. */
export function galleryRows(file = 'data/photography-masonry.csv') {
  const out = [];
  for (const cells of parseCSV(fs.readFileSync(file, 'utf8')).slice(1)) {
    const [filename, title, description, date, location, group] = cells.map((c) => (c ?? '').trim());
    const n = filename?.match(/portfolio-(\d+)\.jpg/)?.[1];
    if (n) out.push({ n, filename, title, description, date, location, group });
  }
  return out;
}

/** Gallery CSV rows keyed by portfolio number: { title, description, date, location }. */
export function galleryInfo(file = 'data/photography-masonry.csv') {
  const out = {};
  for (const { n, title, description, date, location } of galleryRows(file)) out[n] = { title, description, date, location };
  return out;
}
