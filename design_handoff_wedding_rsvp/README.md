# Handoff: Wedding RSVP Flow — "Jillian & Matt"

## Overview
A guest-facing RSVP web app for a three-event Colorado wedding weekend (Lyons / Boulder, CO, September 2026). A guest searches for their name, confirms their party, says yes/no for each person at each of the three events, answers a few optional questions, and sees a confirmation summary. State persists in `localStorage` so a guest can leave and return to edit before the deadline.

## About the Design Files
The files in this bundle are **design references created in HTML/React+Babel** — a working prototype showing the intended look, copy, and behavior. They are **not** production code to ship as-is. The Babel-in-the-browser setup, the `image-slot` web component, and the `tweaks-panel` are prototyping conveniences, not production patterns.

Your task is to **recreate this design in the target codebase's existing environment** (React, Vue, Svelte, SwiftUI, etc.) using its established patterns, component library, routing, and form handling. If no codebase exists yet, choose an appropriate stack (a small React/Next app is a natural fit) and implement it there. Wire the form to a real backend/datastore for guest lookup and RSVP submission — the prototype fakes both (see **State & Data** below).

## Fidelity
**High-fidelity (hifi).** Final colors, typography, spacing, radii, shadows, and interactions are all specified here and in `rsvp.css`. Recreate the UI pixel-accurately. Reproduce the exact copy unless the couple supplies new text.

---

## Design Tokens

All tokens live in `rsvp.css` `:root`. Accent colors are theme-swappable (3 palettes) — see Palettes.

### Color — neutrals (fixed)
| Token | Value | Use |
|---|---|---|
| `--cream` | `#f3ecdd` | page background base |
| `--cream-2` | `#ece3d1` | background gradient stop, chip.no bg |
| `--paper` | `#fbf6ec` | card surface |
| `--ink` | `#2c281f` | primary text |
| `--ink-soft` | `#6c6555` | secondary text |
| `--ink-faint` | `#a89e87` | tertiary / placeholder text |
| `--line` | `#d9cfb8` | borders |
| `--line-soft` | `#e6ddca` | softer dividers |

### Color — accent (palette-driven, default "Farmette")
| Token | Default (oklch) | Use |
|---|---|---|
| `--accent` | `oklch(0.52 0.045 148)` (eucalyptus sage) | primary buttons, active states, focus ring |
| `--accent-deep` | `oklch(0.41 0.045 148)` | button border, hover, links, eyebrow text |
| `--accent-soft` | `oklch(0.90 0.022 148)` | avatar bg, yes-chip bg, "found" banner bg |
| `--accent-2` | `oklch(0.58 0.085 45)` (Lyons clay) | secondary background gradient tint only |

### Palettes (swap the four accent tokens on the `.app` element)
- **Farmette** (default): accent `oklch(0.52 0.045 148)`, deep `oklch(0.41 0.045 148)`, soft `oklch(0.91 0.022 148)`, accent-2 `oklch(0.58 0.085 45)`
- **Foothills**: accent `oklch(0.56 0.09 47)`, deep `oklch(0.45 0.085 45)`, soft `oklch(0.91 0.03 55)`, accent-2 `oklch(0.52 0.05 150)`
- **Dusk**: accent `oklch(0.52 0.05 248)`, deep `oklch(0.42 0.05 250)`, soft `oklch(0.91 0.025 250)`, accent-2 `oklch(0.57 0.07 18)`

> The palette/heading/voice switcher (Tweaks panel) is a **prototype-only** control for the couple to preview directions. Ship the chosen palette as a fixed theme — you don't need to build a runtime switcher unless requested. The default is **Farmette**.

### Typography
Google Fonts: `Cormorant Garamond`, `EB Garamond`, `Playfair Display`, `Jost`, `Tangerine`.
| Role | Token | Default family |
|---|---|---|
| Headings / serif display | `--heading` | `'Cormorant Garamond', Georgia, serif` |
| Body / UI sans | `--sans` | `'Jost', system-ui, sans-serif` |
| Script (unused in final, available) | `--script` | `'Tangerine', cursive` |

Heading is swappable: Cormorant (default) / Playfair Display / EB Garamond — all with `Georgia, serif` fallback.

Key type ramps (all from `rsvp.css`):
- `.display` (page H1): `--heading`, weight 500, `clamp(31px, 6vw, 42px)`, line-height 1.04, letter-spacing 0.2px, `text-wrap: balance`. Italic accent word via `.it { font-style: italic }`.
- `.eyebrow`: `--sans`, 500, 11.5px, letter-spacing 0.26em, uppercase, color `--accent-deep`.
- `.lede`: 14.5px, line-height 1.55, color `--ink-soft`, `max-width: 42ch` (`.center` to center).
- `.lbl` (field label): `--sans`, 500, 11px, letter-spacing 0.14em, uppercase, color `--ink-soft`.
- `.wordmark`: `--sans`, 500, 12px, letter-spacing 0.42em, uppercase, color `--ink-soft`.
- `.weekend-line` / `.event-blurb` / `.deadline`: `--heading` italic, color `--ink-soft`/`--ink-faint`.

