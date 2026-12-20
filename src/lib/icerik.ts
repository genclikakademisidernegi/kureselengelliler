import { getCollection, type CollectionEntry } from 'astro:content';
import site from '../data/site.json';

export type Haber = CollectionEntry<'haberler'>;

export async function haberler(): Promise<Haber[]> {
  const t = await getCollection('haberler');
  return t.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

export const kategoriSlug = (ad: string) => site.categories.find((c) => c.name === ad)?.slug;
export const HABER_SAYFA = 12;
