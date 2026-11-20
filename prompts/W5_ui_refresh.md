# W5 — UI refresh: readable type and a distinct look (branch `feat/ui-refresh`)

Read `prompts/00_AGENT_RULES.md` first. Execute this spec exactly. Unspecified detail: pick the simplest option and list it under Assumptions.

## Goal
The app reads as small and templated. Root causes, verified in the repo:
- `frontend/src/index.css` sets `:root { font-size: 14px }`. Tailwind sizes are rem-based, so every size shrinks: `text-sm` renders 12.25px, `text-xs` 10.5px, `text-base` 14px. Three places also use `text-[11px]`.
- `Inter` is named in the font stack but never loaded, so users get the OS fallback font.
- Every surface is the same white rounded card with the same shadow, labels are small caps, nothing has hierarchy.

Make it larger, calmer and recognisably this product, **without changing any behaviour, text content, routes, props or API calls**. Styling only.

## Design direction (decided; implement, do not re-design)
**Subject and job:** an operations console for an Indian D2C merchant deciding which cash-on-delivery orders to trust. The user scans many orders, then studies one. The page's job is to make risk and next action obvious at a glance and keep everything else quiet.

**The one bold element: the risk readout.** Risk score and band are the memorable thing (large figure, band word, band colour). Everything else is deliberately restrained: flat surfaces, hairline borders, no decoration.

**Palette (CSS variables in `@theme`, use these names via Tailwind arbitrary values or the generated utilities):**
- `--color-ink` `#14231C` (text, near-black green; use instead of slate-900)
- `--color-ground` `#EEF2F0` (page background, cool grey-green; solid, no gradient)
- `--color-surface` `#FFFFFF` (cards, tables)
- `--color-neem` `#1F5A47` (primary: buttons, active nav, links; contrast on white 7.9:1)
- `--color-neem-deep` `#15402F` (sidebar background, hover state of primary)
- `--color-saffron` `#A16207` (single warm accent, 4.9:1 on white so it is safe for text and borders; used for the "needs attention" emphasis and the new-change highlight, nowhere else)
- Keep the existing semantic band colours in `RiskBadge` (green/amber/orange/red). Slate stays for secondary text and borders. Verify every text/background pair is at least 4.5:1 and UI borders at least 3:1 where they carry meaning; if a pair fails keep the old colour.
Do not use cream backgrounds, terracotta, gradients, glassmorphism or dark mode.

**Type: one family, IBM Plex Sans** (Latin plus Devanagari so Hindi and Marathi chat/transcripts match). Weights 400, 500, 600 only. Roles: page title 28px/600, section title 20px/600, body 16px/400 (tables and dense UI 15px), secondary 14px, caption 13px (minimum anywhere). Numbers always `tabular-nums`. Line length in prose under 70 characters; line-height 1.5 body, 1.2 headings. **Sentence case everywhere; no `uppercase` or letter-spaced small caps on any label.** No eyebrow labels above headings, no middle-dot meta strings added, no `→` appended to links or buttons.

**Structure:**
- One radius per role: cards and tables `rounded-xl` (12px); buttons, inputs, selects `rounded-lg` (8px); badges and chips `rounded-full`; dialogs `rounded-2xl`. Do not use any other radius.
- Cards are flat: `bg-white border border-slate-200`, **no shadow**. Elevation (a shadow) only for dialogs, dropdowns and the sticky header on scroll.
- Prefer one bordered container with internal dividers to many separate cards where the content is one list or one strip (see KPI strip below).
- Left-align everything except the centred empty and error states and the chat phone mock.

**Motion:** none on load, no hover lifts, no entrance animations. Allowed only: 150ms colour transitions on interactive elements, and one purposeful moment in Phase 2: when the risk score changes, the score figure gets a 1.2s saffron background fade (`motion-safe:` only) so a live change is noticed. Respect the existing reduced-motion rule.

