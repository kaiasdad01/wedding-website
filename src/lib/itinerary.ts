export interface ItineraryGuest {
  id: string;
  fullName: string;
}

export interface ItineraryEvent {
  id: string;
  name: string;
  day: string;
  date: string;
  time: string;
  venue: string;
}

export interface ItineraryParty {
  id: string;
  displayName: string;
  submitted?: boolean;
  guests: ItineraryGuest[];
  invitedEvents: ItineraryEvent[];
}

export interface ItinerarySelections {
  attendance?: Record<string, Record<string, boolean>>;
  childCounts?: Record<string, number>;
}

export interface PersonalizedEvent {
  eventId: string;
  guestNames: string[];
  childCount: number;
}

export function personalizedEvents(
  party: ItineraryParty,
  selections: ItinerarySelections,
): PersonalizedEvent[] {
  const attendance = selections.attendance ?? {};
  const childCounts = selections.childCounts ?? {};

  return party.invitedEvents.flatMap((event) => {
    const answers = attendance[event.id] ?? {};
    const guestNames = party.guests
      .filter((guest) => answers[guest.id] === true)
      .map((guest) => guest.fullName);
    const childCount = Math.max(0, childCounts[event.id] ?? 0);

    return guestNames.length > 0 || childCount > 0
      ? [{ eventId: event.id, guestNames, childCount }]
      : [];
  });
}

export function hasAttendanceAnswers(selections: ItinerarySelections): boolean {
  return Object.values(selections.attendance ?? {}).some((answers) =>
    Object.values(answers).some((answer) => typeof answer === 'boolean'),
  );
}

export function eventMatches(
  rsvpEventIds: string[],
  attendingEvents: PersonalizedEvent[],
): PersonalizedEvent | undefined {
  return attendingEvents.find((event) => rsvpEventIds.includes(event.eventId));
}

export function attendanceLabel(event: PersonalizedEvent): string {
  const people = [...event.guestNames];
  if (event.childCount > 0) {
    people.push(`${event.childCount} ${event.childCount === 1 ? 'child' : 'children'}`);
  }
  return people.join(', ');
}
