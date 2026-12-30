import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readDist } from './helpers.mjs';
import { GROUPS, galleryRows } from '../src/lib/gallery.mjs';

// Gallery photos that placed in contests, and the award page each one links to.
const AWARDED = {
  'portfolio-32.jpg': ['tpoy-competition-2025'],
  'portfolio-42.jpg': ['peninsula-photo-competition-2025'],
  'portfolio-55.jpg': ['global-peace-photo-award-2026'],
  'portfolio-59.jpg': ['tpoy-competition-2025'],
  'portfolio-60.jpg': ['tpoy-competition-2025'],
  'portfolio-62.jpg': ['tpoy-competition-2025', 'npcfk-competition-color-2025'],
  'portfolio-64.jpg': ['npcfk-competition-home-2025', 'global-peace-photo-award-2026'],
  'portfolio-65.jpg': ['tpoy-competition-2025', 'global-peace-photo-award-2026'],
  'portfolio-70.jpg': ['tpoy-competition-2025'],
  'portfolio-72.jpg': ['npcfk-competition-life-in-red-2026', 'global-peace-photo-award-2026'],
  'portfolio-73.jpg': ['no-frames-2026'],
  'portfolio-74.jpg': ['global-peace-photo-award-2026'],
  'portfolio-75.jpg': ['tpoy-competition-2025'],
  'portfolio-76.jpg': ['tpoy-competition-2025'],
  'portfolio-77.jpg': ['npcfk-competition-shelter-2026', 'petange-youth-photo-contest-2026', 'global-peace-photo-award-2026'],
  'portfolio-78.jpg': ['global-peace-photo-award-2026'],
  'portfolio-98.jpg': ['sphere-circuit-2026'],
};

function galleryItems() {
  const html = readDist('/photography/masonry/');
  const items = {};
  for (const [fig] of html.matchAll(/<figure[^>]*class="masonry-item"[^>]*>[\s\S]*?<\/figure>/g)) {
    const file = fig.match(/\/images\/portfolio\/(portfolio-\d+\.jpg)"/)?.[1];
    if (file) items[file] = fig;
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

test('gallery: photos sit under their group heading, in the order of the list, with a jump link to each group', () => {
  const html = readDist('/photography/masonry/');
  const rows = galleryRows();
  const sections = [...html.matchAll(/<section[^>]*class="group"[^>]*id="([^"]+)"[^>]*>([\s\S]*?)<\/section>/g)];
  assert.deepEqual(sections.map((m) => m[1]), GROUPS.map((g) => g.key), 'five group sections, in order');
  for (const [, key, body] of sections) {
    const g = GROUPS.find((x) => x.key === key);
    assert.match(body, new RegExp(`<h2[^>]*>\\s*${g.label}\\s*</h2>`), `${key} has its heading`);
    const shown = [...body.matchAll(/<figure[^>]*class="masonry-item"[^>]*>[\s\S]*?\/images\/portfolio\/portfolio-(\d+)\.jpg"/g)].map((m) => m[1]);
    assert.deepEqual(shown, rows.filter((r) => r.group === key).map((r) => r.n), `${key} photos`);
    assert.match(html, new RegExp(`<a href="#${key}"[^>]*>`), `jump link to ${key}`);
  }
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
