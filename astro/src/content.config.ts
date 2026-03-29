import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    date: z.coerce.date(),
    author: z.string(),
    category: z.string(),
    tags: z.array(z.string()).optional().default([]),
    thumbnail: z.string().optional(),
    readTime: z.string().optional(),
    serieId: z.string().optional(),
    ogImage: z.string().optional(),
    draft: z.boolean().optional().default(false),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    type: z.enum(['OFFICIAL', 'SIDE_PROJECT', 'OPEN_SOURCE', 'INTERNAL', 'CLOSED_SOURCE', 'EXTENSION']),
    date: z.coerce.date(),
    thumbnail: z.string().optional(),
    demoUrl: z.string().optional(),
    sourceUrl: z.string().optional(),
    tags: z.array(z.string()).optional().default([]),
    featured: z.boolean().optional().default(false),
    draft: z.boolean().optional().default(false),
  }),
});

export const collections = { blog, projects };
