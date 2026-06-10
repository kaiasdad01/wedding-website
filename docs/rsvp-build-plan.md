# Custom RSVP — Build Plan

**Project:** mattandjill.wedding (Astro)
**Date:** 2026-06-09
**Source:** `specs/rsvp-build-spec.md` + `docs/ideation/2026-06-09-rsvp-experience-ideation.html` + `rsvp - prototype.pdf`
**Status:** Approved decisions locked; ready to build slice 1.

---

## 1. Decisions locked

| Decision | Choice | Consequence |
|----------|--------|-------------|
| Hosting / backend | **Migrate to Vercel** (Astro hybrid: static pages + `prerender=false` API routes) | One repo, one deploy, no CORS. One-time: repoint `mattandjill.wedding` DNS GitHub→Vercel, retire the Pages workflow. |
| Data store | **Airtable** | Linked tables + per-event rollup headcounts; Jillian-readable grid; one-click venue exports. |
| Process | **Plan-first, build in slices** | Six runnable slices, checkpoint after each. |

## 2. Defaulted sub-decisions (from spec §12)

These are decided so we can move; ⚑ = worth a quick sanity-check from Matt before the slice that needs it.

| Question | Default | Confirm? |
|----------|---------|----------|
| Email provider | **Resend**, sending from `rsvp@mattandjill.wedding` (needs SPF/DKIM DNS records — one-time) | ⚑ before Slice 4 |
| Email capture | **Required field at the Review/Submit step**; pre-filled when we already have it | |
| Dietary granularity | **Per-guest**, structured chips (veg / vegan / GF / DF / nut allergy / other→note) **+ severity flag** (allergy vs preference) | |
| Child detail | **Count only** at launch (names/ages optional later) | |
| Song requests | **Up to 2 free-text per party** at launch; live Spotify playlist is P2 polish | ⚑ |
| Deadline (July 15) | **Soft-close** — form stays open, posture changes to "counts sent to venues; tell us if anything changes" | |
| Admin auth | **Shared host password → signed, http-only cookie** | |
| Admin scope | **Thin custom layer** (import, tagging, dashboard, export) + native Airtable grid for raw CRUD | |
| Identity model | **P0 = name lookup** (matches the prototype + printed invites). **P1 = magic-link token on the invite** (ideation idea 1) as a fast follow | ⚑ |

> Note on identity: the prototype is the name-lookup screen, so that's P0. The per-party `editToken` still gets minted at import (Slice 1) so the magic-link path, the editable confirmation (idea 3), and reminders (idea 7) are cheap to add later — we build the primitive now, expose the link path in P1.

## 3. Architecture

```
Browser (static Astro pages + wizard island)
   │  fetch JSON
   ▼
Astro API routes on Vercel  (prerender=false)
   /api/rsvp/lookup   /api/rsvp/submit   /api/rsvp/load   /api/rsvp/update
   /api/admin/*  (behind shared-password cookie)
   │  Airtable REST (server-side key in Vercel env var — never in the browser)
   ▼
Airtable base: Party · Guest · Event · Attendance · ChildAttendance
   │
   └─ Resend (confirmation email, server-side trigger)
```

**Hard rules:** the guest list never ships to the client; all keys live in Vercel env vars; every submit is re-validated server-side against the guest list (never trust the client).

## 4. Airtable schema (build in Slice 1)

- **Party** — `id`, `displayName`, `invitedEventIds` (link→Event), `email`, `editToken` (uuid, minted at import), `submitted` (bool), `submittedAt`, `songRequests`, `note`.
- **Guest** — `id`, `party` (link→Party), `firstName`, `lastName`, `aliases` (text, semicolon-sep), `dietaryTags` (multi-select), `dietarySeverity` (single-select: allergy/preference/none), `dietaryNote`, `isPlusOne` (bool).
- **Event** — `id`, `name`, `day`, `date`, `time`, `venue`, `allowsChildren` (bool), `sortOrder`. Seed the 4 events; Reception = `allowsChildren:false`.
- **Attendance** — `party` (link), `guest` (link), `event` (link), `attending` (bool). One row per guest×event asked.
- **ChildAttendance** — `party` (link), `event` (link), `count` (number).
- **Rollups on Event:** confirmed adults = `COUNT(Attendance.attending=true)`; confirmed kids = `SUM(ChildAttendance.count)`.

## 5. The six slices

Each slice is independently runnable and ends at a checkpoint for review.

