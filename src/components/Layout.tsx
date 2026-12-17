import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Globe, Menu, X } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { ConciergeWidget } from './ConciergeWidget';

export function Layout({ children }: { children: React.ReactNode }) {
  const { settings, pages, user, language, setLanguage, translating, t } = useStudio();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cookieDismissed, setCookieDismissed] = useState(() => {
    try {
      return localStorage.getItem('kn_cookie_ok') === '1';
    } catch {
      return false;
    }
  });
  const [customLangInput, setCustomLangInput] = useState('');

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  const visibleMenuPages = pages
    .filter((p) => p.visible && p.showInMenu)
    .sort((a, b) => a.menuOrder - b.menuOrder)
    .slice(0, 6);

  function getPagePath(slug: string): string {
    if (['about', 'services', 'gallery', 'reviews', 'contact'].includes(slug)) {
      return `/${slug}`;
    }
    return `/p/${slug}`;
  }

  function getMenuText(slug: string, fallback: string): string {
    const keyMap: Record<string, string> = {
      about: 'navAbout',
      services: 'navServices',
      gallery: 'navGallery',
      reviews: 'navReviews',
      contact: 'navContact',
    };
    const key = keyMap[slug];
    return key ? t(key) : fallback;
  }

  function handleDismissCookie() {
    setCookieDismissed(true);
    try {
      localStorage.setItem('kn_cookie_ok', '1');
    } catch {
      // ignore
    }
  }

  async function handleCustomTranslate(e: React.FormEvent) {
    e.preventDefault();
    const name = customLangInput.trim();
    if (!name) return;
    const code = name.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) || 'custom';
    await setLanguage(code, name, 'ltr');
    setCustomLangInput('');
  }

  const whatsappHref = `https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`;

  return (
    <div className="min-h-screen flex flex-col bg-[#FBF4F1] text-[#22181C]">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-[#FBF4F1]/95 backdrop-blur-sm border-b border-[#4A1F33]/12">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <Link
            to="/"
            className="flex items-center gap-2.5 font-display text-lg sm:text-xl font-medium tracking-tight text-[#4A1F33] whitespace-nowrap shrink-0"
          >
            {settings.logoUrl ? (
              <img
                src={settings.logoUrl}
                alt={settings.studioName}
                referrerPolicy="no-referrer"
                className="h-8 w-8 rounded-full object-cover border border-[#A8854E]/40"
              />
            ) : null}
            <span>{t('brandShort')}</span>
          </Link>

          {/* Zone 2: Concise Single-Line Nav Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-[#22181C]/80"
          >
            {visibleMenuPages.map((p) => {
              const target = getPagePath(p.slug);
              const active = location.pathname === target;
              return (
                <Link
                  key={p.id}
                  to={target}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors hover:text-[#4A1F33] ${
                    active
                      ? 'text-[#4A1F33] underline decoration-[#A8854E] underline-offset-8'
                      : ''
                  }`}
                >
                  {getMenuText(p.slug, p.menuLabel)}
                </Link>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action + Mobile Menu Button */}
          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={user ? '/account' : '/inquiry'}
              className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#4A1F33] text-[#FBF4F1] rounded-md hover:bg-[#351424] whitespace-nowrap shrink-0 btn-press"
            >
              {user ? t('navAccount') : t('navInquiry')}
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
              className="md:hidden p-2 rounded-md text-[#4A1F33] hover:bg-[#F3E7E1] btn-press"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileOpen && (
          <div className="md:hidden border-t border-[#4A1F33]/10 bg-[#FBF4F1] px-4 py-5 space-y-4">
            <nav aria-label="Mobile Navigation" className="grid grid-cols-2 gap-3 text-sm">
              {visibleMenuPages.map((p) => (
                <Link
                  key={p.id}
                  to={getPagePath(p.slug)}
                  className="py-2 text-[#22181C] hover:text-[#4A1F33] font-medium"
                >
                  {getMenuText(p.slug, p.menuLabel)}
                </Link>
              ))}
              <Link to="/inquiry" className="py-2 text-[#22181C] hover:text-[#4A1F33] font-medium">
                {t('navInquiry')}
              </Link>
              {!user ? (
                <>
                  <Link to="/login" className="py-2 text-[#22181C] hover:text-[#4A1F33] font-medium">
                    {t('navLogin')}
                  </Link>
                  <Link to="/register" className="py-2 text-[#22181C] hover:text-[#4A1F33] font-medium">
                    {t('navRegister')}
                  </Link>
                </>
              ) : (
                <Link to="/account" className="py-2 text-[#4A1F33] font-semibold">
                  {t('navAccount')}
                </Link>
              )}
            </nav>

            <div className="pt-3 border-t border-[#4A1F33]/10 flex flex-wrap items-center gap-2 text-xs">
              <Globe className="w-4 h-4 text-[#A8854E]" aria-hidden="true" />
              <button
                type="button"
                onClick={() => void setLanguage('en')}
                className={`px-2.5 py-1.5 rounded ${
                  language === 'en' ? 'bg-[#4A1F33] text-[#FBF4F1]' : 'bg-[#F3E7E1] text-[#22181C]'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => void setLanguage('ur')}
                className={`px-2.5 py-1.5 rounded ${
                  language === 'ur' ? 'bg-[#4A1F33] text-[#FBF4F1]' : 'bg-[#F3E7E1] text-[#22181C]'
                }`}
              >
                اردو
              </button>
              <button
                type="button"
                onClick={() => void setLanguage('ar')}
                className={`px-2.5 py-1.5 rounded ${
                  language === 'ar' ? 'bg-[#4A1F33] text-[#FBF4F1]' : 'bg-[#F3E7E1] text-[#22181C]'
                }`}
              >
                العربية
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 animate-page-enter" key={location.pathname}>
        {children}
      </main>

      {/* Restrained Editorial Footer (No public link to Admin Panel) */}
      <footer className="border-t border-[#4A1F33]/15 bg-[#F3E7E1]/60 mt-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5 space-y-3">
            <p className="font-display text-xl text-[#4A1F33]">{settings.studioName}</p>
            <p className="text-sm text-[#5B4A51] leading-relaxed">
              {settings.address} (Plus Code: {settings.plusCode})
            </p>
            <div className="text-sm text-[#22181C] space-y-1 pt-2 tabular-nums">
              <p>
                {t('whatsappBooking')}:{' '}
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#4A1F33] underline underline-offset-4"
                >
                  {settings.whatsappNumber}
                </a>
              </p>
              <p>
                {t('hairConsult')}:{' '}
                <a
                  href={`tel:${settings.hairConsultNumber.replace(/\s+/g, '')}`}
                  className="text-[#4A1F33] underline underline-offset-4"
                >
                  {settings.hairConsultNumber}
                </a>
              </p>
              <p>
                {t('instagram')}:{' '}
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#4A1F33] underline underline-offset-4"
                >
                  instagram.com/makeup_by_khushinoor
                </a>
              </p>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2 text-sm">
            <p className="font-display text-base text-[#4A1F33] mb-3">Studio & Client Care</p>
            <ul className="space-y-2 text-[#5B4A51]">
              <li><Link to="/services" className="hover:text-[#4A1F33]">{t('navServices')}</Link></li>
              <li><Link to="/gallery" className="hover:text-[#4A1F33]">{t('navGallery')}</Link></li>
              <li><Link to="/inquiry" className="hover:text-[#4A1F33]">{t('navInquiry')}</Link></li>
              <li><Link to="/register" className="hover:text-[#4A1F33]">{t('navRegister')}</Link></li>
              <li><Link to="/login" className="hover:text-[#4A1F33]">{t('navLogin')}</Link></li>
              <li><Link to="/account" className="hover:text-[#4A1F33]">{t('navAccount')}</Link></li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-4 text-sm">
            <div>
              <p className="font-display text-base text-[#4A1F33] mb-2">Languages</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void setLanguage('en')}
                  className={`px-3 py-1.5 text-xs rounded border btn-press ${
                    language === 'en'
                      ? 'bg-[#4A1F33] text-[#FBF4F1] border-[#4A1F33]'
                      : 'border-[#4A1F33]/20 text-[#22181C] hover:border-[#4A1F33]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => void setLanguage('ur')}
                  className={`px-3 py-1.5 text-xs rounded border btn-press ${
                    language === 'ur'
                      ? 'bg-[#4A1F33] text-[#FBF4F1] border-[#4A1F33]'
                      : 'border-[#4A1F33]/20 text-[#22181C] hover:border-[#4A1F33]'
                  }`}
                >
                  اردو (Urdu)
                </button>
                <button
                  type="button"
                  onClick={() => void setLanguage('ar')}
                  className={`px-3 py-1.5 text-xs rounded border btn-press ${
                    language === 'ar'
                      ? 'bg-[#4A1F33] text-[#FBF4F1] border-[#4A1F33]'
                      : 'border-[#4A1F33]/20 text-[#22181C] hover:border-[#4A1F33]'
                  }`}
                >
                  العربية (Arabic)
                </button>
                {settings.extraLanguages?.map((lang) => (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => void setLanguage(lang.code, lang.name, lang.dir)}
                    className={`px-3 py-1.5 text-xs rounded border btn-press ${
                      language === lang.code
                        ? 'bg-[#4A1F33] text-[#FBF4F1] border-[#4A1F33]'
                        : 'border-[#4A1F33]/20 text-[#22181C] hover:border-[#4A1F33]'
                    }`}
                  >
                    {lang.nativeName || lang.name}
                  </button>
                ))}
              </div>
              <form onSubmit={handleCustomTranslate} className="mt-3 flex gap-2">
                <input
                  type="text"
                  value={customLangInput}
                  onChange={(e) => setCustomLangInput(e.target.value)}
                  placeholder="Translate to another language..."
                  className="flex-1 text-xs bg-[#FBF4F1] border border-[#4A1F33]/20 rounded px-2.5 py-1.5 focus:outline-none focus:border-[#4A1F33]"
                />
                <button
                  type="submit"
                  disabled={translating || !customLangInput.trim()}
                  className="px-3 py-1.5 text-xs bg-[#4A1F33] text-[#FBF4F1] rounded disabled:opacity-40 btn-press"
                >
                  {translating ? '...' : 'Translate'}
                </button>
              </form>
            </div>

            <div className="pt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#5B4A51]">
              <Link to="/privacy-policy" className="hover:text-[#4A1F33]">{t('privacyPolicy')}</Link>
              <Link to="/terms" className="hover:text-[#4A1F33]">{t('termsOfUse')}</Link>
              <Link to="/photo-consent" className="hover:text-[#4A1F33]">{t('photoConsent')}</Link>
            </div>
          </div>
        </div>

        <div className="border-t border-[#4A1F33]/10 py-4 px-4 sm:px-6 text-xs text-[#5B4A51] text-center">
          {settings.copyrightText}
        </div>
      </footer>

      {/* Cookie Notice (Restrained, Dismissible) */}
      {!cookieDismissed && (
        <div
          role="region"
          aria-label="Cookie notice"
          className="fixed bottom-4 start-4 z-30 max-w-sm bg-[#22181C] text-[#FBF4F1] px-4 py-3 rounded-lg shadow-lg text-xs flex items-center justify-between gap-4"
        >
          <p className="leading-relaxed text-[#FBF4F1]/90">{t('cookieNotice')}</p>
          <button
            type="button"
            onClick={handleDismissCookie}
            className="px-3 py-1.5 rounded bg-[#A8854E] text-[#22181C] font-semibold whitespace-nowrap shrink-0 btn-press"
          >
            {t('acceptCookies')}
          </button>
        </div>
      )}

      <ConciergeWidget />
    </div>
  );
}
