import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { sendEmailVerification, signOut } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CheckCircle2, Clock, LogOut, XCircle } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { STUDIO_LIMITS, type BookingRecord, type BookingStatus } from '../types/studio';

export function AccountPage() {
  const { authReady, user, userProfile, services, refreshUserProfile, t } = useStudio();
  const [searchParams] = useSearchParams();
  const preselectedServiceId = searchParams.get('service') || '';

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(false);

  const [selectedServiceId, setSelectedServiceId] = useState(
    preselectedServiceId || services[0]?.id || 'bridal-makeup',
  );
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [verifyNotice, setVerifyNotice] = useState('');

  useEffect(() => {
    if (userProfile) {
      setClientName((prev) => prev || userProfile.fullName || '');
      setClientPhone((prev) => prev || userProfile.phone || '');
    } else if (user?.displayName) {
      setClientName((prev) => prev || user.displayName || '');
    }
  }, [userProfile, user]);

  const loadBookings = useCallback(async () => {
    if (!user) return;
    setLoadingBookings(true);
    try {
      const q = query(
        collection(db, 'bookings'),
        where('userId', '==', user.uid),
        orderBy('createdAt', 'desc'),
        limit(50),
      );
      const snap = await getDocs(q);
      setBookings(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<BookingRecord, 'id'>),
        })),
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'bookings');
      } catch {
        setErrorMsg('Unable to load your booking history right now.');
      }
    } finally {
      setLoadingBookings(false);
    }
  }, [user]);

  useEffect(() => {
    if (authReady && user) {
      void loadBookings();
    }
  }, [authReady, user, loadBookings]);

  async function handleResendVerification() {
    if (!user) return;
    setVerifyNotice('');
    try {
      await sendEmailVerification(user);
      setVerifyNotice('Verification email sent. Please check your inbox and spam folder.');
    } catch (err: unknown) {
      setVerifyNotice(err instanceof Error ? err.message : 'Unable to send email.');
    }
  }

  async function handleReloadVerification() {
    if (!user) return;
    await user.reload();
    await refreshUserProfile();
    if (auth.currentUser?.emailVerified) {
      setVerifyNotice('Email verified. Online appointment booking is now unlocked.');
    } else {
      setVerifyNotice('Email still appears unverified. Click the link in your inbox first.');
    }
  }

  async function handleCreateBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!user || !user.emailVerified) return;

    setErrorMsg('');
    setFeedback('');

    const serviceObj = services.find((s) => s.id === selectedServiceId) || services[0];
    const cleanName = clientName.trim().slice(0, STUDIO_LIMITS.NAME_MAX);
    const cleanPhone = clientPhone.trim().slice(0, STUDIO_LIMITS.PHONE_MAX);
    const cleanDate = preferredDate.trim().slice(0, 32);
    const cleanTime = preferredTime.trim().slice(0, 32);
    const cleanNotes = notes.trim().slice(0, STUDIO_LIMITS.NOTES_MAX);

    if (cleanName.length < 2 || cleanPhone.length < 7 || cleanDate.length < 4) {
      setErrorMsg('Please provide your name, valid phone number, and preferred date.');
      return;
    }

    setSubmitting(true);
    try {
      await addDoc(collection(db, 'bookings'), {
        userId: user.uid,
        clientName: cleanName,
        clientEmail: (user.email || '').slice(0, STUDIO_LIMITS.EMAIL_MAX),
        clientPhone: cleanPhone,
        serviceId: serviceObj?.id || selectedServiceId,
        serviceTitle: (serviceObj?.title || 'Studio Appointment').slice(0, STUDIO_LIMITS.TITLE_MAX),
        preferredDate: cleanDate,
        preferredTime: cleanTime,
        notes: cleanNotes,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const idToken = await user.getIdToken();
      await fetch('/api/notify/booking', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          clientName: cleanName,
          clientPhone: cleanPhone,
          serviceTitle: serviceObj?.title || 'Studio Appointment',
          preferredDate: cleanDate,
          preferredTime: cleanTime,
          notes: cleanNotes,
        }),
      }).catch(() => undefined);

      setFeedback('Appointment request submitted with Pending status. Our studio team has been notified.');
      setPreferredDate('');
      setPreferredTime('');
      setNotes('');
      await loadBookings();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'bookings');
      } catch {
        setErrorMsg('Could not submit booking request. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelPending(bookingId: string) {
    try {
      await updateDoc(doc(db, 'bookings', bookingId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      await loadBookings();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `bookings/${bookingId}`);
      } catch {
        setErrorMsg('Could not cancel this booking.');
      }
    }
  }

  function renderStatusLabel(status: BookingStatus) {
    switch (status) {
      case 'confirmed':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('statusConfirmed')}</span>
          </span>
        );
      case 'done':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4A1F33]">
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('statusDone')}</span>
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
            <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('statusCancelled')}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A8854E]">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t('statusPending')}</span>
          </span>
        );
    }
  }

  if (!authReady) {
    return (
      <section className="max-w-4xl mx-auto px-4 py-20 text-sm text-[#5B4A51]">
        Loading your account...
      </section>
    );
  }

  if (!user) {
    return (
      <>
        <PageMeta title="My Account" description="Client portal and appointment booking." />
        <section className="max-w-xl mx-auto px-4 sm:px-6 py-20 text-center space-y-5">
          <h1 className="font-display text-3xl text-[#4A1F33]">{t('navAccount')}</h1>
          <p className="text-sm sm:text-base text-[#5B4A51] leading-relaxed">
            {t('bookingGateNotice')}
          </p>
          <div className="flex justify-center gap-3">
            <Link
              to="/login"
              className="px-5 py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md btn-press"
            >
              {t('navLogin')}
            </Link>
            <Link
              to="/register"
              className="px-5 py-2.5 border border-[#4A1F33]/30 text-[#4A1F33] text-sm font-medium rounded-md btn-press"
            >
              {t('navRegister')}
            </Link>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <PageMeta title="My Account" description="Request and track your Khushi Noor Makeup Studio & Salon bookings." />

      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-12">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#4A1F33]/15 pb-6">
          <div>
            <p className="text-xs text-[#A8854E] font-semibold">Client Portal</p>
            <h1 className="font-display text-3xl text-[#4A1F33]">
              {userProfile?.fullName || user.displayName || user.email}
            </h1>
            <p className="text-xs text-[#5B4A51] mt-1">
              {user.email} · {user.emailVerified ? 'Email Verified' : 'Email Verification Pending'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut(auth)}
            className="inline-flex items-center gap-2 px-4 py-2 border border-[#4A1F33]/25 rounded-md text-xs sm:text-sm text-[#4A1F33] hover:bg-[#F3E7E1] self-start sm:self-auto btn-press"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>

        {/* Email Verification Gate for Bookings */}
        {!user.emailVerified ? (
          <div className="p-6 bg-[#F3E7E1] rounded-lg space-y-3">
            <h2 className="font-display text-xl text-[#4A1F33]">
              Verify Your Email to Request Appointments
            </h2>
            <p className="text-sm text-[#22181C] leading-relaxed">
              Your account is signed in, but online booking unlocks only after verifying your email address.
            </p>
            {verifyNotice && <p className="text-xs text-[#4A1F33] font-medium">{verifyNotice}</p>}
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={handleResendVerification}
                className="px-4 py-2 bg-[#4A1F33] text-[#FBF4F1] text-xs sm:text-sm rounded-md btn-press"
              >
                Resend Verification Email
              </button>
              <button
                type="button"
                onClick={handleReloadVerification}
                className="px-4 py-2 border border-[#4A1F33]/30 text-[#4A1F33] text-xs sm:text-sm rounded-md btn-press"
              >
                I Have Verified — Refresh
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
            {/* Booking Form (Only visible when logged in & verified) */}
            <div className="lg:col-span-5 bg-white/85 border border-[#4A1F33]/15 rounded-lg p-6 space-y-4 self-start">
              <h2 className="font-display text-2xl text-[#4A1F33]">
                {t('bookNow')}
              </h2>
              <form onSubmit={handleCreateBooking} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[#5B4A51] mb-1">
                    {t('serviceLabel')}
                  </label>
                  <select
                    value={selectedServiceId}
                    onChange={(e) => setSelectedServiceId(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md"
                  >
                    {services.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.title}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5B4A51] mb-1">
                    {t('nameLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={STUDIO_LIMITS.NAME_MAX}
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5B4A51] mb-1">
                    {t('phoneLabel')}
                  </label>
                  <input
                    type="tel"
                    required
                    minLength={7}
                    maxLength={STUDIO_LIMITS.PHONE_MAX}
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder="+92 300 0000000"
                    className="w-full px-3 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#5B4A51] mb-1">
                      {t('dateLabel')}
                    </label>
                    <input
                      type="date"
                      required
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#5B4A51] mb-1">
                      Preferred Time
                    </label>
                    <input
                      type="text"
                      maxLength={32}
                      value={preferredTime}
                      onChange={(e) => setPreferredTime(e.target.value)}
                      placeholder="e.g. 2:00 PM"
                      className="w-full px-3 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#5B4A51] mb-1">
                    Occasion / Notes
                  </label>
                  <textarea
                    rows={3}
                    maxLength={STUDIO_LIMITS.NOTES_MAX}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Event type, outfit shade, or hair consultation notes..."
                    className="w-full px-3 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md"
                  />
                </div>

                {errorMsg && <p className="text-xs text-red-700 font-medium">{errorMsg}</p>}
                {feedback && <p className="text-xs text-emerald-800 font-medium">{feedback}</p>}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-3 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md hover:bg-[#351424] disabled:opacity-50 btn-press"
                >
                  {submitting ? 'Submitting...' : t('bookNow')}
                </button>
              </form>
            </div>

            {/* Booking History */}
            <div className="lg:col-span-7 space-y-4">
              <h2 className="font-display text-2xl text-[#4A1F33]">
                {t('myBookings')}
              </h2>

              {loadingBookings ? (
                <p className="text-sm text-[#5B4A51]">Loading bookings...</p>
              ) : bookings.length === 0 ? (
                <div className="p-8 border border-[#4A1F33]/12 rounded-lg text-sm text-[#5B4A51]">
                  You have not submitted any appointment requests yet.
                </div>
              ) : (
                <div className="divide-y divide-[#4A1F33]/12 border-t border-b border-[#4A1F33]/12">
                  {bookings.map((b) => (
                    <div key={b.id} className="py-5 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-lg text-[#22181C]">
                          {b.serviceTitle}
                        </h3>
                        {renderStatusLabel(b.status)}
                      </div>
                      <p className="text-xs text-[#5B4A51] tabular-nums">
                        Date: {b.preferredDate}
                        {b.preferredTime ? ` · Time: ${b.preferredTime}` : ''}
                      </p>
                      {b.notes && (
                        <p className="text-xs text-[#22181C]/80">{b.notes}</p>
                      )}
                      {b.adminNotes && (
                        <p className="text-xs text-[#4A1F33] bg-[#F3E7E1] px-3 py-2 rounded">
                          Studio Note: {b.adminNotes}
                        </p>
                      )}
                      {b.status === 'pending' && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() => void handleCancelPending(b.id)}
                            className="text-xs text-red-700 underline underline-offset-4"
                          >
                            Cancel Request
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