### Radius
- Card: 22px; inner hairline frame: 14px (inset 12px)
- Inputs/textarea: 11px; photo & summary container: 14px
- Buttons & all pills/chips/toggles/banners: 999px
- Avatar / stamp / dots / sep dots: 50%

### Shadow
- `--shadow-card`: `0 1px 0 rgba(255,255,255,.6) inset, 0 24px 60px -28px rgba(44,40,31,.5), 0 4px 14px -8px rgba(44,40,31,.35)`
- `--shadow-soft`: `0 10px 30px -18px rgba(44,40,31,.5)`

### Spacing & layout
- App max-width **560px**, centered. Stage padding `clamp(16px, 4vw, 56px)`.
- Card padding `clamp(26px, 4.5vw, 44px)`.
- Stage background: two radial accent gradients (top-left `--accent` 16%, bottom-right `--accent-2` 14%) over a radial `--paper → --cream → --cream-2`.

---

## Screens / Views

Single-card UI; one card swaps its contents per step. **Flow order:**
`search → party → event-0 (Welcome) → event-1 (Celebration) → event-2 (One More Round) → questions → done`

Every step content wrapper has class `.step-anim` (entrance: fade + 10px rise, 0.42s `cubic-bezier(.22,.61,.36,1)`; disabled under `prefers-reduced-motion`). On step change, scroll the card and window to top.

### Shared chrome
- **Masthead** (`.mast`): circular stamp (60px, double ring border in `--accent`) reading "J&M"; wordmark "Jillian & Matt"; italic subtitle line (default "Lyons, Colorado · September 2026"). Used on `search` and `done`.
- **Rule** (`.rule`): horizontal hairline with a small rotated 5px `--accent` diamond centered.
- **Stepbar** (`.stepbar`): space-between row with a left status/step label and right-side progress dots.
- **Dots** (`.dots`): three dots, one per event — `on` (filled, scale 1.25), `done` (filled, 0.45 opacity), or empty ring.

### 1. `search`
- **Purpose:** guest finds their invitation by name.
- **Layout:** Masthead → Rule → centered block (eyebrow "The Weekend · Sept 24–26", H1 "You're *invited*", lede) → form with one labeled text input ("The name on your invitation", placeholder "e.g. Linda Di Filippo") → full-width primary submit "Find my invitation" (disabled until input non-empty) → centered hint with mailto link `jillianmattco@gmail.com`.
- **Behavior:** submit (or Enter) with non-empty query → set found, go to `party`.

### 2. `party`
- **Purpose:** confirm the matched party.
- **Layout:** stepbar with green-ish "✓ Found you" banner (`.found`) left, "Not you?" link right → centered (eyebrow "Party of N", H1 "Here's your *party*", lede) → list of `.guest` rows, each an avatar (first initial) + full name → nav: ghost "← Search again" + primary "Yes, that's us →".
- **Demo data:** party label "Di Filippo", members `["Linda Di Filippo", "Pat Di Filippo"]`. In production this comes from the lookup result.

### 3–5. `event-0 / event-1 / event-2`
- **Purpose:** per-event yes/no for each party member.
- **Layout:** stepbar (left: step number e.g. "01 / 03" with `--heading` italic; right: Dots) → photo block (`.event-photo-wrap`, height 168px, radius 14px) with an `.event-tag` pill top-left showing the date (e.g. "Thursday · Sept 24") and an image placeholder filling it → H1 event name → `.event-meta` row (bold time · venue · city, separated by small accent dots) → italic blurb → "Who's coming?" label → one `.guest` row per member with a **yes/no toggle** on the right → nav: ghost "← Back" + primary "Next · {next event name} →" (last event: "Continue →"). Primary is **disabled until every member has a yes/no** for this event.
- **Toggle** (`.toggle`): pill segmented control, two buttons. Selected "Yes" → `--accent` bg, cream text, with a check icon; selected "No" → `--ink` bg, cream text. `aria-pressed` drives the active style.

**Event data (exact copy):**
| id | tag | name | time | venue | city | playful blurb | plain blurb |
|---|---|---|---|---|---|---|---|
| welcome | Thursday · Sept 24 | Welcome Event | 6:00 – 10:00 pm | Limelight Hotel | Boulder, CO | "Kick off the weekend — there will be tacos, probably." | "An easy first evening together to start the weekend." |
| celebration | Friday · Sept 25 | Wedding Celebration | 5:00 – 10:00 pm | Lyons Farmette | Lyons, CO | "The main event, at a flower farm. A shuttle runs from Boulder." | "The ceremony and reception. A shuttle runs from the Boulder hotel block." |
| round | Saturday · Sept 26 | One More Round | 1:00 – 4:00 pm | Wild Provisions Beer Project | Boulder, CO | "The best craft beers Colorado has to offer." | "A relaxed afternoon send-off over Colorado craft beer." |