## Hard constraints
- No logic changes, no renamed props/exports, no removed elements, no changed or added copy. Every existing test must pass untouched.
- Accessibility floor: WCAG AA contrast, visible focus rings (2px `--color-neem` with 2px offset), status never by colour alone, semantic HTML, `aria-*` unchanged.
- New dependencies allowed, exactly these: `@fontsource/ibm-plex-sans` and `@fontsource/ibm-plex-sans-devanagari` (both 5.x, bundled by Vite so they work offline). Nothing else: no UI kit, animation library or icon set.
- Keep every file's `OWNER` header comment.

## Phasing (to avoid merge conflicts with `feat/risk-rescore`)
That branch edits `RiskCard.tsx`, `RiskHistory.tsx`, `OrderDetail.tsx`, `Timeline.tsx` and `lib/types.ts`.
- **Phase 1 (do now):** sections 1–5. **Do not touch** those five files.
- **Phase 2 (only after the human says `feat/risk-rescore` is merged):** `git fetch origin && git rebase origin/main`, then section 6.

## Read first
`frontend/src/index.css`, `frontend/index.html`, `frontend/src/main.tsx`, `components/Layout.tsx`, `KpiTile.tsx`, `ImpactTiles.tsx`, `StateBadge.tsx`, `RiskBadge.tsx`, `SourceChip.tsx`, `DemoBanner.tsx`, `DemoControls.tsx`, `NdrTable.tsx`, `PolicyForm.tsx`, `EmptyState.tsx`, `ErrorNote.tsx`, and pages `Overview`, `Orders`, `Ndr`, `Policies`, `Impact`, `VoiceLab`, `CustomerChat`.

## Allowed paths
`frontend/package.json`, `frontend/package-lock.json`, `frontend/index.html`, `frontend/src/index.css`, `frontend/src/main.tsx`, plus the components and pages listed above. Phase 2 adds the four files named in Phasing.

## 1. Tokens, font, scale (`index.css`, `main.tsx`)
1. `cd frontend && npm i @fontsource/ibm-plex-sans @fontsource/ibm-plex-sans-devanagari`. At the top of `main.tsx` add imports for weights 400, 500, 600 of both: `@fontsource/ibm-plex-sans/400.css`, `/500.css`, `/600.css`, and the same three under `@fontsource/ibm-plex-sans-devanagari`. Verify the exact file names exist in `node_modules` before importing.
2. Replace the `:root` rule so `index.css` is:
```css
@import "tailwindcss";

@theme {
  --font-sans: "IBM Plex Sans", "IBM Plex Sans Devanagari", ui-sans-serif, system-ui, sans-serif;
  --color-ink: #14231c;
  --color-ground: #eef2f0;
  --color-neem: #1f5a47;
  --color-neem-deep: #15402f;
  --color-saffron: #a16207;
}

html { font-size: 16px; }
body { font-family: var(--font-sans); background: var(--color-ground); color: var(--color-ink); -webkit-font-smoothing: antialiased; }
.tabular { font-variant-numeric: tabular-nums; }
:focus-visible { outline: 2px solid var(--color-neem); outline-offset: 2px; }
```
Keep the existing `prefers-reduced-motion` media rule. The page background, previous `bg-slate-50` wrappers and `text-slate-900` become `bg-ground` / `text-ink` where they are the page-level wrappers (Layout, CustomerChat outer).
3. Add under `@layer components`:
```css
.card { @apply rounded-xl border border-slate-200 bg-white; }
.page-title { @apply text-[28px] font-semibold leading-tight text-ink; }
.section-title { @apply text-xl font-semibold leading-tight text-ink; }
.btn-primary { @apply rounded-lg bg-neem px-4 py-2.5 text-[15px] font-medium text-white hover:bg-neem-deep disabled:opacity-60; }
.btn-secondary { @apply rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-[15px] font-medium text-ink hover:bg-slate-50 disabled:opacity-60; }
```
(`text-[28px]`/`text-[15px]` are the only arbitrary sizes allowed.) Edit existing buttons' class strings to use these where they are plain primary/secondary actions; leave destructive/warning buttons on their current colour families. Do not create a Button component.
4. Scale rules after the change: nothing below 13px (`text-xs` is 12px at 16px root, so use `text-[13px]` for captions and badges, or `text-sm`); replace every `text-[11px]`. Table body cells 15px; form inputs 15px+; secondary text `text-sm` (14px).
5. Remove every `uppercase`, `tracking-wide` and `tracking-wider` class (12 uses of `uppercase` today) and render those labels in sentence case via CSS only (do not edit the label text unless it is stored in uppercase in the source, in which case leave the text and report it).

