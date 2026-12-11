import { mkdir, writeFile } from 'node:fs/promises';
import { test, expect } from '@playwright/test';
import jsQR from 'jsqr';
import { PNG } from 'pngjs';

const screenshots = process.env.GALLEY_SCREENSHOTS;

async function screenshot(page, project, file) {
  if (project !== 'iPhone' || !screenshots) return;
  await mkdir(screenshots, { recursive: true });
  const dialogOpen = await page.getByRole('dialog').isVisible();
  await page.evaluate(() => document.activeElement?.blur());
  await page.screenshot({
    path: screenshots + '/' + file + '.png',
    fullPage: !dialogOpen,
    animations: 'disabled',
  });
}

async function noHorizontalOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

test('the first mobile opening and Handover fill the visible viewport', async ({ page }, info) => {
  test.skip(!info.project.name.startsWith('iPhone'), 'iPhone viewport regression');
  const standalone = info.project.name === 'iPhone';
  await page.goto(standalone ? './' : './?open=start');
  await expect(page.getByRole('heading', { name: 'Galley Meals' })).toBeVisible({ timeout: 45_000 });
  await expect(page.getByRole('textbox', { name: 'Number of carts' })).toHaveValue('');
  if (standalone) {
    await page.addStyleTag({ content: ':root { --safe-top: 47px; --safe-bottom: 34px; }' });
  }
  const geometry = (selector = '.start-panel') => page.evaluate(selector => {
    const height = window.visualViewport?.height ?? innerHeight;
    const panel = document.querySelector(selector);
    const reset = panel.querySelector('.outline').getBoundingClientRect();
    return { panelOffset: Math.abs(panel.getBoundingClientRect().bottom - height), reset: reset.bottom, height };
  }, selector);
  await expect.poll(async () => (await geometry()).panelOffset).toBeLessThan(2);
  const start = await geometry();
  expect(start.reset).toBeLessThanOrEqual(start.height - (standalone ? 34 : 0));
  if (!standalone) {
    await page.setViewportSize({ width: 390, height: 710 });
    await expect.poll(async () => (await geometry()).panelOffset).toBeLessThan(2);
  }
  await page.getByRole('button', { name: 'Handover Form', exact: true }).click();
  await expect.poll(async () => (await geometry('.handover-panel')).panelOffset).toBeLessThan(2);
  const handover = await geometry('.handover-panel');
  expect(handover.reset).toBeLessThanOrEqual(handover.height - (standalone ? 34 : 0));
});

