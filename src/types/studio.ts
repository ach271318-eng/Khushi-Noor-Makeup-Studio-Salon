export type ServiceCategory = 'bridal' | 'party' | 'hair' | 'spa' | 'manicure';
export type GalleryCategory = ServiceCategory | 'studio';
export type BookingStatus = 'pending' | 'confirmed' | 'done' | 'cancelled';
export type InquiryStatus = 'new' | 'contacted' | 'archived';

export const STUDIO_LIMITS = {
  NAME_MAX: 120,
  EMAIL_MAX: 180,
  PHONE_MAX: 32,
  TITLE_MAX: 140,
  DESCRIPTION_MAX: 1200,
  MESSAGE_MAX: 2000,
  NOTES_MAX: 1500,
  SLUG_PATTERN: /^[a-z0-9-]+$/,
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface ExtraLanguage {
  code: string;
  name: string;
  nativeName: string;
  dir: 'ltr' | 'rtl';
}

export interface SiteSettings {
  studioName: string;
  tagline: string;
  heroTitle: string;
  heroSubtitle: string;
  heroMediaUrl: string;
  heroMediaType: 'image' | 'video';
  logoUrl: string;
  aboutTitle: string;
  aboutStory: string;
  address: string;
  plusCode: string;
  whatsappNumber: string;
  hairConsultNumber: string;
  instagramUrl: string;
  hours: string;
  googleRating: number;
  googleReviewCount: number;
  googleRatingPeriod: string;
  copyrightText: string;
  extraLanguages: ExtraLanguage[];
  updatedAt?: unknown;
}

export interface ServiceItem {
  id: string;
  title: string;
  category: ServiceCategory;
  description: string;
  priceLabel: string;
  duration: string;
  imageUrl: string;
  visible: boolean;
  order: number;
  updatedAt?: unknown;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: GalleryCategory;
  mediaType: 'image' | 'video';
  mediaUrl: string;
  altText: string;
  caption: string;
  visible: boolean;
  order: number;
  createdAt?: unknown;
}

export interface ReviewItem {
  id: string;
  authorName: string;
  authorUid?: string;
  serviceCategory?: string;
  rating: number;
  comment: string;
  source?: string;
  visible: boolean;
  createdAt?: unknown;
}

export interface CustomPage {
  id: string;
  slug: string;
  title: string;
  menuLabel: string;
  content: string;
  isSystem?: boolean;
  showInMenu: boolean;
  menuOrder: number;
  visible: boolean;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  role: 'client' | 'admin';
  preferredLanguage?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InquiryRecord {
  id: string;
  name: string;
  phone: string;
  service: string;
  preferredDate?: string;
  message: string;
  status: InquiryStatus;
  createdAt?: unknown;
}

export interface BookingRecord {
  id: string;
  userId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  serviceId?: string;
  serviceTitle: string;
  preferredDate: string;
  preferredTime?: string;
  notes?: string;
  status: BookingStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RecycleBinItem {
  id: string;
  sourceCollection: string;
  originalId: string;
  label: string;
  payload: Record<string, unknown>;
  deletedBy: string;
  deletedAt?: unknown;
}

export interface AdminActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  target: string;
  createdAt?: unknown;
}

export interface BackupSnapshot {
  id: string;
  dateKey: string;
  createdBy: string;
  counts: Record<string, number>;
  snapshotJson: string;
  createdAt?: unknown;
}
