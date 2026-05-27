# Final designs — Stay · Boulder · RSVP · FAQ

This folder is the picked design for each of the four new pages, with all wireframe-process chrome stripped out (no Option 01/02/03 labels, no design notes, no Tweaks panel). It's the visual spec your coding agent should match.

## Files

| File | Contents |
|---|---|
| `Final.html` | Shell: header, 4-tab nav, panel containers. Open this. |
| `shared.jsx` | Shared editorial primitives (`EditorialIntro`, `NumberedHeader`, `CenteredNote`, `Placeholder`, `LineIllo`). |
| `stay.jsx` | Stay page — photo + essentials per hotel, group-code call-out, book CTA. |
| `boulder.jsx` | Boulder guide — sticky category sidebar + inline pick badges. All copy + picks live in the `SECTIONS` constant at the top. |
| `rsvp.jsx` | RSVP — on-brand landing card linking out to RSVPify. |
| `faq.jsx` | FAQ — sticky category index sidebar matching Boulder, accordion content. Groups live in `FAQ_GROUPS`. |
| `app.jsx` | Tab nav + mount points. |

## What to build against

This is a **React + Babel** prototype for visual reference only. The production target is the existing Astro site (`wedding-website/`). See `../SPEC.md` and `../STYLE-GUIDE.md` for engineering conventions and `../tasks/` for the ticket breakdown — those are the authoritative build instructions. This folder shows the resolved final designs the tickets reference.

## Design system at a glance

All four pages share:

- **Editorial intro band** — mono eyebrow, serif title, italic lede.
- **Numbered section headers** — terracotta `0N` + serif title + sage hairline + optional italic right-meta.
- **Sage hairline rhythm** — sections separated by `rgba(122,143,122,0.4)` 1px lines.
- **Color tokens** in `Final.html` `:root`: `--cream`, `--wine`, `--sage`, `--terracotta`, `--gold`, `--blue`.
- **Type tokens**: DM Serif Display (titles), Cormorant Garamond (body, italic eyebrows), JetBrains Mono (meta/eyebrows), Caveat (handwritten flourishes).

## Open data the couple still owes you

- Real hotel exterior photos (placeholders in `stay.jsx`).
- Booking-block URLs for Limelight + Moxy.
- Final RSVPify event URL.