test('Handover counts, leave choices, reset and offline storage stay independent', async ({ page, context }, info) => {
  if (info.project.name.startsWith('iPhone')) test.setTimeout(240_000);
  await page.goto('./?open=start');
  await expect(page.getByRole('button', { name: 'Meal Count', exact: true })).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
  await page.getByRole('button', { name: '4', exact: true }).click();
  const open = () => page.getByRole('button', { name: 'Handover Form', exact: true }).click();
  const mealTab = () => page.getByRole('button', { name: 'Meal Count', exact: true }).click();
  const count = name => page.getByRole('textbox', { name: name + ' total' });
  const plus = name => page.getByRole('button', { name: 'More ' + name });
  const dialog = page.getByRole('dialog');
  const save = () => page.getByRole('button', { name: 'Save Handover', exact: true }).click();
  await open();
  await expect(page.getByRole('heading', { name: 'Handover Form', exact: true })).toBeVisible();
  await expect(page.getByText('Hello, Galley Operator', { exact: false })).toHaveCount(0);
  await expect(page.getByText('Total Beverages', { exact: true })).toHaveCount(0);
  await noHorizontalOverflow(page);
  const names = ['Still Water', 'Soft Drinks', 'Orange Juice', 'Apple Juice', 'Mango Juice', 'Tomato Juice', 'Cranberry Juice'];
  for (const name of names) {
    await expect(count(name)).toHaveValue('0');
    await plus(name).click();
    await expect(count(name)).toHaveValue('1');
  }
  await count('Still Water').fill('12');
  await count('Soft Drinks').fill('-7');
  await expect(count('Soft Drinks')).toHaveValue('0');
  await page.getByRole('button', { name: 'Fewer Soft Drinks' }).click();
  await expect(count('Soft Drinks')).toHaveValue('0');
  await page.getByRole('button', { name: 'Back', exact: false }).click();
  await expect(dialog.getByRole('heading', { name: 'Save changes before leaving?' })).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(count('Still Water')).toHaveValue('12');
  await mealTab();
  await dialog.getByRole('button', { name: 'Save & Go Back' }).click();
  await expect(page.getByRole('textbox', { name: 'Number of carts' })).toHaveValue('4');
  await open();
  await expect(count('Still Water')).toHaveValue('12');
  await expect(count('Apple Juice')).toHaveValue('1');
  await plus('Mango Juice').click();
  await save();
  await expect(page.getByRole('status')).toHaveText('Handover saved.');

  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    { timeout: 75_000 }).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Number of carts' })).toHaveValue('4');
  await open();
  await expect(count('Still Water')).toHaveValue('12');
  await expect(count('Mango Juice')).toHaveValue('2');
  await expect.poll(() => page.evaluate(async () => Boolean(await caches.match(new URL('./beverages.webp', location.href).href))))
    .toBe(true);
  await screenshot(page, info.project.name, '08-handover');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await dialog.getByRole('button', { name: 'No', exact: true }).click();
  await expect(count('Still Water')).toHaveValue('12');
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await dialog.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(count('Still Water')).toHaveValue('0');
  await plus('Tomato Juice').click();
  await save();
  await plus('Tomato Juice').click();
  await mealTab();
  await dialog.getByRole('button', { name: 'Discard & Go Back' }).click();
  await expect(page.getByRole('textbox', { name: 'Number of carts' })).toHaveValue('4');
  await open();
  await expect(count('Tomato Juice')).toHaveValue('0');
  await count('Cranberry Juice').fill('15');
  await save();
  await mealTab();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await dialog.getByRole('button', { name: 'Yes', exact: true }).click();
  await open();
  await expect(count('Cranberry Juice')).toHaveValue('15');
});

