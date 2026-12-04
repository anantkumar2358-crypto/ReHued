# Rehued — Design System & Layout Specification

## 1. Concept
A **paint-chip / swatch-book** color memory instrument. Interface chrome is quiet archival paper and ink; every color swatch is flat, sharp-edged, and unembellished, like a printed ink specimen card annotated with a compact lab-style caption in the corner.

---

## 2. Design Tokens (CSS Variables)

### Themes
Two first-class themes (defaulting on first visit to `prefers-color-scheme: dark` -> `ink`, otherwise `paper`, with manual override saved in `localStorage` under `dialedgg:theme`):

| Token | Paper (Light) | Ink (Dark) | Usage |
| --- | --- | --- | --- |
| `--bg` | `#EFEEEA` | `#111110` | Page background |
| `--surface` | `#F8F7F4` | `#1A1A18` | Cards, panels, modals, subtle well |
| `--ink` | `#151515` | `#EDECE8` | Primary text & active borders |
| `--muted` | `#6B6A66` | `#8E8C86` | Secondary labels, captions, metadata |
| `--line` | `#D6D4CE` | `#2E2D2A` | 1px hairline borders & dividers |
| `--accent` | `#C6F432` | `#C6F432` | **ONLY** primary CTA background & keyboard focus ring |
| `--accent-ink` | `#111110` | `#111110` | Text/icon color inside primary CTA |
| `--overlay` | `rgba(21, 21, 21, 0.72)` | `rgba(0, 0, 0, 0.78)` | Solid modal backdrop (no blur) |
| `--danger` | `#B91C1C` | `#F87171` | Error validation text |

