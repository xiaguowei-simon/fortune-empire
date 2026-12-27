import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const ROOT = process.cwd();
const DIST = path.join(ROOT, 'dist');

test('dist/index.html exists and contains Fortune Empire title & root mount', () => {
  const htmlPath = path.join(DIST, 'index.html');
  assert.ok(fs.existsSync(htmlPath), 'dist/index.html should exist after build');
  const html = fs.readFileSync(htmlPath, 'utf8');
  assert.match(html, /财富帝国/);
  assert.match(html, /id="root"/);
  assert.doesNotMatch(html, /src="\/assets\//, 'assets must not point to root /assets/ on GitHub Pages subpath');
  assert.doesNotMatch(html, /Program Files/, 'build base path must not be mangled by MSYS path conversion');
  assert.match(html, /(?:\/fortune-empire\/|\.\/)assets\//, 'built assets must use GitHub Pages subpath or relative path');
});

test('PWA manifest, service worker, and icons exist and are valid', () => {
  const manifestPath = path.join(DIST, 'manifest.webmanifest');
  const swPath = path.join(DIST, 'sw.js');
  assert.ok(fs.existsSync(manifestPath), 'dist/manifest.webmanifest must exist');
  assert.ok(fs.existsSync(swPath), 'dist/sw.js must exist');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.display, 'standalone');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length >= 2);

  for (const icon of manifest.icons) {
    const rel = icon.src.replace(/^\.\//, '');
    const iconFile = path.join(DIST, rel);
    assert.ok(fs.existsSync(iconFile), `icon file missing in dist: ${rel}`);
    assert.ok(fs.statSync(iconFile).size > 100, `icon file appears empty: ${rel}`);
  }
});
