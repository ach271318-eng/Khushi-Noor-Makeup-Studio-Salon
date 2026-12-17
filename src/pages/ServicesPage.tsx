import { Link } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';
import { SafeImage } from '../components/SafeImage';

export function ServicesPage() {
  const { services, settings, user, t } = useStudio();

  const whatsappHref = `https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`;
  const isVerifiedClient = Boolean(user && user.emailVerified);

  return (
    <>
      <PageMeta
        title="Services"
        description="Bridal makeup, party makeup, hair styling, spa rituals, and manicure at Khushi Noor Makeup Studio & Salon in Multan."
      />

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="max-w-2xl space-y-4 mb-14">
          <p className="text-xs text-[#A8854E] font-semibold tracking-wide">
            {settings.studioName}
          </p>
          <h1 className="font-display text-3xl sm:text-5xl text-[#4A1F33] leading-[1.1]">
            {t('servicesHeading')}
          </h1>
          <p className="text-base text-[#5B4A51] leading-relaxed">
            {t('servicesIntro')}
          </p>
        </div>

        <div className="divide-y divide-[#4A1F33]/12 border-t border-b border-[#4A1F33]/12">
          {services.map((service, idx) => (
            <article
              key={service.id}
              className="py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
            >
              <div className="lg:col-span-5">
                <div className="aspect-[4/3] overflow-hidden rounded-lg bg-[#F3E7E1]">
                  <SafeImage
                    src={service.imageUrl}
                    alt={`${service.title} — Khushi Noor Makeup Studio & Salon`}
                    fallbackTitle={service.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#5B4A51] tabular-nums">
                  <span className="font-semibold text-[#A8854E]">0{idx + 1}</span>
                  <span aria-hidden="true">·</span>
                  <span>{service.category.charAt(0).toUpperCase() + service.category.slice(1)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{service.duration || 'By appointment'}</span>
                </div>

                <h2 className="font-display text-2xl sm:text-3xl text-[#22181C]">
                  {service.title}
                </h2>
                <p className="text-sm sm:text-base text-[#5B4A51] leading-relaxed max-w-xl">
                  {service.description}
                </p>

                <p className="text-sm font-medium text-[#4A1F33]">
                  {service.priceLabel || 'Pricing confirmed directly via WhatsApp consultation'}
                </p>

                <div className="pt-2 flex flex-wrap gap-3">
                  {isVerifiedClient ? (
                    <Link
                      to={`/account?service=${encodeURIComponent(service.id)}`}
                      className="px-5 py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md hover:bg-[#351424] btn-press"
                    >
                      {t('bookNow')}
                    </Link>
                  ) : (
                    <Link
                      to={`/inquiry?service=${encodeURIComponent(service.title)}`}
                      className="px-5 py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md hover:bg-[#351424] btn-press"
                    >
                      Inquire About This Service
                    </Link>
                  )}

                  {service.category === 'hair' ? (
                    <a
                      href={`tel:${settings.hairConsultNumber.replace(/\s+/g, '')}`}
                      className="px-5 py-2.5 border border-[#4A1F33]/30 text-[#4A1F33] text-sm font-medium rounded-md hover:border-[#4A1F33] tabular-nums btn-press"
                    >
                      Hair Line: {settings.hairConsultNumber}
                    </a>
                  ) : (
                    <a
                      href={whatsappHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-5 py-2.5 border border-[#4A1F33]/30 text-[#4A1F33] text-sm font-medium rounded-md hover:border-[#4A1F33] tabular-nums btn-press"
                    >
                      WhatsApp {settings.whatsappNumber}
                    </a>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>

        {!isVerifiedClient && (
          <div className="mt-10 p-6 bg-[#F3E7E1] rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <p className="text-sm text-[#22181C] max-w-xl">
              {t('bookingGateNotice')}
            </p>
            <div className="flex gap-3 shrink-0">
              <Link
                to="/login"
                className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#4A1F33] text-[#FBF4F1] rounded-md btn-press"
              >
                {t('navLogin')}
              </Link>
              <Link
                to="/register"
                className="px-4 py-2 text-xs sm:text-sm font-medium border border-[#4A1F33]/30 text-[#4A1F33] rounded-md btn-press"
              >
                {t('navRegister')}
              </Link>
            </div>
          </div>
        )}
      </section>
    </>
  );
}
