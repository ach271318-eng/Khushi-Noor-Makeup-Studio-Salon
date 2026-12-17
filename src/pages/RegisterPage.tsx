import React, { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';
import { TurnstileWidget, type HumanProof } from '../components/TurnstileWidget';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import { STUDIO_LIMITS } from '../types/studio';

export function RegisterPage() {
  const { refreshUserProfile, t } = useStudio();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [humanProof, setHumanProof] = useState<HumanProof>({
    turnstileToken: '',
    challengeToken: '',
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [verificationSent, setVerificationSent] = useState(false);

  const handleVerify = useCallback((proof: HumanProof) => {
    setHumanProof(proof);
  }, []);

  async function notifyOwnerRegistration(idToken: string, name: string, userPhone: string, userEmail: string) {
    try {
      await fetch('/api/notify/registration', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ fullName: name, phone: userPhone, email: userEmail }),
      });
    } catch {
      // Non-blocking: Firestore record is already saved
    }
  }

  async function handleEmailRegister(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = fullName.trim().slice(0, STUDIO_LIMITS.NAME_MAX);
    const cleanPhone = phone.trim().slice(0, STUDIO_LIMITS.PHONE_MAX);
    const cleanEmail = email.trim().slice(0, STUDIO_LIMITS.EMAIL_MAX);

    if (cleanName.length < 2) {
      setErrorMsg('Please enter your full name.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setLoading(true);
    try {
      const humanResp = await fetch('/api/security/verify-human', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(humanProof),
      });
      if (!humanResp.ok) {
        setErrorMsg('Please complete the human verification check.');
        setLoading(false);
        return;
      }

      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      await sendEmailVerification(cred.user);

      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: 'client',
        preferredLanguage: 'en',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const idToken = await cred.user.getIdToken();
      await notifyOwnerRegistration(idToken, cleanName, cleanPhone, cleanEmail);
      await refreshUserProfile();
      setVerificationSent(true);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          'Email/password sign-up needs to be enabled in Firebase Console → Authentication → Sign-in method, or use Google Sign-In below.',
        );
      } else if (msg.includes('auth/email-already-in-use')) {
        setErrorMsg('An account with this email already exists. Please sign in instead.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignUp() {
    setErrorMsg('');
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const cred = await signInWithPopup(auth, provider);
      const userRef = doc(db, 'users', cred.user.uid);
      const existing = await getDoc(userRef);

      if (!existing.exists()) {
        const displayName = (cred.user.displayName || 'Studio Client').slice(0, STUDIO_LIMITS.NAME_MAX);
        const userEmail = (cred.user.email || '').slice(0, STUDIO_LIMITS.EMAIL_MAX);
        await setDoc(userRef, {
          uid: cred.user.uid,
          fullName: displayName,
          email: userEmail,
          phone: phone.trim().slice(0, STUDIO_LIMITS.PHONE_MAX),
          role: 'client',
          preferredLanguage: 'en',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        const idToken = await cred.user.getIdToken();
        await notifyOwnerRegistration(idToken, displayName, phone.trim(), userEmail);
      }
      await refreshUserProfile();
      navigate('/account');
    } catch (err: unknown) {
      try {
        if (err instanceof Error && err.message.includes('Missing or insufficient permissions')) {
          handleFirestoreError(err, OperationType.WRITE, 'users');
        }
      } catch {
        // handled
      }
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageMeta
        title="Register"
        description="Create a client account at Khushi Noor Makeup Studio & Salon to request and track appointments."
      />

      <section className="max-w-lg mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="bg-white/85 border border-[#4A1F33]/15 rounded-lg p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs text-[#A8854E] font-semibold tracking-wide mb-1">
              Client Portal
            </p>
            <h1 className="font-display text-3xl text-[#4A1F33]">
              {t('registerHeading')}
            </h1>
            <p className="text-xs sm:text-sm text-[#5B4A51] mt-2 leading-relaxed">
              {t('bookingGateNotice')}
            </p>
          </div>

          {verificationSent ? (
            <div className="p-5 bg-[#F3E7E1] rounded-md space-y-3">
              <h2 className="font-display text-xl text-[#4A1F33]">
                Check Your Email to Verify
              </h2>
              <p className="text-sm text-[#22181C] leading-relaxed">
                We sent a verification link to <strong>{email}</strong>. Once you click the link in your inbox, visit My Account to request appointments.
              </p>
              <Link
                to="/account"
                className="inline-block px-5 py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm rounded-md btn-press"
              >
                Continue to My Account
              </Link>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleGoogleSignUp}
                disabled={loading}
                className="w-full py-2.5 px-4 border border-[#4A1F33]/30 rounded-md text-sm font-medium text-[#4A1F33] hover:bg-[#F3E7E1] disabled:opacity-50 btn-press"
              >
                Continue with Google
              </button>

              <div className="relative text-center text-xs text-[#5B4A51]">
                <span className="bg-[#FBF4F1] px-2 relative z-10">or register with email</span>
                <div className="border-t border-[#4A1F33]/12 absolute inset-x-0 top-1/2" />
              </div>

              <form onSubmit={handleEmailRegister} className="space-y-4">
                <div>
                  <label htmlFor="reg-name" className="block text-xs font-medium text-[#5B4A51] mb-1">
                    {t('nameLabel')}
                  </label>
                  <input
                    id="reg-name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={STUDIO_LIMITS.NAME_MAX}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                  />
                </div>

                <div>
                  <label htmlFor="reg-phone" className="block text-xs font-medium text-[#5B4A51] mb-1">
                    {t('phoneLabel')}
                  </label>
                  <input
                    id="reg-phone"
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

                <div>
                  <label htmlFor="reg-email" className="block text-xs font-medium text-[#5B4A51] mb-1">
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    maxLength={STUDIO_LIMITS.EMAIL_MAX}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="reg-pass" className="block text-xs font-medium text-[#5B4A51] mb-1">
                      Password (min 8 chars)
                    </label>
                    <input
                      id="reg-pass"
                      type="password"
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                    />
                  </div>
                  <div>
                    <label htmlFor="reg-confirm" className="block text-xs font-medium text-[#5B4A51] mb-1">
                      Confirm Password
                    </label>
                    <input
                      id="reg-confirm"
                      type="password"
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                    />
                  </div>
                </div>

                <TurnstileWidget onVerify={handleVerify} />

                {errorMsg && (
                  <p role="alert" className="text-xs text-red-700 font-medium">
                    {errorMsg}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md hover:bg-[#351424] disabled:opacity-50 btn-press"
                >
                  {loading ? 'Creating account...' : 'Create Account'}
                </button>
              </form>
            </>
          )}

          <p className="text-xs text-[#5B4A51] text-center">
            Already registered?{' '}
            <Link to="/login" className="text-[#4A1F33] font-semibold underline underline-offset-4">
              {t('navLogin')}
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