test('full service plan, share, persistence and offline use', async ({ page, context, baseURL }, info) => {
  const project = info.project.name;
  if (project === 'iPhone' && screenshots) test.setTimeout(240_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      configurable: true, value: async payload => { window.sharedUrl = payload.url; },
    });
  });
  await page.goto('./');
  if (project === 'iPhone') {
    await page.addStyleTag({ content: ':root { --safe-top: 47px; --safe-bottom: 34px; }' });
  }
  await expect(page).toHaveTitle('Galley Meals');
  await expect(page.getByText('From Russia with love', { exact: false })).toBeVisible({ timeout: 25_000 });
  await expect(page.getByText('Ready for offline use', { exact: true })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    { timeout: 75_000 }).toBe(true);
  const install = await page.evaluate(async () => {
    const manifest = document.querySelector('link[rel="manifest"]');
    const response = await fetch(manifest.href);
    return {
      display: (await response.json()).display,
      standalone: document.querySelector('meta[name="apple-mobile-web-app-capable"]').content,
      icon: document.querySelector('link[rel="apple-touch-icon"]').getAttribute('href'),
    };
  });
  expect(install).toEqual({ display: 'standalone', standalone: 'yes', icon: './icon-192.png' });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'How many carts do you have?' })).toBeVisible();
  await page.getByRole('button', { name: '4', exact: true }).click();
  await page.getByRole('button', { name: 'More carts' }).click();
  await expect(page.getByRole('textbox', { name: 'Number of carts' })).toHaveValue('5');
  await page.getByRole('button', { name: 'Fewer carts' }).click();
  await noHorizontalOverflow(page);
  if (project.startsWith('iPhone')) {
    const reset = await page.getByRole('button', { name: 'Reset', exact: true }).boundingBox();
    const panel = await page.locator('.start-panel').boundingBox();
    expect(reset.y + reset.height).toBeLessThanOrEqual(page.viewportSize().height - (project === 'iPhone' ? 34 : 0));
    expect(Math.abs(panel.y + panel.height - page.viewportSize().height)).toBeLessThan(2);
  }
  await screenshot(page, project, '01-start');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('heading', { name: 'Total Regular Meals' })).toBeVisible();
  await page.getByRole('button', { name: 'Carts: 4' }).click();
  await page.getByRole('textbox', { name: 'Number of carts' }).fill('5');
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'By Hand', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Carts: 5' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '4', exact: true }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('button', { name: 'By Hand', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Next option for Beef' }).click();
  await expect(page.getByRole('textbox', { name: 'Fish meals' })).toBeVisible();
  await page.getByRole('button', { name: 'Previous option for Fish' }).click();
  await page.getByRole('button', { name: 'Next option for Vegetarian' }).click();
  await expect(page.getByRole('textbox', { name: 'Sweet Option meals' })).toBeVisible();
  await page.getByRole('button', { name: 'Previous option for Sweet Option' }).click();
  await page.getByRole('textbox', { name: 'Chicken meals' }).fill('25');
  await page.getByRole('textbox', { name: 'Beef meals' }).fill('50');
  await page.getByRole('textbox', { name: 'Vegetarian meals' }).fill('50');
  for (const name of ['L2', 'R2']) {
    await page.getByRole('textbox', { name: 'Tray capacity for ' + name }).fill('25');
    await page.getByRole('button', { name: 'More special meals for ' + name }).click();
  }
  await page.getByRole('button', { name: 'More special meals for L1' }).click();
  await page.getByRole('button', { name: 'More special meals for L1' }).click();
  await page.getByRole('button', { name: 'More special meals for L1' }).click();
  await page.getByRole('button', { name: 'Fewer special meals for L1' }).click();
  await page.getByRole('button', { name: 'L1', exact: true }).click();
  await screenshot(page, project, '04-rename');
  await page.getByRole('textbox', { name: 'Other name' }).fill('Forward Left');
  await page.getByRole('dialog').getByRole('button', { name: 'SET', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Forward Left', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Forward Left', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'L1', exact: true }).click();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await screenshot(page, project, '05-reset');
  await page.getByRole('button', { name: 'No', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Beef meals' })).toHaveValue('50');
  await noHorizontalOverflow(page);
  if (project === 'iPhone' && screenshots) {
    await page.getByRole('button', { name: 'Carts: 4' }).click();
    await page.getByRole('textbox', { name: 'Number of carts' }).fill('5');
    await page.getByRole('button', { name: 'Done' }).click();
    await screenshot(page, project, '02-distribution');
    await page.getByRole('button', { name: 'Carts: 5' }).click();
    await page.getByRole('dialog').getByRole('button', { name: '4', exact: true }).click();
    await page.getByRole('button', { name: 'Done' }).click();
  }
  await page.getByRole('button', { name: 'Calculate Distribution' }).click();
  await expect(page.getByRole('heading', { name: 'Service Plan' })).toBeVisible();
  await expect(page.locator('.cart-grid')).toHaveCSS('background-repeat', 'repeat-y');
  await expect(page.locator('.cart-grid')).toHaveCSS('background-size', '2px 13px');
  await expect(page.locator('.plan-divider .cabin-plane')).toBeVisible();
  await expect(page.locator('.plan-card').first().locator('.cart-meals strong')).toHaveText(['8', '15', '15']);
  await expect(page.getByText('Free tray spaces')).toBeVisible();
  await expect(page.getByText('All meals').locator('..')).toContainText('129');
  await page.getByRole('textbox', { name: 'Rows for L1' }).fill('1–12');
  await noHorizontalOverflow(page);
  await screenshot(page, project, '03-service-plan');
  await page.getByRole('button', { name: 'Share to others' }).click();
  const qrImage = await page.locator('.qr-image').screenshot();
  const pixels = PNG.sync.read(qrImage);
  const decoded = jsQR(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height);
  expect(decoded?.data).toBe(new URL('?open=start', baseURL).href);
  if (project === 'iPhone' && screenshots) await writeFile(screenshots + '/qr.png', qrImage);
  await screenshot(page, project, '06-share');
  await page.getByRole('button', { name: 'Copy Link' }).click();
  await expect(page.getByRole('dialog').getByRole('status')).toBeVisible();
  await page.getByRole('button', { name: 'Share Link' }).click();
  expect(await page.evaluate(() => window.sharedUrl)).toBe(decoded.data);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
    if (navigator.serviceWorker.controller) return;
    await new Promise(resolve => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
  });
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Rows for L1' })).toHaveValue('1–12');
  await page.goto(decoded.data);
  await expect(page.getByRole('heading', { name: 'How many carts do you have?' })).toBeVisible();
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByRole('textbox', { name: 'Chicken meals' })).toHaveValue('25');
  await page.getByRole('button', { name: 'Calculate Distribution' }).click();
  await page.getByRole('button', { name: 'Back' }).click();
  await page.getByRole('textbox', { name: 'Tray capacity for L1' }).fill('1');
  await page.getByRole('button', { name: 'Calculate Distribution' }).click();
  await expect(page.getByRole('alert')).toContainText('special meals exceed tray capacity');
  await page.getByRole('textbox', { name: 'Tray capacity for L1' }).fill('40');
  await page.getByRole('textbox', { name: 'Chicken meals' }).fill('200');
  await page.getByRole('button', { name: 'Calculate Distribution' }).click();
  await expect(page.getByText('Unallocated Chicken')).toBeVisible();
  await page.getByRole('button', { name: 'Reset and Start Again' }).click();
  await page.getByRole('button', { name: 'Yes', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Number of carts' })).toHaveValue('');
  expect(errors).toEqual([]);
});

