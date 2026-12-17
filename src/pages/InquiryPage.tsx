import React, { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { CheckCircle2 } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';
import { TurnstileWidget, type HumanProof } from '../components/TurnstileWidget';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { STUDIO_LIMITS } from '../types/studio';

export function InquiryPage() {
  const { services, settings, t } = useStudio();
  const [searchParams] = useSearchParams();
  const initialService = searchParams.get('service') || services[0]?.title || 'Bridal Makeup';

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [service, setService] = useState(initialService);
  const [preferredDate, setPreferredDate] = useState('');
  const [message, setMessage] = useState('');
  const [humanProof, setHumanProof] = useState<HumanProof>({
    turnstileToken: '',
    challengeToken: '',
  });
  const [resetSignal, setResetSignal] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleVerify = useCallback((proof: HumanProof) => {
    setHumanProof(proof);
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setSuccess(false);

    const cleanName = name.trim().slice(0, STUDIO_LIMITS.NAME_MAX);
    const cleanPhone = phone.trim().slice(0, STUDIO_LIMITS.PHONE_MAX);
    const cleanService = service.trim().slice(0, STUDIO_LIMITS.NAME_MAX);
    const cleanDate = preferredDate.trim().slice(0, 32);
    const cleanMsg = message.trim().slice(0, STUDIO_LIMITS.MESSAGE_MAX);

    if (cleanName.length < 2 || cleanPhone.length < 7 || cleanMsg.length < 2) {
      setErrorMsg('Please enter your name, valid phone number, and message.');
      return;
    }

    setSubmitting(true);
    try {
      // 1. Verify human check + send server email alert
      const verifyResp = await fetch('/api/notify/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cleanName,
          phone: cleanPhone,
          service: cleanService,
          preferredDate: cleanDate,
          message: cleanMsg,
          turnstileToken: humanProof.turnstileToken,
          challengeToken: humanProof.challengeToken,
        }),
      });

      if (!verifyResp.ok) {
        const errData = (await verifyResp.json().catch(() => ({}))) as { error?: string };
        setErrorMsg(errData.error || 'Security check failed. Please try again.');
        setSubmitting(false);
        return;
      }

      // 2. Always persist inquiry in Firestore
      await addDoc(collection(db, 'inquiries'), {
        name: cleanName,
        phone: cleanPhone,
        service: cleanService,
        preferredDate: cleanDate,
        message: cleanMsg,
        status: 'new',
        createdAt: serverTimestamp(),
      });

      setSuccess(true);
      setName('');
      setPhone('');
      setPreferredDate('');
      setMessage('');
      setResetSignal((n) => n + 1);
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'inquiries');
      } catch {
        setErrorMsg('Unable to save your inquiry right now. Please message us on WhatsApp.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageMeta
        title="Inquiry"
        description="Send a salon or bridal makeup inquiry to Khushi Noor Makeup Studio & Salon in Multan."
      />

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-5">
            <p className="text-xs text-[#A8854E] font-semibold tracking-wide">
              Open to Everyone
            </p>
            <h1 className="font-display text-3xl sm:text-4xl text-[#4A1F33]">
              {t('inquiryHeading')}
            </h1>
            <p className="text-sm sm:text-base text-[#5B4A51] leading-relaxed">
              {t('inquirySub')}
            </p>
            <div className="pt-4 border-t border-[#4A1F33]/12 text-sm space-y-2 tabular-nums">
              <p className="text-[#5B4A51]">Direct Booking / WhatsApp</p>
              <p className="font-semibold text-[#4A1F33]">{settings.whatsappNumber}</p>
              <p className="text-[#5B4A51] pt-2">Hair Consultation</p>
              <p className="font-semibold text-[#4A1F33]">{settings.hairConsultNumber}</p>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white/80 border border-[#4A1F33]/15 rounded-lg p-6 sm:p-8">
            {success ? (
              <div className="py-10 space-y-4">
                <CheckCircle2 className="w-8 h-8 text-[#4A1F33]" aria-hidden="true" />
                <h2 className="font-display text-2xl text-[#4A1F33]">
                  Inquiry Received
                </h2>
                <p className="text-sm text-[#5B4A51] leading-relaxed">
                  Your message has been saved and forwarded to our studio team. We will reply on your phone or WhatsApp shortly.
                </p>
                <button
                  type="button"
                  onClick={() => setSuccess(false)}
                  className="px-5 py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm rounded-md btn-press"
                >
                  Send Another Inquiry
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="inq-name" className="block text-xs font-medium text-[#5B4A51] mb-1.5">
                      {t('nameLabel')}
                    </label>
                    <input
                      id="inq-name"
                      type="text"
                      required
                      minLength={2}
                      maxLength={STUDIO_LIMITS.NAME_MAX}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                    />
                  </div>
                  <div>
                    <label htmlFor="inq-phone" className="block text-xs font-medium text-[#5B4A51] mb-1.5">
                      {t('phoneLabel')}
                    </label>
                    <input
                      id="inq-phone"
                      type="tel"
                      required
                      minLength={7}
                      maxLength={STUDIO_LIMITS.PHONE_MAX}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+92 300 0000000"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="inq-service" className="block text-xs font-medium text-[#5B4A51] mb-1.5">
                      {t('serviceLabel')}
                    </label>
                    <select
                      id="inq-service"
                      value={service}
                      onChange={(e) => setService(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                    >
                      {services.map((s) => (
                        <option key={s.id} value={s.title}>
                          {s.title}
                        </option>
                      ))}
                      <option value="General Studio Inquiry">General Studio Inquiry</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="inq-date" className="block text-xs font-medium text-[#5B4A51] mb-1.5">
                      {t('dateLabel')}
                    </label>
                    <input
                      id="inq-date"
                      type="date"
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="inq-message" className="block text-xs font-medium text-[#5B4A51] mb-1.5">
                    {t('messageLabel')}
                  </label>
                  <textarea
                    id="inq-message"
                    rows={4}
                    required
                    minLength={2}
                    maxLength={STUDIO_LIMITS.MESSAGE_MAX}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Share your occasion, timing questions, or consultation notes..."
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                  />
                </div>

                <TurnstileWidget onVerify={handleVerify} resetSignal={resetSignal} />

                {errorMsg && (
                  <p role="alert" className="text-xs text-red-700 font-medium">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto px-6 py-3 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md hover:bg-[#351424] disabled:opacity-50 btn-press"
                >
                  {submitting ? 'Sending...' : t('submitInquiry')}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
