const { test, expect } = require('@playwright/test');

test.beforeEach(async ({ page }) => {
  await page.route('https://api.github.com/**', route => route.abort());
  await page.route('https://img.shields.io/**', route => route.abort());
});

test('theme toggle works in static export, persists on reload, and survives blocked localStorage', async ({ page }) => {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#theme-toggle').waitFor({ state: 'visible' });
  const htmlContent = await page.content();
  expect(htmlContent).not.toContain('/assets/app.js');

  const toggle = page.locator('#theme-toggle');
  await expect(toggle).toBeVisible();

  const initialDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  await toggle.click();
  const afterFirstClick = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  expect(afterFirstClick).toBe(!initialDark);

  // Switch explicitly to dark and verify header background adapts + persists across reload.
  if (!afterFirstClick) {
    await toggle.click();
  }
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  const headerBgDark = await page.locator('.kube-site-header').evaluate(el => getComputedStyle(el).backgroundColor);
  expect(headerBgDark).toContain('20, 17, 29');
  const themeColorDark = await page.locator('meta[name="theme-color"]').getAttribute('content');
  expect(themeColorDark).toBe('#14111d');

  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#theme-toggle').waitFor({ state: 'visible' });
  await expect(page.locator('html')).toHaveClass(/\bdark\b/);
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');

  // Simulate blocked localStorage (e.g. strict private browsing).
  await page.addInitScript(() => {
    const boom = () => { throw new DOMException('Blocked', 'SecurityError'); };
    Object.defineProperty(Storage.prototype, 'setItem', { value: boom, configurable: true });
    Object.defineProperty(Storage.prototype, 'getItem', { value: boom, configurable: true });
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.locator('#theme-toggle').waitFor({ state: 'visible' });
  const beforeBlockedClick = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  await page.locator('#theme-toggle').click();
  const afterBlockedClick = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  expect(afterBlockedClick).toBe(!beforeBlockedClick);
  const expectedMeta = afterBlockedClick ? '#14111d' : '#6d28d9';
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', expectedMeta);

  expect(errors).toEqual([]);
});

test('no horizontal overflow on mobile 390x844 across all public pages', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const routes = ['/', '/tools/', '/labs/', '/blog/', '/roadmap/', '/docker-images/', '/threat-model/'];
  for (const route of routes) {
    const res = await page.goto(route, { waitUntil: 'domcontentloaded' });
    expect(res.status(), route).toBe(200);
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    expect(overflow.scrollWidth, `overflow on ${route}: ${overflow.scrollWidth} > ${overflow.innerWidth}`).toBeLessThanOrEqual(overflow.innerWidth);
  }
});

test('homepage spotlight cards have resolved dark backgrounds and all 5 hash links activate the right studio tab', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#theme-toggle').waitFor({ state: 'visible' });
  const cardBg = await page.locator('.kube-threat-spotlight .bg-brand-gray-850').first()
    .evaluate(el => getComputedStyle(el).backgroundColor);
  expect(cardBg).toBe('rgb(29, 25, 42)');

  const links = [
    ['policies', '/threat-model#policies'],
    ['scorecard', '/threat-model#scorecard'],
    ['mitre', '/threat-model#mitre'],
    ['playbooks', '/threat-model#playbooks'],
    ['runbooks', '/threat-model#runbooks'],
  ];
  for (const [tab, href] of links) {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#theme-toggle').waitFor({ state: 'visible' });
    await page.locator(`.kube-threat-spotlight a[href="${href}"]`).click();
    await page.waitForURL(new RegExp(`threat-model/?#${tab}$`));
    await expect(page.locator(`#tm-tab-${tab}`)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator(`[data-tm-panel="${tab}"]`)).toBeVisible();
  }
});

