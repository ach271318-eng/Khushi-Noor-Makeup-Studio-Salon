import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';
import { SafeImage } from '../components/SafeImage';

export function HomePage() {
  const { settings, services, gallery, user, t } = useStudio();

  const whatsappHref = `https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`;
  const featuredServices = services.slice(0, 5);
  const featuredGallery = gallery.slice(0, 4);

  return (
    <>
      <PageMeta
        title="Home"
        description="Bridal makeup, party makeup, hair artistry, spa rituals, and manicure at Khushi Noor Makeup Studio & Salon in Rasheed Abad, Naqshband Colony, Multan."
      />

      {/* Hero Section with Slow-Moving Salon Photo or Admin Video */}
      <section className="relative overflow-hidden bg-[#22181C] text-[#FBF4F1] min-h-[78vh] flex items-end">
        <div className="absolute inset-0 overflow-hidden">
          {settings.heroMediaType === 'video' && settings.heroMediaUrl ? (
            <video
              src={settings.heroMediaUrl}
              autoPlay
              muted
              loop
              playsInline
              className="w-full h-full object-cover opacity-85"
            />
          ) : (
            <img
              src={settings.heroMediaUrl}
              alt="Khushi Noor Makeup Studio & Salon interior in Naqshband Colony, Multan"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover animate-ken-burns opacity-90"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#22181C]/90 via-[#22181C]/45 to-[#22181C]/20"
          />
        </div>

        <div className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <p className="text-xs sm:text-sm tracking-wide text-[#FBF4F1]/85 mb-4">
            {t('heroKicker')}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl lg:text-[3.75rem] font-normal leading-[1.08] max-w-3xl text-[#FBF4F1]">
            {settings.heroTitle}
          </h1>
          <p className="mt-5 text-sm sm:text-base text-[#FBF4F1]/85 max-w-xl leading-relaxed">
            {settings.heroSubtitle}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to={user ? '/account' : '/inquiry'}
              className="inline-flex items-center gap-2 px-6 py-3 bg-[#A8854E] text-[#22181C] font-semibold text-sm rounded-md hover:bg-[#b8955c] btn-press"
            >
              <span>{user ? t('bookNow') : t('heroCtaInquiry')}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/services"
              className="inline-flex items-center gap-2 px-5 py-3 border border-[#FBF4F1]/35 text-[#FBF4F1] text-sm font-medium rounded-md hover:border-[#FBF4F1] btn-press"
            >
              <span>{t('heroCtaServices')}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Full-Width Verified Studio Summary Strip */}
      <section className="border-b border-[#4A1F33]/12 bg-[#F3E7E1]/50">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs sm:text-sm text-[#22181C]">
          <div className="flex items-center justify-between md:justify-start md:gap-3">
            <span className="text-[#5B4A51]">Location</span>
            <span className="font-medium">{settings.address}</span>
          </div>
          <div className="flex items-center justify-between md:justify-center md:gap-3 tabular-nums">
            <span className="text-[#5B4A51]">Google Rating</span>
            <span className="font-medium">
              {settings.googleRating} / 5 · {settings.googleReviewCount} reviews ({settings.googleRatingPeriod})
            </span>
          </div>
          <div className="flex items-center justify-between md:justify-end md:gap-3 tabular-nums">
            <span className="text-[#5B4A51]">Booking Line</span>
            <a
              href={whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#4A1F33] underline underline-offset-4"
            >
              {settings.whatsappNumber}
            </a>
          </div>
        </div>
      </section>

      {/* Asymmetric Editorial Services Showcase */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end mb-12">
          <div className="lg:col-span-7">
            <h2 className="font-display text-3xl sm:text-4xl text-[#4A1F33] font-normal">
              {t('servicesHeading')}
            </h2>
          </div>
          <div className="lg:col-span-5">
            <p className="text-sm sm:text-base text-[#5B4A51] leading-relaxed">
              {t('servicesIntro')}
            </p>
          </div>
        </div>

        <div className="space-y-12">
          {featuredServices.map((srv, idx) => (
            <article
              key={srv.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-center pt-10 border-t border-[#4A1F33]/12"
            >
              <div
                className={`lg:col-span-6 ${
                  idx % 2 === 1 ? 'lg:order-2' : ''
                }`}
              >
                <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#F3E7E1]">
                  <SafeImage
                    src={srv.imageUrl}
                    alt={`${srv.title} at Khushi Noor Makeup Studio & Salon`}
                    fallbackTitle={srv.title}
                    className="w-full h-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                  />
                </div>
              </div>

              <div
                className={`lg:col-span-6 space-y-4 ${
                  idx % 2 === 1 ? 'lg:order-1' : ''
                }`}
              >
                <p className="text-xs text-[#A8854E] tracking-wide font-semibold tabular-nums">
                  0{idx + 1} · {srv.category.charAt(0).toUpperCase() + srv.category.slice(1)}
                </p>
                <h3 className="font-display text-2xl sm:text-3xl text-[#22181C]">
                  {srv.title}
                </h3>
                <p className="text-sm sm:text-base text-[#5B4A51] leading-relaxed max-w-lg">
                  {srv.description}
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-6 text-xs sm:text-sm text-[#4A1F33]">
                  <span>{srv.priceLabel || 'Consultation via WhatsApp'}</span>
                  <span aria-hidden="true">·</span>
                  <Link
                    to="/services"
                    className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:text-[#22181C]"
                  >
                    <span>View details</span>
                    <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Editorial Lookbook Preview */}
      <section className="bg-[#4A1F33] text-[#FBF4F1] py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-12">
            <div>
              <p className="text-xs text-[#C98B8B] mb-2">Studio Archive</p>
              <h2 className="font-display text-3xl sm:text-4xl font-normal">
                {t('galleryHeading')}
              </h2>
            </div>
            <Link
              to="/gallery"
              className="inline-flex items-center gap-2 text-sm text-[#FBF4F1] border-b border-[#A8854E] pb-1 hover:text-[#C98B8B] self-start sm:self-auto"
            >
              <span>Explore full gallery</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {featuredGallery.map((item) => (
              <Link
                key={item.id}
                to="/gallery"
                className="group block space-y-3"
              >
                <div className="aspect-[3/4] overflow-hidden rounded-lg bg-[#351424]">
                  {item.mediaType === 'video' ? (
                    <video
                      src={item.mediaUrl}
                      muted
                      loop
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <SafeImage
                      src={item.mediaUrl}
                      alt={item.altText}
                      fallbackTitle={item.title}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  )}
                </div>
                <div>
                  <p className="font-display text-base text-[#FBF4F1]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#FBF4F1]/70 mt-0.5">
                    {item.category.charAt(0).toUpperCase() + item.category.slice(1)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Studio Invitation Section */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center border-t border-b border-[#4A1F33]/15 py-12">
          <div className="lg:col-span-7 space-y-3">
            <h2 className="font-display text-2xl sm:text-3xl text-[#4A1F33]">
              Plan your bridal or salon visit in Multan.
            </h2>
            <p className="text-sm sm:text-base text-[#5B4A51] max-w-xl leading-relaxed">
              Send an inquiry anytime without an account, or register and verify your email to request and track appointments online.
            </p>
          </div>
          <div className="lg:col-span-5 flex flex-wrap gap-3 lg:justify-end">
            <Link
              to="/inquiry"
              className="px-5 py-3 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md hover:bg-[#351424] btn-press"
            >
              {t('heroCtaInquiry')}
            </Link>
            <Link
              to={user ? '/account' : '/register'}
              className="px-5 py-3 border border-[#4A1F33]/30 text-[#4A1F33] text-sm font-medium rounded-md hover:border-[#4A1F33] btn-press"
            >
              {user ? t('navAccount') : t('navRegister')}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
