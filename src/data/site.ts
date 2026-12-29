// Site-wide settings that are not collections (they appear once per page shell).

export const nav = [
  { label: 'Over ons', href: '/over-ons' },
  { label: 'Projecten', href: '/projecten' },
  { label: 'Diensten', href: '/diensten' },
  { label: 'Waarom?', href: '/waarom' },
];

export const contact = {
  email: 'info@flitsdigital.nl',
  phone: '06 57 33 66 23',
  whatsapp: 'https://wa.me/31657336623',
  address: ['De Bukakkers 20,', '7811 KZ Emmen'],
  /** Short form for the map widget. */
  shortAddress: 'De Bukakkers 20, Emmen',
  city: 'Emmen',
  region: 'Drenthe',
};

/** Google rating shown above the reviews. */
export const rating = { score: '4,9', count: '30' }; // Dutch notation; shortcut: typed from the Google profile, update by hand

/** The one client count on the site (over ons, logo fan on the service pages). More clients than Google reviews; update by hand. */
export const clients = '40+';

export const socials = [
  { icon: 'instagram', label: 'Instagram', href: 'https://www.instagram.com/wijzijnflits/' },
  { icon: 'facebook', label: 'Facebook', href: 'https://www.facebook.com/profile.php?id=61566720772653' },
  { icon: 'tiktok', label: 'TikTok', href: 'https://www.tiktok.com/@wijzijnflits' },
  { icon: 'linkedin', label: 'LinkedIn', href: 'https://www.linkedin.com/company/flitsdigital/' },
] as const;

export const legal = [
  { label: 'Algemene voorwaarden', href: '/algemene-voorwaarden' },
  { label: 'Privacybeleid', href: '/privacybeleid' },
];

/** The yellow scrolling strip: the same names as the buttons on the service cards (servicePages in lib/content.ts), plus Huisstijl. Mixed on purpose: no two of the same kind side by side. */
export const serviceTicker = ['Webshops', 'Fotografie', 'Socials beheer', 'Websites', 'Videografie', 'Huisstijl', 'Advertenties'];

/** Review pages (noindex): plain page loads instead of Swup, and left out of the sitemap. */
export const reviewPages = ['/styleguide', '/components', '/sections', '/widgets'];
