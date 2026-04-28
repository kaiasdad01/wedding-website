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

export const collections = { events };
