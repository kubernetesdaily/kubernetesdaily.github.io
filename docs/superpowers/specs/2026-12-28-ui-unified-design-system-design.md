# KubeDaily Unified Design System & Threat Model Studio Redesign

**Date:** 2026-12-28
**Status:** Approved (2026-12-28)
**Scope:** Option B — Unified Design System + Studio Shell (Deep Slate-Violet dark ramp + Vivid Violet accent)

## 1. Intent and Why

KubeDaily currently presents two disconnected visual systems with several silent CSS/theme bugs that hurt readability, hierarchy, and usability:

1. **Undefined Tailwind tokens:** `lib/school_house_web/templates/kube_daily/index.html.heex` uses `brand-gray-850`, `brand-purple-400`, `brand-purple-500`, and `brand-purple-900`, none of which exist in `assets/tailwind.config.js`. As a result, the Threat Model spotlight cards and accents silently drop their backgrounds and borders.
2. **Undefined shared component classes:** `lib/school_house_web/templates/kube_daily/threat_model.html.heex` relies heavily on `.kube-button-secondary`, `.kube-section-pill`, `.kube-badge`, and `.kube-code`, none of which are defined in `assets/css/app.css` or `threat_model.html.heex`. Inactive sheet tabs, zoom buttons, export triggers, and copy/download buttons inherit solid primary `.kube-button` styling, flattening visual hierarchy.
3. **Broken dark-mode shell & static-export gap:** `_header.html.heex` renders with a light-only background (`bg-white/95`) even in dark mode and provides no theme toggle. `lib/mix/tasks/kubedaily.export.ex` strips `assets/app.js` during static export, so `assets/js/dark-mode.js` never runs in the exported `_site/`.
4. **Two clashing palettes & inline-style sprawl:** The main site uses KubeDaily purple (`#7c6f89` / `#caa2f5`) and neutral slate (`#22272e`–`#3d4449`), while `threat_model.html.heex` mixes bright blue (`#3b82f6`), deep indigo (`#120f1e`), 941 `style=` attributes (882 in HTML markup + 59 in JS templates), 114 hardcoded light backgrounds (`#f8fafc`, `#fef2f2`, etc.), and `!important` dark-mode overrides.
5. **Threat Model Studio density & broken deep links:** Three stacked toolbar rows (including a 20-pill preset strip) push the interactive SVG diagram down the viewport, and six full modules sit stacked in a single 5,918-line scrolling page with no section switcher. All five deep links from `index.html.heex` (`/threat-model#policies`, `#scorecard`, `#mitre`, `#playbooks`, `#runbooks`) target non-existent IDs.
6. **Global transition rule:** `assets/css/app.css` sets `body, body * { transition: background-color 0.25s ease, color 0.25s ease; }`, adding unnecessary transitions across SVG internals and interactive hover states.

This redesign unifies the visual language across the entire KubeDaily site, fixes the broken tokens/classes/dark-mode toggle, and turns the Threat Model Studio into a calm, navigable workspace — without changing Phoenix routes, data schemas, or URL query parameters.

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- Define every missing color token and shared utility class so no template silently falls back or loses contrast in light or dark mode.
- Add an accessible, persistent light/dark theme toggle in `_header.html.heex` that works identically in both Phoenix dev/server mode and the static Pages export (`mix kubedaily.export`).
- Unify `threat_model.html.heex` onto KubeDaily's violet/slate palette (reserving red/amber/emerald/cyan strictly for threat severity, priority, status, and flow overlays) and extract its CSS into `assets/css/threat-model.css`.
- Reduce Threat Model Studio clutter: tighten the hero, collapse filters/presets into a toggleable panel with an active-filter count badge, and organize the eight major sections into a sticky workspace tab switcher with URL hash sync (fixing all five homepage `#...` links).
- Refine the 6-tab Inspector Drawer (fixing the stale `5-Tab` comment, shortening tab labels so they fit cleanly without awkward scrolling on desktop, full-width slide-over on mobile, and eliminating hardcoded light backgrounds in dark mode).
- Tighten layout, surface hierarchy, focus states, and button hierarchy across `index`, `tools`, `labs`, `blog`, `roadmap`, `docker_images`, and `about`.

