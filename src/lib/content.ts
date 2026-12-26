import { getCollection, getEntry, render, type CollectionEntry } from 'astro:content';
import { findPlaceholder } from './placeholders';
import { byFileOrder } from './slots';
import { featured, yearOf } from './projects';
import reviewsFile from '../content/reviews.json';
import behindTheScenesFile from '../content/behind-the-scenes.json';
import storiesFile from '../content/stories.json';
import tracksFile from '../content/tracks.json';
import faqsFile from '../content/faqs.json';

// Sorted views on the collections, so ordering rules live in one place.

export const getProjects = async () =>
  (await getCollection('projects')).sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf());

/** JSON collections whose file order is the display order (carousels, sliders). */
const fileOrder = { reviews: reviewsFile, behindTheScenes: behindTheScenesFile, stories: storiesFile, tracks: tracksFile, faqs: faqsFile };

/** A JSON collection in the order of its file: getCollection sorts by id, which would reorder every slider. */
export const inFileOrder = async <C extends keyof typeof fileOrder>(name: C) =>
  byFileOrder(await getCollection(name), fileOrder[name].map((e) => e.id));

export const getServices = async () =>
  (await getCollection('services')).sort((a, b) => a.data.order - b.data.order);

export const getTeaserServices = async () =>
  (await getServices())
    .filter((s) => s.data.teaserOrder !== undefined && s.data.teaserImage)
    .sort((a, b) => a.data.teaserOrder! - b.data.teaserOrder!);

export const serviceHref = (id: string) => `/diensten/${id}`;

/** The two buttons of each main service (home and /diensten): a page, or its own part of one. */
export const servicePages: Record<string, { label: string; href: string }[]> = {
  'foto-en-video': [
    { label: 'Foto', href: `${serviceHref('foto-en-video')}#foto` },
    { label: 'Video', href: `${serviceHref('foto-en-video')}#video` },
  ],
  'social-media': [
    { label: 'Socials beheer', href: serviceHref('social-media') },
    { label: 'Advertenties', href: `${serviceHref('social-media')}#advertenties` },
  ],
  'website-laten-maken': [
    { label: 'Websites', href: serviceHref('website-laten-maken') },
    { label: 'Webshops', href: '/webshop-laten-maken' },
  ],
};

export const projectHref = (id: string) => `/projecten/${id}`;

/** The founders, in the order the design shows them together (team.json `order`). */
export const getFounders = async () => (await getCollection('team')).sort((a, b) => a.data.order - b.data.order);

/** Avatar props for Eyebrow / StatsPanel / CaseResults. */
export const avatarsOf = (members: CollectionEntry<'team'>[]) => members.map((m) => ({ src: m.data.avatar, alt: m.data.name }));

/** A project gets its own page only when its Markdown has a `caseStudy` block (drafts: only in dev). */
export const hasCase = (project: CollectionEntry<'projects'>) =>
  Boolean(project.data.caseStudy) && (import.meta.env.DEV || !project.data.caseStudy?.draft);

/** Slugs for /projecten/[slug]. */
export const getCaseSlugs = async () => (await getProjects()).filter(hasCase).map((p) => p.id);

/**
 * Everything a case page needs, checked: a missing caseStudy or an unknown review id fails the
 * build with a message that names the Markdown file, instead of a crash deep in a component.
 */
export async function getCase(id: string) {
  const project = await getEntry('projects', id);
  const caseStudy = project?.data.caseStudy;
  if (!project || !caseStudy) throw new Error(`Project "${id}" has no caseStudy block (src/content/projects/${id}.md)`);
  const placeholder = caseStudy.draft ? null : findPlaceholder([project.body, project.data]);
  if (placeholder) {
    throw new Error(`Placeholder ${placeholder} left in src/content/projects/${id}.md: fill it in or set caseStudy.draft: true`);
  }
  const reviewId = caseStudy.testimonial?.review;
  const review = reviewId ? await getEntry('reviews', reviewId) : undefined;
  if (reviewId && !review) {
    throw new Error(`Unknown review "${reviewId}" in src/content/projects/${id}.md (see src/content/reviews.json)`);
  }
  const { Content } = await render(project);
  const related = featured(await getProjects(), { exclude: id });
  return { project, caseStudy, review, Content, related, year: yearOf(project.data.date) };
}
