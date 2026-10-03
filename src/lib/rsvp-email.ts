// Confirmation email for a completed RSVP (Slice 4). The recap model + HTML
// rendering are pure and unit-tested; sendConfirmationEmail talks to Resend and
// no-ops gracefully when RESEND_API_KEY is absent (so submit still succeeds
// before the email domain is verified).
import { rsvpCopy } from '../data/rsvp-copy';
import type { RsvpEvent, RsvpGuest, RsvpParty } from './airtable';
import type { SubmissionPlan } from './rsvp-submit';

const emailCopy = rsvpCopy.email;

export interface RecapEvent {
  name: string;
  day: string;
  time: string;
  venue: string;
  attending: string[];
  childCount: number;
}

export interface RecapGuest {
  name: string;
  attendingEvents: string[];
}

export interface RecapLinks {
  edit: string;
  itinerary: string;
  logo: string;
  stay: string;
  boulder: string;
  hotel: string;
}

export interface RecapModel {
  partyDisplayName: string;
  email: string;
  declineAll: boolean;
  attendingReception: boolean;
  events: RecapEvent[];
  guests: RecapGuest[];
  dietaryNotes: string;
  songRequests: string[];
  note: string;
  links: RecapLinks;
}

function fullName(guest: RsvpGuest): string {
  return `${guest.firstName} ${guest.lastName}`.trim();
}

function isReceptionEvent(event: RsvpEvent): boolean {
  // The live event is id `wedding-reception`, name "Wedding Celebration" —
  // match loosely so renames in Airtable don't silently flip every email
  // to the "we'll miss you" variant.
  const haystack = `${event.eventId} ${event.name}`.toLowerCase();
  return /reception|celebration|ceremony/.test(haystack);
}

