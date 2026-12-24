import type { WidgetId, SlotSize, Season } from '../lib/slots';

// Widget slots (src/components/molecules/WidgetSlot.astro). Jordi decides what goes where:
// - `pools`: what a slot may show; without a fixed choice it picks one at random on each visit.
// - `fixed`: per page path and slot id, the one widget that slot always shows.

export const widgets: Record<WidgetId, { size: SlotSize; season?: Season }> = {
  weather: { size: 'square' },
  spotify: { size: 'square' },
  pagespeed: { size: 'square' },
  christmas: { size: 'wide', season: { from: [12, 1], to: [12, 26] } },
  reviews: { size: 'wide' },
  stories: { size: 'wide' },
  office: { size: 'wide' },
  'studio-post': { size: 'wide' },
};

export const pools: Record<SlotSize, WidgetId[]> = {
  square: ['weather', 'spotify', 'pagespeed'],
  wide: ['reviews', 'office', 'stories', 'studio-post'],
};

/** The slots on the site, for the overview on /widgets. */
export const slots: { id: string; size: SlotSize; where: string }[] = [
  { id: 'team', size: 'square', where: 'TeamSection (home) naast de eerste teamfoto, TeamStories (over ons) onder het verhaal van Jordi' },
  { id: 'contact', size: 'square', where: 'ContactSection (contact, diensten), naast de klok' },
  { id: 'contact-wide', size: 'wide', where: 'ContactSection, onder de klok (kerst in seizoen, anders reviews, kantoor, stories of studio-post)' },
];

/** e.g. `'/contact': { contact: 'weather' }` */
export const fixed: Record<string, Record<string, WidgetId>> = {};