### Non-Goals
- Splitting `/threat-model` into multiple Phoenix routes or changing `SchoolHouse.PublicPages` / `sitemap.xml`.
- Rewriting `priv/static/kubedaily/js/threat-model-data.js`, `priv/static/kubedaily/tools.js`, `lib/mix/tasks/kubedaily.drawio.ex`, or regenerating `.drawio`/`.svg`/`.png` diagram assets.
- Modularizing the Threat Model JavaScript application into esbuild ES modules.
- Rewriting page copy or changing the KubeDaily brand logo/wordmark.
- Fixing pre-existing unrelated test assertions in `assets/tests/static.spec.js` (specifically line 11 `'Start with Docker'` and line 55 `'Looking for a tool instead?'` — flag both in verification results rather than silently rewriting test intent).

### Anti-Goals
- Introducing new runtime JS frameworks or external icon/font CDN dependencies (keep the static site self-contained and fast).
- Breaking existing Threat Model query-string deep links (`?sheet=...`, `?view=...`, `?pin=...`, `?level=...`, `?priority=...`), JS-called DOM IDs, or inline `onclick=` handlers.
- Leaving `!important` color-override patches in `threat-model.css` or hardcoded light card backgrounds that wash out in dark mode.
- Causing horizontal overflow on `390×844` mobile viewports on any public page.
- Making JS-disabled browsing lose Threat Model content (all workspace panels remain readable when JS is absent).

## 3. Constraints

- **Build pipeline:** `assets/package.json` runs `postcss css/app.css -o ../priv/static/assets/app.css` via `postcss-import`, `postcss-nested`, `tailwindcss` 3.1.8, `autoprefixer`, and `postcss-url`. `mix assets.deploy` runs that command, `esbuild default --minify`, `cp -r assets/static priv`, and `phx.digest`.
- **Static export:** `mix kubedaily.export` renders every public route into `_site/` and explicitly strips `<script defer phx-track-static src=".../assets/app.js"></script>`. Any client-side behavior required on GitHub Pages (such as the theme toggle) must live in `assets/static/kubedaily-site.js` (loaded at `/kubedaily-site.js` in `root.html.heex`) and be copied to `priv/static/kubedaily-site.js` (via `mix assets.deploy`).
- **Pre-paint theme init:** `assets/js/initialize-theme.js` runs synchronously in `<head>` (via `/assets/initialize-theme.js`, NOT stripped by export) and adds `dark` to `<html>`.
- **Tailwind content scan:** `assets/tailwind.config.js` scans `../lib/school_house_web/**/*.ex`, `../lib/school_house_web/**/*.heex`, and `./js/**/*.js`. It does not scan `priv/static/kubedaily/tools.js` or `assets/static/kubedaily-site.js` — classes added only inside those JS files must be defined as regular CSS classes in `assets/css/`.
- **Existing Threat Model JS:** `threat_model.html.heex` wires interactivity via element IDs and global functions (`switchSheet`, `applyPresetView`, `openInspector`, `closeInspector`, `switchDrawerTab`, `traceActivePlaybook`, `inspectBundleComponents`, `renderScorecardItems`, `renderMitreMatrix`, `renderActivePlaybook`, `renderActiveRunbook`, etc.). Those IDs and function signatures remain intact.
- **Playwright config:** `assets/playwright.config.js` runs tests against `SITE_URL || http://127.0.0.1:4180` using Chrome.

## 4. Approaches Considered

1. **Option A — Surgical Polish & Bug Fixes**
   Define missing Tailwind tokens, add dark-mode header styles + theme toggle in `kubedaily-site.js`, remove the global `body *` transition, and adjust contrast in place.
   *Tradeoff:* Fastest and lowest risk, but leaves the 3-row toolbar, stacked 6-tool scroll, 941 inline `style=` attributes, undefined `.kube-button-secondary` / `.kube-section-pill` / `.kube-badge` hierarchy flaws, and purple-vs-blue palette split unresolved.

