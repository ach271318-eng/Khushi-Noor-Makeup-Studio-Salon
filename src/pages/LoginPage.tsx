import React, { useCallback, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';
import { TurnstileWidget, type HumanProof } from '../components/TurnstileWidget';
import { auth, db } from '../lib/firebase';
import { STUDIO_LIMITS } from '../types/studio';

export function LoginPage() {
  const { refreshUserProfile, t } = useStudio();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [humanProof, setHumanProof] = useState<HumanProof>({
    turnstileToken: '',
    challengeToken: '',
  });
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  const handleVerify = useCallback((proof: HumanProof) => {
    setHumanProof(proof);
  }, []);

  async function handleEmailLogin(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    const cleanEmail = email.trim();

    setLoading(true);
    try {
      const lockResp = await fetch('/api/auth/check-lockout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      });
      if (lockResp.status === 423) {
        const lockData = (await lockResp.json()) as { message?: string };
        setErrorMsg(lockData.message || 'Account temporarily locked due to repeated failed attempts.');
        setLoading(false);
        return;
      }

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

      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const idToken = await cred.user.getIdToken();
      await fetch('/api/auth/clear-failures', {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      }).catch(() => undefined);

      await refreshUserProfile();
      navigate('/account');
    } catch (err: unknown) {
      await fetch('/api/auth/record-failure', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: cleanEmail }),
      }).catch(() => undefined);

      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('auth/operation-not-allowed')) {
        setErrorMsg(
          'Email/password sign-in needs to be enabled in Firebase Console → Authentication → Sign-in method, or use Google Sign-In below.',
        );
      } else {
        setErrorMsg('Invalid email or password. Repeated failures trigger temporary lockout.');
      }
    } finally {
      setLoading(false);
    }
  }

  async function handlePasswordReset(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setInfoMsg('');
    if (!email.trim()) {
      setErrorMsg('Enter your email address to receive a password reset link.');
      return;
    }
    setLoading(true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setInfoMsg('Password reset instructions have been sent to your email.');
      setResetMode(false);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to send reset email.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setErrorMsg('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, new GoogleAuthProvider());
      const userRef = doc(db, 'users', cred.user.uid);
      const snap = await getDoc(userRef);
      if (!snap.exists()) {
        await setDoc(userRef, {
          uid: cred.user.uid,
          fullName: (cred.user.displayName || 'Studio Client').slice(0, STUDIO_LIMITS.NAME_MAX),
          email: (cred.user.email || '').slice(0, STUDIO_LIMITS.EMAIL_MAX),
          phone: '',
          role: 'client',
          preferredLanguage: 'en',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await refreshUserProfile();
      navigate('/account');
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <PageMeta
        title="Sign In"
        description="Sign in to your Khushi Noor Makeup Studio & Salon client account."
      />

      <section className="max-w-md mx-auto px-4 sm:px-6 py-14 sm:py-20">
        <div className="bg-white/85 border border-[#4A1F33]/15 rounded-lg p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs text-[#A8854E] font-semibold tracking-wide mb-1">
              Client Portal
            </p>
            <h1 className="font-display text-3xl text-[#4A1F33]">
              {resetMode ? 'Reset Password' : t('loginHeading')}
            </h1>
          </div>

          {!resetMode && (
            <>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={loading}
                className="w-full py-2.5 px-4 border border-[#4A1F33]/30 rounded-md text-sm font-medium text-[#4A1F33] hover:bg-[#F3E7E1] disabled:opacity-50 btn-press"
              >
                Sign In with Google
              </button>

              <div className="relative text-center text-xs text-[#5B4A51]">
                <span className="bg-[#FBF4F1] px-2 relative z-10">or sign in with email</span>
                <div className="border-t border-[#4A1F33]/12 absolute inset-x-0 top-1/2" />
              </div>
            </>
          )}

          <form onSubmit={resetMode ? handlePasswordReset : handleEmailLogin} className="space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-[#5B4A51] mb-1">
                Email Address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
              />
            </div>

            {!resetMode && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="login-pass" className="block text-xs font-medium text-[#5B4A51]">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setResetMode(true)}
                    className="text-xs text-[#4A1F33] underline underline-offset-2"
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  id="login-pass"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md focus:outline-none focus:border-[#4A1F33]"
                />
              </div>
            )}

            {!resetMode && <TurnstileWidget onVerify={handleVerify} />}

            {errorMsg && (
              <p role="alert" className="text-xs text-red-700 font-medium">
                {errorMsg}
              </p>
            )}
            {infoMsg && (
              <p role="status" className="text-xs text-emerald-800 font-medium">
                {infoMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md hover:bg-[#351424] disabled:opacity-50 btn-press"
            >
              {loading
                ? 'Please wait...'
                : resetMode
                  ? 'Send Reset Email'
                  : 'Sign In'}
            </button>

            {resetMode && (
              <button
                type="button"
                onClick={() => setResetMode(false)}
                className="w-full py-2 text-xs text-[#5B4A51] hover:text-[#4A1F33]"
              >
                Back to Sign In
              </button>
            )}
          </form>

          <p className="text-xs text-[#5B4A51] text-center">
            New to the studio?{' '}
            <Link to="/register" className="text-[#4A1F33] font-semibold underline underline-offset-4">
              {t('navRegister')}
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
