import type { MetadataRoute } from 'next';
import { getAllCitySlugs } from '@/lib/seo-cities';

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://driveradar.in';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const cityEntries: MetadataRoute.Sitemap = getAllCitySlugs().map((slug) => ({
    url: `${BASE_URL}/city/${slug}`,
    lastModified: now,
    changeFrequency: 'daily',
    priority: 0.8,
  }));

  return [
    {
      url: BASE_URL,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 1,
    },
    {
      url: `${BASE_URL}/walk-ins`,
      lastModified: now,
      changeFrequency: 'daily',
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/privacy`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    {
      url: `${BASE_URL}/terms`,
      lastModified: now,
      changeFrequency: 'monthly',
      priority: 0.3,
    },
    ...cityEntries,
  ];
}
