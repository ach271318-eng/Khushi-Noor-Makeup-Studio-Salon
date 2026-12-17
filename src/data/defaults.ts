import type {
  CustomPage,
  GalleryItem,
  ServiceItem,
  SiteSettings,
} from '../types/studio';

export const STUDIO_IMAGES = {
  hero: '/src/assets/images/hero_studio_atelier_1797522754042.jpg',
  bridal: '/src/assets/images/service_bridal_vanity_1797522753663.jpg',
  hair: '/src/assets/images/service_hair_atelier_1797522755177.jpg',
  spa: '/src/assets/images/service_spa_ritual_1797522753791.jpg',
  manicure: '/src/assets/images/service_manicure_lounge_1797522755604.jpg',
  galleryBridal: '/src/assets/images/gallery_bridal_craft_1797522754595.jpg',
} as const;

export const OWNER_EMAIL = 'ach271318@gmail.com';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  studioName: 'Khushi Noor Makeup Studio & Salon',
  tagline: 'Rasheed Abad, Naqshband Colony · Multan',
  heroTitle: 'Bridal artistry and calm beauty craft in Multan.',
  heroSubtitle:
    'An intimate studio for bridal makeup, party makeup, hair artistry, spa rituals, and manicure in Rasheed Abad, Naqshband Colony.',
  heroMediaUrl: STUDIO_IMAGES.hero,
  heroMediaType: 'image',
  logoUrl: '',
  aboutTitle: 'Rooted in Naqshband Colony, crafted with quiet precision.',
  aboutStory:
    'Khushi Noor Makeup Studio & Salon welcomes brides and guests to a calm, private studio in Rasheed Abad, Naqshband Colony, Multan. Every appointment begins with attentive skin and hair preparation, thoughtful shade matching, and unhurried artistry tailored to your celebration.',
  address: 'Rasheed Abad, Naqshband Colony, Multan 60000',
  plusCode: '6F6V+76',
  whatsappNumber: '+92 305 6890704',
  hairConsultNumber: '+92 301 9622064',
  instagramUrl: 'https://www.instagram.com/makeup_by_khushinoor',
  hours: 'Hours confirmed upon appointment inquiry via WhatsApp',
  googleRating: 4.9,
  googleReviewCount: 8,
  googleRatingPeriod: 'December 2026',
  copyrightText: '© 2026 Khushi Noor Makeup Studio & Salon, Multan. All rights reserved.',
  extraLanguages: [],
};

export const DEFAULT_SERVICES: ServiceItem[] = [
  {
    id: 'bridal-makeup',
    title: 'Bridal Makeup',
    category: 'bridal',
    description:
      'Bespoke Nikah, Barat, and Walima bridal looks with skin-first preparation, heritage dupatta setting, and long-wear luminosity.',
    priceLabel: 'Consultation via WhatsApp',
    duration: 'By appointment',
    imageUrl: STUDIO_IMAGES.bridal,
    visible: true,
    order: 1,
  },
  {
    id: 'party-makeup',
    title: 'Party Makeup',
    category: 'party',
    description:
      'Soft-focus evening and family celebration makeup tailored to your outfit, lighting, and comfort.',
    priceLabel: 'Consultation via WhatsApp',
    duration: 'By appointment',
    imageUrl: STUDIO_IMAGES.galleryBridal,
    visible: true,
    order: 2,
  },
  {
    id: 'hair-artistry',
    title: 'Hair Styling & Consultation',
    category: 'hair',
    description:
      'Bridal updos, structured waves, cuts, and tailored hair care guided directly through our dedicated hair consultation line.',
    priceLabel: 'Consultation via +92 301 9622064',
    duration: 'By appointment',
    imageUrl: STUDIO_IMAGES.hair,
    visible: true,
    order: 3,
  },
  {
    id: 'spa-rituals',
    title: 'Spa Rituals',
    category: 'spa',
    description:
      'Restorative facial and body care rituals designed to calm, hydrate, and prepare skin before weddings and seasonal events.',
    priceLabel: 'Consultation via WhatsApp',
    duration: 'By appointment',
    imageUrl: STUDIO_IMAGES.spa,
    visible: true,
    order: 4,
  },
  {
    id: 'manicure-atelier',
    title: 'Manicure',
    category: 'manicure',
    description:
      'Clean cuticle care, gentle exfoliation, hand massage, and refined polish in muted rose, neutral, or deep mulberry tones.',
    priceLabel: 'Consultation via WhatsApp',
    duration: 'By appointment',
    imageUrl: STUDIO_IMAGES.manicure,
    visible: true,
    order: 5,
  },
];