> "Playful event blurbs" is a voice toggle (Tweaks); choose one voice for production unless asked to keep both.

### 6. `questions`
- **Purpose:** optional party-wide extras.
- **Layout:** stepbar ("A few last things" + Dots at index 3, i.e. all done) → H1 "Anything *else?*" → lede → three fields: Dietary restrictions (textarea, placeholder "e.g. Pat is vegetarian"), "A song that has to make the playlist" (input, placeholder "Artist — Title"), "A note for Jillian & Matt" (textarea, placeholder "Say hi, share a memory…") → nav: ghost "← Back" + primary "Send our RSVP ✦".

### 7. `done`
- **Purpose:** confirmation + editable summary.
- **Layout:** Masthead (subtitle "Thank you — we can't wait") → centered "✓ RSVP received" banner, H1 "Thank you!", lede referencing the party label → `.summary` card: one `.sum-row` per event with event name + day (e.g. "Thursday") and one chip per member ("Linda · Yes" / "Pat · No"; yes-chip in accent, no-chip neutral). If any of dietary/song/note were filled, a final notes row (dashed-divided key/value pairs). → italic `.deadline` line ("Need to change something, {firstName}? … before September 1.") → centered primary "Update our RSVP" (returns to `search`, keeps data).

---

## Interactions & Behavior
- **Navigation:** `go(±1)` clamps within the 7-step flow. Back buttons on party/event/questions. "Search again"/"Not you?"/"Update our RSVP" jump to `search` (index 0) **without clearing data**.
- **Gating:** search submit disabled until query non-empty; each event's Next disabled until all members answered; questions are all optional.
- **Buttons:** primary = `--accent` fill, cream text, `--shadow-soft`; hover → `--accent-deep` + `translateY(-1px)`; disabled → `--line` fill, no shadow/transform. Ghost = transparent, `--ink-soft`, hover `--ink`. Transition `transform .12s, background/color/shadow/opacity .2s`.
- **Inputs:** white bg, `--line` border, radius 11px; focus → `--accent` border + 3px `color-mix(--accent 16%)` ring.
- **Step entrance animation** as above; respect reduced-motion.
- **Responsive:** ≤480px shrinks inner frame inset to 9px and guest name to 18px. App is single-column at all sizes (max 560px).

## State & Data
Prototype keeps everything client-side in `localStorage` under key `jm-rsvp-v1`:
- `idx` — current step index (0–6)
- `query` — searched name string
- `found` — boolean (always true after a search in the demo)
- `attend` — `{ [eventId]: { [memberName]: 'yes' | 'no' } }`
- `info` — `{ dietary, song, note }`

**For production, replace the fakes:**
- **Guest lookup:** `doSearch` currently always "finds" the hard-coded `PARTY`. Wire to a real lookup (by name → party + members) with a not-found state (the search hint already points to the couple's email as the fallback).
- **Submission:** "Send our RSVP" just advances to `done`. POST the `{ party, attend, info }` payload to your backend; the `done` summary should reflect persisted data, and "Update our RSVP" should re-load and re-submit edits. Enforce the **Sept 1, 2026** edit deadline server-side.
- Avatars are the member's first initial; chips/summary derive from `attend`.

## Assets
- **No raster assets ship with the prototype.** The three event photos are empty drop-zones (`image-slot` web component, prototype-only). In production, render a real `<img>` (object-fit: cover) per event. Suggested subjects from the placeholders: Limelight Hotel (welcome), Lyons Farmette (celebration), Wild Provisions (one more round). Source final photos from the couple.
- **Icons:** the only icon is an inline SVG checkmark (`.ico`, 16×16, stroke `currentColor`, width 2, round caps). The "✦" and "→"/"←" are plain text glyphs. No icon library needed.
- **Fonts:** Google Fonts (see Typography) — self-host or import per your codebase conventions.

## Files (in this bundle)
- `RSVP.html` — entry/shell (mounts React, loads scripts).
- `rsvp-app.jsx` — all screens, flow logic, data, and state (the source of truth for behavior & copy).
- `rsvp.css` — complete styling and design tokens (the source of truth for visuals).
- `RSVP-print.html` — print-oriented variant (reference only).
- `RSVP Wireframes.html` + `wireframe.css` — lo-fi structure/flow reference.
- `image-slot.js`, `tweaks-panel.jsx` — prototyping helpers; **do not port** (replace image-slot with real `<img>`; drop the tweaks panel or ship the chosen theme as fixed).
