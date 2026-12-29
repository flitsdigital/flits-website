import { defineCollection, reference, type SchemaContext } from 'astro:content';
type ImageFunction = SchemaContext['image'];
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';
import { PROJECT_TYPES, SECTORS } from './lib/taxonomy';
import { iconNames } from './design-system/icons';
import { trackId } from './lib/spotify-ids';

// Single entry point for content. Pages and sections only use getCollection()/getEntry(),
// so swapping a loader (e.g. to Sanity) later does not touch components.

/** Bunny Stream: HLS playlist + thumbnail. With a title and upload date the case page also lists it for Google (VideoObject). */
/** A Bunny stream, or a small mp4 with its cover in public/videos (not for the wide player with controls: Bunny only). */
const videoFile = z.union([z.url(), z.string().startsWith('/videos/')]);
const video = z.object({ src: videoFile, poster: videoFile, title: z.string().optional(), uploaded: z.coerce.date().optional() });

/** Case studies: one Markdown file per project. Add a new .md file to publish a case. */
const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: ({ image }) => {
    /** A white text block on the case board. */
    const text = z.object({ title: z.string(), body: z.array(z.string()) });
    const half = z.union([image(), text]);
    return z.object({
      client: z.string(),
      title: z.string(),
      /** Sort order and the year pill (the year is taken from this date). */
      date: z.coerce.date(),
      tags: z.array(z.string()).default([]),
      /** A hand-picked label ("Uitgelicht"); "Nieuw!" comes from the date (lib/projects.ts). */
      badge: z.string().optional(),
      /** Filters on /projecten: what we made and for which sector. */
      types: z.array(z.enum(PROJECT_TYPES)).default([]),
      sector: z.enum(SECTORS).default('Overig'),
      /** Services this work belongs to: the case page links to them (file names in src/content/services). */
      related: z.array(reference('services')).default([]),
      cover: image(),
      /**
       * The case page (/projecten/[slug]). Optional: without it the project is only a card.
       * The Markdown body is the intro text under the big result title.
       */
      caseStudy: z
        .object({
          /** Draft: the page only builds in `astro dev`; in production the project stays a card. */
          draft: z.boolean().default(false),
          heroTitle: z.string(),
          /** Shorter title for Google and the browser tab, when heroTitle runs past about 50 characters. */
          seoTitle: z.string().optional(),
          hero: image(),
          /** Alt text per photo, keyed by file name without extension ("foto-rik-toonbank"); photos without one are decorative. */
          alts: z.record(z.string(), z.string()).default({}),
          /** Share (Open Graph) image; defaults to the hero. */
          share: image().optional(),
          /** Live site: the yellow "Website bekijken" strip links here. */
          website: z.url().optional(),
          intro: z.object({ title: z.string(), services: z.array(z.string()).default([]) }),
          /**
           * Case board (Figma "Cases" file): the body of every case, in order. An image or { video } runs full width,
           * a [left, right] pair sits side by side, { gallery } is the photo block with the ticker, { videos } the video fan.
           */
          board: z
            .array(
              z.union([
                image(),
                text,
                z.object({ video }),
                z.object({ gallery: z.object({ title: z.string(), images: z.array(image()).min(2) }) }),
                /** Two Bunny videos sit left and right; more become the video fan, the first one in the centre. */
                z.object({ videos: z.array(video).min(1) }),
                z.tuple([half, half]),
              ]),
            )
            .default([]),
          /** The dark results band after the board: a photo or a Bunny video on the right. */
          results: z
            .object({ title: z.string(), body: z.array(z.string()), image: image().optional(), video: video.optional() })
            .refine((r) => r.image || r.video, 'results needs an image or a video')
            .optional(),
          /** The numbers panel after the results. */
          stats: z
            .object({
              title: z.string(),
              lead: z.string(),
              items: z.array(z.object({ label: z.string(), value: z.string(), note: z.string().optional() })).min(1).max(3),
            })
            .optional(),
          /** Leave out until the client has given a quote; the section is then skipped. */
          testimonial: z
            .object({
              title: z.string(),
              lead: z.string(),
              image: image(),
              /** id in reviews.json. shortcut: plain id, because reference() inside this nested object made Astro 7.4 silently drop caseStudy. */
              review: z.string(),
            })
            .optional(),
        })
        .optional(),
    });
  },
});