2. **Option B — Unified Design System + Studio Shell (Selected)**
   Everything in Option A, plus: unify KubeDaily's violet/slate tokens across `tailwind.config.js`, `assets/css/app.css`, and a new `assets/css/threat-model.css` (migrating inline styles and `!important` patches out of `threat_model.html.heex`), define missing shared component classes, add a collapsible toolbar panel and sticky hash-synced workspace tab bar inside `/threat-model`, refine the 6-tab inspector drawer, and polish shared layouts/CTAs across all site templates.
   *Tradeoff:* Medium scope across CSS, templates, and `kubedaily-site.js`, delivering a cohesive site-wide upgrade and dramatically calmer Threat Model Studio while keeping routes, data files, and existing JS contracts intact.

3. **Option C — Multi-Page Split & Full Site Overhaul**
   Split `/threat-model` into separate sub-routes, modularize inline JS into ES bundles, and redesign every template from scratch with custom icon libraries.
   *Tradeoff:* Cleanest long-term architecture, but disproportionately high churn across routing, static export, sitemap, deep links, and contributor docs for modest visual gain over Option B.

**Why Option B:** Chosen by the user. It fixes every real styling bug discovered during recon, aligns the entire site on one visual system, and makes the Threat Model Studio significantly easier to navigate without breaking URLs, exports, or contributor workflows.

## 5. Design Details

### 5.1 Unified Design Tokens (`assets/tailwind.config.js` + `assets/css/app.css`)

- Shift KubeDaily's entire dark surface ramp in `assets/tailwind.config.js` onto one cohesive **Deep Slate-Violet** hierarchy (confirmed by user in preview):
  - `brand-gray-900`: `#14111d` (darkest ground, heroes, Threat Model spotlight backdrop, footer)
  - `brand-gray-850`: `#1d192a` (new token — elevated dark cards, inspector drawer, spotlight cards sitting *above* `900`)
  - `brand-gray-800`: `#252035` (elevated toolbars, inputs, active pills, secondary panels)
  - `brand-gray-750`: `#342d49` (subtle dark borders — replaces existing `#3c4349`)
  - `brand-gray-700`: `#483e66` (strong dark borders/dividers; `body.dark:bg-body-dark` uses `#181423` via `backgroundColor.body.dark`)
  - Keep light gray keys (`100`–`650`) present and coherent with subtle cool slate-violet tinting for light mode (`--kd-bg: #f7f5fb`, `--kd-surface: #ffffff`, `--kd-surface-elevated: #f0edf7`, `--kd-border: #e2dced`, `--kd-border-strong: #cbc1de`).
- Standardize primary brand accent on **Vivid Violet** (confirmed by user in preview), upgrading legacy muted `#7c6f89` across KubeDaily:
  - `brand-purple-900`: `#2e1d47`
  - `brand-purple-800`: `#6d28d9` (drives `bg-purple`, `text-purple`, `.kube-button`, links, active indicators — `7.3:1` white-on-fill, `5.3:1` on `brand-purple-100`)
  - `brand-purple-700`: `#5b21b6` (hover/pressed state in light mode)
  - `brand-purple-600`: `#7c3aed` (primary solid CTA in dark mode — `5.7:1` white-on-fill)
  - `brand-purple-500`: `#8b5cf6` (focus rings, active borders)
  - `brand-purple-400`: `#a78bfa` (dark hover borders, accents)
  - `brand-purple-300`: `#c4b5fd` (dark accent text, chips — `10.0:1` on `#14111d`)
  - `brand-purple-200`: `#ddd6fe`
  - `brand-purple-100`: `#ddd6fe` or `#ede9fe` — use `#ddd6fe` (`brand-purple-100`) so `text-brand-purple-100` on dark heroes stays clearly lavender-violet (`13.4:1` on `#14111d`) while `text-purple` (`#6d28d9`) on `bg-brand-purple-100` keeps `5.3:1` WCAG AA contrast; update `<meta name="theme-color">` in `root.html.heex` to `#6d28d9` (and dynamically sync to `#14111d` in dark mode).
  - *Builder note:* Since `tailwind.config.js` is shared with legacy ElixirSchool templates, verify no legacy route suffers contrast regression from the updated `brand-purple-800` / `brand-gray-700..900` values (we expect cleaner contrast across all routes).
