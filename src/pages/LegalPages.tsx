import { useParams, Link } from 'react-router-dom';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';

export function PrivacyPolicyPage() {
  const { settings } = useStudio();
  return (
    <>
      <PageMeta
        title="Privacy Policy"
        description="Privacy Policy for Khushi Noor Makeup Studio & Salon."
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-6">
        <h1 className="font-display text-3xl sm:text-4xl text-[#4A1F33]">
          Privacy Policy
        </h1>
        <p className="text-xs text-[#5B4A51]">
          Effective: December 2026 · {settings.studioName}
        </p>
        <div className="space-y-4 text-sm sm:text-base text-[#22181C]/90 leading-relaxed">
          <p>
            We respect your privacy. When you submit an inquiry or register a client account, we collect only the details you provide—such as your name, phone number, email address, service preference, and appointment notes—to respond to your inquiry and manage your salon bookings.
          </p>
          <p>
            Your personal account records and booking history are isolated to your authenticated profile and authorized studio administrators. We never sell or share your personal contact information with third-party marketers.
          </p>
          <p>
            Our website uses essential session storage, Firebase security rules, and Cloudflare anti-bot verification to protect forms and accounts from automated abuse.
          </p>
          <p>
            To request updates or deletion of your personal records, contact us directly via WhatsApp at {settings.whatsappNumber} or visit us at {settings.address}.
          </p>
        </div>
      </article>
    </>
  );
}

export function TermsPage() {
  const { settings } = useStudio();
  return (
    <>
      <PageMeta
        title="Terms"
        description="Terms of service and appointment policy for Khushi Noor Makeup Studio & Salon."
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-6">
        <h1 className="font-display text-3xl sm:text-4xl text-[#4A1F33]">
          Terms of Service
        </h1>
        <p className="text-xs text-[#5B4A51]">
          Effective: December 2026 · {settings.studioName}
        </p>
        <div className="space-y-4 text-sm sm:text-base text-[#22181C]/90 leading-relaxed">
          <p>
            Online inquiries and client portal booking requests represent preferred dates and times. An appointment is finalized only once its status is updated to Confirmed by our studio desk or confirmed via WhatsApp ({settings.whatsappNumber}).
          </p>
          <p>
            Clients may cancel pending booking requests from their My Account page. For urgent rescheduling, bridal date changes, or hair consultations, please contact our studio lines directly ({settings.whatsappNumber} / {settings.hairConsultNumber}).
          </p>
          <p>
            All studio photography, text, and visual designs on this website belong to {settings.studioName}.
          </p>
        </div>
      </article>
    </>
  );
}

export function PhotoConsentPage() {
  const { settings } = useStudio();
  return (
    <>
      <PageMeta
        title="Photo Consent Policy"
        description="Photography and social media consent policy at Khushi Noor Makeup Studio & Salon."
      />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-6">
        <h1 className="font-display text-3xl sm:text-4xl text-[#4A1F33]">
          Photo Consent Policy
        </h1>
        <p className="text-xs text-[#5B4A51]">
          Effective: December 2026 · {settings.studioName}
        </p>
        <div className="space-y-4 text-sm sm:text-base text-[#22181C]/90 leading-relaxed">
          <p>
            Your comfort and privacy come first during every bridal and salon sitting. Studio photographs or short videos are captured and shared on our lookbook or Instagram (instagram.com/makeup_by_khushinoor) only with the explicit permission of the client.
          </p>
          <p>
            You may decline photography at any point before or during your appointment, or ask us to remove a previously consented image at any time by messaging {settings.whatsappNumber}.
          </p>
        </div>
      </article>
    </>
  );
}

export function CustomCmsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { pages } = useStudio();
  const page = pages.find((p) => p.slug === slug && p.visible);

  if (!page) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#4A1F33]">Page Not Found</h1>
        <p className="text-sm text-[#5B4A51]">
          The requested page does not exist or is currently hidden.
        </p>
        <Link
          to="/"
          className="inline-block px-5 py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm rounded-md"
        >
          Return Home
        </Link>
      </section>
    );
  }

  return (
    <>
      <PageMeta title={page.title} description={page.title} />
      <article className="max-w-3xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-6">
        <h1 className="font-display text-3xl sm:text-4xl text-[#4A1F33]">
          {page.title}
        </h1>
        <div className="space-y-4 text-sm sm:text-base text-[#22181C]/90 leading-relaxed whitespace-pre-line">
          {page.content}
        </div>
      </article>
    </>
  );
}
