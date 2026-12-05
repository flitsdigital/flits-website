// JSON-LD (schema.org) for search engines. BaseLayout puts the business, the site and the page in
// one @graph on every indexed page; pages add their own nodes (breadcrumbs, service, case, FAQ).
import { contact, rating, socials } from '../data/site.ts';

type Node = Record<string, unknown>;
const SITE = 'https://flitsdigital.nl';
// Page URLs end in a slash like the canonical (Astro's default); files (.jpg, .png) don't
const abs = (path: string) => new URL(/\/$|\.\w+$/.test(path) ? path : `${path}/`, SITE).href;
export const orgId = `${SITE}/#organization`;
const websiteId = `${SITE}/#website`;

/** Flits as a local business: what Google shows in the knowledge panel and local results. */
export function organization(): Node {
  const [street, postal] = contact.address.map((l) => l.replace(/,$/, ''));
  return {
    '@type': 'ProfessionalService',
    '@id': orgId,
    name: 'Flits Digital',
    alternateName: 'Flits',
    url: `${SITE}/`,
    logo: abs('/apple-touch-icon.png'),
    image: abs('/og-default.jpg'),
    email: contact.email,
    telephone: `+31${contact.phone.replace(/\D/g, '').slice(1)}`,
    address: {
      '@type': 'PostalAddress',
      streetAddress: street,
      postalCode: postal.split(' ')[0].replace(/^(\d{4})([A-Z]{2})$/, '$1 $2'), // '7811KZ Emmen' → '7811 KZ'
      addressLocality: contact.city,
      addressRegion: contact.region,
      addressCountry: 'NL',
    },
    geo: { '@type': 'GeoCoordinates', latitude: 52.78, longitude: 6.91 },
    areaServed: { '@type': 'AdministrativeArea', name: contact.region },
    identifier: { '@type': 'PropertyValue', propertyID: 'KvK', value: '94918775' },
    aggregateRating: { '@type': 'AggregateRating', ratingValue: rating.score.replace(',', '.'), reviewCount: rating.count, bestRating: '5' },
    sameAs: socials.map((s) => s.href),
  };
}

export function website(): Node {
  return { '@type': 'WebSite', '@id': websiteId, url: `${SITE}/`, name: 'Flits', inLanguage: 'nl-NL', publisher: { '@id': orgId } };
}

export function webPage(o: { type?: string; path: string; name: string; description?: string; image?: string }): Node {
  return {
    '@type': o.type ?? 'WebPage',
    '@id': `${abs(o.path)}#webpage`,
    url: abs(o.path),
    name: o.name,
    description: o.description,
    inLanguage: 'nl-NL',
    isPartOf: { '@id': websiteId },
    about: { '@id': orgId },
    primaryImageOfPage: o.image ? abs(o.image) : undefined,
  };
}

/** Home is added in front: breadcrumbs([{ name: 'Projecten', path: '/projecten' }]). */
export function breadcrumbs(trail: { name: string; path: string }[]): Node {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: [{ name: 'Home', path: '/' }, ...trail].map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: abs(c.path) })),
  };
}

export function faqPage(path: string, faqs: { question: string; answer: string }[]): Node {
  return {
    '@type': 'FAQPage',
    '@id': `${abs(path)}#faq`,
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })),
  };
}

export function service(o: { path: string; name: string; description?: string; types?: string[] }): Node {
  return {
    '@type': 'Service',
    '@id': `${abs(o.path)}#service`,
    name: o.name,
    serviceType: o.types?.length ? o.types : o.name,
    description: o.description,
    url: abs(o.path),
    provider: { '@id': orgId },
    areaServed: { '@type': 'AdministrativeArea', name: contact.region },
  };
}

/** A case study: the work, who it was for and what we did. */
export function caseStudy(o: { path: string; headline: string; description: string; image: string; date: Date; client: string; services: string[]; website?: string }): Node {
  return {
    '@type': 'Article',
    '@id': `${abs(o.path)}#article`,
    headline: o.headline,
    description: o.description,
    image: abs(o.image),
    datePublished: o.date.toISOString().slice(0, 10),
    inLanguage: 'nl-NL',
    author: { '@id': orgId },
    publisher: { '@id': orgId },
    mainEntityOfPage: { '@id': `${abs(o.path)}#webpage` },
    about: { '@type': 'Organization', name: o.client, url: o.website },
    keywords: o.services.join(', ') || undefined,
  };
}

export function itemList(items: { name: string; path: string }[]): Node {
  return {
    '@type': 'ItemList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: abs(it.path) })),
  };
}

/** One <script type="application/ld+json"> body. `<` is escaped so text can never close the tag. */
export const toJsonLd = (nodes: Node[]) => JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
