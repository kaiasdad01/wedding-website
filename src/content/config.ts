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

const boulder = defineCollection({
  type: 'content',
  schema: z.object({
    order: z.number(),
    group: z.enum(['Our Favorites', 'Extend Your Trip']),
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
    photo: z.string().optional(),
    url: z.string().url().optional(),
  }),
});

export const collections = { events, boulder };
