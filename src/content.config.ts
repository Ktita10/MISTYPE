import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const services = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/services' }),
  schema: z.object({
    order: z.number().int().positive(),
    title: z.string().min(1),
    sphereLabel: z.string().min(1),
    summary: z.string().min(1),
    seoTitle: z.string().max(60),
    seoDescription: z.string().max(155),
  }),
});

const faqs = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/faqs' }),
  schema: z.object({
    order: z.number().int().positive(),
    question: z.string().min(1),
    answer: z.string().min(1),
  }),
});

export const collections = { services, faqs };