- Define CSS custom properties on `:root` and `html.dark` in `assets/css/app.css` (e.g., `--kd-bg`, `--kd-surface`, `--kd-surface-subtle`, `--kd-surface-elevated`, `--kd-border`, `--kd-border-strong`, `--kd-text`, `--kd-text-muted`, `--kd-text-subtle`, `--kd-accent`, `--kd-accent-hover`, `--kd-accent-soft`, `--kd-accent-fg`, `--kd-code-bg`, `--kd-code-fg`). Map `--tm-*` variables in `assets/css/threat-model.css` directly onto `--kd-*` so the whole site shares one source of truth.
- Semantic severity/status tokens (used only for threat priority, controls, flow overlays, compliance status, and Red/Blue playbooks): `--tm-critical` (red/rose), `--tm-high` (orange/amber), `--tm-medium` (yellow), `--tm-info` (cyan/sky), `--tm-success` (emerald).
- Remove the global `body, body * { transition: background-color 0.25s ease, color 0.25s ease; }` rule in `assets/css/app.css`. Scope transitions explicitly to `body`, buttons, links, cards, drawer/popover transforms, and interactive inputs (respecting existing `@media (prefers-reduced-motion: reduce)`).
- Define the missing shared utility classes in `assets/css/app.css`:
  - `.kube-button-secondary`: subtle bordered surface button matching light/dark `--kd-*` tokens, distinct from solid primary `.kube-button`.
  - `.kube-section-pill`: crisp compact pill label (`display: inline-flex`, subtle accent tint background, hairline border, uppercase tracking).
  - `.kube-badge`: compact rounded metadata chip (`display: inline-flex`, `align-items: center`, `border-radius: 9999px`, `font-size: 0.7rem`, `font-weight: 700`).
  - `.kube-code`: inline monospace code pill with light/dark surface contrast.
  - `.kube-stat-card` / `.kube-stat-value` / `.kube-stat-label`: shared metric tile styling.

### 5.2 Header, Footer & Dual-Mode Theme Toggle

- **Header (`lib/school_house_web/templates/layout/_header.html.heex` + `assets/css/app.css`):**
  - Style `.kube-site-header` for both light and dark modes (`bg-white/90 dark:bg-brand-gray-900/90 border-b border-brand-gray-200 dark:border-brand-gray-700/80 backdrop-blur-md`).
  - Group right-side utility controls (`.kube-header-actions`): accessible theme toggle button (`#theme-toggle`, `type="button"`, `aria-label="Toggle dark mode"`, `aria-pressed="false"`) containing crisp inline sun/moon SVGs, plus the GitHub link.
  - On mobile (`<1024px`), place brand + compact theme toggle on the top row, and keep `.kube-nav-menu` horizontally scrollable inside the header with zero page-level horizontal overflow (`scrollWidth <= innerWidth` at `390px`).
  - Active nav link (`[aria-current="page"]`): crisp soft violet pill in light mode and subtle translucent violet pill in dark mode.
  - Note: KubeDaily wordmark SVG — verify visibility in dark mode (give `.kube-brand` a subtle rounded light pill or dark-mode SVG filter/surface if the logo has dark ink on transparent background; check the SVG contents during implementation and choose the cleanest treatment).
- **Theme Toggle Logic (`assets/static/kubedaily-site.js` + `assets/js/dark-mode.js`):**
  - Move theme toggle state/binding into `assets/static/kubedaily-site.js` so it works on both Phoenix server pages and `_site/` static exports (where `app.js` is stripped).
  - Read initial state from `document.documentElement.classList.contains('dark')` (set pre-paint by `initialize-theme.js`), sync `#theme-toggle`'s `aria-pressed` and icon visibility, toggle `html.dark` and persist `localStorage.theme` (`'dark'` / `'light'`) inside a `try/catch`, and also update `<meta name="theme-color">`.
  - Guard `assets/js/dark-mode.js` (remove the duplicate click listener / let `kubedaily-site.js` own `#theme-toggle`) so Phoenix dev mode never double-toggles. Keep the `preload` class removal timeout in `dark-mode.js` (or move it to `kubedaily-site.js` so static export transitions smoothly too).
  - Keep `assets/static/kubedaily-site.js` as the single source of truth; copy to `priv/static/kubedaily-site.js` via `mix assets.deploy` (also confirm whether `priv/static/kubedaily/kubedaily-site.js` is still referenced anywhere and leave it untouched unless needed).
