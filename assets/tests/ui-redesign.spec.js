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

  await page.goto('/threat-model/?sheet=attack-chains&level=2&priority=pri-1&pin=p1#policies', { waitUntil: 'domcontentloaded' });
  await page.locator('#diagram-svg-target svg').waitFor({ state: 'attached' });
  await expect(page.locator('#inspector-drawer')).toHaveClass(/\bis-open\b/);

  await expect(page.locator('#tm-tab-policies')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-tm-panel="policies"]')).toBeVisible();
  expect(await page.evaluate(() => window.location.hash)).toBe('#policies');
  const search = await page.evaluate(() => window.location.search);
  expect(search).toContain('sheet=attack-chains');
  expect(search).toContain('level=2');
  expect(search).toContain('priority=pri-1');
  expect(search.toLowerCase()).toContain('pin=p1');

  // Updating a filter preserves #policies hash.
  await page.evaluate(() => window.setLevel(3));
  expect(await page.evaluate(() => window.location.hash)).toBe('#policies');
  await page.evaluate(() => window.setLevel(2));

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

test('traceActivePlaybook, inspectBundleComponents, and switchSheet auto-focus diagram; 6-tab drawer hides overview on other tabs', async ({ page }) => {
  await page.goto('/threat-model/#playbooks', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('[data-tm-panel="playbooks"]')).toBeVisible();

  await page.locator('#playbook-diagram-btn').click();
  await expect(page.locator('#tm-tab-diagram')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-tm-panel="diagram"]')).toBeVisible();
  await expect(page.locator('#inspector-drawer')).toHaveClass(/\bis-open\b/);

  const drawerTabs = page.locator('.drawer-tab-btn');
  await expect(drawerTabs).toHaveCount(6);
  const tabLabels = await drawerTabs.allTextContents();
  expect(tabLabels.map(t => t.trim())).toEqual(['Overview', 'Hardening', 'Policy', 'Audit', 'Detection', 'Compliance']);

  // Ensure dark mode renders non-white drawer surface and compliance cards, AND overview hides on other tabs.
  const isDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  if (!isDark) await page.locator('#theme-toggle').click();
  const drawerBgDark = await page.locator('#inspector-drawer').evaluate(el => getComputedStyle(el).backgroundColor);
  expect(drawerBgDark).not.toBe('rgb(255, 255, 255)');
  await page.locator('#tab-btn-compliance').click();
  await expect(page.locator('#drawer-content-overview')).toBeHidden();
  await expect(page.locator('#drawer-content-compliance')).toBeVisible();
  const cisBgDark = await page.locator('.tm-compliance-card--cis').evaluate(el => getComputedStyle(el).backgroundColor);
  expect(cisBgDark).not.toBe('rgb(239, 246, 255)');
  expect(cisBgDark).not.toBe('rgb(255, 255, 255)');

  // Ensure light mode renders bright crisp surface.
  await page.locator('#theme-toggle').click();
  const drawerBgLight = await page.locator('#inspector-drawer').evaluate(el => getComputedStyle(el).backgroundColor);
  expect(drawerBgLight).toBe('rgb(255, 255, 255)');

  // inspectBundleComponents and switchSheet auto-focus diagram from another tab.
  await page.locator('#tm-tab-bundles').click();
  await expect(page.locator('[data-tm-panel="bundles"]')).toBeVisible();
  await page.evaluate(() => window.inspectBundleComponents('BUNDLE-KYVERNO'));
  await expect(page.locator('#tm-tab-diagram')).toHaveAttribute('aria-selected', 'true');

  await page.locator('#tm-tab-catalog').click();
  await page.evaluate(() => window.switchSheet('flow-analysis'));
  await expect(page.locator('#tm-tab-diagram')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#btn-sheet-flow-analysis')).toHaveClass(/\bis-active\b/);
});

test('double-script loading check: injecting dark-mode.js alongside kubedaily-site.js flips theme once', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#theme-toggle').waitFor({ state: 'visible' });
  await page.addScriptTag({ path: require('path').resolve(__dirname, '../js/dark-mode.js') });
  const before = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  await page.locator('#theme-toggle').click();
  const after1 = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  expect(after1).toBe(!before);
  await page.locator('#theme-toggle').click();
  const after2 = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  expect(after2).toBe(before);
});

test('dark-mode SVG clears inline white background', async ({ page }) => {
  await page.addInitScript(() => { localStorage.setItem('theme', 'dark'); });
  await page.goto('/threat-model/', { waitUntil: 'domcontentloaded' });
  const svg = page.locator('#diagram-svg-target svg');
  await svg.waitFor({ state: 'attached' });
  const bg = await svg.evaluate(el => getComputedStyle(el).backgroundColor);
  expect(bg).toBe('rgb(18, 15, 26)');
});