const reviews = defineCollection({
  loader: file('./src/content/reviews.json'),
  schema: ({ image }) =>
    z.object({
      /** Without a logo the card shows logoAlt as text. */
      logo: image().optional(),
      logoAlt: z.string(),
      /** Rendered logo height in px; logos have no common size. */
      logoHeight: z.number().default(24),
      quote: z.array(z.string()),
      author: z.string(),
      /** Only on its own case page, not in the reviews slider or the Google reviews widget. */
      caseOnly: z.boolean().default(false),
      /** Only real photos; without one the card shows just the name. */
      avatar: image().optional(),
    }),
});

/** Client logos. With row + column: a cell of the 4-column wall on /over-ons (empty cells are intentional) and the
 *  home logo wall. Without: only in the logo slider on the service pages, which shows them all. */
const logowall = defineCollection({
  loader: file('./src/content/logowall.json'),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      logo: image(),
      row: z.number().int().min(1).optional(),
      column: z.number().int().min(1).max(4).optional(),
    }),
});

/** Polaroids in the "Een kijkje achter de schermen" slider; order = slider order. */
const behindTheScenes = defineCollection({
  loader: file('./src/content/behind-the-scenes.json'),
  schema: ({ image }) =>
    z.object({
      image: image(),
      year: z.string(),
      caption: z.string(),
      /** Polaroid tilt in degrees. */
      tilt: z.number().default(0),
    }),
});

const team = defineCollection({
  loader: file('./src/content/team.json'),
  schema: ({ image }) =>
    z.object({
      name: z.string(),
      /** Founder order where the design shows them together (avatars: Jordi, then Joery). */
      order: z.number(),
      role: z.string(),
      photo: image(),
      avatar: image(),
      /** In his own words, next to the photo on /over-ons. Without it: name and role. */
      story: z.object({ title: z.string(), text: z.array(z.string()).min(1) }).optional(),
    }),
});

/**
 * Services: one YAML file per service in src/content/services. Feeds
 * home teaser and the page /diensten/<file name>. The page is a hero plus an ordered list of
 * blocks; each block type maps to one section component (see pages/diensten/[slug].astro).
 */