## 2. App shell (`Layout.tsx`, `DemoBanner.tsx`, `DemoControls.tsx`)
- Layout: sidebar on the left, full height, `w-60`, `bg-neem-deep`, text `text-white/90`, brand block at the top of the sidebar (logo mark in a 32px `rounded-lg bg-white/10` with the Shield icon in white; product name `text-lg font-semibold text-white`; merchant name `text-sm text-white/70` below it). Nav items `px-3.5 py-2.5 text-[15px] font-medium rounded-lg`, icons 18px; hover `bg-white/10`; active `bg-white text-neem-deep font-semibold` (the bold weight plus the inverted fill means active is not colour-only). White text on `#15402F` is 11:1; check `text-white/70` stays at least 4.5:1 (otherwise use `text-white/80`).
- The right side is a column: a top bar (`h-14`, `bg-white`, `border-b border-slate-200`, contains the existing DemoControls aligned right, becomes `shadow-sm` once scrolled using a plain scroll listener or sticky with no listener: your choice, simplest), the existing DemoBanner, then `<main>` with `p-8` and a `mx-auto max-w-7xl` wrapper.
- Keep the skip link, landmarks, ids and focus behaviour exactly as they are.
- DemoControls and DemoBanner: same behaviour, `text-sm`, buttons use `.btn-secondary`/`.btn-primary`, banner `rounded-lg` with its current colours.
- Below 1024px the sidebar may stay as is (no new mobile nav); just make sure nothing overflows at 390px width in the pages that are already responsive, and report any that are not.

## 3. Components
- **KPI strip (`KpiTile.tsx`, and its use in `Overview.tsx`):** keep the `KpiTile` props and export. Render each tile with no border or background of its own; the parent in `Overview.tsx` wraps all tiles in one `.card` using `grid grid-cols-2 lg:grid-cols-5 divide-x divide-y lg:divide-y-0 divide-slate-200`, each tile `p-5`. Tile: label in `text-sm font-medium text-slate-600` (sentence case), value `text-3xl font-semibold text-ink tabular`, hint `text-sm text-slate-600`. **Remove the icon chip**; if the `icon` prop is passed, render it at 18px `text-slate-500` next to the label. Do the same for `ImpactTiles.tsx` (replace `text-[32px]` with `text-3xl`).
- **Badges (`StateBadge`, `RiskBadge`, `SourceChip`):** `rounded-full`, `text-[13px] font-medium`, `px-2.5 py-0.5`. Keep their existing icons, text and colour families (do not add dots). Slightly stronger borders are fine if contrast needs it.
- **Tables (`Orders.tsx`, `NdrTable.tsx`, others):** wrap in `.card overflow-hidden`; header row `bg-slate-50 text-sm font-medium text-slate-600` (sentence case), cells `px-5 py-3.5 text-[15px]`, `divide-y divide-slate-100`, row hover `hover:bg-slate-50`. Keep all `scope`, `caption` and `aria-*`. Order id and amounts `tabular`.
- **Inputs, selects:** `rounded-lg border-slate-300 px-3.5 py-2.5 text-[15px]`, focus uses the global focus ring.
- **Empty and error states:** `text-base` title, `text-sm` body, left-aligned inside the card unless they are full-page, no decorative chips.