- **Footer (`_footer.html.heex` + `app.css`):**
  - Refine dark surface layering, heading contrast, link hover state, and responsive grid spacing using the unified slate-violet palette.

### 5.3 Site-Wide Pages Polish

- **`index.html.heex`:**
  - All Threat Model spotlight cards (`bg-brand-gray-850`, `border-brand-gray-750`, `bg-brand-purple-900/60`, `hover:border-brand-purple-400`) now render properly via the extended `tailwind.config.js` tokens, plus remove the inline `style="background: #a855f7; color: #fff;"` on the spotlight CTA in favor of `.kube-button`.
  - Clarify hero CTA hierarchy: 1 primary CTA (`Explore 24 Master Labs`), 1 accented/soft secondary (`Interactive Threat Model`), and 2 understated text/outline links (`Browse 340+ Tool Stack`, `1,000-Item Roadmap`).
  - Refine `.kube-home-search`, `.kube-pillar-card`, `.kube-track-card`, and `.kube-home-path` borders, hover lift, and focus rings so dark and light modes share identical polish.
  - Keep all existing `/threat-model#policies`, `#scorecard`, `#mitre`, `#playbooks`, `#runbooks` links — they now resolve to live Threat Model Studio tabs.
- **`tools.html.heex`, `labs.html.heex`, `blog.html.heex`, `roadmap.html.heex`, `docker_images.html.heex`, `about.html.heex`:**
  - Refine shared classes in `assets/css/app.css` (heroes, tool controls, search inputs, cards, badges, dark-mode borders, reading prose/code blocks, roadmap accordions, docker-images category nav, empty states) without altering HTML structure, copy, or Playwright selectors.
  - Note: `.kube-library-header`, `.kube-labs-hero`, `.kube-blog-hero`, `.kube-roadmap-hero`, `.kube-tools-hero`, and `.kube-home-hero` share a cohesive dark gradient-grid aesthetic — unify their subtle violet glow and border tokens via shared styling.
  - Ensure `about.html.heex` reads crisply with proper `.kube-reading` spacing and dark-mode contrast.
- **Keep `kube-page-header` / `app.css` duplicate rules cleaned up:** consolidate duplicate `.kube-code-wrapper` / `.kube-copy-code` rules in `assets/css/app.css` so line 614–616 doesn't conflict with line 956–958.

### 5.4 Threat Model Studio Architecture (`assets/css/threat-model.css` + `threat_model.html.heex`)

#### Stylesheet Extraction
- Create `assets/css/threat-model.css` and import it from `assets/css/app.css` via `@import "./threat-model.css";` (placed right after `@import "flag-icons/css/flag-icons.min.css";` so `postcss-import` handles it cleanly, with all Threat Model rules scoped under `.tm-*` / `.threat-model-page` so they don't leak to other pages and don't need `!important`).
- Move the entire 623-line `<style>` block (lines 2095–2718 of `threat_model.html.heex`) out of the template into `assets/css/threat-model.css`.
- Replace HTML `style=` attributes across `threat_model.html.heex` (lines 1–2094) and the 59 JS-generated inline styles (lines 2720+) with semantic `.tm-*` classes (`tm-card`, `tm-badge`, `tm-badge--critical`, `tm-code-block`, `tm-code-header`, `tm-toolbar`, `tm-drawer`, etc.), removing brittle `[style*="background: #f8fafc"]` dark-mode selectors and `!important` overrides.
- Exception: genuinely dynamic runtime styles computed by JS (zoom `transform`, drawer open/close state via class toggle, heatmap cell intensity colors, SVG stroke highlights, dynamic percentage ring `stroke-dashoffset`) may remain as minimal CSS variables, utility classes, or targeted inline styles.

