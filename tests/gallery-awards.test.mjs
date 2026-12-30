import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readDist, serveDist, launch } from './helpers.mjs';
import { GROUPS, galleryRows } from '../src/lib/gallery.mjs';

// Gallery photos with a contest result (award or salon acceptance), and the award page each one links to.
const AWARDED = {
  'portfolio-32.jpg': ['tpoy-competition-2025', 'campina-2026'],
  'portfolio-42.jpg': ['peninsula-photo-competition-2025'],
  'portfolio-55.jpg': ['global-peace-photo-award-2026'],
  'portfolio-59.jpg': ['tpoy-competition-2025'],
  'portfolio-60.jpg': ['tpoy-competition-2025'],
  'portfolio-62.jpg': ['tpoy-competition-2025', 'npcfk-competition-color-2025'],
  'portfolio-64.jpg': ['npcfk-competition-home-2025', 'global-peace-photo-award-2026'],
  'portfolio-65.jpg': ['tpoy-competition-2025', 'global-peace-photo-award-2026'],
  'portfolio-70.jpg': ['tpoy-competition-2025'],
  'portfolio-72.jpg': ['npcfk-competition-life-in-red-2026', 'global-peace-photo-award-2026', 'crisscross-circuit-2026'],
  'portfolio-73.jpg': ['no-frames-2026', 'san-francisco-cps-2026', 'crisscross-circuit-2026'],
  'portfolio-74.jpg': ['global-peace-photo-award-2026'],
  'portfolio-75.jpg': ['tpoy-competition-2025'],
  'portfolio-76.jpg': ['tpoy-competition-2025'],
  'portfolio-77.jpg': ['npcfk-competition-shelter-2026', 'petange-youth-photo-contest-2026', 'global-peace-photo-award-2026', 'foto-fantasy-circuit-2026', 'campina-2026'],
  'portfolio-78.jpg': ['global-peace-photo-award-2026'],
  'portfolio-79.jpg': ['zhuhai-2026'],
  'portfolio-81.jpg': ['campina-2026'],
  'portfolio-98.jpg': ['sphere-circuit-2026'],
};