export const DEFAULT_GALLERY: GalleryItem[] = [
  {
    id: 'studio-sanctuary',
    title: 'The Naqshband Colony Studio',
    category: 'studio',
    mediaType: 'image',
    mediaUrl: STUDIO_IMAGES.hero,
    altText: 'Interior of Khushi Noor Makeup Studio & Salon in Multan with mulberry velvet chairs and brass mirrors',
    caption: 'Private styling suites bathed in morning light at Rasheed Abad.',
    visible: true,
    order: 1,
  },
  {
    id: 'bridal-vanity-prep',
    title: 'Bridal Artistry Table',
    category: 'bridal',
    mediaType: 'image',
    mediaUrl: STUDIO_IMAGES.bridal,
    altText: 'Mulberry embroidered silk bridal dupatta beside brass makeup brushes and glass perfume bottles',
    caption: 'Color harmony for Barat and Walima bridal sittings.',
    visible: true,
    order: 2,
  },
  {
    id: 'heritage-kundan-detail',
    title: 'Heritage Bridal Details',
    category: 'party',
    mediaType: 'image',
    mediaUrl: STUDIO_IMAGES.galleryBridal,
    altText: 'Pakistani bridal kundan and pearl jewellery resting on deep mulberry velvet beside an antique brass mirror',
    caption: 'Dupatta and jewellery setting coordinated with precision.',
    visible: true,
    order: 3,
  },
  {
    id: 'hair-elixir-station',
    title: 'Botanical Hair Atelier',
    category: 'hair',
    mediaType: 'image',
    mediaUrl: STUDIO_IMAGES.hair,
    altText: 'Hand-carved wooden combs and amber botanical hair elixir bottles on travertine stone',
    caption: 'Dedicated hair consultation and gentle styling craft.',
    visible: true,
    order: 4,
  },
  {
    id: 'damask-rose-spa',
    title: 'Damask Rose Spa Ritual',
    category: 'spa',
    mediaType: 'image',
    mediaUrl: STUDIO_IMAGES.spa,
    altText: 'Blush linen towels and hammered brass bowls of dried rose petals in natural light',
    caption: 'Pre-bridal and restorative skin rituals in a quiet suite.',
    visible: true,
    order: 5,
  },
  {
    id: 'mulberry-manicure-table',
    title: 'Manicure Atelier',
    category: 'manicure',
    mediaType: 'image',
    mediaUrl: STUDIO_IMAGES.manicure,
    altText: 'Travertine manicure table with dusty rose and mulberry nail lacquers under an antique brass lamp',
    caption: 'Measured nail care and understated rose-to-mulberry finishes.',
    visible: true,
    order: 6,
  },
];

export const DEFAULT_MENU_PAGES: CustomPage[] = [
  { id: 'about', slug: 'about', title: 'About the Studio', menuLabel: 'About', content: '', isSystem: true, showInMenu: true, menuOrder: 1, visible: true },
  { id: 'services', slug: 'services', title: 'Services', menuLabel: 'Services', content: '', isSystem: true, showInMenu: true, menuOrder: 2, visible: true },
  { id: 'gallery', slug: 'gallery', title: 'Gallery', menuLabel: 'Gallery', content: '', isSystem: true, showInMenu: true, menuOrder: 3, visible: true },
  { id: 'reviews', slug: 'reviews', title: 'Reviews', menuLabel: 'Reviews', content: '', isSystem: true, showInMenu: true, menuOrder: 4, visible: true },
  { id: 'contact', slug: 'contact', title: 'Contact', menuLabel: 'Contact', content: '', isSystem: true, showInMenu: true, menuOrder: 5, visible: true },
];