### WCAG Contrast Pairs (Verified >= 4.5:1)
- `--ink` on `--bg` / `--surface`: ~15.8:1 (Paper), ~16.1:1 (Ink)
- `--muted` on `--bg` / `--surface`: ~4.66:1 / ~5.03:1 (Paper), ~5.66:1 / ~5.22:1 (Ink)
- `--accent-ink` (`#111110`) on `--accent` (`#C6F432`): ~14.9:1
- Text rendered on any dynamic swatch color (`#151515` vs `#F8F7F4`): selected dynamically per swatch luminance via `getContrastTextColor(hsb)` so WCAG contrast ratio is always >= 4.5:1 (choosing whichever yields maximum contrast against that color's sRGB luminance).

---

## 3. Typography
All fonts self-hosted via `@fontsource` (zero third-party font requests, `font-display: swap`, display face preloaded).

- **Display (`--font-display`)**: `'Bricolage Grotesque', sans-serif` — wordmark, section headings, Memorize timer, Result round score, Final total, room code.
- **Data / UI (`--font-mono`)**: `'IBM Plex Mono', monospace` — HSB specimen codes (`H93 S77 B75`), lab captions, channel errors, labels, buttons, body text, modals, legal copy.
- **Numbers**: `font-variant-numeric: tabular-nums` enforced on all changing numbers (timer, sliders, scores, countdowns, totals).

### 7-Step Type Scale
| Step | Token | Size | Line Height | Usage |
| --- | --- | --- | --- | --- |
| 1 | `--text-xs` | `0.75rem` (12px) | `1.35` | Swatch captions, HSB codes, metadata, footer links |
| 2 | `--text-sm` | `0.875rem` (14px) | `1.5` | Body prose, buttons, inputs, score rows |
| 3 | `--text-base` | `1rem` (16px) | `1.4` | Mode card titles, secondary headings |
| 4 | `--text-lg` | `1.25rem` (20px) | `1.3` | Modal headers, verdict line, wordmark |
| 5 | `--text-xl` | `1.75rem` (28px) | `1.15` | Home hero heading, room code |
| 6 | `--text-2xl` | `3.25rem` (52px) | `1.0` | Result round score, Final total |
| 7 | `--text-3xl` | `clamp(4.5rem, 15vw, 8.25rem)` | `0.95` | Memorize countdown whole seconds |

---

## 4. Spacing, Shape, Borders, Icons & Motion
- **Spacing scale (4px base)**: `4, 8, 12, 16, 20, 24, 32, 48, 64` px (`--space-1`..`--space-16`).
- **Border Radius**:
  - `--radius-ui: 4px` on cards, buttons, slider tracks, inputs, dialogs, info panels.
  - `--radius-swatch: 0px` on every color field and swatch chip.
- **Borders & Elevation**: `1px solid var(--line)` everywhere. No pills, no chrome gradients, no glassmorphism, no `backdrop-filter`, no glow, no heavy box shadows.
- **Focus Ring**: Keyboard focus uses a dual contrast outline (`2px` `--ink` inner offset + `2px` `--accent` outer ring) so focus remains visible over Paper, Ink, and any full-bleed swatch.
- **Icons**: `lucide-react` exclusively, `strokeWidth={1.5}`. No emoji anywhere in UI chrome (emoji preserved only inside copy/share text strings).
- **Motion**:
  - `--ease-morph: cubic-bezier(0.65, 0, 0.35, 1)`
  - Small state transitions: `150ms`
  - Swatch morph geometry: `600ms` (Memorize → Recreate) / `700ms` (Recreate → Result & Result → Next Round)
  - `prefers-reduced-motion: reduce`: `150ms` opacity crossfades only; instant cursor tracking.

---

## 5. Components & Layout Rules

### Shared Chrome & Navigation
- **TopBar**: Quiet horizontal bar (`1px` bottom hairline `var(--line)`): wordmark button (`BRAND_NAME`, links Home), running round/mode/score indicator during play, High Scores button, Theme toggle button (`Paper` / `Ink`), all `>= 44px` hit height.
- **Footer**: Links strictly to `How to Play`, `Scoring`, `Terms`, `Privacy`.
- **Shared Modal**: Single accessible dialog shell (`--surface`, `1px` `--line`, `4px` radius, solid `--overlay`, focus trap, `Esc` to close, focus restored to trigger element on close). Used by High Scores, Multiplayer, Difficulty, Name, and Info modals.
- **CustomCursor**: Desktop fine-pointer only (`(hover: hover) and (pointer: fine)`): crisp `8px` dot (`--ink`) + lagged `32px` ring (`1px` `--ink` border); on swatch/interactive/modal states adds subtle outer contrast border so blend-mode lag never occurs; disabled on touch devices, instant under reduced motion, native cursor restored if unmounted.

### Screens
1. **Home**: Printed swatch-book strip of today's 5 seeded Daily colors rendered as flat `0px`-radius paint chips with lab HSB codes (`H93 S77 B75`), Daily status badge (`Daily #N — Not played` or `Score X.X / 50`), short 2-line explanation, 3 flat `4px`-radius bordered mode cards (`Solo`, `Multiplayer`, `Daily`), and quiet footer.
2. **Memorize**: Full-bleed `0px`-radius target swatch. Centered `Bricolage` tabular timer (seconds large, hundredths smaller at 65% contrast-safe opacity of foreground ink) plus small uppercase `IBM Plex Mono` label.
3. **Recreate**: Side-by-side layout — left: three `4px`-radius vertical slider tracks (`H`, `S`, `B`) with explicit `H`/`S`/`B` labels above, live tabular numeric values below, crisp `2px` horizontal indicator bar, `>= 44px` horizontal touch/click hit area, `16px` end-snap zone; right: large `0px`-radius live guess color field with contrast-safe corner caption (`H... S... B...`) and `--accent` `Submit` button (`Enter` submits).
4. **Result (Stacked Full-Bleed Fields)**:
   - **Desktop (`1280×800`)**: Two edge-to-edge `0px`-radius color fields stacked vertically under the TopBar — **Guess on top** (~46% height below TopBar), **Original below** (~46% height below TopBar).
   - **Mobile (`390×844`)**: Guess on top (~38% height), Original below (~38% height), leaving dedicated bottom control band if needed so controls never clip or overlap text.
   - **Top-left of each field**: Lab-style corner caption in `IBM Plex Mono` (`YOUR GUESS` / `ORIGINAL` + `H93 S77 B75`), colored via `getContrastTextColor(hsb)` for guaranteed >= 4.5:1 legibility.
   - **Top-right over Guess field**: Hero round score (`8.4` in large `Bricolage`, count-up, tabular) + `/ 10` beside it, plus compact surface card / contrast-safe **verdict block** immediately beneath it showing: dry computed verdict from `getVerdict(target, guess, score)` (`src/data/verdicts.js`), channel errors (`HUE +12  SAT -8  BRI +3` with crisp `lucide-react` directional arrows), and `CIEDE2000 dE 7.2` labeled as perceptual difference.
   - **TopBar during Result**: displays round indicator plus running `Total 17.2 / 50`.
   - **Bottom-right primary action**: `--accent` button (`>= 44px` height) reading `Next round` (rounds 1–4) or `See results` (round 5), keyboard `Enter`/`Space` enabled, disables immediately on click.
   - **Morph slots**: Persistent `MorphStage` guess & target layers (`borderRadius: 0`) morph cleanly into `resultGuess` (top stacked slot) and `resultTarget` (bottom stacked slot) in ~700ms before staggered UI reveal.
5. **Final**: Large `Bricolage` total score (`/ 50`), letter grade badge, 5 vertical stacked specimen strips (original over guess, `0px` radius, round score underneath), UTC countdown for Daily / scoreboard for Rooms, primary `Share result`, `Play again` (Solo), and `Home` buttons.