#### Compact Hero
- Reduce top/bottom padding and font-scale bulk on `.kube-page-header` inside the Threat Model page so users see the Studio tabs and diagram above the fold on a `1440×900` laptop/desktop screen.
- Present the 7 metric tiles (`4 Diagram Sheets`, `L0–L3`, `TA01–07`, `TO01–32`, `AV01–32`, `C01–30`, `P1–P6`) as a sleek, compact horizontal stat strip with `font-variant-numeric: tabular-nums`.

#### Sticky Workspace Tab Switcher (`.tm-workspace-nav`)
- Place a sticky horizontal workspace bar below the compact hero (offset cleanly beneath `.kube-site-header` using a measured/shared `--kd-header-height` offset, or non-overlapping `top` value on desktop and mobile):
  - `diagram` (`#diagram`) — **Diagram** (default active): Collapsible toolbar + 4-sheet SVG viewport + 6-tab Inspector Drawer
  - `catalog` (`#catalog`) — **Catalog**: 4-Sheet Guide, Attack Chains P1–P6, Trust Boundaries, Threat Actors TA01–07, Flow Checkpoints, STRIDE Taxonomy, Controls Matrix C01–C17, and Developer Mix Task tooling card
  - `policies` (`#policies`) — **Policies**: Multi-Engine Policy-as-Code Library (8 policy cards with Kyverno / CEL / Gatekeeper switchers)
  - `scorecard` (`#scorecard`) — **Scorecard**: Cluster Hardening Scorecard & Posture Auditor (`#hardening-scorecard-section` preserved inside)
  - `mitre` (`#mitre`) — **MITRE**: MITRE ATT&CK® for Containers Matrix Heatmap (`#mitre-matrix-section` preserved inside)
  - `playbooks` (`#playbooks`) — **Playbooks**: Red/Blue Team Attack Simulation Playbooks (`#attack-playbooks-section` preserved inside)
  - `bundles` (`#bundles`) — **Bundles**: 1-Click Production Security Bundles (`#security-bundles-section` preserved inside)
  - `runbooks` (`#runbooks`) — **Runbooks**: Incident Response & Containment Runbooks (`#incident-response-section` preserved inside)
- Behavior:
  - **Progressive enhancement:** panels are NOT hidden in static HTML when JS is disabled. Once JS initializes (`initWorkspaceTabs()`), it adds a `.tm-tabs-ready` class on `.threat-model-page`, reads `window.location.hash` (also mapping legacy section IDs like `#hardening-scorecard-section` → `scorecard`, `#mitre-matrix-section` → `mitre`, etc.), activates the matching panel, and updates `aria-selected` / `hidden`.
  - **Hash & query-param precedence (builder-check call):**
    - On initial load, when a valid non-`#diagram` workspace hash is present (e.g. `/threat-model?sheet=attack-chains&pin=p1#policies`), the **hash tab wins**: `checkUrlParams()` still loads the requested SVG/sheet/pin/level/priority state silently via an internal `{ focusDiagram: false }` option so the diagram is pre-loaded without yanking the user off the `#policies` tab.
    - Fix `updateUrlParams()` to preserve `window.location.hash` on every call (currently drops `#hash`) and avoid wiping sibling query params when `switchSheet()` calls `closeInspector()` during `checkUrlParams()`.
    - Exact supported query params remain `?sheet`, `?view`, `?pin`, `?level`, and `?priority` (no new `?node=` alias).
  - Clicking a workspace tab switches the visible panel and updates the URL hash via `history.replaceState` (preserving existing query params like `?sheet=...`!). Listening to `hashchange` handles browser back/forward and in-page hash jumps.
  - **Auto-focus Diagram:** user-initiated interactive actions from another tab that navigate into the diagram (`switchSheet`, `applyPresetView`, `openInspector`, `traceActivePlaybook`, `inspectBundleComponents`) pass/default to `{ focusDiagram: true }`, switching to the `diagram` tab first, scrolling the viewport stage smoothly into view, and preserving the exact sheet/node/flow state.
  - Give the 8 tab labels clear short names with subtle compact count chips where helpful (no heavy emoji clutter in the primary nav bar).
  - Keyboard: `Left`/`Right` arrows navigate tabs when focused inside `.tm-workspace-nav`. Existing global diagram shortcuts (`1`–`4`, `/`, `l`, `p`, `+`, `-`, `0`, `f`, `?`, `Esc`) continue to work and only fire outside inputs/textareas/selects; `1`–`4` also ensure the `diagram` tab is active.

