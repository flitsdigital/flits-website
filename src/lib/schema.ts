// JSON-LD (schema.org) for search engines. BaseLayout puts the business, the site and the page in
// one @graph on every indexed page; pages add their own nodes (breadcrumbs, service, case, FAQ).
import { contact, socials } from '../data/site.ts';
import { OFFICE_HOURS } from './time.ts';
import team from '../content/team.json' with { type: 'json' };

type Node = Record<string, unknown>;
const SITE = 'https://www.flitsdigital.nl'; // same host as `site` in astro.config.mjs
// Same form as the canonical: no trailing slash (trailingSlash: 'never' in astro.config.mjs)
const abs = (path: string) => new URL(path, SITE).href;
export const orgId = `${SITE}/#organization`;
const websiteId = `${SITE}/#website`;

/** A founder; the same @id everywhere, so /over-ons (with the photo) and the business describe one person. */
export const person = (m: { id: string; name: string; role: string }, image?: string): Node => ({
  '@type': 'Person',
  '@id': `${SITE}/#${m.id}`,
  name: m.name,
  jobTitle: m.role,
  image: image && abs(image),
  worksFor: { '@id': orgId },
});

const hour = (h: number) => `${String(h).padStart(2, '0')}:00`;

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
      postalCode: postal.replace(` ${contact.city}`, ''), // '7811 KZ Emmen' → '7811 KZ'
      addressLocality: contact.city,
      addressRegion: contact.region,
      addressCountry: 'NL',
    },
    hasMap: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.address.join(' '))}`,
    openingHoursSpecification: {
      '@type': 'OpeningHoursSpecification',
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      opens: hour(OFFICE_HOURS.opens),
      closes: hour(OFFICE_HOURS.closes),
    },
    areaServed: [{ '@type': 'AdministrativeArea', name: contact.region }, ...['Emmen', 'Coevorden', 'Hardenberg'].map((name) => ({ '@type': 'City', name }))],
    foundingDate: '2024',
    founder: team.map((m) => person(m)),
    identifier: { '@type': 'PropertyValue', propertyID: 'KvK', value: '94918775' },
    // No aggregateRating: Google ignores a business rating itself, and forbids scores copied from another site (Google reviews)
    sameAs: socials.map((s) => s.href),
  };
}

export function website(): Node {
  return { '@type': 'WebSite', '@id': websiteId, url: `${SITE}/`, name: 'Flits', inLanguage: 'nl-NL', publisher: { '@id': orgId } };
}

export function webPage(o: { type?: string; path: string; name: string; description?: string; image?: string; mainEntity?: unknown }): Node {
  return {
    '@type': o.type ?? 'WebPage',
    '@id': `${abs(o.path)}#webpage`,
    url: abs(o.path),
    name: o.name,
    description: o.description,
    inLanguage: 'nl-NL',
    isPartOf: { '@id': websiteId },
    about: { '@id': orgId },
    primaryImageOfPage: o.image ? { '@type': 'ImageObject', url: abs(o.image) } : undefined,
    mainEntity: o.mainEntity ? { '@id': o.mainEntity } : undefined,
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
export function caseStudy(o: { path: string; headline: string; description: string; image: string; client: string; services: string[]; website?: string }): Node {
  return {
    '@type': 'Article',
    '@id': `${abs(o.path)}#article`,
    headline: o.headline,
    description: o.description,
    image: abs(o.image),
    // No datePublished: front-matter dates are the month (or year) of the work, not a publication day
    inLanguage: 'nl-NL',
    author: { '@id': orgId },
    publisher: { '@id': orgId },
    mainEntityOfPage: { '@id': `${abs(o.path)}#webpage` },
    about: { '@type': 'Organization', name: o.client, url: o.website },
    keywords: o.services.join(', ') || undefined,
  };
}

/** A video in a case. The thumbnail is ours: Bunny refuses requests without a referrer, so Google can't fetch its poster. */
export function videoObject(o: { path: string; n: number; name: string; description: string; thumbnail: string; uploaded: Date; src: string }): Node {
  return {
    '@type': 'VideoObject',
    '@id': `${abs(o.path)}#video-${o.n}`,
    name: o.name,
    description: o.description,
    thumbnailUrl: abs(o.thumbnail),
    uploadDate: o.uploaded.toISOString(),
    contentUrl: o.src,
    inLanguage: 'nl-NL',
    publisher: { '@id': orgId },
  };
}

export function itemList(path: string, items: { name: string; path: string }[]): Node {
  return {
    '@type': 'ItemList',
    '@id': `${abs(path)}#list`,
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: abs(it.path) })),
  };
}

/** One <script type="application/ld+json"> body. `<` is escaped so text can never close the tag. */
export const toJsonLd = (nodes: Node[]) => JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replace(/</g, '\\u003c');