/** Every photo figure in the gallery, keyed by file name, gathered from the five group pages. */
function galleryItems() {
  const items = {};
  for (const g of GROUPS) {
    const html = readDist(`/photography/masonry/${g.key}/`);
    for (const [fig] of html.matchAll(/<figure[^>]*class="masonry-item"[^>]*>[\s\S]*?<\/figure>/g)) {
      const file = fig.match(/\/images\/portfolio\/(portfolio-\d+\.jpg)"/)?.[1];
      if (file) items[file] = fig;
    }
  }
  return items;
}

test('gallery: every awarded photo shows its awards, linked to the award pages', () => {
  const items = galleryItems();
  for (const [file, slugs] of Object.entries(AWARDED)) {
    assert.ok(items[file], `${file} is in the gallery`);
    const links = [...items[file].matchAll(/class="award"[^>]*>\s*<a href="\/photography\/awards\/([^"/]+)\/?"/g)].map((m) => m[1]);
    assert.deepEqual(links.sort(), [...slugs].sort(), `${file} award links`);
  }
});

test('gallery: photos without awards show no award line', () => {
  const items = galleryItems();
  for (const [file, fig] of Object.entries(items)) {
    if (!AWARDED[file]) assert.doesNotMatch(fig, /class="award"/, `${file} has no award`);
  }
});

test('gallery: new high-res photos are web-sized (≤ 4000 px, ≤ 5 MB)', () => {
  for (const n of [73, 74, 75, 76, ...Array.from({ length: 47 }, (_, i) => 80 + i)]) {
    const size = fs.statSync(`public/images/portfolio/portfolio-${n}.jpg`).size;
    assert.ok(size <= 5 * 1024 * 1024, `portfolio-${n}.jpg is ${size} bytes`);
  }
});

test('gallery: every photo has a group, a date and a place, and its image and thumbnail exist', () => {
  const rows = galleryRows();
  const keys = GROUPS.map((g) => g.key);
  assert.deepEqual(keys, ['people', 'animals', 'landscapes', 'architecture', 'street']);
  assert.ok(rows.length > 100, `${rows.length} photos in the gallery`);
  assert.equal(new Set(rows.map((r) => r.n)).size, rows.length, 'no photo is listed twice');
  for (const r of rows) {
    assert.ok(keys.includes(r.group), `portfolio-${r.n} has a group (got "${r.group}")`);
    assert.match(r.date, /^(January|February|March|April|May|June|July|August|September|October|November|December) 20\d\d$/, `portfolio-${r.n} has a date`);
    assert.ok(r.location, `portfolio-${r.n} has a place`);
    assert.ok(fs.existsSync(`public/images/portfolio/portfolio-${r.n}.jpg`), `portfolio-${r.n}.jpg exists`);
    assert.ok(fs.existsSync(`public/images/portfolio/thumbs/portfolio-${r.n}.jpg`), `portfolio-${r.n}.jpg has a thumbnail`);
  }
  assert.doesNotMatch(fs.readFileSync('data/photography-masonry.csv', 'utf8'), /Valpairso/);
});

// 0 = has an award (anything but a plain acceptance), 1 = accepted only, 2 = no result yet.
function tiers() {
  const { photos } = JSON.parse(fs.readFileSync('src/data/photo-awards.json', 'utf8'));
  return (n) => {
    const results = (photos[`portfolio-${n}.jpg`] ?? []).map((a) => a.result);
    return results.some((r) => r !== 'Accepted') ? 0 : results.length ? 1 : 2;
  };
}

test('gallery: each group has its own page, as one wall: awards first, then acceptances, then the rest', () => {
  const rows = galleryRows();
  const tier = tiers();
  for (const g of GROUPS) {
    const html = readDist(`/photography/masonry/${g.key}/`);
    assert.match(html, new RegExp(`<h1[^>]*>\\s*${g.label}\\s*</h1>`), `${g.key} page title`);
    const mine = rows.filter((r) => r.group === g.key);
    const expected = [0, 1, 2].flatMap((t) => mine.filter((r) => tier(r.n) === t).map((r) => r.n));
    const shown = [...html.matchAll(/<figure[^>]*class="masonry-item"[^>]*>[\s\S]*?\/images\/portfolio\/portfolio-(\d+)\.jpg"/g)].map((m) => m[1]);
    assert.deepEqual(shown, expected, `${g.key}: order of photos`);
    assert.equal((html.match(/<div[^>]*class="masonry"/g) || []).length, 1, `${g.key}: one wall, not separate blocks`);
    assert.doesNotMatch(html, /<h2[^>]*>\s*(Awards|Acceptances|More photos)\s*<\/h2>/, `${g.key}: no block headings`);
    for (const [img] of html.matchAll(/<img[^>]*\/images\/portfolio\/thumbs\/[^>]*>/g)) {
      assert.match(img, /\bwidth="\d+"/, `${g.key}: thumbnails carry their width`);
      assert.match(img, /\bheight="\d+"/, `${g.key}: thumbnails carry their height`);
    }
    for (const other of GROUPS) {
      const link = html.match(new RegExp(`<a href="/photography/masonry/${other.key}/"[^>]*>`));
      assert.ok(link, `${g.key} page links to ${other.key}`);
      assert.equal(/aria-current="page"/.test(link[0]), other.key === g.key, `${g.key} page marks only itself current (${other.key})`);
    }
  }
});

test('gallery: on screen the first photos run across the top row, not down the first column', async (t) => {
  const srv = await serveDist();
  const browser = await launch();
  t.after(async () => { await browser.close(); await srv.close(); });
  for (const [width, cols] of [[1440, 4], [1000, 3], [700, 2]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    await page.goto(srv.url + '/photography/masonry/people/', { waitUntil: 'load' });
    const order = [...readDist('/photography/masonry/people/').matchAll(/class="masonry-item"[^>]*>[\s\S]*?\/images\/portfolio\/(portfolio-\d+\.jpg)"/g)].map((m) => m[1]);
    const placed = await page.evaluate(() => [...document.querySelectorAll('.masonry-item')].map((f) => {
      const r = f.getBoundingClientRect();
      return { file: f.querySelector('a').getAttribute('href').split('/').pop(), x: Math.round(r.left), y: Math.round(r.top + scrollY) };
    }));
    assert.equal(placed.length, order.length, `${width}px: every photo is still on the page`);
    const top = Math.min(...placed.map((p) => p.y));
    const topRow = placed.filter((p) => p.y - top < 4).sort((a, b) => a.x - b.x).map((p) => p.file);
    assert.deepEqual(topRow, order.slice(0, cols), `${width}px: top row, left to right`);
    await page.close();
  }
});

test('gallery: the wall keeps as many columns as the window allows on every group page, and follows a resize', async (t) => {
  const srv = await serveDist();
  const browser = await launch();
  t.after(async () => { await browser.close(); await srv.close(); });
  const columns = (page) => page.evaluate(() => {
    const cols = [...document.querySelectorAll('.masonry .col')];
    return { count: cols.length, empty: cols.filter((c) => c.children.length === 0).length, heights: cols.map((c) => c.offsetHeight) };
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  for (const g of GROUPS) {
    await page.goto(`${srv.url}/photography/masonry/${g.key}/`, { waitUntil: 'load' });
    const c = await columns(page);
    assert.equal(c.count, 4, `${g.key}: four columns at 1440px`);
    assert.equal(c.empty, 0, `${g.key}: no empty column`);
    assert.ok(Math.max(...c.heights) / Math.min(...c.heights) < 1.6, `${g.key}: columns are roughly even (${c.heights})`);
  }
  for (const [width, want] of [[700, 2], [400, 1], [1000, 3], [1440, 4]]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForFunction((n) => document.querySelectorAll('.masonry .col').length === n, want);
    assert.equal((await columns(page)).empty, 0, `${width}px: no empty column`);
  }
});

test('gallery: the landing page shows one card per group, with a cover photo and a count, and no photo wall', () => {
  const html = readDist('/photography/masonry/');
  const rows = galleryRows();
  const cards = [...html.matchAll(/<figure[^>]*class="group-card"[^>]*>[\s\S]*?<\/figure>/g)].map((m) => m[0]);
  assert.equal(cards.length, GROUPS.length);
  GROUPS.forEach((g, i) => {
    assert.match(cards[i], new RegExp(`<a href="/photography/masonry/${g.key}/"`), `card ${i + 1} links to ${g.key}`);
    assert.match(cards[i], /<img[^>]*src="\/images\/portfolio\/thumbs\/portfolio-\d+\.jpg"/, `${g.key} card has a cover photo`);
    assert.ok(cards[i].includes(g.label), `${g.key} card names the group`);
    assert.match(cards[i], new RegExp(`\\b${rows.filter((r) => r.group === g.key).length} photos\\b`), `${g.key} card shows its count`);
  });
  assert.doesNotMatch(html, /class="masonry-item"/);
  assert.doesNotMatch(html, /Gallery of photos/, 'no filler intro line');
});

test('gallery: photos entered in FIAP/PSA salons show their salon title, which wins over any other name', () => {
  const title = Object.fromEntries(galleryRows().map((r) => [r.n, r.title]));
  assert.equal(title['73'], 'Colony Panorama');
  assert.equal(title['72'], 'Woman in Red', 'not "Day of the Dead"');
  assert.equal(title['79'], 'Trotting to the Pyramids');
  assert.equal(title['32'], 'The Sphinx and the Pyramid');
  assert.equal(title['42'], 'Cinderello');
  assert.equal(title['64'], 'Nubian Beat');
  const strip = Object.fromEntries(JSON.parse(fs.readFileSync('src/data/exhibit.json', 'utf8')).items.map((i) => [i.image.split('/').pop(), i.title]));
  assert.equal(strip['portfolio-72.jpg'], 'Woman in Red', 'homepage strip');
  assert.equal(strip['portfolio-64.jpg'], 'Nubian Beat', 'homepage strip');
  assert.equal(strip['portfolio-77.jpg'], 'Two Penguins', 'homepage strip');
  assert.match(readDist('/photography/masonry/animals/'), /<strong[^>]*class="title"[^>]*>Colony Panorama<\/strong>/);
});

test('gallery: Paine Overlook (81), accepted at Campina, is in the gallery', () => {
  const r = galleryRows().find((x) => x.n === '81');
  assert.ok(r, 'portfolio-81.jpg is in the gallery');
  assert.equal(r.group, 'landscapes');
  assert.equal(r.title, 'Paine Overlook');
});

test('gallery: the Morocco photos (127–161) are in, dated December 2026 and web-sized (≤ 5 MB)', () => {
  const rows = galleryRows();
  for (let n = 127; n <= 161; n++) {
    const r = rows.find((x) => x.n === String(n));
    assert.ok(r, `portfolio-${n}.jpg is in the gallery`);
    assert.equal(r.date, 'December 2026');
    assert.ok(fs.statSync(`public/images/portfolio/portfolio-${n}.jpg`).size <= 5 * 1024 * 1024, `portfolio-${n}.jpg is at most 5 MB`);
    assert.match(r.location, /Morocco$/);
  }
});

test('gallery: every series photo is in the gallery list, which is where series pages get their captions', () => {
  const inGallery = new Set(galleryRows().map((r) => r.n));
  for (const s of JSON.parse(fs.readFileSync('src/data/series.json', 'utf8'))) {
    for (const n of s.photos) assert.ok(inGallery.has(String(n)), `${s.slug}: photo ${n}`);
  }
});

test('gallery: every full-size portfolio image is web-sized (long edge ≤ 4000 px)', async () => {
  const { default: sharp } = await import('sharp');
  const dir = 'public/images/portfolio/';
  for (const f of fs.readdirSync(dir).filter((f) => /^portfolio-\d+\.jpg$/.test(f))) {
    const { width, height } = await sharp(dir + f).metadata();
    assert.ok(Math.max(width, height) <= 4000, `${f} is ${width}x${height}`);
  }
});
