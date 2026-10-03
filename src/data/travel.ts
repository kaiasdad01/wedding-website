export interface EventTravelDetail {
  order: number;
  date: string;
  shortDate: string;
  start: string;
  end: string;
  rsvpEventIds: string[];
  directionsUrl: string;
  travelNote?: string;
}

export interface TravelMoment {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  meta: string;
  action?: {
    label: string;
    href: string;
  };
  pending?: boolean;
}

export const eventTravel: Record<number, EventTravelDetail> = {
  1: {
    order: 1,
    date: '2026-09-24',
    shortDate: 'Sep 24',
    start: '20260924T180000',
    end: '20260924T220000',
    rsvpEventIds: ['welcome-drinks'],
    directionsUrl:
      'https://www.google.com/maps/search/?api=1&query=Limelight+Hotel+1295+University+Ave+Boulder+CO',
    travelNote: 'Right at the hotel block — settle in, then come downstairs.',
  },
  2: {
    order: 2,
    date: '2026-09-25',
    shortDate: 'Sep 25',
    start: '20260925T170000',
    end: '20260925T220000',
    rsvpEventIds: ['wedding-reception'],
    directionsUrl:
      'https://www.google.com/maps/search/?api=1&query=Lyons+Farmette+4121+Ute+Hwy+Lyons+CO',
    travelNote: 'Wedding-day shuttle service from Boulder is planned.',
  },
  3: {
    order: 3,
    date: '2026-09-25',
    shortDate: 'Sep 25',
    start: '20260925T220000',
    end: '20260926T003000',
    rsvpEventIds: ['wedding-reception'],
    directionsUrl:
      'https://www.google.com/maps/search/?api=1&query=Spirit+Hound+Distillers+Lyons+CO',
    travelNote: 'A short hop from the Farmette; transportation details will follow.',
  },
  4: {
    order: 4,
    date: '2026-09-26',
    shortDate: 'Sep 26',
    start: '20260926T130000',
    end: '20260926T160000',
    rsvpEventIds: ['brewery-day'],
    directionsUrl:
      'https://www.google.com/maps/search/?api=1&query=Wild+Provisions+Beer+Project+Boulder+CO',
    travelNote: 'Back in Boulder and easy to pair with a slow morning.',
  },
};

export const travelMoments: TravelMoment[] = [
  {
    id: 'arrival',
    eyebrow: 'Before the weekend',
    title: 'Land, breathe, head west',
    body:
      'Denver International Airport is the easiest arrival point. Boulder is roughly 45 miles west; allow extra time around commuter hours and weekend traffic.',
    meta: 'DEN → Boulder · about 45–60 minutes by car',
    action: {
      label: 'Open the route',
      href: 'https://www.google.com/maps/dir/?api=1&origin=Denver+International+Airport&destination=Boulder+CO',
    },
  },
  {
    id: 'lyons',
    eyebrow: 'Friday ride',
    title: 'Boulder to Lyons',
    body:
      'Lyons Farmette sits north of Boulder. We plan to provide wedding-day shuttle service so you can celebrate without watching the clock.',
    meta: 'Boulder → Lyons · about 25–30 minutes',
    pending: true,
  },
  {
    id: 'packing',
    eyebrow: 'A small Colorado note',
    title: 'Bring a layer',
    body:
      'Late September can move from warm sunshine to a crisp evening quickly. Sunglasses, comfortable shoes, sunscreen, and an extra layer will all earn their suitcase space.',
    meta: 'Mountain air · changing temperatures · outdoor moments',
  },
];

export const itineraryDays = [
  {
    id: 'thursday',
    eyebrow: 'Arrive + gather',
    day: 'Thursday',
    date: 'September 24',
    summary: 'Check in, shake off the flight, and find us downstairs.',
  },
  {
    id: 'friday',
    eyebrow: 'The main event',
    day: 'Friday',
    date: 'September 25',
    summary: 'A flower farm, a full dance floor, and one more stop in Lyons.',
  },
  {
    id: 'saturday',
    eyebrow: 'One more round',
    day: 'Saturday',
    date: 'September 26',
    summary: 'Sleep in, explore Boulder, then meet us for a final toast.',
  },
] as const;

export const tripNotes = [
  {
    label: 'Home base',
    value: 'Boulder, Colorado',
    detail: 'Both hotel options are side by side near the University of Colorado campus.',
  },
  {
    label: 'Airport',
    value: 'Denver International (DEN)',
    detail: 'Rental cars and app-based rides are available from the terminal.',
  },
  {
    label: 'Wedding transport',
    value: 'Shuttle details coming soon',
    detail: 'Confirmed pickup points and times will be added here once finalized.',
  },
] as const;