## 4. Pages
For `Overview`, `Orders`, `Ndr`, `Policies`, `Impact`, `VoiceLab`: `<h1>` uses `.page-title`; section headings `.section-title`; space sections `space-y-8`. Do not add subtitles or any new copy. Overview: the "Needs attention" queue is the visual priority below the KPI strip: give its card a `border-l-4 border-saffron` and keep rows as they are. Risk mix bar `h-3 rounded-full`, legend `text-sm` with the text label next to each swatch. Impact charts: axis ticks and legend 13px, tooltip `rounded-lg` with a 1px border and `shadow-sm`; do not change data, series or colours of series. `CustomerChat.tsx`: message text `text-base`, timestamps `text-[13px]`, quick replies `rounded-full border px-4 py-2 text-[15px]`; keep the phone-mock layout and width.

## 5. Polish
`transition-colors duration-150` on links, buttons, nav items and table rows. Nothing else animates. Do not change icon choices, routes or the sidebar order.

## 6. Phase 2 (after `feat/risk-rescore` is merged)
- `RiskCard.tsx`: this is the one bold element. Score `text-6xl font-semibold tabular leading-none` next to the band badge scaled up one size; reason rows `text-[15px]` with a 6px-high bar track; the "Was X% BAND" line and the delta from risk-rescore in `text-sm` (delta sign always as text); the history toggle uses `.btn-secondary`. When `risk.score` changes between renders, add the saffron fade from "Motion" to the score element (`motion-safe:` only; implement with a `key` on the span and a CSS keyframe `risk-flash` defined in `index.css`).
- `RiskHistory.tsx`: a vertical list with a continuous 2px `border-l border-slate-200` line and 10px dots (dot is decorative, `aria-hidden`; the order of entries is real, so an `<ol>` is correct); entries `text-[15px]`, meta `text-[13px] text-slate-600`.
- `OrderDetail.tsx`: `.page-title` for the order heading, sections as `.card` with `.section-title`; keep the existing grid and actions.
- `Timeline.tsx`: event title `text-[15px] font-medium`, meta `text-[13px]`, source chips as in section 3, same continuous line and dots as RiskHistory.
Do not change what these components render or compute.

## Verify (paste real output)
```bash
cd frontend && npm run lint && npx tsc -b --noEmit && npm run build && cd ..
cd backend && ruff check . && pytest -q && cd ..
grep -rn "text-\[1[0-2]px\]" frontend/src || echo "no sub-13px arbitrary sizes"
grep -rn "uppercase\|tracking-wide" frontend/src || echo "no small-caps labels"
grep -rn "gradient\|font-size: 14px" frontend/src frontend/index.html || echo "no gradients, 14px root removed"
git diff --stat origin/main
```
Then run `REPO_BACKEND=memory uvicorn app.main:app --port 8000` (from `backend/`) and `npm run dev` (from `frontend/`), open `/`, `/orders`, an order page, `/ndr`, `/policies`, `/impact`, `/voice-lab`, `/customer/<id>` at 1440px and 390px, and list under "Verified" what you actually looked at and any layout break. Tab through the sidebar and one table to confirm focus rings. Compute and list the contrast ratio for: `text-white/90` on `#15402F`, `#1F5A47` on white, `#A16207` on white, `text-slate-600` on `#EEF2F0`. Do not claim a visual check you did not do.

## Do not
- Do not change any copy, data, API call, prop, route or test.
- Do not touch `RiskCard.tsx`, `RiskHistory.tsx`, `OrderDetail.tsx`, `Timeline.tsx` or `lib/types.ts` in Phase 1.
- Do not add gradients, glass/blur, shadows on cards, hover lifts, entrance animations, dark mode, a theme switcher or a design-system package.
- Do not lower any contrast. If a colour fails AA, keep the original colour and say so.

## Final report
Use the format in `00_AGENT_RULES.md`. Include a before/after table of computed pixel sizes (body, table cell, label, KPI value, button), the four contrast ratios, and every file touched.
