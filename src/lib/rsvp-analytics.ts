// Host-facing RSVP analytics (Slice 5). Pure aggregation over the full guest
// list + answers so the admin dashboard can show "we're at 87 for the reception,
// 9 still out" without manual counting. No network here — the endpoint loads the
// tables and passes them in.
import type {
  RsvpAttendance,
  RsvpChildAttendance,
  RsvpEvent,
  RsvpGuest,
  RsvpParty,
} from './airtable';

export interface EventStats {
  eventId: string;
  name: string;
  sortOrder: number;
  adults: number;
  kids: number;
  headcount: number;
  declines: number;
  invitedParties: number;
}

export interface DietaryEntry {
  guest: string;
  party: string;
  tags: string[];
  severity: string;
  note: string;
}

export interface OutstandingParty {
  partyId: string;
  displayName: string;
  guestCount: number;
}

export interface RsvpAnalytics {
  overall: {
    invitedParties: number;
    submittedParties: number;
    outstandingParties: number;
    responseRatePct: number;
  };
  perEvent: EventStats[];
  dietary: DietaryEntry[];
  songs: string[];
  outstanding: OutstandingParty[];
}

export interface AnalyticsInput {
  parties: RsvpParty[];
  guests: RsvpGuest[];
  events: RsvpEvent[];
  attendance: RsvpAttendance[];
  childAttendance: RsvpChildAttendance[];
}

function fullName(guest: RsvpGuest): string {
  return `${guest.firstName} ${guest.lastName}`.trim();
}

export function buildAnalytics(input: AnalyticsInput): RsvpAnalytics {
  const { parties, guests, events, attendance, childAttendance } = input;
  const partyByRecordId = new Map(parties.map((p) => [p.airtableId, p]));

  const submittedParties = parties.filter((p) => p.submitted);
  const invitedParties = parties.length;

  // --- Per-event headcounts ---
  const stats = new Map<string, EventStats>();
  for (const event of events) {
    stats.set(event.airtableId, {
      eventId: event.eventId,
      name: event.name,
      sortOrder: event.sortOrder,
      adults: 0,
      kids: 0,
      headcount: 0,
      declines: 0,
      invitedParties: parties.filter((p) => p.invitedEventRecordIds.includes(event.airtableId)).length,
    });
  }

  for (const row of attendance) {
    if (!row.eventRecordId) continue;
    const stat = stats.get(row.eventRecordId);
    if (!stat) continue;
    if (row.attending) stat.adults += 1;
    else stat.declines += 1;
  }

  for (const row of childAttendance) {
    if (!row.eventRecordId) continue;
    const stat = stats.get(row.eventRecordId);
    if (stat) stat.kids += row.count;
  }

  for (const stat of stats.values()) {
    stat.headcount = stat.adults + stat.kids;
  }

  const perEvent = Array.from(stats.values()).sort((a, b) => a.sortOrder - b.sortOrder);

  // --- Dietary (only from submitted parties, only guests with restrictions) ---
  const dietary: DietaryEntry[] = [];
  for (const guest of guests) {
    const party = guest.partyRecordId ? partyByRecordId.get(guest.partyRecordId) : undefined;
    if (!party?.submitted) continue;
    if (guest.dietaryTags.length === 0 && !guest.dietaryNote.trim()) continue;
    dietary.push({
      guest: fullName(guest),
      party: party.displayName,
      tags: guest.dietaryTags,
      severity: guest.dietarySeverity || 'none',
      note: guest.dietaryNote.trim(),
    });
  }

  // --- Songs (running playlist from submitted parties) ---
  const songs: string[] = [];
  for (const party of submittedParties) {
    for (const line of party.songRequests.split('\n')) {
      const song = line.trim();
      if (song) songs.push(song);
    }
  }

  // --- Outstanding (not yet submitted), most guests first ---
  const outstanding: OutstandingParty[] = parties
    .filter((p) => !p.submitted)
    .map((p) => ({
      partyId: p.partyId,
      displayName: p.displayName,
      guestCount: guests.filter((g) => g.partyRecordId === p.airtableId).length,
    }))
    .sort((a, b) => b.guestCount - a.guestCount || a.displayName.localeCompare(b.displayName));

  return {
    overall: {
      invitedParties,
      submittedParties: submittedParties.length,
      outstandingParties: invitedParties - submittedParties.length,
      responseRatePct: invitedParties === 0 ? 0 : Math.round((submittedParties.length / invitedParties) * 100),
    },
    perEvent,
    dietary,
    songs,
    outstanding,
  };
}