### Slice 1 — Foundation
- Add `@astrojs/vercel` adapter; set `output: 'static'` + adapter so most pages stay static and only API routes opt into `prerender=false`.
- Create the Airtable base + schema above; add a typed Airtable client in `src/lib/airtable.ts`; env vars `AIRTABLE_API_KEY`, `AIRTABLE_BASE_ID`.
- Seed the 4 events + 3–4 fake test parties (incl. nicknames, a kids family, a restricted-lunch party).
- **Done when:** `npm run build` produces a Vercel-deployable output and a throwaway `/api/rsvp/ping` reads an event from Airtable.

### Slice 2 — Lookup (the prototyped screen)
- `GET /api/rsvp/lookup?q=` — normalize (lowercase, strip accents/punct, collapse whitespace), match `firstName`/`lastName`/`aliases`; return a **sanitized** party payload (member names + invited events only); rate-limited.
- Build the wizard host page `/rsvp` + Step 1 to match the prototype (cream card, J&M monogram, "You're *invited*", "Find my invitation", escape-hatch copy).
- Handle: one match → confirm party; multiple → disambiguation; none → **no dead-end** (did-you-mean + "can't find you" lead capture to hosts).
- Log misses for the alias loop.
- **Done when:** typing a seeded name (and a nickname) resolves to the right party on mobile + desktop; a bad name degrades gracefully.

### Slice 3 — The wizard (steps 2–5)
- Step 2 Confirm party · Step 3 per-event/per-person attendance (toggles start unselected; kids add-on on kid-friendly events; Reception shows warm adults-only note, no kids control) · Step 4 questions (structured dietary + severity, song, note) · Step 5 review/edit with jump-back.
- Client wizard state persisted to the party token so back-button / refresh / cross-device resume don't lose progress.
- a11y: "Step X of Y", focus management per step, fieldset/legend per event, ≥44px targets, no auto-advance.
- **Done when:** a full party can complete steps 2–5 with split attendance + a kid count, and review reflects every choice.

### Slice 4 — Submit, confirm, email
- `POST /api/rsvp/submit` — re-validate (party exists, guestIds belong to party, eventIds in invite set, no kids on no-kids events); upsert Attendance/ChildAttendance (re-submit replaces); set `submitted`/`submittedAt`; trigger email.
- Success screen + Resend confirmation email: warm recap grouped by person/event, dietary/song/notes echoed, **editable link** (idea 3) and **per-event `.ics` + hotel/`/stay`/`/boulder` links** (idea 6).
- Non-destructive error + retry; never lose entered data.
- **Done when:** a submit writes correct rows, headcount rollups are right, and a confirmation email arrives with a working edit link.

### Slice 5 — Admin console
- Shared-password login → signed cookie; `prerender=false`, excluded from sitemap/robots.
- Guided CSV import (maps to schema, mints `editToken`, flags dupes); event tagging; **live headcount dashboard** (response rate, per-event adults+kids, declines, dietary rollup, songs, outstanding parties by tier, Welcome-Lunch capacity gauge); one-click venue CSV per event; concierge entry (host records an RSVP, guest one-tap confirms).
- **Done when:** Matt can import a CSV, watch counts update live, and export a venue-ready CSV.

### Slice 6 — Polish & launch
- Deadline soft-close behavior; homepage RSVP CTA; retire `RsvpEmbed.astro`; full a11y + mobile pass; (optional) magic-link-on-invite path; non-responder reminder send.
- DNS cutover to Vercel + `rsvp@` email DNS records.
- **Done when:** the flow is live on mattandjill.wedding end-to-end.

## 6. What I need from Matt (external setup — I can't do these)

1. **Vercel account** + connect the GitHub repo (I'll prep the config and walk you through it).
2. **Airtable account** + base (I'll define the schema; you create the base and share an API key/token into Vercel env vars).
3. **Resend account** + verify `mattandjill.wedding` (DNS records) — before Slice 4.
4. **DNS access** for the final cutover — Slice 6.

I'll flag each exactly when its slice needs it, with copy-paste steps.

## 7. Risks

- **DNS cutover** is the one user-visible risk — we do it last (Slice 6), test on a Vercel preview URL throughout, and keep Pages live until the moment of switch.
- **Guest PII** — guest list never reaches the browser; keys server-side only; lookup rate-limited against enumeration.
- **Open venue details** (Welcome Lunch location) — copy-only; doesn't block the build.
