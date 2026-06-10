import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { lookupPartyByName, normalizeLookupText } from '../src/lib/rsvp-lookup';

const events = [
  {
    airtableId: 'recEventDrinks',
    eventId: 'welcome-drinks',
    name: 'Welcome Drinks',
    day: 'Thursday',
    date: '2026-09-24',
    time: '6:00-10:00pm',
    venue: 'Limelight Hotel',
    allowsChildren: true,
    sortOrder: 20,
  },
  {
    airtableId: 'recEventReception',
    eventId: 'wedding-reception',
    name: 'Wedding Reception',
    day: 'Friday',
    date: '2026-09-25',
    time: '5:00-10:00pm',
    venue: 'Lyons Farmette',
    allowsChildren: false,
    sortOrder: 30,
  },
];

const parties = [
  {
    airtableId: 'recPartyDwyer',
    partyId: 'party-dwyer',
    displayName: 'The Dwyer Family',
    invitedEventRecordIds: ['recEventDrinks', 'recEventReception'],
    submitted: false,
  },
  {
    airtableId: 'recPartyOther',
    partyId: 'party-other',
    displayName: 'Chris Smith',
    invitedEventRecordIds: ['recEventReception'],
    submitted: false,
  },
];

const guests = [
  {
    airtableId: 'recGuestChris',
    guestId: 'guest-chris',
    partyRecordId: 'recPartyDwyer',
    firstName: 'Christopher',
    lastName: 'Dwyer',
    aliases: 'Chris;Christopher Dwyer',
    isPlusOne: false,
  },
  {
    airtableId: 'recGuestCaitlin',
    guestId: 'guest-caitlin',
    partyRecordId: 'recPartyDwyer',
    firstName: 'Caitlin',
    lastName: 'Dwyer',
    aliases: 'Kate;Caitlin Dwyer',
    isPlusOne: false,
  },
  {
    airtableId: 'recGuestOtherChris',
    guestId: 'guest-other-chris',
    partyRecordId: 'recPartyOther',
    firstName: 'Chris',
    lastName: 'Smith',
    aliases: '',
    isPlusOne: false,
  },
];

describe('normalizeLookupText', () => {
  it('lowercases, strips accents and punctuation, and collapses whitespace', () => {
    assert.equal(normalizeLookupText('  José   O’Connor-Smith!! '), 'jose o connor smith');
  });
});

describe('lookupPartyByName', () => {
  it('finds a party by seeded nickname and returns only sanitized party data', () => {
    const result = lookupPartyByName({ query: 'Kate', parties, guests, events });

    assert.equal(result.status, 'found');
    assert.equal(result.party.id, 'party-dwyer');
    assert.deepEqual(
      result.party.guests.map((guest) => guest.fullName),
      ['Christopher Dwyer', 'Caitlin Dwyer'],
    );
    assert.deepEqual(
      result.party.invitedEvents.map((event) => event.id),
      ['welcome-drinks', 'wedding-reception'],
    );
    assert.equal('airtableId' in result.party, false);
    assert.equal('email' in result.party, false);
  });

  it('returns multiple parties when a name matches guests in different parties', () => {
    const result = lookupPartyByName({ query: 'Chris', parties, guests, events });

    assert.equal(result.status, 'multiple');
    assert.deepEqual(
      result.parties.map((party) => party.id).sort(),
      ['party-dwyer', 'party-other'],
    );
  });

  it('returns not_found without leaking guest data for an unknown name', () => {
    const result = lookupPartyByName({ query: 'Nobody Here', parties, guests, events });

    assert.deepEqual(result, { status: 'not_found', suggestions: [] });
  });

  it('does not match generic plus-one guest placeholders', () => {
    const result = lookupPartyByName({
      query: 'Guest',
      parties,
      guests: [
        ...guests,
        {
          airtableId: 'recGuestPlaceholder',
          guestId: 'guest-placeholder',
          partyRecordId: 'recPartyOther',
          firstName: 'Guest',
          lastName: 'of Chris Smith',
          aliases: '',
          isPlusOne: true,
        },
      ],
      events,
    });

    assert.deepEqual(result, { status: 'not_found', suggestions: [] });
  });
});
