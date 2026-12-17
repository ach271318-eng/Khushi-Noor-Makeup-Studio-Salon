import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { onAuthStateChanged } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  where,
} from 'firebase/firestore';
import {
  DEFAULT_GALLERY,
  DEFAULT_MENU_PAGES,
  DEFAULT_SERVICES,
  DEFAULT_SITE_SETTINGS,
  OWNER_EMAIL,
} from '../data/defaults';
import { CORE_TRANSLATIONS, type CoreLanguage } from '../data/translations';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  CustomPage,
  GalleryItem,
  ReviewItem,
  ServiceItem,
  SiteSettings,
  UserProfile,
} from '../types/studio';

interface StudioContextValue {
  authReady: boolean;
  user: User | null;
  userProfile: UserProfile | null;
  isAdmin: boolean;
  settings: SiteSettings;
  services: ServiceItem[];
  gallery: GalleryItem[];
  reviews: ReviewItem[];
  pages: CustomPage[];
  loadingContent: boolean;
  language: string;
  dir: 'ltr' | 'rtl';
  translating: boolean;
  setLanguage: (langCode: string, customTargetName?: string, customDir?: 'ltr' | 'rtl') => Promise<void>;
  t: (key: string) => string;
  refreshStudioData: () => Promise<void>;
  refreshUserProfile: () => Promise<void>;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);

  const [settings, setSettings] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const [gallery, setGallery] = useState<GalleryItem[]>(DEFAULT_GALLERY);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [pages, setPages] = useState<CustomPage[]>(DEFAULT_MENU_PAGES);
  const [loadingContent, setLoadingContent] = useState(true);

  const [language, setLanguageState] = useState<string>(() => {
    try {
      return localStorage.getItem('kn_lang') || 'en';
    } catch {
      return 'en';
    }
  });
  const [dir, setDir] = useState<'ltr' | 'rtl'>(() =>
    language === 'ur' || language === 'ar' ? 'rtl' : 'ltr',
  );
  const [dynamicDict, setDynamicDict] = useState<Record<string, string>>({});
  const [translating, setTranslating] = useState(false);

  const loadUserProfile = useCallback(async (firebaseUser: User | null) => {
    if (!firebaseUser) {
      setUserProfile(null);
      setIsAdmin(false);
      return;
    }

    const emailMatch =
      firebaseUser.emailVerified &&
      firebaseUser.email?.toLowerCase() === OWNER_EMAIL;

    let adminDocExists = false;
    if (firebaseUser.emailVerified) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        adminDocExists = adminSnap.exists();
      } catch {
        adminDocExists = false;
      }
    }
    setIsAdmin(Boolean(emailMatch || adminDocExists));

    try {
      const snap = await getDoc(doc(db, 'users', firebaseUser.uid));
      if (snap.exists()) {
        setUserProfile(snap.data() as UserProfile);
      } else {
        setUserProfile(null);
      }
    } catch (err) {
      console.warn('Profile read note:', err);
      setUserProfile(null);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      await loadUserProfile(u);
      setAuthReady(true);
    });
    return unsub;
  }, [loadUserProfile]);

  const refreshStudioData = useCallback(async () => {
    setLoadingContent(true);
    try {
      // Public site_settings
      try {
        const settingsSnap = await getDoc(doc(db, 'site_settings', 'main'));
        if (settingsSnap.exists()) {
          setSettings({
            ...DEFAULT_SITE_SETTINGS,
            ...(settingsSnap.data() as Partial<SiteSettings>),
          });
        }
      } catch (err) {
        console.warn('Using default settings fallback:', err);
      }

      // Public services
      try {
        const qServices = query(
          collection(db, 'services'),
          where('visible', '==', true),
          orderBy('order', 'asc'),
          limit(50),
        );
        const srvSnap = await getDocs(qServices);
        if (!srvSnap.empty) {
          setServices(
            srvSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<ServiceItem, 'id'>),
            })),
          );
        } else {
          setServices(DEFAULT_SERVICES);
        }
      } catch (err) {
        console.warn('Services read note:', err);
        setServices(DEFAULT_SERVICES);
      }

      // Public gallery
      try {
        const qGallery = query(
          collection(db, 'gallery'),
          where('visible', '==', true),
          orderBy('order', 'asc'),
          limit(60),
        );
        const galSnap = await getDocs(qGallery);
        if (!galSnap.empty) {
          setGallery(
            galSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<GalleryItem, 'id'>),
            })),
          );
        } else {
          setGallery(DEFAULT_GALLERY);
        }
      } catch (err) {
        console.warn('Gallery read note:', err);
        setGallery(DEFAULT_GALLERY);
      }

      // Public visible reviews
      try {
        const qReviews = query(
          collection(db, 'reviews'),
          where('visible', '==', true),
          limit(40),
        );
        const revSnap = await getDocs(qReviews);
        setReviews(
          revSnap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<ReviewItem, 'id'>),
          })),
        );
      } catch (err) {
        console.warn('Reviews read note:', err);
      }

      // Public CMS pages & menu
      try {
        const qPages = query(
          collection(db, 'pages'),
          where('visible', '==', true),
          orderBy('menuOrder', 'asc'),
          limit(40),
        );
        const pageSnap = await getDocs(qPages);
        if (!pageSnap.empty) {
          setPages(
            pageSnap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<CustomPage, 'id'>),
            })),
          );
        } else {
          setPages(DEFAULT_MENU_PAGES);
        }
      } catch (err) {
        console.warn('Pages read note:', err);
        setPages(DEFAULT_MENU_PAGES);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'site_settings/main');
    } finally {
      setLoadingContent(false);
    }
  }, []);

  useEffect(() => {
    void refreshStudioData();
  }, [refreshStudioData]);

  const setLanguage = useCallback(
    async (langCode: string, customTargetName?: string, customDir?: 'ltr' | 'rtl') => {
      const code = langCode.trim().toLowerCase() || 'en';
      const extraMatch = settings.extraLanguages?.find((l) => l.code === code);
      const nextDir: 'ltr' | 'rtl' =
        customDir || extraMatch?.dir || (code === 'ur' || code === 'ar' ? 'rtl' : 'ltr');

      setLanguageState(code);
      setDir(nextDir);
      document.documentElement.lang = code;
      document.documentElement.dir = nextDir;
      try {
        localStorage.setItem('kn_lang', code);
      } catch {
        // ignore storage error
      }

      if (code === 'en' || code === 'ur' || code === 'ar') {
        setDynamicDict({});
        return;
      }

      // Check local translation cache first
      try {
        const cached = localStorage.getItem(`kn_trans_${code}`);
        if (cached) {
          setDynamicDict(JSON.parse(cached) as Record<string, string>);
          return;
        }
      } catch {
        // ignore
      }

      const targetName = customTargetName || extraMatch?.name || code;
      setTranslating(true);
      try {
        const resp = await fetch('/api/ai/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            targetLanguage: targetName,
            strings: CORE_TRANSLATIONS.en,
          }),
        });
        if (resp.ok) {
          const data = (await resp.json()) as { translations?: Record<string, string> };
          if (data.translations) {
            setDynamicDict(data.translations);
            try {
              localStorage.setItem(`kn_trans_${code}`, JSON.stringify(data.translations));
            } catch {
              // ignore
            }
          }
        }
      } catch (err) {
        console.warn('Auto translation unavailable:', err);
      } finally {
        setTranslating(false);
      }
    },
    [settings.extraLanguages],
  );

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language, dir]);

  const t = useCallback(
    (key: string): string => {
      if (language === 'en' || language === 'ur' || language === 'ar') {
        return CORE_TRANSLATIONS[language as CoreLanguage]?.[key] || CORE_TRANSLATIONS.en[key] || key;
      }
      return dynamicDict[key] || CORE_TRANSLATIONS.en[key] || key;
    },
    [language, dynamicDict],
  );

  const refreshUserProfile = useCallback(async () => {
    await loadUserProfile(auth.currentUser);
  }, [loadUserProfile]);

  return (
    <StudioContext.Provider
      value={{
        authReady,
        user,
        userProfile,
        isAdmin,
        settings,
        services,
        gallery,
        reviews,
        pages,
        loadingContent,
        language,
        dir,
        translating,
        setLanguage,
        t,
        refreshStudioData,
        refreshUserProfile,
      }}
    >
      {children}
    </StudioContext.Provider>
  );
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) {
    throw new Error('useStudio must be used inside StudioProvider');
  }
  return ctx;
}