#### Tighter Diagram Toolbar (Collapsible Filters & Presets)
- **Primary Row (always visible):**
  - 4 Sheet Tabs (`01 Register`, `02 Attack Chains`, `03 Architecture`, `04 Packet Flow`) styled with clean segmented/tab styling (active tab violet accent, inactive tabs quiet `.tm-sheet-tab` — no more solid purple wall).
  - Live Search input with autocomplete dropdown (`/` shortcut).
  - Compact viewport controls group (`−`, `100%`, `+`, `Reset`, Fullscreen, Shortcuts, `Export ▾`).
  - **`Filters & Presets` toggle button** (`aria-expanded`, `aria-controls="tm-filters-panel"`) with a live count badge showing active non-default filters (`level !== 0`, `priority !== 'all'`, `stride !== 'all'`, `flow !== 'off'`, or active non-default preset).
- **Collapsible Secondary Panel (`#tm-filters-panel`, collapsed by default):**
  - Row 1: Depth (`L0–L3` segmented control), Priority (`All`, `Pri 1`, `Pri 2`, `Pri 3`, `Info`), STRIDE (`All`, `S`–`E`), Traffic Flow (`Off`, `Ingress`, `Egress`, `Attack`), plus a one-click `Clear filters` button when any filter is active.
  - Row 2: Scenario Presets organized into three labeled visual groups instead of one flat 20-pill strip:
    - *Architecture:* Overview, Layered Architecture, Identity & Admin, Supply Chain Zone, Worker Isolation, Control Plane, Datastore & KMS, Worker Nodes, Threat Actors, Kernel & eBPF
    - *Flows:* API Request Flow, Ingress & Egress, CI/CD Supply Flow, Host Breakout & Telemetry
    - *Attack Chains:* P1 Ingress, P2 Token Abuse, P3 Supply Chain, P4 Host Breakout, P5 Cloud IMDS, P6 Secrets Harvest
- **Diagram Stage (`#diagram-viewport-container`):**
  - Desktop height: `height: clamp(540px, calc(100vh - 230px), 860px)` so the diagram fills the viewport cleanly without forcing double-scroll. Mobile height: `height: 62vh; min-height: 420px`.
  - Clean floating badge header + flow stepper card using translucent dark-glass tokens that work legibly over both light and dark canvases.
  - Keep existing SVG inline rendering, pan/drag, zoom, pulse highlights, and animated flow paths unchanged.

#### Refined 6-Tab Inspector Drawer
- Update the stale HTML comment (`Native 5-Tab Inspector Drawer` → `6-Tab Inspector Drawer`).
- Widen slightly on desktop (`width: min(490px, 100%)`) and make it full-width overlay on mobile (`<= 768px`) with backdrop scrim so closing on mobile feels effortless.
- Shorten tab labels to fit cleanly in one row on desktop: `Overview`, `Hardening`, `Policy`, `Audit`, `Detection`, `Compliance`.
- Replace hardcoded `#f8fafc`, `#fef2f2`, `#eff6ff`, `#f0fdf4`, `#faf5ff` backgrounds inside the drawer Overview, Motive, Associated Attack Vectors, Compliance cards, and Footer with semantic dual-mode tokens (`--tm-surface-subtle`, tinted semantic surface variables that adapt in both light and dark mode).
- Standardize code-block presentation (`.tm-code-block` + `.tm-code-bar` with filename/type label, copy, download) across the Inspector Drawer, Policy Library cards, Red/Blue Playbooks, Incident Response Runbooks, and Mix Task documentation.