test('copy handlers succeed without window.event ReferenceError', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));

  await page.goto('/threat-model/#policies', { waitUntil: 'domcontentloaded' });
  await page.locator('button[onclick^="copyCardPolicy(1"]').click();
  await page.waitForTimeout(100);

  await page.locator('#tm-tab-playbooks').click();
  await page.locator('button[onclick^="copyPlaybookScript("]').first().click();
  await page.waitForTimeout(100);

  await page.locator('#tm-tab-bundles').click();
  await page.locator('button[onclick^="copySecurityBundle(\'BUNDLE-KYVERNO\'"]').click();
  await page.waitForTimeout(100);

  await page.locator('#tm-tab-runbooks').click();
  await page.locator('button[onclick^="copyRunbookStepText(0"]').click();
  await page.locator('button[onclick^="copyAllRunbookSteps("]').click();
  await page.waitForTimeout(100);

  expect(errors).toEqual([]);
});

test('active severity pills and colored action buttons meet WCAG contrast >= 4.5:1', async ({ page }) => {
  await page.goto('/threat-model/#scorecard', { waitUntil: 'domcontentloaded' });
  const check = async selector => page.locator(selector).first().evaluate(el => {
    const cs = getComputedStyle(el);
    const parse = c => (c.match(/\d+/g) || [0, 0, 0]).slice(0, 3).map(Number);
    const lum = ([r, g, b]) => {
      const ch = [r, g, b].map(v => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
    };
    const l1 = lum(parse(cs.color)), l2 = lum(parse(cs.backgroundColor));
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  });

  expect(await check('.tm-btn--success')).toBeGreaterThanOrEqual(4.5);
  await page.locator('#tm-tab-bundles').click();
  expect(await check('.tm-btn--info')).toBeGreaterThanOrEqual(4.5);

  await page.locator('#tm-tab-diagram').click();
  await page.locator('#tm-filters-toggle').click();
  await page.locator('#pri-btn-pri-2').click();
  await expect(page.locator('#pri-btn-pri-2')).toHaveCSS('background-color', 'rgb(194, 65, 12)');
  expect(await check('#pri-btn-pri-2')).toBeGreaterThanOrEqual(4.5);
  await page.locator('#pri-btn-pri-3').click();
  await expect(page.locator('#pri-btn-pri-3')).toHaveCSS('background-color', 'rgb(234, 179, 8)');
  expect(await check('#pri-btn-pri-3')).toBeGreaterThanOrEqual(4.5);
});

test('threat model initializes all sections when localStorage throws', async ({ page }) => {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.addInitScript(() => {
    const boom = () => { throw new DOMException('Blocked', 'SecurityError'); };
    Object.defineProperty(Storage.prototype, 'setItem', { value: boom, configurable: true });
    Object.defineProperty(Storage.prototype, 'getItem', { value: boom, configurable: true });
  });
  await page.goto('/threat-model/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#mitre-matrix-container .mitre-tactic-col').first()).toBeAttached();
  expect((await page.locator('#playbook-script-code').textContent() || '').length).toBeGreaterThan(10);
  expect((await page.locator('#runbook-card-container').textContent() || '').length).toBeGreaterThan(10);
  expect(errors).toEqual([]);
});

test('policy card action buttons align and playbook terminal uses tm-code-block', async ({ page }) => {
  await page.goto('/threat-model/#policies', { waitUntil: 'domcontentloaded' });
  const heights = await page.locator('.tm-card-actions-main').first().locator('button').evaluateAll(btns =>
    btns.map(b => Math.round(b.getBoundingClientRect().height))
  );
  expect(heights[0]).toBe(heights[1]);

  await page.locator('#tm-tab-playbooks').click();
  const hasCodeBlock = await page.locator('#playbook-script-code').evaluate(el => !!el.closest('.tm-code-block'));
  expect(hasCodeBlock).toBe(true);
});

test('full-bleed KubeDaily layout spans 1440px cleanly beneath header', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/threat-model/', { waitUntil: 'domcontentloaded' });
  await page.locator('#diagram-svg-target svg').waitFor({ state: 'attached' });
  const widths = await page.evaluate(() => ({
    mainW: Math.round(document.querySelector('main').getBoundingClientRect().width),
    heroW: Math.round(document.querySelector('.tm-hero').getBoundingClientRect().width),
    wsNavW: Math.round(document.querySelector('.tm-workspace-nav').getBoundingClientRect().width),
    headerW: Math.round(document.querySelector('.kube-site-header').getBoundingClientRect().width),
    headerBottom: Math.round(document.querySelector('.kube-site-header').getBoundingClientRect().bottom),
  }));
  expect(widths.mainW).toBe(1440);
  expect(widths.heroW).toBe(1440);
  expect(widths.wsNavW).toBe(1440);
  expect(widths.headerW).toBe(1440);
  await page.evaluate(() => window.scrollTo(0, 600));
  await page.waitForTimeout(100);
  const sticky = await page.evaluate(() => ({
    headerBottom: Math.round(document.querySelector('.kube-site-header').getBoundingClientRect().bottom),
    wsNavTop: Math.round(document.querySelector('.tm-workspace-nav').getBoundingClientRect().top),
  }));
  expect(sticky.wsNavTop).toBe(sticky.headerBottom);
});

