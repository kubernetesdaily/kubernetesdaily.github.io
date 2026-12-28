# KubeDaily Unified Design System & Threat Model Studio Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Unify KubeDaily onto one Deep Slate-Violet + Vivid Violet design system across light and dark modes, ship a static-export-safe theme toggle and dark-mode header, fix missing Tailwind/CSS tokens, and reorganize the Threat Model Studio into a calm, hash-synced 8-tab workspace with a collapsible Filters & Presets toolbar.

**Architecture:** Tailwind 3 (`assets/tailwind.config.js`) and CSS custom properties (`--kd-*` in `assets/css/app.css`) become the single source of truth; Threat Model styles are extracted from the 623-line inline `<style>` block and inline `style=` attributes into `assets/css/threat-model.css` (imported via `postcss-import`). Client-side theme toggling lives in `assets/static/kubedaily-site.js` so it survives `mix kubedaily.export` stripping `assets/app.js`. Threat Model Studio adds progressive-enhancement workspace tabs and a collapsible filters panel without altering routes, data files, DOM section IDs, or diagram query params.

**Tech Stack:** Elixir/Phoenix 1.7 static export (`mix assets.deploy`, `mix kubedaily.export`), Tailwind CSS 3.1.8, PostCSS (`postcss-import`, `postcss-nested`, `autoprefixer`), vanilla JS, Playwright (Chrome).

