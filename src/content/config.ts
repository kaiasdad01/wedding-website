import { defineCollection, z } from 'astro:content';

const events = defineCollection({
  type: 'content',
  schema: z.object({
    order: z.number(),
    day: z.string(),
    name: z.string(),
    subtitle: z.string(),
    time: z.string(),
    locationCity: z.string(),
    venue: z.string(),
    note: z.string().optional(),
  }),
});

const hotels = defineCollection({
  type: 'content',
  schema: ({ image }) =>
    z.object({
      order: z.number(),
      name: z.string(),
      address: z.string(),
      bookingUrl: z.string(),
      rate: z.string().optional(),
      photo: image().optional(),
    }),
});

const boulder = defineCollection({
  type: 'content',
  schema: z.object({
    order: z.number(),
    // Retained for back-compat with existing markdown; new layout is flat.
    group: z.enum(['Our Favorites', 'Extend Your Trip']).optional(),
    category: z.enum([
      'Restaurants',
      'Bars',
      'Coffee',
      'Hiking',
      'Half-Day Trips',
      'Go Further',
    ]),
    name: z.string(),
    note: z.string(),
    neighborhood: z.string().optional(),
    pick: z.enum(['matt', 'jillian', 'both']).optional(),
    photo: z.string().optional(),
    url: z.string().url().optional(),
  }),
});

const faqs = defineCollection({
  type: 'content',
  schema: z.object({
    order: z.number(),
    category: z.string(),
    categoryOrder: z.number(),
    question: z.string(),
  }),
});

export const collections = { events, hotels, boulder, faqs };
