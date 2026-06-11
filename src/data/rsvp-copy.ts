// ============================================================
// All guest-facing copy for the /rsvp flow lives in this file.
// Edit any string freely — the page picks it up on the next build.
//
// Convention: {token} is replaced at runtime with live data; keep
// the braces. Available tokens are noted next to each string.
// ============================================================

export const rsvpCopy = {
  // Step 1 — find your invitation
  search: {
    title: "You're invited",
    lede: "We're keeping things small so we can be fully present with everyone. Find your invitation below to let us know which moments you'll join.",
    nameLabel: 'The name on your invitation',
    namePlaceholder: 'e.g. Christopher Dwyer',
    submit: 'Find my invitation',
    submitBusy: 'Searching…',
    hint: "One person can RSVP for your whole party — try a nickname if that's what we call you.",
    idle: "We'll only show details for the invitation you confirm.",
    searching: 'Looking for your invitation…',
    multipleHeading: 'We found a few possible invitations',
    noExactMatch: 'No exact match yet — did you mean one of these?',
    notFound:
      "We couldn't find that name. Try it exactly as it appears on your invitation, or try a nickname.",
    selectParty: 'This is us →',
    contactPrompt: "Can't find your name?",
    contactLink: 'Email us',
    contactSuffix: "and we'll sort it out.",
    emptyName: 'Enter the name on your invitation.',
    lookupUnavailable: 'RSVP lookup is unavailable. Please try again soon.',
  },

  // Step 2 — confirm your party
  party: {
    foundBanner: 'Found you',
    notYou: 'Not you?',
    eyebrow: 'Party of {count}', // {count} = number of guests
    title: "Here's your party",
    lede: "If this looks right, we'll walk through each event together — one at a time.",
    back: '← Search again',
    next: "Yes, that's us →",
  },

  // Step 3 — one screen per event
  events: {
    whosComing: "Who's coming?",
    yes: 'Yes',
    no: 'No',
    adultsOnlyNote: 'The reception is an adults-only celebration.',
    back: '← Back',
    next: 'Next · {event} →', // {event} = the next event's name
    continue: 'Continue →',
  },

  // Step 4 — optional questions
  questions: {
    stepLabelItalic: 'A few', // italic part of the corner label
    stepLabelCaps: 'last things', // small-caps part of the corner label
    title: 'Anything else?',
    lede: 'All optional — it just helps us plan. Asked once for your whole party.',
    dietaryLabel: 'Dietary restrictions or allergies',
    dietaryPlaceholder: 'e.g. Pat is vegetarian, Linda has a severe shellfish allergy',
    songsLabel: 'Songs that have to make the playlist',
    songPlaceholder: 'Artist — Title',
    noteLabel: 'A note for Jillian & Matt',
    notePlaceholder: 'Say hi, share a memory…',
    back: '← Back',
    next: 'Review →',
  },

  // Step 5 — review & send
  review: {
    stepLabelItalic: 'One',
    stepLabelCaps: 'last look',
    title: 'Review & send',
    lede: "Here's everything — change anything before you send it our way.",
    declineNote: "We're so sorry you can't join — thank you for letting us know. We'll miss you!",
    dietaryKey: 'Dietary',
    songsKey: 'Songs',
    noteKey: 'Note',
    editEvents: 'Edit events',
    editDetails: 'Edit details',
    emailLabel: 'Email for your confirmation',
    emailPlaceholder: 'you@example.com',
    emailHint: "We'll send your RSVP recap and any updates here.",
    back: '← Back',
    send: 'Submit',
    update: 'Submit',
    sending: 'Sending…',
  },

  // Confirmation screen
  done: {
    banner: 'RSVP received',
    title: 'Thank you!',
    lede: "Here's everything we've got for {party}.", // {party} = party display name
    confirmation: 'A confirmation is on its way to {email}.', // {email} = address they entered
    deadline:
      'Need to change something? Just come back to this page —<br />anytime before {deadline}.', // {deadline} = RSVP deadline from site.ts
    update: 'Update our RSVP',
  },

  errors: {
    submitFailed: "We couldn't save your RSVP. Please try again.",
    submitUnavailable: 'RSVP submission is unavailable right now. Please try again in a moment.',
    invalidToken: 'This edit link is no longer valid.',
  },

  // Confirmation email (sent via Resend after an RSVP is submitted)
  email: {
    subjectAccepted: 'Your RSVP is in — Jillian & Matt',
    subjectDeclined: "We'll miss you — RSVP received",
    wordmark: 'Jillian & Matt',
    subtitle: 'Lyons, Colorado · September 2026',
    introAccepted:
      "Thanks! Here's the RSVP we have on file. You can change it any time before July 15th, 2026 with the button below. If you have any questions or concerns, please let us know - you can just reply to this email!",
    introDeclined:
      "Thank you! Here's the RSVP we have on file. Thanks for letting us know & we'll miss you!",
    partyLabel: 'Party:',
    noOneAttending: 'No one from your party',
    songsLabel: 'Song requests:',
    noteLabel: 'Your note:',
    dietaryLabel: 'Dietary notes:',
    editButton: 'Edit your RSVP',
    contactEmail: 'jillianmattco@gmail.com',
    footerPrompt: 'Planning your trip?',
    footerStay: 'Where to stay',
    footerHotel: 'Hotel block',
    footerBoulder: 'Around Boulder',
  },
} as const;

/** Replace {token} placeholders with live values. */
export function fillTemplate(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (raw, key) =>
    key in vars ? String(vars[key]) : raw,
  );
}