#### Sub-Module Visual Unification (Catalog, Policies, Scorecard, MITRE, Playbooks, Bundles, Runbooks)
- **Catalog:** Clean responsive card grids with subtle violet-neutral borders, semantic top-accent stripes (emerald/red/violet/cyan only where meaningful), consistent card footers pinned with flex column layout, and readable table styling for the Controls Matrix (horizontal scroll wrapper on mobile).
- **Policies:** Clean 2-column (1-column on mobile) card grid with unified engine switcher segmented bar (`Kyverno`, `CEL`, `Gatekeeper`) and standardized terminal preview block.
- **Scorecard:** Replace jarring mismatched dark navy banner in light mode with a cohesive elevated card matching `--tm-surface` / slate-violet accent banner, crisp SVG ring gauge, tabular numbers, clear domain filter pills, and dual-mode checklist items (no inline JS color hardcoding that breaks light or dark mode).
- **MITRE Matrix:** Cohesive dark-or-dual-mode matrix container using `--tm-*` tokens, clean sticky tactic headers, clear heatmap risk legend (Critical red, High orange, Medium yellow), and crisp horizontal scroll styling.
- **Playbooks & Runbooks:** Unified terminal header bar (clean filename label + copy/download actions, dropping decorative traffic-light circles if overly noisy or keeping minimal muted dots), clear Red vs Blue segmented mode toggle, and accessible contrast in both themes.
- **Bundles:** Even-height responsive card grid (`repeat(auto-fit, minmax(300px, 1fr))` so `390px` mobile never overflows!), clear semantic top accent, aligned Download / Copy / Inspect action bar.

### 5.5 Verification Plan

1. **Asset build:** Run `mix assets.deploy` (or verify `npm --prefix assets run deploy` + `cp -r assets/static priv` + `esbuild` + `phx.digest`) with zero CSS/PostCSS errors and confirm `assets/static/kubedaily-site.js` matches `priv/static/kubedaily-site.js`.
2. **Static export:** Run `mix kubedaily.export` and verify `_site/` builds all routes cleanly (HTTP 200).
3. **Playwright tests & visual audit:**
   - Run existing `assets/tests/static.spec.js` against the exported `_site/` served locally (reporting pre-existing stale assertions on line 11 `'Start with Docker'` and line 55 `'Looking for a tool instead?'` honestly if unchanged).
   - Add targeted Playwright checks covering:
     - Light/dark theme toggle in header works in static export (`app.js` absent), updates `html.dark`, persists across reload, and header background adapts properly.
     - No horizontal overflow at `390×844` on `/`, `/tools/`, `/labs/`, `/blog/`, `/roadmap/`, `/docker-images/`, and `/threat-model/`.
     - Homepage Threat Model spotlight cards compute non-transparent background colors (verifying missing Tailwind tokens are fixed) and all 5 `/threat-model#...` links land directly on their active workspace tab.
     - Threat Model Studio workspace tabs switch panels cleanly, update hash, survive reload, map legacy section IDs, keep `Filters & Presets` collapsed by default with live active-filter count badge, auto-switch back to `diagram` on `traceActivePlaybook()` / sheet switch, and keep 6-tab inspector drawer readable in both light and dark modes.
   - Capture and inspect desktop (`1440×900`) and mobile (`390×844`) screenshots in both light and dark modes across `/` and `/threat-model/` (plus quick spot-check on `/tools/` and `/labs/`) to verify visual polish and contrast.

## 6. Left to the Builder

- Exact spacing/padding scale, typography sizes, and subtle border radii inside `.tm-*` and `.kube-*` rules (staying consistent with Tailwind defaults and keeping desktop hero + tabs + diagram visible above the fold).
- Replacing excessive inline emoji icons with minimal inline SVGs or clean text badges where it visibly reduces noise (without adding icon libraries).
- Exact JS helper decomposition inside `threat_model.html.heex` for `initWorkspaceTabs()`, `updateFilterBadge()`, and `toggleFiltersPanel()`.
- Exact `brand-gray-750` / `brand-purple-*` hex adjustments if visual screenshot review reveals any contrast ratio below WCAG AA (`4.5:1` for body text, `3:1` for large text/UI controls).
- Whether to fix or leave the pre-existing stale assertions in `assets/tests/static.spec.js` (line 11 `'Start with Docker'` and line 55 `'Looking for a tool instead?'`) — default: leave untouched and report separately.
- Exact treatment of the KubeDaily wordmark SVG inside dark mode (depends on inspecting `priv/static/kubedaily/logos/kubedaily.svg` fills).
