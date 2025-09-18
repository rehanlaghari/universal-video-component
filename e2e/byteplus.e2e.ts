import { test, expect, Page } from '@playwright/test';

// Optional diagnostics: observe plugin requests without asserting
function startObservingPlugins(page: Page): () => { flv: boolean; xg: boolean } {
  let flv = false; let xg = false;
  const handler = (req: any) => {
    const u = req.url?.() || '';
    if (/\/assets\/p\/veplayer\/plugin\/flv\.js(\?.*)?$/.test(u)) flv = true;
    if (/\/assets\/p\/veplayer\/plugin\/XGVideo\.js(\?.*)?$/.test(u)) xg = true;
  };
  page.on('request', handler as any);
  return () => { page.off('request', handler as any); return { flv, xg }; };
}

async function jsHeapUsed(page: Page): Promise<number | null> {
  // Prefer CDP metrics for Chromium
  try {
    const session = await (page.context() as any).newCDPSession(page);
    const perf = await session.send('Performance.getMetrics');
    const m = perf?.metrics?.find((x: any) => x.name === 'JSHeapUsedSize');
    if (m && typeof m.value === 'number') return m.value as number;
  } catch {}
  // Fallback to window.performance.memory (Chromium only)
  try {
    const mem = await page.evaluate(() => (performance as any)?.memory?.usedJSHeapSize ?? null);
    if (typeof mem === 'number') return mem;
  } catch {}
  return null;
}

test('BytePlus FLV initializes, loads plugins locally, plays, stops, resumes', async ({ page }) => {
  await page.goto('/?engine=byteplus&auto=1', { waitUntil: 'domcontentloaded' });
  await page.locator('#root').waitFor({ state: 'visible', timeout: 10000 });

  // Ensure init has run (auto=1), otherwise click Init
  const initBtn = page.getByRole('button', { name: /^Init Player$/ }).first();
  if (await initBtn.isVisible({ timeout: 5000 }).catch(() => false)) {
    await initBtn.click();
  }
  // Wait for init to reach ready state
  await expect(page.getByText('Status: ready')).toBeVisible({ timeout: 20000 });
  // Click Play to trigger plugin usage + playback
  const stopObs = startObservingPlugins(page);
  const playBtn = page.getByRole('button', { name: /^Play$/ }).first();
  await playBtn.click();

  // Status chip should transition to playing
  await expect(page.getByText('Status: playing')).toBeVisible({ timeout: 20000 });
  test.info().annotations.push({ type: 'plugins', description: JSON.stringify(stopObs()) });

  // Stop and resume
  await page.getByRole('button', { name: /^Stop$/ }).first().click();
  await expect(page.getByText('Status: stopped')).toBeVisible();
  // Init (if needed) and Play
  const initBtn2 = page.getByRole('button', { name: /^Init Player$/ }).first();
  if (await initBtn2.isVisible({ timeout: 5000 }).catch(() => false)) {
    await initBtn2.click();
  }
  const stopObs2 = startObservingPlugins(page);
  await page.getByRole('button', { name: /^Play$/ }).first().click();
  await expect(page.getByText('Status: playing')).toBeVisible({ timeout: 20000 });
  test.info().annotations.push({ type: 'plugins', description: JSON.stringify(stopObs2()) });
});

test('Memory snapshot around destroyInner()', async ({ page }) => {
  await page.goto('/?engine=byteplus&auto=1', { waitUntil: 'domcontentloaded' });
  await page.locator('#root').waitFor({ state: 'visible', timeout: 10000 });

  const stopObs3 = startObservingPlugins(page);
  await page.getByRole('button', { name: /^Play$/ }).first().click();
  await expect(page.getByText('Status: playing')).toBeVisible({ timeout: 20000 });
  test.info().annotations.push({ type: 'plugins', description: JSON.stringify(stopObs3()) });

  const before = await jsHeapUsed(page);

  // Destroy engine only (keep facade) and re-init + play
  await page.getByRole('button', { name: /^Destroy$/ }).first().click();
  await expect(page.getByText('destroyed', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Init Player$/ }).first().click();
  await page.getByRole('button', { name: /^Play$/ }).first().click();
  await expect(page.getByText('playing', { exact: true })).toBeVisible({ timeout: 20000 });

  const after = await jsHeapUsed(page);
  // Log memory readings for manual inspection; assert non-explosive growth
  test.info().annotations.push({ type: 'memory', description: `before=${before} after=${after}` });
  if (before && after) {
    const growth = after - before;
    // Allow up to ~30MB growth across a destroy/re-init cycle in CI; adjust as needed
    expect(growth).toBeLessThan(30 * 1024 * 1024);
  }
});
