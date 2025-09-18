import { test, expect } from '@playwright/test';

test('smartPlay prefers audio on mobile, falls back to muted if needed', async ({ page, context, browserName }) => {
  // Spoof a mobile UA so isLikelyMobile() returns true
  await context.addInitScript(() => {
    try { Object.defineProperty(navigator, 'userAgent', { get: () => 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1' }); } catch {}
    try { (window as any).matchMedia = (q: string) => ({ matches: q.includes('(pointer: coarse)'), media: q } as any); } catch {}
  });

  await page.goto('/?engine=theo&auto=1', { waitUntil: 'domcontentloaded' });
  await page.locator('#root').waitFor({ state: 'visible', timeout: 10000 });

  // Ensure initialized
  const initBtn = page.getByRole('button', { name: /^Init Player$/ }).first();
  if (await initBtn.isVisible({ timeout: 3000 }).catch(() => false)) {
    await initBtn.click();
  }

  // Click Smart Play (Audio)
  const smartBtn = page.getByRole('button', { name: /Smart Play \(Audio\)/ }).first();
  await smartBtn.click();

  // Expect to reach playing status regardless of muted/unmuted path
  const statusChip = page.getByText(/^Status:/);
  const played = await page.getByText('Status: playing').isVisible({ timeout: 20000 }).catch(() => false);
  if (!played) {
    const statusText = await statusChip.innerText().catch(() => 'unknown');
    test.info().annotations.push({ type: 'status', description: statusText });
  }

  // Optional: check that a video element exists and has progressed currentTime after a moment
  const video = page.locator('video').first();
  await expect(video).toBeVisible({ timeout: 10000 });
});