test('header stays single-row on tablet, shows GitHub link below lg, and adds scroll fade masks on overflow', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto('/threat-model/', { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(150);
  const tablet = await page.evaluate(() => {
    const header = document.querySelector('.kube-site-header');
    const nav = document.querySelector('.kube-nav-menu');
    const gh = document.querySelector('.kube-header-github');
    return {
      headerH: Math.round(header.getBoundingClientRect().height),
      navOverflow: nav.scrollWidth > nav.clientWidth + 1,
      ghVisible: getComputedStyle(gh).display !== 'none',
    };
  });
  expect(tablet.headerH).toBeLessThanOrEqual(72);
  expect(tablet.navOverflow).toBe(false);
  expect(tablet.ghVisible).toBe(true);
  const tabletFade = await page.evaluate(() => document.querySelector('.kube-nav-menu').classList.contains('has-scroll-right'));
  expect(tabletFade).toBe(false);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(150);
  const mobile = await page.evaluate(() => {
    const nav = document.querySelector('.kube-nav-menu');
    const ws = document.querySelector('.tm-workspace-nav-inner');
    const gh = document.querySelector('.kube-header-github');
    return {
      ghVisible: getComputedStyle(gh).display !== 'none',
      navHasRightFade: nav.classList.contains('has-scroll-right'),
      wsHasRightFade: ws.classList.contains('has-scroll-right'),
    };
  });
  expect(mobile.ghVisible).toBe(true);
  expect(mobile.navHasRightFade).toBe(true);
  expect(mobile.wsHasRightFade).toBe(true);
});

test('threat model SVG auto-fits viewport width on load and sheet switch, without transform ghost overflow, and enforces light color-scheme', async ({ page, browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  const p = await ctx.newPage();
  await p.route('https://api.github.com/**', route => route.abort());
  await p.route('https://img.shields.io/**', route => route.abort());
  await p.addInitScript(() => { localStorage.setItem('theme', 'light'); });

  await p.goto('http://127.0.0.1:4189/threat-model/', { waitUntil: 'domcontentloaded' });
  await p.locator('#diagram-svg-target svg').waitFor({ state: 'attached' });
  await p.waitForTimeout(250);

  const initial = await p.evaluate(() => {
    const pane = document.getElementById('diagram-scroll-pane');
    const svg = document.querySelector('#diagram-svg-target svg');
    return {
      paneW: pane.clientWidth,
      paneScrollW: pane.scrollWidth,
      svgW: Math.round(svg.getBoundingClientRect().width),
      svgColorScheme: getComputedStyle(svg).colorScheme,
      svgBg: getComputedStyle(svg).backgroundColor,
    };
  });
  expect(initial.svgW).toBeLessThanOrEqual(initial.paneW);
  expect(initial.paneScrollW).toBeLessThanOrEqual(initial.paneW + 4);
  expect(initial.svgColorScheme).toBe('light');
  expect(initial.svgBg).toBe('rgb(255, 255, 255)');

  // Switching to Sheet 3 (3470px wide) also auto-fits cleanly.
  await p.evaluate(() => window.switchSheet('security-architecture'));
  await p.waitForTimeout(300);
  const sheet3 = await p.evaluate(() => {
    const pane = document.getElementById('diagram-scroll-pane');
    const svg = document.querySelector('#diagram-svg-target svg');
    return {
      paneW: pane.clientWidth,
      svgW: Math.round(svg.getBoundingClientRect().width),
    };
  });
  expect(sheet3.svgW).toBeLessThanOrEqual(sheet3.paneW);

  // Clicking 100% zoom button shows native scale (> 3000px), and Reset re-fits.
  await p.locator('#btn-zoom-100').click();
  const zoomed = await p.evaluate(() => Math.round(document.querySelector('#diagram-svg-target svg').getBoundingClientRect().width));
  expect(zoomed).toBeGreaterThanOrEqual(3000);
  await p.locator('button[onclick="resetZoom()"]').click();
  const refit = await p.evaluate(() => ({
    paneW: document.getElementById('diagram-scroll-pane').clientWidth,
    svgW: Math.round(document.querySelector('#diagram-svg-target svg').getBoundingClientRect().width),
  }));
  expect(refit.svgW).toBeLessThanOrEqual(refit.paneW);
  await ctx.close();
});
