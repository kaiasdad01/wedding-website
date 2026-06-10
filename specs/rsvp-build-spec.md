# Custom RSVP Experience — Build Spec

**Project:** mattandjill.wedding (Astro static site)
**Author:** Matt
**Status:** Draft v1 — for review
**Last updated:** 2026-06-09

---

## 1. Overview

We're replacing the third-party RSVPify embed with a custom, on-brand RSVP flow that lives inside our own website. A guest looks up their invitation by name, sees everyone in their party, RSVPs to each event individually (per person), answers a few questions, reviews, and confirms. We capture **headcounts at the event level** (to hand to venues) and **responses at the guest level**, then email each party a confirmation.

**Why custom instead of RSVPify:** full control over the experience and branding, clean per-event + per-person headcounts in a format we own, and data that lives in our own store rather than a vendor's dashboard.

> **Analogy for the architecture:** Today the site is a printed brochure — it just *displays*. A custom RSVP needs a *receptionist* (server code) standing at a *guest book* (database) who can look you up, write down your answers, and mail you a receipt. The current GitHub Pages setup is all brochure, no receptionist. Sections 5–6 cover how we add one.

---

## 2. Goals & Non-Goals

### Goals (P0)
- A prominent RSVP button on the homepage + a dedicated `/rsvp` page.
- Name lookup that resolves a guest to their **party** and shows all party members.
- Per-event, per-person RSVP (each person can attend a different subset of events).
- Show **only** the events each party is invited to (some parties get the welcome lunch; most don't).
- Capture dietary restrictions, a song request, and an open notes field.
- Review/edit step before submit.
- Persist responses to a data store we control.
- Event-level headcount reporting for venues.
- Email confirmation of selections to the guest.
- Mobile-first, accessible (matches the site's existing a11y bar).

### Goals (P0)
- An **admin console** for the hosts to import/manage the guest list, tag guests to events (event eligibility), view responses, and see RSVP analytics. (See §9. Note: much of the raw guest-list management can come from the data store's native UI — the *custom* build can stay lean.)

### Goals (P1 — fast follow, not launch-blocking)
- **Edit-after-submit** via a secure link in the confirmation email.
- Richer admin analytics + automated non-responder reminders.

### Non-Goals (explicitly out of scope for now)
- Guest self-service "add a plus-one I wasn't given." Plus-ones are pre-loaded into the guest list by us (the existing plus-one FAQ stays as-is).
- Account creation / passwords. Lookup is by name only.
- Payments, gift registry integration, seating charts.
- Multi-language.

---

## 3. The Events

| # | Event | Day | Time | Venue | Who's invited | Kids? |
|---|-------|-----|------|-------|---------------|-------|
| 1 | Welcome Lunch | Thu, Sep 24 | 12:00–3:00pm | Marigold (Lafayette/Lyons — TBC) | **Restricted** — immediate family + a few friends | Allowed |
| 2 | Welcome Drinks | Thu, Sep 24 | 6:00–10:00pm | Limelight Hotel | All guests | Allowed |
| 3 | Wedding Reception | Fri, Sep 25 | 5:00–10:00pm | Lyons Farmette | All guests | **No kids** |
| 4 | Brewery Day | Sat, Sep 26 | 1:00–4:00pm | Wild Provisions Beer Project, Boulder | All guests | Allowed |

> Note: this reconciles the day-of-week details you gave with the dates already in the codebase (`isoDate: 2026-09-25`, reception on Friday). The exact welcome-lunch venue (Marigold, Lafayette vs. Lyons) is an open question — see §12. Each event carries an `allowsChildren` flag; only the Reception is `false`.

---

## 4. User Flow (multi-step wizard)

Chosen pattern: **multi-step wizard** — one logical screen per stage, with a progress indicator. It's less overwhelming on mobile, lets us validate one step at a time, and reads as a guided experience rather than a long form.

```
Homepage ──[RSVP button]──► /rsvp ──► Wizard
                                       │
  Step 1  Lookup        "What's the name on your invitation?"
            │  (search by name → match party)
            ▼
  Step 2  Confirm party "We found you! Here's your party."  (Christopher Dwyer, Caitlin Dwyer)
            │  ("Not you? / Missing someone?" escape hatch)
            ▼
  Step 3  Events        Per event, a yes/no for EACH party member.
            │           Kid-friendly events show a "bringing children?" add-on.
            │           Reception never shows children.
            ▼
  Step 4  Questions     Dietary (per guest), song request, open note to Julian & Matt.
            ▼
  Step 5  Review        Full summary, grouped by person and by event. Edit any step.
            ▼
  Step 6  Confirm       Submit → success screen → confirmation email sent.
```

### Step-by-step detail

**Step 1 — Lookup.** Single text input, "First and last name." On submit, query the lookup API.
- One match → go to Step 2.
- No match → inline message: "We couldn't find that name. Try the name exactly as it appears on your invitation, or email us at jillianmattco@gmail.com." (Offer a "try again" with the value preserved.)
- Multiple matches (e.g., two "Chris Dwyer"s) → disambiguation screen showing party members or city to pick the right one. (See §10.)

**Step 2 — Confirm party.** Display the matched party's members: "Christopher Dwyer" and "Caitlin Dwyer." Copy: "RSVPing for the wrong group? [Search again]." This confirms the lookup matched correctly before they invest in answering.

**Step 3 — Events.** Render only the events this party is `invitedTo`. For each event, show name/day/time/venue and a clear **per-person** control:

```
Welcome Drinks — Thursday, 6:00pm, Limelight Hotel
   [ ] Christopher Dwyer   attending
   [ ] Caitlin Dwyer       attending
```

- This solves the "Chris can make the welcome lunch but Kate can't" case natively — each person toggles independently.
- For events where `allowsChildren = true`, show an optional add-on: "Bringing children? [+ add child]" capturing **count** (and optionally first name + age) so venues get an accurate headcount. (See §10 for the model.)
- The Reception (`allowsChildren = false`) never renders the children add-on, and shows a short note: "The reception is an adults-only celebration."
- "Decline all" path: if every person is toggled off for every event, the wizard still proceeds — we record a regretful decline (important: we still want the explicit "no").

**Step 4 — Questions.**
- **Dietary restrictions** — captured **per guest** (so the caterer knows which plate). Free text, optional. A single shared field is the fallback if per-guest feels heavy (see §12).
- **Song request** — "What's one song that has to make the playlist?" Single free-text (optionally allow a couple). Fun, optional.
- **Anything else for Julian & Matt** — open textarea. This is the pressure-release valve for nuances we didn't anticipate (e.g., "Kate can only do the lunch, not drinks").

**Step 5 — Review.** Render a clean summary grouped by event (for headcount sanity) and a per-person recap. Every section has an "Edit" affordance that jumps back to the relevant step with state intact.

**Step 6 — Confirm & send.** "Send our RSVP" button. On success: a branded confirmation screen + trigger the confirmation email. Disable the button while the request is in flight; show a friendly error with retry if the save fails (and never lose their entered data).

---

## 5. Architecture — backend & hosting (recommendation)

You asked me to decide and explain. Here's the reasoning, then the call.

**The constraint:** GitHub Pages serves static files only. There's no place to run the lookup query, write a submission, or send an email. We need three server-side capabilities: (a) search the guest list, (b) save a submission, (c) send an email. That's a small API — three or four endpoints — not a big app.

**Options considered:**

| Option | What it is | Pros | Cons |
|--------|-----------|------|------|
| **A. Keep GitHub Pages + standalone serverless API** | Site stays as-is; add a separate Cloudflare Worker (or similar) for the API; the browser calls it via `fetch`. | Minimal change to current deploy; clearest separation. | Two things to deploy/manage; CORS config; the repo's "front door" and "kitchen" live in different buildings. |
| **B. Migrate hosting to Vercel (or Netlify/Cloudflare Pages) with Astro's hybrid rendering** ⭐ | Move the Astro site to a host that runs serverless functions natively. Most pages stay static (`prerender`); the RSVP API routes run as functions in the same repo. | One repo, one deploy, one domain — no CORS. Native to Astro via an adapter. Free tier covers a wedding easily. Cleanest mental model. | Changes the deploy pipeline (replace the GitHub Pages Action) and the DNS target for `mattandjill.wedding`. One-time setup. |
| **C. Notion/Airtable form widget** | Use a hosted form tool. | Near-zero build. | Not custom — defeats the purpose. Rejected. |

**Recommendation: Option B — migrate to Vercel, Astro in hybrid mode.**

Reasoning: the awkward part of Option A is permanently maintaining two deploys and a CORS boundary for what is really one product. Option B keeps everything in this single repo: static pages render at build time exactly as they do now, and the handful of RSVP endpoints become Astro [API routes](https://docs.astro.build/en/guides/endpoints/) that run as serverless functions. Concretely:

```js
// astro.config.mjs
import vercel from '@astrojs/vercel';
export default defineConfig({
  output: 'static',          // keep current behavior for content pages
  adapter: vercel(),         // enables server endpoints
  // ...existing config
});
```

```ts
// src/pages/api/rsvp/lookup.ts
export const prerender = false;   // <- this one route runs on the server
export async function GET({ url }) { /* search guest list, return party */ }
```

> **Why this is the learning-friendly choice:** you keep one codebase, and the only new concept is "some files run on a server instead of being baked into HTML." `export const prerender = false` is the single switch that flips a page from brochure to receptionist. Everything else you already know.

**The migration cost** is real but one-time and small: connect the GitHub repo to Vercel, delete the GitHub Pages deploy workflow, and repoint the `mattandjill.wedding` DNS from GitHub to Vercel. The custom domain you already own carries over.

**If you'd rather not touch hosting/DNS at all,** Option A (keep Pages, add a Cloudflare Worker) is a fine fallback — the data model, screens, and endpoints below are identical; only *where the endpoints live* changes.

---

## 6. Architecture — data store (recommendation)

**The job:** hold the guest list (who's invited to what) before launch, and accumulate responses after. Non-technical hosts (Jillian) should be able to read it. Venues need clean per-event headcounts.

| Option | Pros | Cons |
|--------|------|------|
| **Airtable** ⭐ | Purpose-built for exactly this: linked tables (Party ↔ Guest ↔ Event), per-event **rollup** headcounts, grid/filter views you can export and hand to a venue, friendly editing UI. Simple REST API. | A new tool in the stack (you currently use Notion). |
| **Notion** | You already pull FAQs from Notion at build time — no new vendor. Hosts already comfortable in it. Relations + rollups exist. | Rollup/grid ergonomics for headcounts are weaker than Airtable; API is a bit more verbose. |
| **Google Sheets** | Dead simple; trivially shareable with venues. | No real relational structure; party/guest/event modeling gets hacky; concurrent-write edge cases. |
| **Supabase (Postgres)** | A real database; most powerful and flexible. | Overkill for a one-time event; the most engineering overhead. |

**Recommendation: Airtable**, because the core deliverable — *accurate per-event headcounts in a format you can hand to four venues* — is precisely what Airtable's linked tables and rollups do best, and Jillian can read/edit responses without touching code.

**Strong alternative: Notion**, if you'd rather not add a tool. You already have a `NOTION_TOKEN` in the repo and a working Notion integration pattern (`src/lib/notion-faqs.ts`), so reusing it is genuinely low-friction. The spec below is written store-agnostic; either works.

> Whichever we pick, the API keys live **only** in server-side env vars (Vercel project settings), never in the browser bundle. The guest list must never ship to the client.

---

## 7. Data Model

Four core entities. (Table/field names below; map them to Airtable tables or Notion databases 1:1.)

### `Party` (the invitation unit)
| Field | Type | Notes |
|-------|------|-------|
| `id` | string (PK) | |
| `displayName` | string | e.g., "The Dwyer Family" (for internal use) |
| `invitedEventIds` | list<ref Event> | The subset of events this party may RSVP to. Drives Step 3. |
| `submitted` | bool | Has this party RSVP'd? |
| `submittedAt` | datetime | |
| `editToken` | string (uuid) | For P1 edit link; generated on first submit. |
| `songRequest` | string | Party-level. |
| `note` | string | Open "anything else" text. |

### `Guest` (a person within a party)
| Field | Type | Notes |
|-------|------|-------|
| `id` | string (PK) | |
| `partyId` | ref Party | |
| `firstName`, `lastName` | string | |
| `aliases` | list<string> | **Critical for lookup:** "Chris", "Christopher", "Kate", "Caitlin". Powers fuzzy match. |
| `dietary` | string | Per-guest dietary restrictions. |
| `isPlusOne` | bool | Informational. |

### `Event`
| Field | Type | Notes |
|-------|------|-------|
| `id` | string (PK) | |
| `name`, `day`, `date`, `time`, `venue` | string | |
| `allowsChildren` | bool | Only Reception = false. |
| `sortOrder` | number | |

### `Attendance` (the answer — one row per guest per event they were asked about)
| Field | Type | Notes |
|-------|------|-------|
| `id` | string (PK) | |
| `partyId` | ref Party | |
| `guestId` | ref Guest | |
| `eventId` | ref Event | |
| `attending` | bool | The core yes/no. |

### `ChildAttendance` (kids at kid-friendly events)
| Field | Type | Notes |
|-------|------|-------|
| `partyId` | ref Party | |
| `eventId` | ref Event | Must have `allowsChildren = true`. |
| `count` | number | Headcount. |
| `details` | string (optional) | Names/ages if we collect them. |

**Headcount per event** (the venue number) =
`COUNT(Attendance where eventId = X and attending = true)` + `SUM(ChildAttendance.count where eventId = X)`.

In Airtable this is a rollup on the Event table; in Notion it's a rollup or a small aggregation in the admin view. Either way, no manual counting.

> **Why split Attendance into its own table rather than checkboxes on the Guest row:** because attendance is a *relationship between two things* (a guest AND an event), and each guest×event pair is independent. Modeling it as its own row is what makes "Chris: yes to lunch, Kate: no to lunch" fall out naturally, and what makes headcount a one-line rollup instead of counting checkboxes by hand.

---

## 8. API Endpoints

All under `/api/rsvp/`. JSON in/out. Server-side only; keys in env vars.

### `GET /api/rsvp/lookup?q={name}`  — P0
Searches `Guest.firstName/lastName/aliases` (case-insensitive, trimmed, fuzzy/partial).
- **200, one match:** returns a **sanitized** party payload — party id, member first/last names, and the events they're invited to (id/name/day/time/venue/allowsChildren). **Never** returns other parties or internal fields.
- **200, multiple matches:** returns a minimal disambiguation list (party id + member names, maybe city) — no answers, no contact info.
- **404, no match:** `{ found: false }`.
- Rate-limited (e.g., per-IP) so the endpoint can't be scraped to enumerate the guest list.

### `POST /api/rsvp/submit`  — P0
Body: `{ partyId, attendances: [{guestId, eventId, attending}], children: [{eventId, count, details}], dietaryByGuest: {guestId: string}, songRequest, note }`.
- Server **re-validates** against the guest list: party exists, every guestId belongs to that party, every eventId is in the party's `invitedTo`, and no `children` rows reference a no-kids event. (Never trust the client.)
- Upsert: writes/overwrites Attendance + ChildAttendance for the party (so a re-submit replaces, not duplicates), sets `submitted`, `submittedAt`, generates `editToken` if absent.
- Triggers confirmation email.
- Returns `{ ok: true }` (and the editToken is emailed, not returned to the page).

### `GET /api/rsvp/load?token={editToken}`  — P1
Returns the party's current selections to pre-fill the wizard for editing.

### `POST /api/rsvp/update`  — P1
Same as submit but authorized by `editToken` instead of fresh lookup.

---

## 9. Admin Console

A host-only area to manage everything behind the guest-facing wizard: build the guest list, control who's invited to which events, watch responses come in, and pull venue-ready numbers.

### Build vs. buy — the key insight

If we use **Airtable** (or Notion) as the data store, a large share of "admin" is *already built*: the native grid is a perfectly good place to import a CSV, edit guests, add aliases, and tag event eligibility, with filtering and permissions included. So we should **not** rebuild generic table-editing in a custom UI. Instead:

- **Lean on the data store's native UI** for raw CRUD (add/edit parties & guests, fix a name, manage aliases).
- **Build a thin custom layer** only for the things the store does poorly: a guided **CSV import** that maps to our schema, **event tagging** done party-by-party without spreadsheet errors, and an **analytics dashboard** that's nicer than a grid.

This keeps the custom build small and is the lower-cost, lower-maintenance path. A fuller standalone console (auth + every screen custom) is the alternative if you'd rather not give hosts access to Airtable/Notion at all — same capabilities, more to build. **Recommendation: thin custom layer + native store UI.**

### Capabilities

| Capability | What it does | P0/P1 | Where it lives |
|------------|--------------|-------|----------------|
| **Auth** | Restrict the console to hosts only. | P0 | Custom (see below) |
| **Guest list import** | Upload a CSV → map columns → create Parties + Guests in one pass. Validates rows, flags duplicates, supports re-import/update. | P0 | Custom (guided) or store-native import |
| **Manage guests/parties** | Add/edit/remove parties & guests, set aliases, fix names. | P0 | Store-native grid (recommended) |
| **Event tagging / eligibility** | Set each party's `invitedEventIds` — e.g., mark only immediate family + select friends as invited to the Welcome Lunch. This is what makes the lunch *not* appear for everyone else. | P0 | Store-native (multi-select field) or custom tagging screen |
| **Response viewing** | See each party's submitted answers (who's attending what, dietary, song, notes), and who hasn't responded yet. | P0 | Custom dashboard + store grid |
| **RSVP analytics** | Response rate (submitted vs. invited), per-event headcounts (adults + kids), attending/declined/pending breakdowns, dietary summary, full song list, total kids per event. | P0 (basic) / P1 (rich) | Custom dashboard |
| **Venue exports** | One-click CSV per event with the final headcount + names + dietary, formatted to hand to a venue/caterer. | P0 | Custom export or store view export |
| **Non-responder reminders** | List of parties with `submitted = false` past a date; export emails or trigger a reminder send. | P1 | Custom |

### Analytics dashboard (the part worth building custom)

A single host-facing page showing, at a glance:
- **Overall:** parties invited / submitted / outstanding, and % response rate.
- **Per event:** confirmed adults, confirmed kids, total headcount, declines — the exact numbers venues ask for.
- **Dietary:** a deduped list of restrictions with the guest each belongs to.
- **Songs:** the running playlist of requests.
- **Outstanding:** parties who haven't RSVP'd, sorted by, say, invite tier, so reminders can be targeted.

> **Why custom here and nowhere else:** a grid can *store* answers but can't tell you "we're at 87 for the reception, 9 still out" without manual work. That one rollup view is the whole reason to write any admin code at all. Everything else, the data store already does.

### Auth

The console must not be public. Lightweight options, simplest first:
- **Single shared host password** (env var) gated by a server endpoint that sets a signed, http-only session cookie. Easiest; fine for two hosts.
- **Magic-link email** to an allow-listed set of host addresses (e.g., via the same email provider as confirmations). A bit more polish.
- **Auth provider** (Clerk/Auth0 free tier) — overkill for two people, but an option.

**Recommendation: shared host password → signed cookie.** Two users, one event; anything heavier is wasted effort. Admin endpoints check the cookie and have **full** (unsanitized) read/write to the store, unlike the guest endpoints in §8.

### Admin API endpoints

All under `/api/admin/`, all behind the auth check.

- `POST /api/admin/login` — exchange host password for a session cookie. **P0**
- `POST /api/admin/import` — accept parsed CSV rows, upsert Parties + Guests, return a per-row result (created / updated / error). **P0**
- `GET /api/admin/parties` — list all parties + guests + invite tags + submission status (full detail). **P0**
- `PATCH /api/admin/party/{id}` — edit a party (e.g., adjust `invitedEventIds`). **P0** *(optional if managing tags directly in the store UI)*
- `GET /api/admin/analytics` — aggregated stats: response rate, per-event headcounts (adults + kids), dietary list, songs, outstanding parties. **P0 basic / P1 rich**
- `GET /api/admin/export?eventId={id}` — venue-ready CSV for one event. **P0**
- `GET /api/admin/non-responders` — parties with `submitted = false`. **P1**

### CSV import format (starter)

One row per guest; parties are grouped by a shared `party_id` (or party name). Suggested columns:

```
party_id, party_display_name, first_name, last_name, aliases (semicolon-sep),
invited_events (semicolon-sep event keys, e.g. welcome-lunch;welcome-drinks;reception;brewery),
is_plus_one, email
```

The importer creates one `Party` per distinct `party_id` and one `Guest` per row, and sets each party's `invitedEventIds` from `invited_events`. This is exactly how event tagging gets set at scale — fill the column once in the source spreadsheet and the lunch only shows for the rows that list it.

---

## 10. Edge Cases & Handling

| Case | Handling |
|------|----------|
| **Kids at the reception** | Reception has `allowsChildren = false`; the children add-on never renders for it, and we show "adults-only" copy. Child headcounts only ever attach to lunch/drinks/brewery. |
| **Kids at other events** | Kid-friendly events show an optional "bringing children?" control capturing a count (+ optional names/ages) → feeds `ChildAttendance` and the venue headcount. |
| **Split party (Chris yes, Kate no for one event)** | Native — Step 3 is per-person per-event. No special case needed. |
| **Whole party declines** | Allowed. We still record explicit `attending = false` for everyone and mark `submitted` (we want the "no," not silence). Confirmation copy adapts ("Sorry you can't make it"). |
| **Name not found** | Friendly retry + email fallback. Log misses (lightly) so we can spot guests whose invite name differs from what they typed, and add aliases. |
| **Two people, same name** | Disambiguation screen (party members / city). |
| **Nickname vs legal name** ("Chris" vs "Christopher") | `aliases` field on Guest; lookup matches against it. Pre-load common nicknames when building the list. |
| **Double submission** | Upsert by `partyId` overwrites prior answers; no duplicate rows. Last write wins. |
| **Editing after submit** | P1, via `editToken` link in the email. For P0, the fallback is "email us to change your RSVP." |
| **Partial/abandoned wizard** | State held client-side until submit; nothing saved until they confirm. (Optional nicety: keep state in memory so a back-button doesn't wipe it.) |
| **Someone tries to RSVP a person/event they weren't invited to** | Server-side validation rejects guestIds/eventIds outside the party's invite set. |
| **Submit fails (network/API)** | Show a non-destructive error with retry; never clear their entries. |

---

## 11. Email Confirmation

- **Provider:** Resend (simple API, generous free tier) or Postmark. Send from an address on your own domain (e.g., `rsvp@mattandjill.wedding`), which requires adding DNS records (SPF/DKIM) — a one-time setup, and it keeps confirmations out of spam.
- **Trigger:** server-side, immediately after a successful `submit`.
- **Contents (P0):** warm thank-you, a clean recap of who's attending what, dietary/song/notes echoed back, and the contact email for changes.
- **Contents (P1):** an **"Edit your RSVP"** button linking to `/rsvp/edit?token={editToken}`.
- **Recipient:** we need an email address per party. Two paths: (a) ask for it as a required field on Step 1 or Step 6, or (b) pre-load it into the guest list. **Open question — see §12.** (a) is simpler to launch.

---

## 12. Open Questions

1. **Welcome lunch venue** — Marigold in Lafayette *or* Lyons? Affects event copy.
2. **Guest email capture** — collect in the wizard (simplest) vs. pre-load per party? Needed for confirmations.
3. **Dietary granularity** — per-guest (better for caterer) vs. one shared field per party (simpler UX). Spec assumes per-guest; easy to simplify.
4. **Child detail depth** — just a count, or names + ages? Count is enough for venues; names are nicer for planning.
5. **Backend decision** — confirm Vercel migration (Option B) vs. keep Pages + Worker (Option A).
6. **Data store decision** — confirm Airtable vs. reuse Notion.
7. **Song requests** — one per party or a few? Auto-build a Spotify playlist later (fun P2)?
8. **RSVP deadline enforcement** — after `2026-07-15` (`site.rsvpDeadline`), does the form close, or just nudge?
9. **Plus-ones** — confirmed pre-loaded by us, not guest-added? (Matches current FAQ.)
10. **Admin scope** — thin custom layer + native store UI (recommended), or fully custom console so hosts never touch Airtable/Notion?
11. **Admin auth** — shared host password (recommended) vs. magic-link?

---

## 13. Phasing

**P0 (launch):** Homepage button + `/rsvp` wizard (Steps 1–6), lookup + submit endpoints, data store wired up, server-side validation, confirmation email with recap, mobile + a11y parity. **Admin:** host auth, CSV guest-list import, event tagging (eligibility), response viewing, basic analytics (response rate + per-event headcounts), venue CSV export.

**P1 (fast follow):** Edit-after-submit (`editToken` link + load/update endpoints), richer admin analytics (dietary/song rollups, outstanding-party targeting), non-responder reminder list.

**P2 (nice-to-have):** Spotify playlist from song requests, automated reminder-email sends before the deadline, advanced admin reporting.

---

## 14. How this maps to the existing codebase

- `src/pages/rsvp.astro` — becomes the wizard host page (replaces the RSVPify card).
- `src/components/RsvpLookup.astro` — already exists and dispatches a `rsvp:continue` event; evolve it into Step 1 (point it at `/api/rsvp/lookup` instead of just personalizing a greeting).
- `src/components/RsvpEmbed.astro` — retire (it's the RSVPify iframe).
- New: `src/components/rsvp/` for wizard steps (Confirm, Events, Questions, Review, Confirm), plus `src/pages/api/rsvp/*.ts` endpoints.
- New (admin): `src/pages/admin/` for the host console pages (login, dashboard, import) and `src/pages/api/admin/*.ts` endpoints, all gated by the auth check. Keep these `prerender = false` and out of the sitemap/robots.
- `src/data/site.ts` — `rsvpUrl` becomes unused; `rsvpDeadline` drives deadline copy/enforcement.
- Events already modeled in `src/content/events/` — add `allowsChildren` to the content schema (`src/content/config.ts`) and a Welcome Lunch entry, OR treat Events as data in the store. (Keeping event copy in the content collection and headcounts in the store is the cleanest split.)
- Homepage RSVP button: add a prominent CTA in `src/pages/index.astro` / `Hero.astro`.

---

## 15. Design

Multi-step wizard, mobile-first, using the existing design tokens (`src/styles/tokens.css`) and the wine/sage/terracotta palette already in use, so the RSVP flow feels native to the site. Matt has rough design prototypes — once shared, each maps to a wizard step in §4 and I'll fold specifics (layouts, component states, copy) into a §4 sub-section and a handoff note.
