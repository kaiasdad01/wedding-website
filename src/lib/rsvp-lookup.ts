import type { RsvpEvent, RsvpGuest, RsvpParty } from './airtable';

export interface LookupGuestInput {
  airtableId: string;
  guestId: string;
  partyRecordId: string | null;
  firstName: string;
  lastName: string;
  aliases: string;
  isPlusOne?: boolean;
}

export interface LookupPartyInput {
  airtableId: string;
  partyId: string;
  displayName: string;
  invitedEventRecordIds: string[];
  submitted?: boolean;
}

export interface LookupEventInput {
  airtableId: string;
  eventId: string;
  name: string;
  day: string;
  date: string;
  time: string;
  venue: string;
  allowsChildren: boolean;
  sortOrder: number;
}

export interface SanitizedLookupGuest {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  isPlusOne: boolean;
}

export interface SanitizedLookupEvent {
  id: string;
  name: string;
  day: string;
  date: string;
  time: string;
  venue: string;
  allowsChildren: boolean;
  sortOrder: number;
}

export interface SanitizedPartyPayload {
  id: string;
  displayName: string;
  submitted: boolean;
  guests: SanitizedLookupGuest[];
  invitedEvents: SanitizedLookupEvent[];
}

export type LookupResult =
  | { status: 'found'; party: SanitizedPartyPayload }
  | { status: 'multiple'; parties: SanitizedPartyPayload[] }
  | { status: 'not_found'; suggestions: SanitizedPartyPayload[] };

export function normalizeLookupText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function guestCandidates(guest: LookupGuestInput): string[] {
  if (guest.isPlusOne) {
    return [];
  }

  const fullName = `${guest.firstName} ${guest.lastName}`;
  const reverseName = `${guest.lastName} ${guest.firstName}`;
  const aliases = guest.aliases
    .split(';')
    .map((alias) => alias.trim())
    .filter(Boolean);

  return [guest.firstName, guest.lastName, fullName, reverseName, ...aliases]
    .map(normalizeLookupText)
    .filter(Boolean);
}

function candidateMatches(query: string, candidate: string): boolean {
  if (!query || !candidate) return false;
  if (query === candidate) return true;
  if (candidate.length >= 4 && candidate.startsWith(query) && query.length >= 3) return true;
  return false;
}

function fullName(guest: LookupGuestInput): string {
  return `${guest.firstName} ${guest.lastName}`.trim();
}

function sanitizeParty(
  party: LookupPartyInput,
  guests: LookupGuestInput[],
  eventsByRecordId: Map<string, LookupEventInput>,
): SanitizedPartyPayload {
  const invitedEvents = party.invitedEventRecordIds
    .map((eventRecordId) => eventsByRecordId.get(eventRecordId))
    .filter((event): event is LookupEventInput => Boolean(event))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((event) => ({
      id: event.eventId,
      name: event.name,
      day: event.day,
      date: event.date,
      time: event.time,
      venue: event.venue,
      allowsChildren: event.allowsChildren,
      sortOrder: event.sortOrder,
    }));

  return {
    id: party.partyId,
    displayName: party.displayName,
    submitted: Boolean(party.submitted),
    guests: guests
      .filter((guest) => guest.partyRecordId === party.airtableId)
      .map((guest) => ({
        id: guest.guestId,
        firstName: guest.firstName,
        lastName: guest.lastName,
        fullName: fullName(guest),
        isPlusOne: Boolean(guest.isPlusOne),
      })),
    invitedEvents,
  };
}

function sortedSuggestions(
  query: string,
  parties: LookupPartyInput[],
  guests: LookupGuestInput[],
  eventsByRecordId: Map<string, LookupEventInput>,
): SanitizedPartyPayload[] {
  const queryTokens = new Set(query.split(' ').filter((token) => token.length >= 3));
  if (queryTokens.size === 0) return [];

  const partyRecordIds = new Set<string>();
  for (const guest of guests) {
    const candidates = guestCandidates(guest);
    if (
      candidates.some((candidate) =>
        candidate.split(' ').some((token) => queryTokens.has(token)),
      ) &&
      guest.partyRecordId
    ) {
      partyRecordIds.add(guest.partyRecordId);
    }
  }

  return parties
    .filter((party) => partyRecordIds.has(party.airtableId))
    .slice(0, 3)
    .map((party) => sanitizeParty(party, guests, eventsByRecordId));
}

export function lookupPartyByName(options: {
  query: string;
  parties: Array<LookupPartyInput | RsvpParty>;
  guests: Array<LookupGuestInput | RsvpGuest>;
  events: Array<LookupEventInput | RsvpEvent>;
}): LookupResult {
  const query = normalizeLookupText(options.query);
  if (!query) {
    return { status: 'not_found', suggestions: [] };
  }

  const eventsByRecordId = new Map(options.events.map((event) => [event.airtableId, event]));
  const partiesByRecordId = new Map(options.parties.map((party) => [party.airtableId, party]));
  const matchedPartyRecordIds = new Set<string>();

  for (const guest of options.guests) {
    if (!guest.partyRecordId) continue;

    const candidates = guestCandidates(guest);
    if (candidates.some((candidate) => candidateMatches(query, candidate))) {
      matchedPartyRecordIds.add(guest.partyRecordId);
    }
  }

  const matchedParties = Array.from(matchedPartyRecordIds)
    .map((partyRecordId) => partiesByRecordId.get(partyRecordId))
    .filter((party): party is LookupPartyInput | RsvpParty => Boolean(party))
    .map((party) => sanitizeParty(party, options.guests, eventsByRecordId));

  if (matchedParties.length === 1) {
    return { status: 'found', party: matchedParties[0] };
  }

  if (matchedParties.length > 1) {
    return { status: 'multiple', parties: matchedParties };
  }

  return {
    status: 'not_found',
    suggestions: sortedSuggestions(query, options.parties, options.guests, eventsByRecordId),
  };
}
