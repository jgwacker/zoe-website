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

/** The blocks on a group page, in order: photos with an award, photos with only acceptances, the rest. */
export const BLOCKS = [
  { key: 'awards', label: 'Awards' },
  { key: 'acceptances', label: 'Acceptances' },
  { key: 'more', label: 'More photos' },
];

/**
 * The gallery's groups with their photos. Each photo carries its contest results (`awards`, awards before
 * acceptances) and a `tier`: 0 = has an award (any result but "Accepted"), 1 = accepted only, 2 = no result.
 * Photos are ordered by tier, then by their order in the CSV. `blocks` holds the non-empty tiers.
 */
export function galleryGroups(file = 'data/photography-masonry.csv', awardsFile = 'src/data/photo-awards.json') {
  const data = JSON.parse(fs.readFileSync(awardsFile, 'utf8'));
  const accepted = (a) => (a.result === 'Accepted' ? 1 : 0);
  const rows = galleryRows(file).map((r) => {
    const awards = (data.photos[`portfolio-${r.n}.jpg`] ?? [])
      .map((a) => ({ ...a, ...data.contests[a.in] }))
      .sort((a, b) => accepted(a) - accepted(b));
    const tier = awards.some((a) => !accepted(a)) ? 0 : awards.length ? 1 : 2;
    return { ...r, awards, tier };
  });
  return GROUPS
    .map((g) => {
      const photos = rows.filter((r) => r.group === g.key).sort((a, b) => a.tier - b.tier);
      const blocks = BLOCKS.map((b, i) => ({ ...b, photos: photos.filter((p) => p.tier === i) })).filter((b) => b.photos.length > 0);
      return { ...g, href: `/photography/masonry/${g.key}/`, photos, blocks };
    })
    .filter((g) => g.photos.length > 0);
}