test('threat model collapsible filters panel starts collapsed and tracks active count', async ({ page }) => {
  await page.goto('/threat-model/');
  const panel = page.locator('#tm-filters-panel');
  const toggle = page.locator('#tm-filters-toggle');
  const count = page.locator('#tm-filters-count');
  await expect(panel).toBeHidden();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(count).toBeHidden();

  await toggle.click();
  await expect(panel).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#tm-clear-filters-btn')).toBeHidden();

  await page.locator('#level-btn-2').click();
  await page.locator('#pri-btn-pri-1').click();
  await expect(count).toBeVisible();
  await expect(count).toHaveText('2');
  await expect(page.locator('#tm-clear-filters-btn')).toBeVisible();

  await page.locator('#tm-clear-filters-btn').click();
  await expect(count).toBeHidden();
  await expect(page.locator('#tm-clear-filters-btn')).toBeHidden();
  await expect(page.locator('#level-btn-0')).toHaveClass(/\bactive\b/);
  await expect(page.locator('#pri-btn-all')).toHaveClass(/\bactive\b/);
});

test('hash tab wins over query params on initial load without dropping hash or sibling params', async ({ page }) => {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));

  await page.goto('/threat-model/?sheet=attack-chains&level=2&priority=pri-1&pin=p1#policies');
  await page.waitForTimeout(300);

  await expect(page.locator('#tm-tab-policies')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-tm-panel="policies"]')).toBeVisible();
  expect(await page.evaluate(() => window.location.hash)).toBe('#policies');
  const search = await page.evaluate(() => window.location.search);
  expect(search).toContain('sheet=attack-chains');
  expect(search).toContain('level=2');
  expect(search).toContain('priority=pri-1');

  await page.locator('#tm-tab-diagram').click();
  await expect(page.locator('#btn-sheet-attack-chains')).toHaveClass(/\bis-active\b/);
  await expect(page.locator('#level-btn-2')).toHaveClass(/\bactive\b/);
  await expect(page.locator('#pri-btn-pri-1')).toHaveClass(/\bactive\b/);
  await expect(page.locator('#inspector-drawer')).toHaveClass(/\bis-open\b/);

  // Programmatic applyPresetView without DOM event object must not throw.
  await page.evaluate(() => window.applyPresetView('p1-ingress'));
  await expect(page.locator('.view-pill-btn[data-view="p1-ingress"]')).toHaveClass(/\bactive\b/);
  expect(errors).toEqual([]);
});

test('traceActivePlaybook auto-focuses diagram tab and 6-tab inspector drawer adapts in light and dark modes', async ({ page }) => {
  await page.goto('/threat-model/#playbooks');
  await expect(page.locator('[data-tm-panel="playbooks"]')).toBeVisible();

  await page.locator('#playbook-diagram-btn').click();
  await expect(page.locator('#tm-tab-diagram')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-tm-panel="diagram"]')).toBeVisible();
  await expect(page.locator('#inspector-drawer')).toHaveClass(/\bis-open\b/);

  const drawerTabs = page.locator('.drawer-tab-btn');
  await expect(drawerTabs).toHaveCount(6);
  const tabLabels = await drawerTabs.allTextContents();
  expect(tabLabels.map(t => t.trim())).toEqual(['Overview', 'Hardening', 'Policy', 'Audit', 'Detection', 'Compliance']);

  // Ensure dark mode renders non-white drawer surface and compliance cards.
  const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  if (!isDark) await page.locator('#theme-toggle').click();
  const drawerBgDark = await page.locator('#inspector-drawer').evaluate(el => getComputedStyle(el).backgroundColor);
  expect(drawerBgDark).not.toBe('rgb(255, 255, 255)');
  await page.locator('#tab-btn-compliance').click();
  const cisBgDark = await page.locator('.tm-compliance-card--cis').evaluate(el => getComputedStyle(el).backgroundColor);
  expect(cisBgDark).not.toBe('rgb(239, 246, 255)');
  expect(cisBgDark).not.toBe('rgb(255, 255, 255)');

  // Ensure light mode renders bright crisp surface.
  await page.locator('#theme-toggle').click();
  const drawerBgLight = await page.locator('#inspector-drawer').evaluate(el => getComputedStyle(el).backgroundColor);
  expect(drawerBgLight).toBe('rgb(255, 255, 255)');
});

test('double-script loading check: single click flips theme once', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#theme-toggle').waitFor({ state: 'visible' });
  const before = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  // Simulate kubedaily-site.js already bound and ensure repeated click flips deterministically.
  await page.locator('#theme-toggle').click();
  const after1 = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  expect(after1).toBe(!before);
  await page.locator('#theme-toggle').click();
  const after2 = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  expect(after2).toBe(before);
});
