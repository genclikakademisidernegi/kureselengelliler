import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const ortak = {
  title: z.string(),
  date: z.coerce.date(),
  updated: z.coerce.date().optional(),
  cover: z.string().optional(),
  wpId: z.number().optional(),
  oldUrl: z.string().optional(),
};

const haberler = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/haberler' }),
  schema: z.object({
    ...ortak,
    categories: z.array(z.string()).default([]),
    tags: z.array(z.string()).default([]),
    excerpt: z.string().optional(),
    // Blog yazısı mı? (deneyim, günlük, görüş yazıları). Blog sayfasında listelenir.
    blog: z.boolean().default(false),
    yazar: z.string().optional(),
  }),
});

const sayfalar = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/sayfalar' }),
  schema: z.object(ortak),
});

export const collections = { haberler, sayfalar };
