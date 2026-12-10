// From website/: npm run dev -- --port 4180
// Then: PLAYWRIGHT_MODULE=playwright node scripts/render-assembly-film.mjs
// Requires Chromium, Python (Pillow with WOFF2 support, numpy) and FFmpeg.
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const working = mkdtempSync(join(tmpdir(), 'orla-reel-'));
const script = fileURLToPath(new URL('orla-film-compositor.py', import.meta.url));
const website = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(website, 'public/orla-assembly');
mkdirSync(output, { recursive: true });
let app;
try {
  app = await chromium.launch({executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--no-sandbox']});
  const page = await app.newPage({viewport: {width: 1280, height: 720}, deviceScaleFactor: 1, reducedMotion: 'reduce'});
  await page.goto((process.env.ORLA_FILM_URL || 'http://127.0.0.1:4180') + '/#walkthrough');
  await page.evaluate(() => document.fonts.ready);
  const window = page.locator('.desk-native-window');
  const capture = name => window.screenshot({path: join(working, name + '.png'), animations: 'disabled'});
  await capture('studio');
  await window.getByRole('button', {name: 'Split preview', exact: true}).click();
  await capture('split');
  await window.getByRole('button', {name: 'Split preview', exact: true}).click();
  await window.getByRole('button', {name: 'Widgets', exact: true}).click();
  await capture('widgets');
  const result = spawnSync('python3', [script, working, output, website], {stdio: 'inherit'});
  if (result.status !== 0) throw result.error || new Error('Orla film render failed');
} finally {
  if (app) await app.close();
  rmSync(working, {recursive: true, force: true});
}