**Spec:** [2026-12-28-ui-unified-design-system-design.md](file:///Users/apple/kubernetesdaily.github.io/docs/superpowers/specs/2026-12-28-ui-unified-design-system-design.md)

## Global Constraints

- **Dark surface ramp (exact):** `brand-gray-900: '#14111d'`, `brand-gray-850: '#1d192a'`, `brand-gray-800: '#252035'`, `brand-gray-750: '#342d49'`, `brand-gray-700: '#483e66'`, `backgroundColor.body.dark: '#181423'`.
- **Light surface tokens (exact):** `--kd-bg: #f7f5fb`, `--kd-surface: #ffffff`, `--kd-surface-elevated: #f0edf7`, `--kd-border: #e2dced`, `--kd-border-strong: #cbc1de`.
- **Vivid Violet accent ramp (exact):** `brand-purple-900: '#2e1d47'`, `brand-purple-800: '#6d28d9'`, `brand-purple-700: '#5b21b6'`, `brand-purple-600: '#7c3aed'`, `brand-purple-500: '#8b5cf6'`, `brand-purple-400: '#a78bfa'`, `brand-purple-300: '#c4b5fd'`, `brand-purple-200: '#ddd6fe'`, `brand-purple-100: '#ddd6fe'`.
- **Static export constraint:** `mix kubedaily.export` strips `assets/app.js`; theme toggle logic must live in `assets/static/kubedaily-site.js` (source of truth copied to `priv/static/kubedaily-site.js` by `mix assets.deploy`).
- **Pre-paint theme init:** `assets/js/initialize-theme.js` stays synchronous in `<head>` and sets `html.dark` before paint.
- **No new dependencies:** No new runtime JS libraries, icon packs, or external font CDNs.
- **Preserve contracts:** Do not change Phoenix routes, `SchoolHouse.PublicPages`, `sitemap.xml`, `priv/static/kubedaily/js/threat-model-data.js`, `priv/static/kubedaily/tools.js`, `lib/mix/tasks/kubedaily.drawio.ex`, existing Threat Model section IDs (`#hardening-scorecard-section`, `#mitre-matrix-section`, `#attack-playbooks-section`, `#security-bundles-section`, `#incident-response-section`), or query params (`?sheet`, `?view`, `?pin`, `?level`, `?priority`).
- **No `!important` color-override patches** in `assets/css/threat-model.css` and **no global `body, body *` transition** in `assets/css/app.css`.
- **Mobile viewport floor:** Zero horizontal page overflow (`document.documentElement.scrollWidth <= window.innerWidth`) at `390×844` on `/`, `/tools/`, `/labs/`, `/blog/`, `/roadmap/`, `/docker-images/`, and `/threat-model/`.
- **Do not modify** pre-existing stale assertions in `assets/tests/static.spec.js` (line 11 `'Start with Docker'` and line 55 `'Looking for a tool instead?'`) — run them and report results separately.
- **WCAG AA contrast:** >= `4.5:1` for body text and >= `3:1` for large text/UI controls in both light and dark modes.
- **No-JS fallback:** Threat Model workspace panels must NOT be hidden in static HTML before `initWorkspaceTabs()` adds `.tm-tabs-ready`.

## Review Focus

1. **`localStorage` throws (private mode / blocked storage) during theme toggle or init** — clicking `#theme-toggle` must still toggle `html.dark`, update `aria-pressed` and `<meta name="theme-color">`, and not throw an uncaught error. Pinned by test in Task 6 (`ui-redesign.spec.js`).
2. **Phoenix dev mode loads both `app.js` and `kubedaily-site.js`** — clicking `#theme-toggle` once must flip theme once (never double-toggle back). Pinned by Task 2 removing duplicate listener from `assets/js/dark-mode.js` and Task 6 checking single-click toggle behavior.
3. **Deep link combining non-`diagram` hash + diagram query params (`/threat-model/?sheet=attack-chains&level=2&priority=pri-1&pin=p1#policies`)** — `#policies` must stay the active visible tab while `sheet`, `level`, `priority`, and `pin` still initialize silently on the diagram without losing sibling params or dropping `#policies` when `updateUrlParams()` runs. Pinned by test in Task 6.
4. **Calling `applyPresetView(viewKey)` programmatically (no DOM `event` object) or clicking a preset/action when on another tab** — must not throw `ReferenceError: event is not defined`, must highlight the matching preset button cleanly via `[data-view]` or selector, and `traceActivePlaybook()` / `inspectBundleComponents()` / `switchSheet()` must auto-switch to `#diagram`. Pinned by test in Task 6.
5. **KubeDaily wordmark SVG (`priv/static/kubedaily/logos/kubedaily.svg`) has an opaque `#FEFEFF` white fill** — in dark mode the header logo must sit inside a crisp rounded white surface pill (matching `.kube-footer-wordmark`) rather than creating an unstyled harsh rectangle against `#14111d`. Visually verified via screenshot in Task 6 and styled in Task 2.

## File Structure

| File | Action | Responsibility |
| --- | --- | --- |
| `assets/tailwind.config.js` | Modify | Deep Slate-Violet dark ramp (`700`–`900`, adding `850`), Vivid Violet ramp (`100`–`900`), `body.dark: #181423` |
| `assets/css/app.css` | Modify | `:root` / `html.dark` `--kd-*` tokens, import `./threat-model.css`, remove `body, body *` transition, define `.kube-button-secondary` / `.kube-section-pill` / `.kube-badge` / `.kube-code` / `.kube-stat-card`, consolidate duplicate `.kube-code-wrapper` rules, refine header/footer/hero/card/page styles |
| `assets/css/threat-model.css` | Create | All Threat Model Studio styles mapped to `--kd-*` tokens (hero, workspace tabs, collapsible toolbar, stage, 6-tab drawer, catalog, policies, scorecard, MITRE, playbooks, bundles, runbooks, modals, code blocks, responsive breakpoints) with zero `!important` color hacks |
| `lib/school_house_web/templates/layout/_header.html.heex` | Modify | Add `.kube-header-actions` with accessible `#theme-toggle` button (sun/moon inline SVGs) alongside GitHub link; keep mobile brand + toggle cleanly aligned |
| `lib/school_house_web/templates/layout/_footer.html.heex` | Modify | Keep structure, polish dark surface/spacing via `app.css` (only edit if semantic class tweak needed) |
| `lib/school_house_web/templates/layout/root.html.heex` | Modify | Update `<meta name="theme-color" content="#6d28d9" />` |
| `assets/static/kubedaily-site.js` | Modify | Own `#theme-toggle` binding, `aria-pressed`, icon sync, `localStorage.theme` (try/catch), `<meta name="theme-color">` sync, and `preload` removal |
| `assets/js/dark-mode.js` | Modify | Remove duplicate toggle listener/init conflict so Phoenix dev mode never double-toggles alongside `kubedaily-site.js` |
| `lib/school_house_web/templates/kube_daily/index.html.heex` | Modify | Remove inline `style=` on spotlight CTA, refine hero CTA hierarchy (1 primary, 1 soft secondary, 2 subtle links), verify all `/threat-model#...` links |
| `lib/school_house_web/templates/kube_daily/threat_model.html.heex` | Modify | Remove 623-line inline `<style>`, migrate HTML & JS inline `style=` attributes to `.tm-*` classes, tighten hero, add sticky `.tm-workspace-nav` 8-tab switcher with no-JS fallback, collapse Filters & Presets into `#tm-filters-panel` with live badge, refine 6-tab Inspector Drawer (mobile scrim + short tab labels), fix `updateUrlParams` / `checkUrlParams` / `applyPresetView` / `{ focusDiagram }` behavior |
| `assets/tests/ui-redesign.spec.js` | Create | Playwright functional + visual-contract tests covering theme toggle (incl. blocked `localStorage`), mobile overflow on all 7 routes, spotlight computed colors, all 5 homepage hash links, workspace tab precedence & reload persistence, collapsible Filters & Presets badge, auto-focus to `#diagram`, and 6-tab drawer readability in light & dark modes |

---

### Task 1: Unified Design Tokens & Shared CSS Utilities

**Files:**
- Modify: `assets/tailwind.config.js`
- Modify: `assets/css/app.css`

**Interfaces:**
- Produces:
  - Tailwind tokens: `brand-gray-900` (`#14111d`), `brand-gray-850` (`#1d192a`), `brand-gray-800` (`#252035`), `brand-gray-750` (`#342d49`), `brand-gray-700` (`#483e66`), `brand-purple-900` (`#2e1d47`), `brand-purple-800` (`#6d28d9`), `brand-purple-700` (`#5b21b6`), `brand-purple-600` (`#7c3aed`), `brand-purple-500` (`#8b5cf6`), `brand-purple-400` (`#a78bfa`), `brand-purple-300` (`#c4b5fd`), `brand-purple-200` (`#ddd6fe`), `brand-purple-100` (`#ddd6fe`), `body.dark` (`#181423`).
  - CSS custom properties on `:root` and `html.dark`: `--kd-bg`, `--kd-surface`, `--kd-surface-subtle`, `--kd-surface-elevated`, `--kd-border`, `--kd-border-strong`, `--kd-text`, `--kd-text-muted`, `--kd-text-subtle`, `--kd-accent`, `--kd-accent-hover`, `--kd-accent-soft`, `--kd-accent-border`, `--kd-accent-fg`, `--kd-accent-text`, `--kd-code-bg`, `--kd-code-fg`, `--kd-header-height`.
  - Shared CSS classes: `.kube-button-secondary`, `.kube-section-pill`, `.kube-badge`, `.kube-code`, `.kube-stat-card`, `.kube-stat-value`, `.kube-stat-label`.

- [ ] **Step 1: Update `assets/tailwind.config.js` color ramp and dark body surface**

Replace `brand-gray-700`–`900` with the Deep Slate-Violet values above (adding `brand-gray-850: '#1d192a'`), add `brand-purple-400`–`900` with `brand-purple-800: '#6d28d9'` and `brand-purple-100: '#ddd6fe'`, and set `backgroundColor.body.dark: '#181423'`. Also confirm `typography.DEFAULT.css.a` and `typography.dark.css.a` stay readable with the updated `brand-purple-800` / `brand-purple-100`.

- [ ] **Step 2: Add `--kd-*` tokens, remove `body *` transition, consolidate `.kube-code-wrapper`, and define missing shared classes in `assets/css/app.css`**

- Define `:root` and `html.dark` custom properties matching the spec hexes verbatim (light `--kd-bg: #f7f5fb`, `--kd-surface: #ffffff`, `--kd-surface-subtle: #f2eff8`, `--kd-surface-elevated: #f0edf7`, `--kd-border: #e2dced`, `--kd-border-strong: #cbc1de`, `--kd-text: #1a1526`, `--kd-text-muted: #59506b`, `--kd-text-subtle: #6d6382`, `--kd-accent: #6d28d9`, `--kd-accent-hover: #5b21b6`, `--kd-accent-soft: #ede9fe`, `--kd-accent-border: #c4b5fd`, `--kd-accent-fg: #ffffff`, `--kd-accent-text: #6d28d9`, `--kd-code-bg: #14111d`, `--kd-code-fg: #7dd3fc`; dark `--kd-bg: #181423`, `--kd-surface: #1d192a`, `--kd-surface-subtle: #14111d`, `--kd-surface-elevated: #252035`, `--kd-border: #342d49`, `--kd-border-strong: #483e66`, `--kd-text: #f8f7fc`, `--kd-text-muted: #b9b2c9`, `--kd-text-subtle: #938aa8`, `--kd-accent: #7c3aed`, `--kd-accent-hover: #6d28d9`, `--kd-accent-soft: rgba(139, 92, 246, 0.18)`, `--kd-accent-border: rgba(167, 139, 250, 0.42)`, `--kd-accent-fg: #ffffff`, `--kd-accent-text: #c4b5fd`, `--kd-code-bg: #0d0b14`, `--kd-code-fg: #7dd3fc`).
- Replace `body, body * { transition: background-color 0.25s ease, color 0.25s ease; }` with `body { transition: background-color 0.2s ease, color 0.2s ease; }` (leaving interactive controls with their own scoped transitions).
- Merge the duplicate `.kube-code-wrapper` / `.kube-copy-code` definitions (around lines 614–616 and 956–958) into one clean block.
- Define `.kube-button-secondary` (distinct bordered surface button using `--kd-surface`, `--kd-border-strong`, `--kd-text`, hover `--kd-surface-elevated`), `.kube-section-pill`, `.kube-badge`, `.kube-code`, `.kube-stat-card`, `.kube-stat-value`, `.kube-stat-label` (with `font-variant-numeric: tabular-nums`).
- Keep `@media (prefers-reduced-motion: reduce)` intact.
- Do not add `@import "./threat-model.css";` yet (added in Task 4 when the file is created so CSS builds cleanly after each task).

- [ ] **Step 3: Compile CSS to verify clean PostCSS/Tailwind output**

Run: `npm --prefix assets run deploy`
Expected: exit code `0`, `priv/static/assets/app.css` regenerated with no errors; grep confirms `--kd-bg`, `.kube-button-secondary`, `.kube-section-pill`, `.kube-badge`, and `bg-brand-gray-850` / `brand-purple-900` rules compile cleanly.

- [ ] **Step 4: Commit**

```bash
git add assets/tailwind.config.js assets/css/app.css priv/static/assets/app.css
git commit -m "style: unify KubeDaily slate-violet tokens and define missing shared classes"
```

---

### Task 2: Dark-Mode Header, Footer & Static-Export-Safe Theme Toggle

**Files:**
- Modify: `lib/school_house_web/templates/layout/_header.html.heex`
- Modify: `lib/school_house_web/templates/layout/root.html.heex`
- Modify: `assets/static/kubedaily-site.js`
- Modify: `assets/js/dark-mode.js`
- Modify: `assets/css/app.css`

**Interfaces:**
- Produces:
  - Header theme toggle button `#theme-toggle` (`type="button"`, `aria-label="Toggle dark mode"`, `aria-pressed="true|false"`) inside `.kube-header-actions` with inline `#theme-icon-sun` and `#theme-icon-moon` SVGs.
  - `assets/static/kubedaily-site.js` owns `#theme-toggle` state sync, click handling, `localStorage.theme` read/write wrapped in `try/catch`, `<meta name="theme-color">` update (`#14111d` dark / `#6d28d9` light), and `preload` body class removal.
  - `assets/js/dark-mode.js` defers to `#theme-toggle` handler in `kubedaily-site.js` (no duplicate listener on `#theme-toggle`).

- [ ] **Step 1: Update `root.html.heex` `<meta name="theme-color">` to `#6d28d9`**

Change line 29 from `content="#7c6f89"` to `content="#6d28d9"`.

- [ ] **Step 2: Update `_header.html.heex` with mobile-friendly top row, white-backed wordmark pill, and `#theme-toggle`**

Structure:
- Top row wrapper (`.kube-header-top` on mobile, `contents` on `lg:`): brand link `.kube-brand` + `.kube-header-actions` containing `#theme-toggle` (sun + moon 18px inline SVGs with `aria-hidden="true"`) and the GitHub CTA link (`.kube-header-github`).
- Keep all 8 `.kube-nav-link` links verbatim inside `.kube-nav-menu`.

- [ ] **Step 3: Style `.kube-site-header`, `.kube-brand`, `.kube-header-actions`, `.kube-theme-toggle`, `.kube-nav-menu`, `.kube-nav-link`, and `.kube-footer` in `assets/css/app.css`**

- `.kube-site-header`: translucent light (`bg-white/90`) and dark (`dark:bg-brand-gray-900/90`) with `border-b`, `backdrop-blur-md`, and `dark:border-brand-gray-750`.
- `.kube-brand`: crisp rounded white surface pill (`rounded-lg bg-white px-2 py-1 shadow-sm`) in dark mode so `kubedaily.svg`'s opaque `#FEFEFF` fill blends intentionally (matching `.kube-footer-wordmark`).
- `.kube-theme-toggle`: compact bordered button using `--kd-surface`, `--kd-border-strong`, `--kd-text`, subtle hover, clear focus-visible ring. Show sun icon in dark mode (click switches to light) and moon icon in light mode (click switches to dark).
- Active `.kube-nav-link[aria-current="page"]`: uses `--kd-accent-soft` / `--kd-accent-border` / vivid violet text in light mode and lavender `#c4b5fd` in dark mode.
- `.kube-header-inner` and `.kube-nav-menu`: zero horizontal page overflow at `390px` (only `.kube-nav-menu` scrolls internally if narrower than links).
- `.kube-footer`: refined border/contrast on `bg-brand-gray-900` (`#14111d`).

- [ ] **Step 4: Move theme toggle logic into `assets/static/kubedaily-site.js` and deduplicate `assets/js/dark-mode.js`**

- In `assets/static/kubedaily-site.js`:
  - Wrap all `localStorage` access in `try/catch`.
  - Initialize UI from `document.documentElement.classList.contains('dark')` (set pre-paint by `initialize-theme.js`).
  - Function `applyTheme(isDark, persist)`: toggles `document.documentElement.classList.toggle('dark', isDark)`, updates `#theme-toggle` `aria-pressed` and `aria-label` (`Switch to light mode` / `Switch to dark mode`), toggles `hidden` on `#theme-icon-sun` / `#theme-icon-moon`, updates `meta[name="theme-color"]` (`#14111d` vs `#6d28d9`), and persists `localStorage.theme` only when `persist` is true.
  - Attach single click listener on `#theme-toggle` guarded by `dataset.themeBound = 'true'`.
  - Remove `preload` class from `document.body` after `200ms`.
- In `assets/js/dark-mode.js`: keep legacy `#dark-mode-toggle-container` support ONLY if that element exists, and do not touch `#theme-toggle` or overwrite `localStorage.theme` on initial load if `kubedaily-site.js` owns it.

- [ ] **Step 5: Deploy assets and verify compiled outputs**

Run: `mix assets.deploy`
Expected: exit code `0`, `priv/static/kubedaily-site.js` matches `assets/static/kubedaily-site.js` (`diff -q` exits 0), `priv/static/assets/app.css` includes `.kube-theme-toggle` and dark header styles.

- [ ] **Step 6: Commit**

```bash
git add lib/school_house_web/templates/layout/_header.html.heex lib/school_house_web/templates/layout/root.html.heex assets/css/app.css assets/static/kubedaily-site.js assets/js/dark-mode.js priv/static/kubedaily-site.js priv/static/assets/
git commit -m "feat(ui): add dark-mode header, static-safe theme toggle, and unified footer polish"
```

---

### Task 3: Homepage & Content Pages Visual Polish

**Files:**
- Modify: `lib/school_house_web/templates/kube_daily/index.html.heex`
- Modify: `assets/css/app.css`

**Interfaces:**
- Consumes: Task 1 tokens (`brand-gray-850`, `brand-purple-400/500/600/900`, `--kd-*`, `.kube-button-secondary`).
- Produces: Clean homepage CTA hierarchy, non-transparent Threat Model spotlight cards, unified hero/card/input styling across `/`, `/tools/`, `/labs/`, `/blog/`, `/roadmap/`, `/docker-images/`, and `/about/`.

- [ ] **Step 1: Refine `index.html.heex` hero CTAs and Threat Model spotlight CTA**

- Hero CTAs: 1 primary `.kube-button` (`Explore 24 Master Labs →`), 1 soft-accented `.kube-button-soft` (`Interactive Threat Model`), and 2 understated outline/link controls (`Browse 340+ Tool Stack`, `1,000-Item Roadmap`).
- Spotlight CTA (`Launch Threat Model Studio →`): remove inline `style="background: #a855f7; color: #fff;"` and use `.kube-button` (with dark-mode violet fill via CSS).
- Preserve all 5 `/threat-model#policies`, `#scorecard`, `#mitre`, `#playbooks`, `#runbooks` links verbatim.
- Fix any `bg-brand-purple-900` / `bg-brand-gray-850` / `border-brand-gray-750` / `hover:border-brand-purple-400` spotlight card contrast details if needed (they now resolve via Task 1!).

- [ ] **Step 2: Refine shared page-template styles in `assets/css/app.css`**

- Add `.kube-button-soft` (soft violet surface + border for secondary high-value CTAs).
- Polish `.kube-home-hero`, `.kube-blog-hero`, `.kube-labs-hero`, `.kube-roadmap-hero`, `.kube-tools-hero`, and `.kube-library-header` to share cohesive violet radial glow over `#14111d`.
- Tighten dark-mode card/border/input contrast on `.kube-card`, `.kube-tool-card`, `.kube-lab-card`, `.kube-blog-card`, `.kube-image-card`, `.kube-roadmap-track`, `.kube-learning-card`, `.kube-home-search`, `.kube-tool-controls`, `.kube-library-search`, and `.kube-reading` / `.kube-markdown`.
- Ensure `.kube-skip-link` and `:focus-visible` use `#8b5cf6` (`brand-purple-500`) cleanly.

- [ ] **Step 3: Rebuild CSS and verify no PostCSS warnings/errors**

Run: `npm --prefix assets run deploy`
Expected: exit code `0`, `priv/static/assets/app.css` updated cleanly.

- [ ] **Step 4: Commit**

```bash
git add lib/school_house_web/templates/kube_daily/index.html.heex assets/css/app.css priv/static/assets/app.css
git commit -m "style: polish homepage spotlight hierarchy and shared content page styles"
```

---

### Task 4: Extract Threat Model Styles into `assets/css/threat-model.css` & Clean Up Markup

**Files:**
- Create: `assets/css/threat-model.css`
- Modify: `assets/css/app.css`
- Modify: `lib/school_house_web/templates/kube_daily/threat_model.html.heex`

**Interfaces:**
- Consumes: `--kd-*` custom properties and shared `.kube-button-secondary` / `.kube-section-pill` / `.kube-badge` / `.kube-code` classes from Task 1.
- Produces: Complete `.tm-*` class system in `assets/css/threat-model.css` (imported in `assets/css/app.css` right after `flag-icons`), zero `<style>` block inside `threat_model.html.heex`, zero `!important` color overrides, and all static + JS-rendered Threat Model sub-modules migrated onto dual-mode `.tm-*` classes.

- [ ] **Step 1: Create `assets/css/threat-model.css` and import it in `assets/css/app.css`**

- Add `@import "./threat-model.css";` immediately after `@import "flag-icons/css/flag-icons.min.css";` in `assets/css/app.css`.
- In `assets/css/threat-model.css`:
  - Map `--tm-*` variables directly onto `--kd-*` (`--tm-bg-card: var(--kd-surface)`, `--tm-bg-subtle: var(--kd-surface-subtle)`, `--tm-bg-elevated: var(--kd-surface-elevated)`, `--tm-border: var(--kd-border)`, `--tm-border-strong: var(--kd-border-strong)`, `--tm-text-head: var(--kd-text)`, `--tm-text-body: var(--kd-text-muted)`, `--tm-text-muted: var(--kd-text-subtle)`, `--tm-accent: var(--kd-accent)`, `--tm-accent-soft: var(--kd-accent-soft)`, `--tm-accent-border: var(--kd-accent-border)`, `--tm-accent-fg: var(--kd-accent-fg)`, `--tm-accent-text: var(--kd-accent-text)`, `--tm-code-bg: var(--kd-code-bg)`, `--tm-code-fg: var(--kd-code-fg)`).
  - Add semantic-only status/severity tokens for `:root` and `html.dark` (`--tm-critical`, `--tm-critical-bg`, `--tm-critical-border`, `--tm-high`, `--tm-high-bg`, `--tm-high-border`, `--tm-medium`, `--tm-medium-bg`, `--tm-medium-border`, `--tm-info`, `--tm-info-bg`, `--tm-info-border`, `--tm-success`, `--tm-success-bg`, `--tm-success-border`).
  - Style every Threat Model component cleanly with `.tm-*` classes (no `!important` color patches and no `[style*="background: #f8fafc"]` hacks):
    - Hero & compact metric strip (`.tm-hero`, `.tm-stats-grid`, `.tm-stat-card`)
    - Toolbar & sheet tabs & collapsible panel (`.tm-toolbar`, `.tm-sheet-tabs`, `.tm-sheet-tab`, `.tm-search-*`, `.tm-viewport-controls`, `.tm-dropdown`, `.tm-filters-panel`, `.tm-preset-group`)
    - Diagram stage, floating badges & flow stepper (`.tm-stage`, `.tm-scroll-pane`, `.tm-stage-badge`, `.tm-flow-stepper`)
    - 6-Tab Inspector Drawer with mobile full-width overlay + scrim (`.tm-drawer`, `.tm-drawer.is-open`, `.tm-drawer-backdrop`, `.tm-drawer-header`, `.tm-drawer-tabs`, `.tm-drawer-tab`, `.tm-drawer-body`, `.tm-drawer-footer`, `.tm-engine-bar`, `.tm-compliance-card`)
    - Standardized code block chrome (`.tm-code-block`, `.tm-code-bar`, `.tm-code-pre`)
    - Catalog, Policy Library, Controls Matrix table wrapper (`.tm-table-scroll`), Scorecard (dual-mode hero banner instead of jarring dark navy box in light mode!), MITRE Matrix, Playbooks, Bundles (`repeat(auto-fit, minmax(290px, 1fr))` so `390px` never overflows!), Runbooks, Developer Tooling card, Shortcuts modal, Toast.
    - Preserve existing SVG animation keyframes (`svg-pulse`, `dash-flow`, `.highlight-pulse`, `.animated-flow-path`).

- [ ] **Step 2: Remove the `<style>` block (lines 2095–2718) and migrate HTML `style=` attributes in `threat_model.html.heex` to `.tm-*` classes**

- Keep every existing element `id`, `onclick=`, `oninput=`, `onfocus=`, `role=`, and data structure verbatim.
- Update stale comment `<!-- Native 5-Tab Inspector Drawer -->` → `<!-- 6-Tab Inspector Drawer -->`.
- Shorten the 6 drawer tab labels to `Overview`, `Hardening`, `Policy`, `Audit`, `Detection`, `Compliance` (crisp, zero awkward overflow on desktop).
- Replace hardcoded light backgrounds inside drawer Overview (`#f8fafc`, `#fef2f2`), Compliance (`#eff6ff`, `#f0fdf4`, `#faf5ff`), Drawer Footer (`#f8fafc`), and dropdowns with dual-mode `.tm-*` classes.
- Replace hardcoded inline styles inside all Catalog cards, Policy Library cards (8 cards), Scorecard, MITRE Matrix, Playbooks, Bundles (5 cards), Runbooks, and Mix Task doc card with `.tm-*` classes.

- [ ] **Step 3: Migrate the 59 JS-rendered inline `style=` attributes in `threat_model.html.heex` (`<script>` section) to `.tm-*` classes**

- Update HTML template literals inside `renderScorecardItems()`, `renderMitreMatrix()`, `renderActivePlaybook()`, `renderActiveRunbook()`, search autocomplete items, flow stepper steps, and drawer helpers to emit `.tm-*` classes instead of hardcoded light/dark colors.
- Keep genuinely dynamic runtime values (zoom `transform`, ring `stroke-dashoffset`, dynamic heatmap score colors, SVG highlight states) intact.

- [ ] **Step 4: Compile CSS and sanity-check `threat_model.html.heex` syntax & remaining `style=` count**

Run: `npm --prefix assets run deploy && grep -c 'style=' lib/school_house_web/templates/kube_daily/threat_model.html.heex && grep -c '!important' assets/css/threat-model.css || true`
Expected: `npm run deploy` exits `0`; zero `<style>` tags in `threat_model.html.heex`; `style=` count drops from `941` down to only dynamic runtime attributes (target `< 40`); zero `!important` color overrides in `assets/css/threat-model.css`.

- [ ] **Step 5: Commit**

```bash
git add assets/css/threat-model.css assets/css/app.css lib/school_house_web/templates/kube_daily/threat_model.html.heex priv/static/assets/app.css
git commit -m "refactor(threat-model): extract styles to threat-model.css and unify dual-mode UI"
```

---

### Task 5: Threat Model Studio Shell — Sticky Workspace Tabs, Collapsible Toolbar & Hash/Query Precedence

**Files:**
- Modify: `lib/school_house_web/templates/kube_daily/threat_model.html.heex`
- Modify: `assets/css/threat-model.css`

**Interfaces:**
- Consumes: `.tm-*` classes from Task 4, existing global functions in `threat_model.html.heex`.
- Produces:
  - Sticky `.tm-workspace-nav` tab bar with 8 tabs (`diagram`, `catalog`, `policies`, `scorecard`, `mitre`, `playbooks`, `bundles`, `runbooks`) synced with URL `#hash`.
  - Panel wrappers with `data-tm-panel="<key>"` (keeping `#hardening-scorecard-section`, `#mitre-matrix-section`, `#attack-playbooks-section`, `#security-bundles-section`, `#incident-response-section` intact inside their panels).
  - Legacy hash map: `#hardening-scorecard-section` → `scorecard`, `#mitre-matrix-section` → `mitre`, `#attack-playbooks-section` → `playbooks`, `#security-bundles-section` → `bundles`, `#incident-response-section` → `runbooks`.
  - Collapsible `#tm-filters-panel` (collapsed by default) toggled by `#tm-filters-toggle` with `#tm-filters-count` active-filter badge and `Clear filters` button.
  - JS functions: `initWorkspaceTabs()`, `activateWorkspaceTab(tabKey, opts)`, `toggleFiltersPanel(forceOpen)`, `updateFilterBadge()`, `clearDiagramFilters()`, `switchSheet(sheetKey, opts)`, `applyPresetView(viewKey, opts)`, `openInspector(data, slugOrText, opts)` where `opts = { focusDiagram: true }` defaults to switching to `diagram` on user-initiated calls and `false` during silent initial `checkUrlParams()` restore.

- [ ] **Step 1: Add compact hero structure, sticky 8-tab `.tm-workspace-nav`, and wrap the 8 content panels in `threat_model.html.heex`**

- Wrap:
  - `diagram`: toolbar + `#diagram-viewport-container` (including `#inspector-drawer` and `#tm-drawer-backdrop` scrim).
  - `catalog`: 4-Sheet Architecture Guide, Attack Chains P1–P6, Trust Boundaries, Threat Actors TA01–07, Packet & Identity Flow Checkpoints, STRIDE Taxonomy, Controls Matrix C01–C17, and Developer Mix Task card.
  - `policies`: Multi-Engine Policy-as-Code Library (8 cards).
  - `scorecard`: `#hardening-scorecard-section`.
  - `mitre`: `#mitre-matrix-section`.
  - `playbooks`: `#attack-playbooks-section`.
  - `bundles`: `#security-bundles-section`.
  - `runbooks`: `#incident-response-section`.
- Do NOT put `hidden` in static HTML — panels remain visible with JS disabled.
- Set `data-view="<viewKey>"` on every preset pill button (replacing reliance on implicit global `event.target`).

- [ ] **Step 2: Restructure the Diagram Toolbar into primary row + collapsible `#tm-filters-panel`**

- Primary row: 4 sheet tabs (`01 Register`, `02 Attack Chains`, `03 Architecture`, `04 Packet Flow`), Search input (`/`), `#tm-filters-toggle` (`aria-expanded="false"`, `aria-controls="tm-filters-panel"`, containing `#tm-filters-count` badge hidden when count is `0`), Zoom/Reset/Fullscreen/Shortcuts/Export controls.
- Secondary `#tm-filters-panel` (`hidden` by default): Row 1 with Depth (`L0–L3`), Priority, STRIDE, Traffic Flow, and `Clear filters`; Row 2 with Scenario Presets grouped into 3 labeled clusters (`Architecture`, `Flows`, `Attack Chains P1–P6`).
- Style `#diagram-viewport-container` desktop height `clamp(540px, calc(100vh - 230px), 860px)` and mobile height `62vh; min-height: 420px`.
- Style `.tm-workspace-nav` sticky cleanly beneath `.kube-site-header` (`top: var(--kd-header-height)`), scrolling horizontally on narrow viewports with zero page overflow.

- [ ] **Step 3: Implement `initWorkspaceTabs()`, `activateWorkspaceTab()`, `toggleFiltersPanel()`, `updateFilterBadge()`, and `clearDiagramFilters()`, and fix URL hash/query precedence**

- `initWorkspaceTabs()`: adds `.tm-tabs-ready` on `.threat-model-page`, reads `window.location.hash`, resolves legacy IDs, calls `activateWorkspaceTab(resolvedTab || 'diagram', { updateHash: false, scroll: false })`, binds tab clicks + `Left`/`Right` arrow navigation + `hashchange`.
- `updateUrlParams(viewKey)`: builds query params from current state (`sheet`, `view`, `pin`, `level`, `priority`) and appends `window.location.hash` so hashes are never dropped.
- `checkUrlParams()`: reads `?sheet`, `?view`, `?pin`, `?level`, `?priority`; applies ALL present params without returning early after `switchSheet(sheet)` (avoiding `closeInspector()` wiping sibling params), passes `{ focusDiagram: false }` to `switchSheet` / `applyPresetView` / `openInspector` when a valid non-`diagram` hash is active on initial load so the hash tab wins while diagram state loads silently.
- `applyPresetView(viewKey, opts = {})`: removes dependence on implicit `event.target`; updates `.view-pill-btn.active` using `[data-view="${viewKey}"]`; calls `switchSheet(view.sheet, { focusDiagram: false })` if needed and activates `diagram` when `opts.focusDiagram !== false`.
- `switchSheet(sheetKey, opts = {})`, `openInspector(data, slugOrText, opts = {})`, `traceActivePlaybook()`, and `inspectBundleComponents()` switch to `diagram` (and scroll `#diagram-viewport-container` smoothly into view) unless `opts.focusDiagram === false`. Also update keyboard shortcuts `1`–`4` to ensure `diagram` tab is active.
- `closeInspector()` closes drawer + `#tm-drawer-backdrop` scrim cleanly (and pressing `Esc` closes modals/filters/drawer in clean top-down order).
- `updateFilterBadge()`: counts active non-default filters (`currentLevel !== 0`, `currentPriority !== 'all'`, `currentStride !== 'all'`, `currentFlow !== 'off'`, active preset !== `'overview'`), updates `#tm-filters-count`, toggles visibility of count pill and `Clear filters` button. Call it from `setLevel`, `setPriorityFilter`, `setStrideFilter`, `setTrafficFlow`, `applyPresetView`, and `clearDiagramFilters`.
- Toggle `is-open` class on `#inspector-drawer` and `#tm-drawer-backdrop` so mobile overlay scrim opens/closes cleanly without inline `transform` hacks.

- [ ] **Step 4: Rebuild CSS and verify JS has no syntax errors**

Run: `npm --prefix assets run deploy && node -e "const fs=require('fs');const h=fs.readFileSync('lib/school_house_web/templates/kube_daily/threat_model.html.heex','utf8');const m=[...h.matchAll(/<script>([\s\S]*?)<\/script>/g)];if(!m.length)throw new Error('no inline script');new Function(m[m.length-1][1]);console.log('JS syntax OK, blocks:',m.length);"`
Expected: `npm run deploy` exits `0` and prints `JS syntax OK`.

- [ ] **Step 5: Commit**

```bash
git add lib/school_house_web/templates/kube_daily/threat_model.html.heex assets/css/threat-model.css priv/static/assets/app.css
git commit -m "feat(threat-model): add hash-synced workspace tabs, collapsible filters, and URL precedence fixes"
```

---

### Task 6: Static Export, Playwright Functional Tests & Visual Verification

**Files:**
- Create: `assets/tests/ui-redesign.spec.js`
- Fix any visual/contrast/overflow defects surfaced by Playwright or screenshot inspection across earlier files (if found).

**Interfaces:**
- Consumes: Exported `_site/` produced by `mix assets.deploy && mix kubedaily.export`.
- Produces: Verified passing `assets/tests/ui-redesign.spec.js`, honest report of pre-existing `assets/tests/static.spec.js` results, and inspected desktop (`1440×900`) + mobile (`390×844`) light/dark screenshots saved under `<artifact_dir>/scratch/screenshots/`.

- [ ] **Step 1: Write `assets/tests/ui-redesign.spec.js`**

Tests to include:
1. `theme toggle works in static export, persists on reload, and survives blocked localStorage` — asserts `app.js` is absent in exported HTML, clicks `#theme-toggle` once, asserts `html.dark` flips and header computed background is dark (`rgb(20, 17, 29)` / alpha), reloads and confirms persistence, then mocks `localStorage.setItem` throwing `SecurityError` and asserts clicking `#theme-toggle` still flips `html.dark`, updates `aria-pressed` and `meta[name="theme-color"]` without pageerror.
2. `no horizontal overflow on mobile 390x844 across all public pages` — visits `/`, `/tools/`, `/labs/`, `/blog/`, `/roadmap/`, `/docker-images/`, `/threat-model/` and asserts `document.documentElement.scrollWidth <= window.innerWidth` on every route.
3. `homepage spotlight cards have resolved dark backgrounds and all 5 hash links activate the right studio tab` — verifies `.kube-threat-spotlight` card computed `backgroundColor` is non-transparent (`rgb(29, 25, 42)`), clicks/visits `/threat-model/#policies`, `#scorecard`, `#mitre`, `#playbooks`, `#runbooks` and asserts the corresponding `[data-tm-panel="..."]` is visible and its workspace tab has `aria-selected="true"`.
4. `threat model collapsible filters panel starts collapsed and tracks active count` — asserts `#tm-filters-panel` is hidden on load, opens it via `#tm-filters-toggle`, clicks `L2` + `Pri 1`, asserts `#tm-filters-count` shows `2`, clicks `Clear filters`, asserts count badge hides.
5. `hash tab wins over query params on initial load without dropping hash or sibling params` — loads `/threat-model/?sheet=attack-chains&level=2&priority=pri-1&pin=p1#policies`, asserts `policies` tab remains active and visible, `window.location.hash === '#policies'`, and switching to `Diagram` reveals `attack-chains` loaded with `L2`, `pri-1`, and no uncaught `pageerror`.
6. `traceActivePlaybook and sheet switch auto-focus diagram tab; 6-tab inspector drawer works in light & dark modes` — opens `#playbooks`, clicks `#playbook-diagram-btn`, asserts `diagram` tab is active; opens inspector drawer, asserts all 6 tabs (`Overview`, `Hardening`, `Policy`, `Audit`, `Detection`, `Compliance`) render and dark-mode Compliance/Overview boxes are not white (`rgb(255, 255, 255)`).
7. `captures desktop and mobile screenshots in light and dark mode` (or separate quick Playwright script saving to scratch dir) for `/`, `/threat-model/`, `/threat-model/#scorecard`, `/threat-model/#policies`, `/tools/`, `/labs/`.

- [ ] **Step 2: Run full asset deploy + static export**

Run: `mix assets.deploy && mix kubedaily.export`
Expected: exit code `0`, `_site/` populated with all routes.

- [ ] **Step 3: Serve `_site/` locally on `127.0.0.1:4180`, run `ui-redesign.spec.js` and `static.spec.js`, and capture screenshots**

Run against local Python/HTTP static server pointing at `_site/` (ensure server is stopped cleanly afterwards).
- Run: `SITE_URL=http://127.0.0.1:4180 npm --prefix assets run test:browser -- ui-redesign.spec.js`
  Expected: PASS (all tests green, 0 `pageerror`s).
- Run: `SITE_URL=http://127.0.0.1:4180 npm --prefix assets run test:browser -- static.spec.js`
  Expected: record exact pass/fail output (noting pre-existing stale selectors on lines 11 and 55 if they fail).

- [ ] **Step 4: Visually inspect captured screenshots with `read_file`**

Inspect desktop (`1440×900`) and mobile (`390×844`) screenshots in both light and dark modes for:
- KubeDaily logo visibility in dark mode header
- Header alignment & active pill contrast
- Homepage spotlight card elevation & hero CTA hierarchy
- Threat Model Studio above-the-fold fit (hero + workspace tabs + primary toolbar + SVG diagram visible)
- Collapsible Filters & Presets panel layout
- 6-Tab Inspector Drawer contrast & tab fit (desktop & mobile)
- Scorecard, Policies, MITRE, Playbooks, Bundles, Runbooks dual-mode readability

Fix any visual defects found, re-export, and re-verify before committing.

- [ ] **Step 5: Commit verified tests and any polish fixes**

```bash
git add assets/tests/ui-redesign.spec.js
git commit -m "test(ui): add Playwright verification for unified design system and Threat Model Studio"
```

---

## Self-Review Check

- **Spec coverage:**
  - §5.1 Tokens & shared classes → Task 1
  - §5.2 Header, footer, white-backed wordmark, static-safe theme toggle, `dark-mode.js` dedup → Task 2
  - §5.3 Homepage spotlight & CTA hierarchy + content pages polish → Task 3
  - §5.4 Stylesheet extraction (`threat-model.css`), hero, toolbar, 6-tab drawer, sub-modules → Task 4
  - §5.4 Sticky 8-tab workspace switcher, no-JS fallback, collapsible Filters & Presets, `#hash`/query-param precedence, `applyPresetView` `event` bug fix → Task 5
  - §5.5 Build, static export, Playwright verification, screenshot audit, flagging stale `static.spec.js` assertions → Task 6
- **Review Focus:** All 5 failure modes (`localStorage` throwing, dev-mode double toggle, hash + query-param conflict, implicit `event` / auto-focus diagram, white-backed SVG logo) are covered by tasks and explicit checks/tests.
- **No placeholders / no transcripts:** Every task lists exact files, exact color values/tokens, exact JS signatures, concrete verification commands, and commit messages.
