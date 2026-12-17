import { Link } from 'react-router-dom';
import { MapPin, Phone, Instagram, Clock } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';

export function ContactPage() {
  const { settings, t } = useStudio();
  const whatsappHref = `https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`;
  const mapsHref = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    `${settings.plusCode} Multan Pakistan`,
  )}`;

  return (
    <>
      <PageMeta
        title="Contact"
        description="Visit or contact Khushi Noor Makeup Studio & Salon in Rasheed Abad, Naqshband Colony, Multan. WhatsApp +92 305 6890704."
      />

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="max-w-2xl space-y-3 mb-12">
          <p className="text-xs text-[#A8854E] font-semibold tracking-wide">
            Multan Studio
          </p>
          <h1 className="font-display text-3xl sm:text-5xl text-[#4A1F33]">
            {t('navContact')}
          </h1>
          <p className="text-base text-[#5B4A51] leading-relaxed">
            Reach our booking desk on WhatsApp, call our dedicated hair consultation line, or visit our studio in Naqshband Colony.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-t border-[#4A1F33]/15 pt-10">
          <div className="space-y-8">
            <div className="flex items-start gap-4">
              <MapPin className="w-5 h-5 text-[#A8854E] mt-1 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="font-display text-xl text-[#4A1F33]">Studio Address</h2>
                <p className="text-sm text-[#22181C]">{settings.address}</p>
                <p className="text-xs text-[#5B4A51] tabular-nums">
                  Plus Code: {settings.plusCode}
                </p>
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block pt-1 text-xs font-semibold text-[#4A1F33] underline underline-offset-4"
                >
                  Open in Google Maps
                </a>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <Phone className="w-5 h-5 text-[#A8854E] mt-1 shrink-0" aria-hidden="true" />
              <div className="space-y-2 tabular-nums">
                <h2 className="font-display text-xl text-[#4A1F33]">Phone & WhatsApp</h2>
                <div>
                  <p className="text-xs text-[#5B4A51]">Booking / WhatsApp</p>
                  <a
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sm font-semibold text-[#22181C] underline underline-offset-4"
                  >
                    {settings.whatsappNumber}
                  </a>
                </div>
                <div>
                  <p className="text-xs text-[#5B4A51]">Hair Consultation</p>
                  <a
                    href={`tel:${settings.hairConsultNumber.replace(/\s+/g, '')}`}
                    className="text-sm font-semibold text-[#22181C] underline underline-offset-4"
                  >
                    {settings.hairConsultNumber}
                  </a>
                </div>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <Instagram className="w-5 h-5 text-[#A8854E] mt-1 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="font-display text-xl text-[#4A1F33]">Instagram</h2>
                <a
                  href={settings.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-[#22181C] underline underline-offset-4"
                >
                  instagram.com/makeup_by_khushinoor
                </a>
              </div>
            </div>

            <div className="flex items-start gap-4">
              <Clock className="w-5 h-5 text-[#A8854E] mt-1 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                <h2 className="font-display text-xl text-[#4A1F33]">Studio Hours</h2>
                <p className="text-sm text-[#5B4A51]">{settings.hours}</p>
              </div>
            </div>
          </div>

          <div className="bg-[#F3E7E1] p-8 rounded-lg flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <h2 className="font-display text-2xl text-[#4A1F33]">
                Ready to ask about a date?
              </h2>
              <p className="text-sm text-[#5B4A51] leading-relaxed">
                Send us an inquiry with your service interest and preferred date—no account needed—or message us directly on WhatsApp.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/inquiry"
                className="px-5 py-3 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md btn-press"
              >
                Open Inquiry Form
              </Link>
              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className="px-5 py-3 border border-[#4A1F33]/30 text-[#4A1F33] text-sm font-medium rounded-md btn-press"
              >
                Message on WhatsApp
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
