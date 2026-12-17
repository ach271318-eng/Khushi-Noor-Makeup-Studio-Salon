import { Link } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';
import { SafeImage } from '../components/SafeImage';
import { STUDIO_IMAGES } from '../data/defaults';

export function AboutPage() {
  const { settings } = useStudio();

  return (
    <>
      <PageMeta
        title="About"
        description="Learn about Khushi Noor Makeup Studio & Salon in Rasheed Abad, Naqshband Colony, Multan."
      />

      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <p className="text-xs text-[#A8854E] font-semibold tracking-wide">
                Naqshband Colony · Multan
              </p>
              <h1 className="font-display text-3xl sm:text-5xl text-[#4A1F33] leading-[1.12]">
                {settings.aboutTitle}
              </h1>
              <p className="text-base text-[#5B4A51] leading-relaxed">
                {settings.aboutStory}
              </p>
            </div>

            <div className="pt-8 border-t border-[#4A1F33]/15 grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
              <div>
                <p className="text-xs text-[#5B4A51] mb-1">Studio Address</p>
                <p className="font-medium text-[#22181C]">
                  {settings.address}
                </p>
                <p className="text-xs text-[#5B4A51] mt-1 tabular-nums">
                  Plus Code: {settings.plusCode}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5B4A51] mb-1">Direct Lines</p>
                <p className="font-medium text-[#22181C] tabular-nums">
                  Booking / WhatsApp: {settings.whatsappNumber}
                </p>
                <p className="font-medium text-[#22181C] mt-1 tabular-nums">
                  Hair Consultation: {settings.hairConsultNumber}
                </p>
              </div>
            </div>

            <div className="pt-4 flex flex-wrap gap-3">
              <Link
                to="/services"
                className="px-5 py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md hover:bg-[#351424] btn-press"
              >
                Explore Services
              </Link>
              <Link
                to="/inquiry"
                className="px-5 py-2.5 border border-[#4A1F33]/30 text-[#4A1F33] text-sm font-medium rounded-md hover:border-[#4A1F33] btn-press"
              >
                Send an Inquiry
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[380px] rounded-lg overflow-hidden bg-[#F3E7E1]">
              <SafeImage
                src={STUDIO_IMAGES.galleryBridal}
                alt="Heritage bridal kundan jewellery and antique brass mirror at Khushi Noor Makeup Studio"
                fallbackTitle="Khushi Noor Studio"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