/** Resolve the write plan + guest list into a friendly, render-ready recap. */
export function buildRecapModel(args: {
  party: RsvpParty;
  guests: RsvpGuest[];
  events: RsvpEvent[];
  plan: SubmissionPlan;
  links: RecapLinks;
}): RecapModel {
  const { party, plan, links } = args;
  const partyGuests = args.guests.filter((g) => g.partyRecordId === party.airtableId);
  const invitedEvents = args.events
    .filter((e) => party.invitedEventRecordIds.includes(e.airtableId))
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const attending = new Map<string, boolean>();
  for (const w of plan.attendanceWrites) {
    attending.set(`${w.guestRecordId}:${w.eventRecordId}`, w.attending);
  }
  const childByEvent = new Map(plan.childWrites.map((w) => [w.eventRecordId, w.count]));

  const events: RecapEvent[] = invitedEvents.map((event) => ({
    name: event.name,
    day: event.day,
    time: event.time,
    venue: event.venue,
    attending: partyGuests
      .filter((g) => attending.get(`${g.airtableId}:${event.airtableId}`) === true)
      .map(fullName),
    childCount: event.allowsChildren ? childByEvent.get(event.airtableId) ?? 0 : 0,
  }));

  const guests: RecapGuest[] = partyGuests.map((guest) => ({
    name: fullName(guest),
    attendingEvents: invitedEvents
      .filter((event) => attending.get(`${guest.airtableId}:${event.airtableId}`) === true)
      .map((event) => event.name),
  }));

  const declineAll =
    events.every((e) => e.attending.length === 0 && e.childCount === 0);
  const attendingReception = invitedEvents
    .filter(isReceptionEvent)
    .some((event) =>
      partyGuests.some((guest) => attending.get(`${guest.airtableId}:${event.airtableId}`) === true),
    );

  return {
    partyDisplayName: party.displayName,
    email: plan.partyEmail,
    declineAll,
    attendingReception,
    events,
    guests,
    dietaryNotes: plan.dietaryNotes,
    songRequests: plan.songRequests ? plan.songRequests.split('\n').filter(Boolean) : [],
    note: plan.note,
    links,
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function renderConfirmationEmail(model: RecapModel): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = model.attendingReception ? emailCopy.subjectAccepted : emailCopy.subjectDeclined;

  const eventRows = model.events
    .map((event) => {
      const who = event.attending.length
        ? escapeHtml(event.attending.join(', ')) +
          (event.childCount > 0 ? ` <em>+ ${event.childCount} child${event.childCount === 1 ? '' : 'ren'}</em>` : '')
        : `<span style="color:#7A8F7A;font-style:italic;">${escapeHtml(emailCopy.noOneAttending)}</span>`;
      return `
        <tr>
          <td style="padding:10px 0;border-bottom:1px solid #e7ddc9;">
            <strong style="color:#6e1f2a;font-size:16px;">${escapeHtml(event.name)}</strong>
            <span style="color:#7A8F7A;font-size:13px;"> · ${escapeHtml([event.day, event.time, event.venue].filter(Boolean).join(' · '))}</span>
            <div style="color:#3a3a3a;font-size:15px;margin-top:4px;">${who}</div>
          </td>
        </tr>`;
    })
    .join('');

  const songs = model.songRequests.length
    ? `<p style="margin:0 0 6px;"><strong>${escapeHtml(emailCopy.songsLabel)}</strong> ${escapeHtml(model.songRequests.join(' · '))}</p>`
    : '';
  const note = model.note
    ? `<p style="margin:0 0 6px;"><strong>${escapeHtml(emailCopy.noteLabel)}</strong> ${escapeHtml(model.note)}</p>`
    : '';
  const dietary = model.dietaryNotes.trim()
    ? `<p style="margin:0 0 6px;"><strong>${escapeHtml(emailCopy.dietaryLabel)}</strong> ${escapeHtml(model.dietaryNotes.trim())}</p>`
    : '';

  const intro = model.attendingReception ? emailCopy.introAccepted : emailCopy.introDeclined;
  const contactLine = `Email us at ${emailCopy.contactEmail}`;
  const contactHtml = `Email us at <a href="mailto:${escapeHtml(emailCopy.contactEmail)}" style="color:#6e1f2a;">${escapeHtml(emailCopy.contactEmail)}</a>`;
  const tripFooter = model.attendingReception
    ? `<p style="text-align:center;font-size:14px;color:#7A8F7A;margin:18px 0 0;">
            ${escapeHtml(emailCopy.footerPrompt)}
            <a href="${escapeHtml(model.links.itinerary)}" style="color:#6e1f2a;font-weight:bold;">${escapeHtml(emailCopy.footerItinerary)}</a> ·
            <a href="${escapeHtml(model.links.stay)}" style="color:#6e1f2a;">${escapeHtml(emailCopy.footerStay)}</a> ·
            <a href="${escapeHtml(model.links.hotel)}" style="color:#6e1f2a;">${escapeHtml(emailCopy.footerHotel)}</a> ·
            <a href="${escapeHtml(model.links.boulder)}" style="color:#6e1f2a;">${escapeHtml(emailCopy.footerBoulder)}</a>
          </p>`
    : '';

  const html = `<!doctype html>
<html>
<body style="margin:0;background:#fff8ee;font-family:Georgia,'Times New Roman',serif;color:#3a3a3a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff8ee;padding:24px 0;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#fffdf8;border:1px solid #cdd6cd;">
        <tr><td style="padding:32px 36px;">
          <div style="text-align:center;margin-bottom:20px;">
            <img src="${escapeHtml(model.links.logo)}" width="96" height="96" alt="JM" style="display:block;margin:0 auto;width:96px;height:96px;object-fit:contain;">
          </div>
          <p style="font-size:16px;line-height:1.6;">${escapeHtml(intro)}</p>
          <p style="font-size:15px;color:#7A8F7A;margin:0 0 18px;">${escapeHtml(emailCopy.partyLabel)} <strong style="color:#6e1f2a;">${escapeHtml(model.partyDisplayName)}</strong></p>

          <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${eventRows}</table>

          <div style="margin-top:18px;font-size:15px;line-height:1.6;">
            ${songs}${note}${dietary}
          </div>

          <div style="text-align:center;margin:28px 0 8px;">
            <a href="${escapeHtml(model.links.edit)}" style="display:inline-block;background:#6e1f2a;color:#fff8ee;text-decoration:none;padding:12px 28px;letter-spacing:1px;text-transform:uppercase;font-size:13px;">${escapeHtml(emailCopy.editButton)}</a>
          </div>
          <p style="text-align:center;font-size:14px;color:#7A8F7A;margin:12px 0 0;">${contactHtml}</p>

          ${tripFooter}
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const textLines = [
    intro,
    '',
    `${emailCopy.partyLabel} ${model.partyDisplayName}`,
    '',
    ...model.events.map(
      (e) =>
        `${e.name} (${[e.day, e.time, e.venue].filter(Boolean).join(', ')}): ${
          e.attending.length ? e.attending.join(', ') : emailCopy.noOneAttending.toLowerCase()
        }${e.childCount > 0 ? ` + ${e.childCount} child(ren)` : ''}`,
    ),
    songs ? `Songs: ${model.songRequests.join(' · ')}` : '',
    dietary ? `Dietary notes: ${model.dietaryNotes.trim()}` : '',
    note ? `Note: ${model.note}` : '',
    '',
    `${emailCopy.editButton}: ${model.links.edit}`,
    contactLine,
    model.attendingReception
      ? `${emailCopy.footerPrompt} ${emailCopy.footerItinerary}: ${model.links.itinerary} · ${emailCopy.footerStay}: ${model.links.stay} · ${emailCopy.footerHotel}: ${model.links.hotel} · ${emailCopy.footerBoulder}: ${model.links.boulder}`
      : '',
  ].filter((line) => line !== '');

  return { subject, html, text: textLines.join('\n') };
}

function resendKey(explicit?: string): string | undefined {
  return explicit ?? import.meta.env.RESEND_API_KEY ?? process.env.RESEND_API_KEY;
}

function resendFrom(explicit?: string): string {
  return (
    explicit ??
    import.meta.env.RSVP_EMAIL_FROM ??
    process.env.RSVP_EMAIL_FROM ??
    'Jillian & Matt <rsvp@mattandjill.wedding>'
  );
}

function resendReplyTo(explicit?: string): string {
  return (
    explicit ??
    import.meta.env.RSVP_EMAIL_REPLY_TO ??
    process.env.RSVP_EMAIL_REPLY_TO ??
    'jillianmattco@gmail.com'
  );
}

/** Send the confirmation via Resend. Returns {sent:false} (never throws) when
 *  the key is missing or Resend errors, so a write success isn't lost to email. */
export async function sendConfirmationEmail(
  model: RecapModel,
  options?: { apiKey?: string; from?: string; replyTo?: string },
): Promise<{ sent: boolean; reason?: string }> {
  const apiKey = resendKey(options?.apiKey);
  if (!apiKey) return { sent: false, reason: 'missing_api_key' };

  const { subject, html, text } = renderConfirmationEmail(model);

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: resendFrom(options?.from),
        to: [model.email],
        reply_to: resendReplyTo(options?.replyTo),
        subject,
        html,
        text,
      }),
    });

    if (!response.ok) {
      const body = await response.text().catch(() => '');
      return { sent: false, reason: `resend_${response.status}:${body.slice(0, 120)}` };
    }
    return { sent: true };
  } catch (error) {
    return { sent: false, reason: error instanceof Error ? error.message : 'resend_error' };
  }
}