test('a missing offline resource is repaired when the connection returns', async ({ page, context }) => {
  await page.goto('./');
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    { timeout: 75_000 }).toBe(true);
  await context.setOffline(true);
  await page.evaluate(async () => {
    const asset = new URL('./icon-512.png', location.href);
    const cacheName = (await caches.keys()).find(name => name.startsWith('galley-meals:'));
    await (await caches.open(cacheName)).delete(asset.href);
    navigator.serviceWorker.controller.postMessage({ type: 'check-offline' });
  });
  await expect(page.getByText('Ready for offline use', { exact: true })).toHaveCount(0);
  await context.setOffline(false);
  await page.evaluate(() => navigator.serviceWorker.controller.postMessage({ type: 'check-offline' }));
  await expect.poll(() => page.evaluate(async () =>
    Boolean(await caches.match(new URL('./icon-512.png', location.href).href))),
  { timeout: 15_000 }).toBe(true);
});

test('shared row ranges and optional SPML details survive offline edits', async ({ page, context }, info) => {
  if (info.project.name.startsWith('iPhone')) test.setTimeout(240_000);
  await page.goto('./');
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)),
    { timeout: 75_000 }).toBe(true);
  await page.getByRole('textbox', { name: 'Number of carts' }).fill('3');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('textbox', { name: 'Rows from L1 and R1' }).fill('25');
  await page.getByRole('textbox', { name: 'Rows to L1 and R1' }).fill('37');
  await page.getByRole('textbox', { name: 'Rows from By Hand' }).fill('28');
  await page.getByRole('textbox', { name: 'Rows to By Hand' }).fill('last');
  const panel = await page.locator('.cart-panel').boundingBox();
  for (const range of await page.locator('.row-range-inputs').all()) {
    const box = await range.boundingBox();
    expect(Math.abs(box.x + box.width / 2 - panel.x - panel.width / 2)).toBeLessThan(1);
  }
  await page.getByRole('textbox', { name: 'Chicken meals' }).fill('120');
  for (let i = 0; i < 7; i++) await page.getByRole('button', { name: 'More special meals for L1' }).click();
  await page.getByRole('button', { name: 'Specify SPML for L1' }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet.getByRole('heading', { name: 'Special Meals — L1' })).toBeVisible();
  await expect.poll(async () => {
    const box = await sheet.boundingBox();
    return Math.abs(box.y + box.height / 2 - page.viewportSize().height / 2);
  }).toBeLessThan(6);
  await expect(sheet.getByRole('button', { name: /^More [A-Z]+$/ })).toHaveCount(17);
  const search = sheet.getByRole('searchbox', { name: 'Search meal code' });
  await search.fill('vgml');
  await expect(sheet.getByRole('button', { name: /^More [A-Z]+$/ })).toHaveCount(1);
  await sheet.getByRole('button', { name: 'More VGML' }).click();
  await sheet.getByRole('button', { name: 'More VGML' }).click();
  await search.fill('AVML');
  await sheet.getByRole('button', { name: 'More AVML' }).click();
  await expect(sheet.getByRole('textbox', { name: 'Custom SPML code' })).toHaveCount(0);
  await search.fill('CHML');
  await sheet.getByRole('button', { name: 'More CHML' }).click();
  await sheet.getByRole('textbox', { name: 'Additional notes' }).fill('Serve first');
  await expect(sheet.getByText('4/7 specified')).toBeVisible();
  await expect(sheet.getByLabel('Unspecified SPML')).toHaveText('3');
  await search.clear();
  await sheet.getByRole('checkbox', { name: 'Show selected only' }).check();
  await expect(sheet.getByRole('button', { name: /^More [A-Z]+$/ })).toHaveCount(3);
  await expect(sheet.getByLabel('Unspecified SPML')).toHaveText('3');
  await screenshot(page, info.project.name, '07-spml');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('button', { name: 'Specify SPML for L1' })).toContainText('4/7');
  await noHorizontalOverflow(page);
  await page.getByRole('button', { name: 'Calculate Distribution' }).click();
  await expect(page.getByRole('textbox', { name: 'Rows for L1' })).toHaveValue('25–37');
  await expect(page.getByRole('textbox', { name: 'Rows for R1' })).toHaveValue('25–37');
  await expect(page.getByRole('textbox', { name: 'Rows for By Hand' })).toHaveValue('28–last');
  const left = page.locator('.plan-card').first();
  await expect(left.getByText('2 × VGML')).toBeVisible();
  await expect(left.getByText('3 Unspecified')).toBeVisible();
  await expect(left.getByText('Serve first')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Special Meals Summary' })).toBeVisible();
  await expect(page.getByText('Special meals (SPML)', { exact: true }).locator('..')).toContainText('7');
  await context.setOffline(true);
  await page.reload();
  await expect(left.getByText('Serve first')).toBeVisible({ timeout: 15000 });
  await expect(page.getByRole('textbox', { name: 'Rows for By Hand' })).toHaveValue('28–last');
  await left.getByRole('button', { name: 'Edit SPML for L1' }).click();
  const minus = sheet.getByRole('button', { name: 'Decrease total SPML' });
  await minus.click();
  await minus.click();
  await minus.click();
  await minus.click();
  await expect(sheet.getByRole('alert')).toContainText('Reduce the specified quantities');
  await sheet.getByRole('button', { name: 'More VGML' }).click();
  await expect(sheet.getByRole('alert')).toContainText('Increase total SPML to 5');
  await sheet.getByRole('button', { name: 'Increase total', exact: true }).click();
  await expect(sheet.getByText('5/5 specified')).toBeVisible();
  await expect(sheet.getByLabel('Unspecified SPML')).toHaveText('0');
  await sheet.getByRole('button', { name: 'Save' }).click();
  await expect(left.getByText('3 × VGML')).toBeVisible();
  await expect(left.getByRole('button', { name: 'Edit SPML for L1' })).toHaveText('5 SPML');
  await expect(page.getByText('Unallocated Chicken').locator('..')).toContainText('5');
  await page.getByRole('button', { name: 'Reset and Start Again' }).click();
  await page.getByRole('button', { name: 'Yes' }).click();
  await expect(page.getByRole('textbox', { name: 'Number of carts' })).toHaveValue('');
  expect(await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('galley-meal-plan-v1'));
    return [saved.carts, saved.hand, saved.rowRanges];
  })).toEqual([[], null, {}]);
});
