import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { devices, expect, webkit } from '@playwright/test';

const root = fileURLToPath(new URL('../', import.meta.url));
const rollback = 'galley-before-spml-20261211';
const mime = {
  html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript',
  webmanifest: 'application/manifest+json', png: 'image/png', webp: 'image/webp',
};
const storageKey = 'galley-meal-plan-v1';
let release = 'old';
let blockedDownloads = 0;

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url, 'http://localhost').pathname;
  const asset = pathname === '/' ? 'index.html' : pathname.slice(1);
  const extension = asset.split('.').at(-1);
  if (!/^[a-z0-9._-]+$/i.test(asset) || !mime[extension]) {
    response.writeHead(404).end();
    return;
  }
  if (release === 'incomplete' && asset === 'special-meals.mjs') {
    blockedDownloads++;
    response.writeHead(503).end();
    return;
  }
  const fromOldRelease = release === 'old';
  try {
    const content = fromOldRelease
      ? execFileSync('git', ['show', rollback + ':dist/' + asset], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] })
      : await readFile(join(root, 'dist', asset));
    response.writeHead(200, { 'Content-Type': mime[extension], 'Cache-Control': 'no-store' }).end(content);
  } catch {
    response.writeHead(404).end();
  }
});

const tempRoot = resolve(tmpdir());
const profile = await mkdtemp(join(tempRoot, 'galley-upgrade-'));
const device = devices['iPhone 14'];
let context;
try {
  await new Promise(resolveReady => server.listen(0, '127.0.0.1', resolveReady));
  const origin = 'http://127.0.0.1:' + server.address().port + '/';
  context = await webkit.launchPersistentContext(profile, device);
  const installed = context.pages()[0];
  await installed.goto(origin);
  await installed.getByRole('button', { name: '2', exact: true }).click();
  await installed.getByRole('button', { name: 'Continue' }).click();
  await installed.getByRole('textbox', { name: 'Chicken meals' }).fill('26');
  await installed.getByRole('button', { name: 'More special meals for L1' }).click();
  await installed.getByRole('button', { name: 'Calculate Distribution' }).click();
  await installed.getByRole('textbox', { name: 'Rows for L1' }).fill('1–12');
  await expect.poll(() => installed.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    { timeout: 30_000 }).toBe(true);
  await context.close();

  // Reopen the same installed profile with its prior assets and plan.
  context = await webkit.launchPersistentContext(profile, { ...device, offline: true });
  const reopened = context.pages()[0];
  await reopened.goto(origin);
  await expect(reopened.getByRole('textbox', { name: 'Rows for L1' })).toHaveValue('1–12');
  const original = await reopened.evaluate(key => localStorage.getItem(key), storageKey);
  assert.equal(JSON.parse(original).rowRanges, undefined);
  await expect(reopened.getByRole('button', { name: 'Edit SPML for L1' })).toHaveCount(0);

  release = 'incomplete';
  await context.setOffline(false);
  await reopened.evaluate(async () => (await navigator.serviceWorker.ready).update());
  await expect.poll(() => blockedDownloads, { timeout: 30_000 }).toBeGreaterThan(0);
  await expect.poll(() => reopened.evaluate(async () => (await navigator.serviceWorker.ready).installing === null),
    { timeout: 30_000 }).toBe(true);
  await context.setOffline(true);
  await reopened.reload();
  await expect(reopened.getByRole('textbox', { name: 'Rows for L1' })).toHaveValue('1–12');
  assert.equal(await reopened.evaluate(key => localStorage.getItem(key), storageKey), original);

  release = 'current';
  await context.setOffline(false);
  await reopened.evaluate(async () => {
    (await navigator.serviceWorker.ready).update().catch(() => {});
  });
  await expect(reopened.getByRole('button', { name: 'Edit SPML for L1' })).toHaveText('1 SPML', { timeout: 60_000 });
  await expect(reopened.getByRole('textbox', { name: 'Rows for L1' })).toHaveValue('1–12');
  assert.equal(await reopened.evaluate(key => localStorage.getItem(key), storageKey), original);
  await context.setOffline(true);
  await reopened.reload();
  await expect(reopened.getByRole('button', { name: 'Edit SPML for L1' })).toHaveText('1 SPML');
  await expect(reopened.getByRole('textbox', { name: 'Rows for L1' })).toHaveValue('1–12');
  console.log('PASS: prior install worked offline through a failed update, then auto-updated and kept the saved plan.');
} finally {
  await context?.close();
  server.close();
  if (dirname(resolve(profile)) === tempRoot) {
    await rm(profile, { recursive: true, force: true });
  }
}