const servicePage = (image: ImageFunction) => {
    const action = z.object({ label: z.string(), href: z.string(), variant: z.enum(['primary', 'secondary']).default('primary') });
    const phone = z.object({
      screen: image(),
      device: z.enum(['right', 'left']).default('right'),
      /** Frame box inside the 696×824 media block, Figma px. */
      x: z.number(),
      y: z.number(),
      width: z.number(),
    });
    const block = z.discriminatedUnion('type', [
      z.object({
        type: z.literal('features'),
        title: z.string(),
        lead: z.string(),
        variant: z.enum(['pains', 'services']).default('pains'),
        items: z.array(z.object({ icon: z.enum(iconNames), title: z.string(), text: z.string() })).min(1),
      }),
      z.object({ type: z.literal('logoFan'), proof: z.string(), cta: action.omit({ variant: true }) }),
      z.object({ type: z.literal('behindTheScenes'), title: z.string() }),
      z.object({
        type: z.literal('split'),
        /** Anchor, for a link straight to this block (the buttons on /diensten). */
        id: z.string().optional(),
        title: z.string(),
        body: z.array(z.string()),
        /** Text next to the founders' avatars above the title… */
        eyebrow: z.string().optional(),
        /** …or a logo badge instead (e.g. Shopify). */
        badge: z.object({ image: image(), alt: z.string() }).optional(),
        actions: z.array(action).default([]),
        mediaSide: z.enum(['right', 'left']).default('right'),
        /** In the media block: phones on the dark background, or one photo filling it. */
        phones: z.array(phone).default([]),
        photo: z.object({ image: image(), alt: z.string() }).optional(),
        /** A second, smaller photo on the corner of the first. */
        photoInset: z.object({ image: image(), alt: z.string() }).optional(),
        /** More photos (16/9) in a strip that slides by under the block. */
        photos: z.array(z.object({ image: image(), alt: z.string() })).min(5).optional(),
      }),
      z.object({
        type: z.literal('steps'),
        title: z.string(),
        lead: z.string(),
        items: z.array(z.object({ image: image(), title: z.string(), text: z.string(), cta: z.object({ label: z.string(), href: z.string() }).optional() })).min(1),
      }),
      z.object({
        type: z.literal('projects'),
        title: z.string(),
        ticker: z.array(z.string()).optional(),
        /** Show projects of this type first (falls back to the newest). */
        projectType: z.enum(PROJECT_TYPES).optional(),
      }),
      /** Our photos in two staggered columns; 4 or 8 of them end level. */
      z.object({ type: z.literal('gallery'), title: z.string(), ticker: z.array(z.string()).min(1), images: z.array(z.object({ image: image(), alt: z.string() })).min(2) }),
      /** A title with two or three videos to choose from under it, or the video fan when there are more. */
      z.object({ type: z.literal('videos'), title: z.string(), lead: z.string(), videos: z.array(video).min(1), actions: z.array(action).default([]) }),
      /** One client's words next to a photo (id in reviews.json). */
      z.object({ type: z.literal('review'), title: z.string(), lead: z.string(), image: image(), alt: z.string().default(''), review: z.string() }),
      /** Posts, ads (4/5) or video stills (16/9) next to each other. */
      z.object({ type: z.literal('posters'), title: z.string(), lead: z.string(), ratio: z.enum(['4/5', '16/9']).default('4/5'), slider: z.boolean().default(false), items: z.array(z.object({ image: image(), alt: z.string() })).min(2), actions: z.array(action).default([]) }),
      /** One card per client with the number we got for them. */
      z.object({ type: z.literal('results'), title: z.string(), lead: z.string(), items: z.array(z.object({ label: z.string(), value: z.string(), note: z.string(), logo: image().optional(), spent: z.string().optional() })).min(2) }),
      /** Video ads we made, each with the idea behind it. */
      z.object({ type: z.literal('videoAds'), title: z.string(), lead: z.string(), items: z.array(z.object({ client: z.string(), title: z.string(), text: z.string(), image: image(), alt: z.string(), video: z.string().startsWith('/videos/') })).min(2) }),
      /** One reel with its views and what people did next. */
      z.object({ type: z.literal('reel'), title: z.string(), body: z.array(z.string()).min(1), image: image(), alt: z.string(), video: z.string().startsWith('/videos/').optional(), views: z.string(), stats: z.array(z.object({ value: z.string(), label: z.string() })).min(1) }),
      /** Questions come from faqs.json (tagged with the service's id), or from `items` when the page has its own. */
      z.object({ type: z.literal('faq'), title: z.string(), lead: z.string(), items: z.array(z.object({ question: z.string(), answer: z.string() })).optional() }),
      z.object({ type: z.literal('contact'), title: z.string(), lead: z.string() }),
    ]);
    return z.object({
        /** Last crumb: Home / Diensten / <breadcrumb> */
        breadcrumb: z.string(),
        title: z.string(),
        /** <title> without the " — Flits" suffix; defaults to the service label. */
        metaTitle: z.string().optional(),
        intro: z.array(z.string()),
        description: z.string(),
        /** Media straddling the hero's bottom edge. */
        heroMedia: z
          .discriminatedUnion('type', [
            z.object({ type: z.literal('videoFan'), videos: z.array(video).min(1), overlap: z.number().default(24) }),
            z.object({ type: z.literal('photoPhone'), photo: image(), alt: z.string().default(''), screen: image().optional(), overlap: z.number().default(106) }),
            z.object({ type: z.literal('photoFan'), photos: z.array(image()).min(1), overlap: z.number().default(106) }),
            /** Our own ads or posts (4/5) in a row. */
            z.object({ type: z.literal('posters'), items: z.array(z.object({ image: image(), alt: z.string() })).min(2), overlap: z.number().default(106) }),
            /** One wide video with controls, and under it what you are looking at. */
            z.object({
              type: z.literal('video'),
              video,
              caption: z.object({ title: z.string(), text: z.string(), cta: z.object({ label: z.string(), href: z.string() }) }).optional(),
              overlap: z.number().default(106),
            }),
          ])
          .optional(),
        blocks: z.array(block),
    });
};

const services = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/services' }),
  schema: ({ image }) =>
    z.object({
      order: z.number(),
      label: z.string(),
      /** One line under the label on /diensten. */
      summary: z.string(),
      teaserLabel: z.string().optional(),
      /** The photo of its block, on /diensten and in the home teaser. */
      teaserImage: image().optional(),
      /** Main services only: position of the block on home and /diensten (left → right). */
      teaserOrder: z.number().optional(),
      page: servicePage(image),
    }),
});

/**
 * Landing pages outside /diensten (old Webflow URLs that rank): the file path is the URL
 * (website-laten-maken/emmen.yaml → /website-laten-maken/emmen). Same blocks as a service page.
 */
const landings = defineCollection({
  loader: glob({ pattern: '**/*.yaml', base: './src/content/landings' }),
  schema: ({ image }) => z.object({ label: z.string(), service: reference('services'), page: servicePage(image) }),
});

/** FAQ: shown on the service pages listed. */
const faqs = defineCollection({
  loader: file('./src/content/faqs.json'),
  schema: z.object({
    question: z.string(),
    answer: z.string(),
    /** Checked against src/content/services: a renamed service fails the build instead of losing its FAQs. */
    services: z.array(reference('services')).min(1),
  }),
});

/** Legal pages (footer): Markdown, the file name is the URL. `draft` = noindex until the real text is in. */
const legal = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/legal' }),
  schema: z.object({ title: z.string(), description: z.string().optional(), draft: z.boolean().default(false) }),
});

/**
 * Tracks for the Spotify widget, in play order. Add a track: paste its Spotify share link and the artist;
 * title and cover come from Spotify at build (stored ones are the fallback).
 */
const tracks = defineCollection({
  loader: file('./src/content/tracks.json'),
  schema: z.object({
    url: z.string().refine((u) => trackId(u) !== null, 'Not a Spotify track link (album and playlist links do not work)'),
    artist: z.string(),
    title: z.string().optional(),
    cover: z.url().optional(),
  }),
});

/** Office photos for the "Kijk binnen" widget; the newest is shown with its date. Add one per upload. */
const officePhotos = defineCollection({
  loader: file('./src/content/office-photos.json'),
  schema: ({ image }) => z.object({ image: image(), date: z.coerce.date() }),
});

/** Story-style posts with our own photos, in order. `label` sits under the ring (keep it short). */
const stories = defineCollection({
  loader: file('./src/content/stories.json'),
  schema: ({ image }) => z.object({ image: image(), label: z.string().max(18), caption: z.string().max(90), date: z.coerce.date().optional() }),
});

/**
 * "Bericht van de studio": Jordi sends a note (and maybe a photo) in chat, Claude adds it here, newest last.
 * Images go in src/assets/images/studio-posts/.
 */
const studioPosts = defineCollection({
  loader: file('./src/content/studio-posts.json'),
  schema: ({ image }) =>
    z.object({
      author: z.enum(['jordi', 'joery']),
      date: z.coerce.date(),
      text: z.string().max(140, 'Studio posts are at most 140 characters'),
      image: image().optional(),
    }),
});

export const collections = { projects, reviews, logowall, behindTheScenes, team, services, landings, faqs, legal, tracks, officePhotos, stories, studioPosts };
