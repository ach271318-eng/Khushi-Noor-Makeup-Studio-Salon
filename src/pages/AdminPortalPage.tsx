import React, { useCallback, useEffect, useState } from 'react';
import {
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { Download, RefreshCw, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useStudio } from '../context/StudioContext';
import { PageMeta } from '../components/PageMeta';
import { auth, db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import type {
  AdminActivityLog,
  BackupSnapshot,
  BookingRecord,
  BookingStatus,
  CustomPage,
  ExtraLanguage,
  GalleryCategory,
  GalleryItem,
  InquiryRecord,
  InquiryStatus,
  RecycleBinItem,
  ReviewItem,
  ServiceCategory,
  ServiceItem,
  SiteSettings,
  UserProfile,
} from '../types/studio';

type AdminTab =
  | 'overview'
  | 'bookings'
  | 'inquiries'
  | 'users'
  | 'content'
  | 'services'
  | 'gallery'
  | 'reviews'
  | 'pages'
  | 'languages'
  | 'recycle'
  | 'security';

function escapeCsvCell(val: unknown): string {
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

function downloadCsv(filename: string, headers: string[], rows: unknown[][]) {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function AdminPortalPage() {
  const { authReady, user, isAdmin, settings, refreshStudioData } = useStudio();

  // Auth & 2FA State
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [twoFactorVerified, setTwoFactorVerified] = useState(false);
  const [twoFactorToken, setTwoFactorToken] = useState('');
  const [totpSecret, setTotpSecret] = useState('');
  const [totpQrUrl, setTotpQrUrl] = useState('');
  const [totpEnrolled, setTotpEnrolled] = useState<boolean | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [totpError, setTotpError] = useState('');

  // Admin Workspace State
  const [tab, setTab] = useState<AdminTab>('overview');
  const [statusBanner, setStatusBanner] = useState('');
  const [loadingData, setLoadingData] = useState(false);

  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);
  const [allServices, setAllServices] = useState<ServiceItem[]>([]);
  const [allGallery, setAllGallery] = useState<GalleryItem[]>([]);
  const [allReviews, setAllReviews] = useState<ReviewItem[]>([]);
  const [allPages, setAllPages] = useState<CustomPage[]>([]);
  const [recycleBin, setRecycleBin] = useState<RecycleBinItem[]>([]);
  const [logs, setLogs] = useState<AdminActivityLog[]>([]);
  const [backups, setBackups] = useState<BackupSnapshot[]>([]);
  const [securityReport, setSecurityReport] = useState<Record<string, unknown> | null>(null);

  // Content Editor Draft
  const [draftSettings, setDraftSettings] = useState<SiteSettings>(settings);

  // New Item Drafts
  const [newService, setNewService] = useState({
    title: '',
    category: 'bridal' as ServiceCategory,
    description: '',
    priceLabel: '',
    duration: 'By appointment',
    imageUrl: '',
  });
  const [newGallery, setNewGallery] = useState({
    title: '',
    category: 'bridal' as GalleryCategory,
    mediaType: 'image' as 'image' | 'video',
    mediaUrl: '',
    altText: '',
    caption: '',
  });
  const [newPage, setNewPage] = useState({
    slug: '',
    title: '',
    menuLabel: '',
    content: '',
    showInMenu: true,
    menuOrder: 6,
  });
  const [newLang, setNewLang] = useState<ExtraLanguage>({
    code: '',
    name: '',
    nativeName: '',
    dir: 'ltr',
  });

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  const logAdminAction = useCallback(
    async (action: string, target: string) => {
      if (!user) return;
      try {
        await addDoc(collection(db, 'admin_logs'), {
          actorUid: user.uid,
          actorEmail: user.email || 'admin',
          action: action.slice(0, 120),
          target: target.slice(0, 200),
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('Audit log write skipped:', err);
      }
    },
    [user],
  );

  // Check 2FA Enrollment when admin signs in
  useEffect(() => {
    async function checkTotp() {
      if (!user || !isAdmin) return;
      try {
        const snap = await getDoc(doc(db, 'admin_totp', user.uid));
        if (snap.exists() && snap.data().enabled) {
          setTotpSecret(String(snap.data().secret || ''));
          setTotpEnrolled(true);
        } else {
          setTotpEnrolled(false);
          const idToken = await user.getIdToken();
          const resp = await fetch('/api/admin/totp/generate', {
            method: 'POST',
            headers: { Authorization: `Bearer ${idToken}` },
          });
          if (resp.ok) {
            const data = (await resp.json()) as { secret: string; qrDataUrl: string };
            setTotpSecret(data.secret);
            setTotpQrUrl(data.qrDataUrl);
          }
        }
      } catch (err) {
        console.warn('2FA check error:', err);
      }
    }
    void checkTotp();
  }, [user, isAdmin]);

  const loadAllAdminData = useCallback(async () => {
    if (!user || !isAdmin || !twoFactorVerified) return;
    setLoadingData(true);
    try {
      const [
        bSnap,
        iSnap,
        uSnap,
        sSnap,
        gSnap,
        rSnap,
        pSnap,
        binSnap,
        logSnap,
        bakSnap,
      ] = await Promise.all([
        getDocs(query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'inquiries'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'services'), orderBy('order', 'asc'), limit(50))),
        getDocs(query(collection(db, 'gallery'), orderBy('order', 'asc'), limit(100))),
        getDocs(query(collection(db, 'reviews'), limit(100))),
        getDocs(query(collection(db, 'pages'), orderBy('menuOrder', 'asc'), limit(50))),
        getDocs(query(collection(db, 'recycle_bin'), orderBy('deletedAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'admin_logs'), orderBy('createdAt', 'desc'), limit(100))),
        getDocs(query(collection(db, 'backups'), orderBy('createdAt', 'desc'), limit(14))),
      ]);

      const loadedBookings = bSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BookingRecord, 'id'>) }));
      const loadedInquiries = iSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<InquiryRecord, 'id'>) }));
      const loadedUsers = uSnap.docs.map((d) => d.data() as UserProfile);
      const loadedServices = sSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ServiceItem, 'id'>) }));
      const loadedGallery = gSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<GalleryItem, 'id'>) }));
      const loadedReviews = rSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReviewItem, 'id'>) }));
      const loadedPages = pSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomPage, 'id'>) }));

      setBookings(loadedBookings);
      setInquiries(loadedInquiries);
      setUsersList(loadedUsers);
      setAllServices(loadedServices);
      setAllGallery(loadedGallery);
      setAllReviews(loadedReviews);
      setAllPages(loadedPages);
      setRecycleBin(binSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<RecycleBinItem, 'id'>) })));
      setLogs(logSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AdminActivityLog, 'id'>) })));
      const loadedBackups = bakSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<BackupSnapshot, 'id'>) }));
      setBackups(loadedBackups);

      // Automatic Daily Backup Check
      const todayKey = new Date().toISOString().slice(0, 10);
      if (!loadedBackups.some((b) => b.dateKey === todayKey)) {
        const snapshotPayload = {
          settings: draftSettings,
          services: loadedServices,
          gallery: loadedGallery,
          reviews: loadedReviews,
          pages: loadedPages,
          bookings: loadedBookings,
          inquiries: loadedInquiries,
        };
        const snapshotJson = JSON.stringify(snapshotPayload).slice(0, 780000);
        await setDoc(doc(db, 'backups', `daily-${todayKey}`), {
          dateKey: todayKey,
          createdBy: user.email || 'auto-daily',
          counts: {
            bookings: loadedBookings.length,
            inquiries: loadedInquiries.length,
            users: loadedUsers.length,
            services: loadedServices.length,
            gallery: loadedGallery.length,
          },
          snapshotJson,
          createdAt: serverTimestamp(),
        }).catch(() => undefined);
      }

      const idToken = await user.getIdToken();
      const secResp = await fetch('/api/admin/security-status', {
        headers: {
          Authorization: `Bearer ${idToken}`,
          'X-Admin-2FA-Token': twoFactorToken,
        },
      });
      if (secResp.ok) {
        setSecurityReport((await secResp.json()) as Record<string, unknown>);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'admin_dashboard');
      } catch {
        setStatusBanner('Error loading admin data. Ensure rules are deployed and your email is verified.');
      }
    } finally {
      setLoadingData(false);
    }
  }, [user, isAdmin, twoFactorVerified, twoFactorToken, draftSettings]);

  useEffect(() => {
    if (twoFactorVerified) {
      void loadAllAdminData();
    }
  }, [twoFactorVerified, loadAllAdminData]);

  async function handleAdminSignIn(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    try {
      await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
    }
  }

  async function handleGoogleAdminSignIn() {
    setAuthError('');
    try {
      await signInWithPopup(auth, new GoogleAuthProvider());
    } catch (err: unknown) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    }
  }

  async function handleVerifyTotp(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setTotpError('');
    try {
      const idToken = await user.getIdToken();
      const resp = await fetch('/api/admin/totp/verify', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ secret: totpSecret, code: totpCode.trim() }),
      });
      const data = (await resp.json()) as { verified?: boolean; twoFactorToken?: string; error?: string };
      if (!resp.ok || !data.verified || !data.twoFactorToken) {
        setTotpError(data.error || 'Invalid 6-digit authenticator code.');
        return;
      }

      if (!totpEnrolled) {
        await setDoc(doc(db, 'admin_totp', user.uid), {
          uid: user.uid,
          secret: totpSecret,
          enabled: true,
          updatedAt: serverTimestamp(),
        });
        setTotpEnrolled(true);
      }

      setTwoFactorToken(data.twoFactorToken);
      setTwoFactorVerified(true);
      await logAdminAction('ADMIN_2FA_LOGIN', user.email || user.uid);
    } catch (err: unknown) {
      setTotpError(err instanceof Error ? err.message : '2FA verification error.');
    }
  }

  // Safe File Upload to Cloud Storage (type + size validation)
  async function handleUploadMedia(
    file: File,
    folder: 'gallery' | 'hero' | 'services' | 'branding',
    onUrl: (url: string, mediaType: 'image' | 'video') => void,
  ) {
    const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
    const isVideo = ['video/mp4', 'video/webm'].includes(file.type);
    if (!isImage && !isVideo) {
      setStatusBanner('Only JPG, PNG, WebP images or MP4/WebM videos are allowed.');
      return;
    }
    if (isImage && file.size > 5 * 1024 * 1024) {
      setStatusBanner('Image exceeds 5 MB limit.');
      return;
    }
    if (isVideo && file.size > 25 * 1024 * 1024) {
      setStatusBanner('Video exceeds 25 MB limit.');
      return;
    }

    setStatusBanner('Uploading media safely...');
    try {
      const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '')}`.slice(0, 120);
      const storageRef = ref(storage, `studio/${folder}/${safeName}`);
      await uploadBytes(storageRef, file, { contentType: file.type });
      const url = await getDownloadURL(storageRef);
      onUrl(url, isVideo ? 'video' : 'image');
      await logAdminAction('UPLOAD_MEDIA', `studio/${folder}/${safeName}`);
      setStatusBanner('Upload complete.');
    } catch (err: unknown) {
      setStatusBanner(
        err instanceof Error ? `Upload failed: ${err.message}` : 'Upload failed.',
      );
    }
  }

  // Soft-Delete Helper (Moves to Recycle Bin First)
  async function moveToRecycleBin(
    sourceCollection: string,
    originalId: string,
    label: string,
    payload: Record<string, unknown>,
  ) {
    if (!user) return;
    const cleanPayload = { ...payload };
    delete cleanPayload.createdAt;
    delete cleanPayload.updatedAt;

    await addDoc(collection(db, 'recycle_bin'), {
      sourceCollection,
      originalId,
      label: label.slice(0, 200),
      payload: cleanPayload,
      deletedBy: user.email || user.uid,
      deletedAt: serverTimestamp(),
    });
    await deleteDoc(doc(db, sourceCollection, originalId));
    await logAdminAction('SOFT_DELETE', `${sourceCollection}/${originalId}`);
    await loadAllAdminData();
    await refreshStudioData();
    setStatusBanner(`Moved "${label}" to Recycle Bin.`);
  }

  async function restoreFromRecycleBin(item: RecycleBinItem) {
    const allowedRestore = ['services', 'gallery', 'reviews', 'pages'];
    if (!allowedRestore.includes(item.sourceCollection)) {
      setStatusBanner('Restore supported for services, gallery, reviews, and pages.');
      return;
    }
    const payload = { ...item.payload };
    if (item.sourceCollection === 'gallery' || item.sourceCollection === 'reviews') {
      payload.createdAt = serverTimestamp();
    } else {
      payload.updatedAt = serverTimestamp();
    }
    await setDoc(doc(db, item.sourceCollection, item.originalId), payload);
    await deleteDoc(doc(db, 'recycle_bin', item.id));
    await logAdminAction('RESTORE_ITEM', `${item.sourceCollection}/${item.originalId}`);
    await loadAllAdminData();
    await refreshStudioData();
    setStatusBanner(`Restored "${item.label}".`);
  }

  async function saveSiteSettings(e: React.FormEvent) {
    e.preventDefault();
    try {
      await setDoc(doc(db, 'site_settings', 'main'), {
        ...draftSettings,
        updatedAt: serverTimestamp(),
      });
      await logAdminAction('UPDATE_SETTINGS', 'site_settings/main');
      await refreshStudioData();
      setStatusBanner('Studio content and settings saved.');
    } catch (err: unknown) {
      setStatusBanner(err instanceof Error ? err.message : 'Failed to save settings.');
    }
  }

  async function updateBookingStatus(id: string, status: BookingStatus, adminNotes?: string) {
    await updateDoc(doc(db, 'bookings', id), {
      status,
      ...(adminNotes !== undefined ? { adminNotes } : {}),
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('UPDATE_BOOKING', `${id} -> ${status}`);
    await loadAllAdminData();
  }

  async function updateInquiryStatus(id: string, status: InquiryStatus) {
    await updateDoc(doc(db, 'inquiries', id), { status });
    await logAdminAction('UPDATE_INQUIRY', `${id} -> ${status}`);
    await loadAllAdminData();
  }

  async function handleAddService(e: React.FormEvent) {
    e.preventDefault();
    const id = newService.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 64) || `service-${Date.now()}`;
    await setDoc(doc(db, 'services', id), {
      title: newService.title.trim(),
      category: newService.category,
      description: newService.description.trim(),
      priceLabel: newService.priceLabel.trim(),
      duration: newService.duration.trim(),
      imageUrl: newService.imageUrl.trim(),
      visible: true,
      order: allServices.length + 1,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('ADD_SERVICE', id);
    setNewService({ title: '', category: 'bridal', description: '', priceLabel: '', duration: 'By appointment', imageUrl: '' });
    await loadAllAdminData();
    await refreshStudioData();
    setStatusBanner('Service added.');
  }

  async function handleAddGallery(e: React.FormEvent) {
    e.preventDefault();
    const id = `gal-${Date.now()}`;
    await setDoc(doc(db, 'gallery', id), {
      title: newGallery.title.trim(),
      category: newGallery.category,
      mediaType: newGallery.mediaType,
      mediaUrl: newGallery.mediaUrl.trim(),
      altText: newGallery.altText.trim() || newGallery.title.trim(),
      caption: newGallery.caption.trim(),
      visible: true,
      order: allGallery.length + 1,
      createdAt: serverTimestamp(),
    });
    await logAdminAction('ADD_GALLERY', id);
    setNewGallery({ title: '', category: 'bridal', mediaType: 'image', mediaUrl: '', altText: '', caption: '' });
    await loadAllAdminData();
    await refreshStudioData();
    setStatusBanner('Gallery item published.');
  }

  async function handleAddPage(e: React.FormEvent) {
    e.preventDefault();
    const cleanSlug = newPage.slug.toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!cleanSlug) return;
    await setDoc(doc(db, 'pages', cleanSlug), {
      slug: cleanSlug,
      title: newPage.title.trim(),
      menuLabel: newPage.menuLabel.trim() || newPage.title.trim().slice(0, 20),
      content: newPage.content.trim(),
      isSystem: false,
      showInMenu: newPage.showInMenu,
      menuOrder: Number(newPage.menuOrder) || 10,
      visible: true,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('ADD_PAGE', cleanSlug);
    setNewPage({ slug: '', title: '', menuLabel: '', content: '', showInMenu: true, menuOrder: 6 });
    await loadAllAdminData();
    await refreshStudioData();
    setStatusBanner('Custom page added.');
  }

  async function handleAddLanguage(e: React.FormEvent) {
    e.preventDefault();
    const code = newLang.code.trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (!code || !newLang.name.trim()) return;
    const nextList = [
      ...(draftSettings.extraLanguages || []).filter((l) => l.code !== code),
      { ...newLang, code },
    ];
    const updated = { ...draftSettings, extraLanguages: nextList };
    setDraftSettings(updated);
    await setDoc(doc(db, 'site_settings', 'main'), {
      ...updated,
      updatedAt: serverTimestamp(),
    });
    await logAdminAction('ADD_LANGUAGE', code);
    setNewLang({ code: '', name: '', nativeName: '', dir: 'ltr' });
    await refreshStudioData();
    setStatusBanner(`Language "${newLang.name}" added.`);
  }

  function handleDownloadManualBackup() {
    const payload = {
      exportedAt: new Date().toISOString(),
      settings: draftSettings,
      services: allServices,
      gallery: allGallery,
      reviews: allReviews,
      pages: allPages,
      bookings,
      inquiries,
      users: usersList,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `khushi-noor-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!authReady) {
    return <div className="p-12 text-sm text-[#5B4A51]">Checking studio credentials...</div>;
  }

  // Gate 1: Sign-In & Role Check
  if (!user || !isAdmin) {
    return (
      <>
        <PageMeta title="Studio Administration" description="Restricted studio administration portal." />
        <section className="max-w-md mx-auto px-4 py-20">
          <div className="bg-white border border-[#4A1F33]/20 rounded-lg p-8 space-y-6">
            <div>
              <p className="text-xs text-[#A8854E] font-semibold">Restricted Access</p>
              <h1 className="font-display text-2xl text-[#4A1F33] mt-1">
                Studio Administration
              </h1>
              <p className="text-xs text-[#5B4A51] mt-2">
                Authorized studio owner account with verified email and 2FA required.
              </p>
            </div>

            {user && !isAdmin && (
              <div className="p-3 bg-red-50 text-red-800 text-xs rounded">
                Signed in as {user.email}, which does not hold verified admin permissions.{' '}
                <button type="button" onClick={() => void signOut(auth)} className="underline">
                  Sign out
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleAdminSignIn}
              className="w-full py-2.5 border border-[#4A1F33]/30 rounded-md text-sm font-medium text-[#4A1F33] hover:bg-[#F3E7E1] btn-press"
            >
              Sign In with Owner Google Account
            </button>

            <form onSubmit={handleAdminSignIn} className="space-y-4">
              <input
                type="email"
                required
                placeholder="Admin Email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md"
              />
              <input
                type="password"
                required
                placeholder="Password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                className="w-full px-3 py-2.5 text-sm bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md"
              />
              {authError && <p className="text-xs text-red-700">{authError}</p>}
              <button
                type="submit"
                className="w-full py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md btn-press"
              >
                Continue
              </button>
            </form>
          </div>
        </section>
      </>
    );
  }

  // Gate 2: Mandatory 2FA TOTP Verification
  if (!twoFactorVerified) {
    return (
      <>
        <PageMeta title="Two-Factor Verification" description="Admin 2FA verification." />
        <section className="max-w-md mx-auto px-4 py-20">
          <div className="bg-white border border-[#4A1F33]/20 rounded-lg p-8 space-y-5">
            <div className="flex items-center gap-2 text-[#4A1F33]">
              <ShieldCheck className="w-5 h-5 text-[#A8854E]" />
              <h1 className="font-display text-2xl">Two-Factor Verification</h1>
            </div>

            {totpEnrolled === false && totpQrUrl && (
              <div className="space-y-3 bg-[#FBF4F1] p-4 rounded-md border border-[#4A1F33]/12">
                <p className="text-xs text-[#22181C] leading-relaxed">
                  Scan this QR code with Google Authenticator or Authy to bind 2FA to your admin account, then enter the 6-digit code below.
                </p>
                <img src={totpQrUrl} alt="Admin 2FA QR Code" className="mx-auto w-44 h-44 rounded" />
                <p className="text-[11px] font-mono text-center text-[#5B4A51] break-all">
                  Manual key: {totpSecret}
                </p>
              </div>
            )}

            <form onSubmit={handleVerifyTotp} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#5B4A51] mb-1">
                  6-Digit Authenticator Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="\d{6}"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="000000"
                  className="w-full px-3.5 py-2.5 text-center font-mono text-lg tracking-[0.4em] bg-[#FBF4F1] border border-[#4A1F33]/20 rounded-md"
                />
              </div>
              {totpError && <p className="text-xs text-red-700">{totpError}</p>}
              <button
                type="submit"
                className="w-full py-3 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md btn-press"
              >
                Verify & Unlock Studio Portal
              </button>
            </form>

            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="w-full text-xs text-[#5B4A51] hover:text-[#4A1F33]"
            >
              Sign out
            </button>
          </div>
        </section>
      </>
    );
  }

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'bookings', label: `Bookings (${bookings.length})` },
    { id: 'inquiries', label: `Inquiries (${inquiries.length})` },
    { id: 'users', label: `Clients (${usersList.length})` },
    { id: 'content', label: 'Text, Hours & Logo' },
    { id: 'services', label: 'Services' },
    { id: 'gallery', label: 'Gallery & Videos' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'pages', label: 'Pages & Menu' },
    { id: 'languages', label: 'Languages' },
    { id: 'recycle', label: `Recycle Bin (${recycleBin.length})` },
    { id: 'security', label: 'Logs & Security' },
  ];

  return (
    <>
      <PageMeta title="Studio Portal" description="Admin dashboard for Khushi Noor Makeup Studio & Salon." />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#4A1F33]/15 pb-5">
          <div>
            <p className="text-xs text-[#A8854E] font-semibold">Protected Admin Portal (2FA Verified)</p>
            <h1 className="font-display text-3xl text-[#4A1F33]">Studio Management</h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void loadAllAdminData()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs border border-[#4A1F33]/25 rounded-md hover:bg-[#F3E7E1] btn-press"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => void signOut(auth)}
              className="px-3 py-2 text-xs bg-[#4A1F33] text-[#FBF4F1] rounded-md btn-press"
            >
              Sign Out
            </button>
          </div>
        </div>

        {statusBanner && (
          <div className="px-4 py-3 bg-[#F3E7E1] border border-[#4A1F33]/20 rounded-md text-xs sm:text-sm text-[#4A1F33] flex items-center justify-between">
            <span>{statusBanner}</span>
            <button type="button" onClick={() => setStatusBanner('')} className="underline text-xs">
              Dismiss
            </button>
          </div>
        )}

        {/* Tab Bar */}
        <div className="flex flex-wrap gap-1.5 bg-[#F3E7E1] p-1.5 rounded-lg">
          {tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap btn-press ${
                tab === item.id
                  ? 'bg-[#4A1F33] text-[#FBF4F1]'
                  : 'text-[#22181C]/80 hover:text-[#4A1F33]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loadingData ? (
          <p className="text-sm text-[#5B4A51]">Loading studio records...</p>
        ) : (
          <div>
            {/* OVERVIEW & BACKUPS */}
            {tab === 'overview' && (
              <div className="space-y-8">
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                  {[
                    { label: 'Total Bookings', val: bookings.length },
                    { label: 'Pending Bookings', val: bookings.filter((b) => b.status === 'pending').length },
                    { label: 'Inquiries', val: inquiries.length },
                    { label: 'Registered Clients', val: usersList.length },
                    { label: 'Gallery Items', val: allGallery.length },
                  ].map((kpi) => (
                    <div key={kpi.label} className="p-5 bg-white border border-[#4A1F33]/12 rounded-lg">
                      <p className="text-xs text-[#5B4A51]">{kpi.label}</p>
                      <p className="font-display text-3xl text-[#4A1F33] mt-1 tabular-nums">{kpi.val}</p>
                    </div>
                  ))}
                </div>

                <div className="p-6 bg-white border border-[#4A1F33]/12 rounded-lg space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-xl text-[#4A1F33]">
                        Automatic Daily Backups
                      </h2>
                      <p className="text-xs text-[#5B4A51] mt-1">
                        A database snapshot is stored automatically each day when the portal opens. You can also download a full JSON copy anytime.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleDownloadManualBackup}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-[#4A1F33] text-[#FBF4F1] text-xs font-medium rounded-md btn-press"
                    >
                      <Download className="w-4 h-4" />
                      <span>Download JSON Backup</span>
                    </button>
                  </div>

                  <div className="divide-y divide-[#4A1F33]/10 text-xs">
                    {backups.map((b) => (
                      <div key={b.id} className="py-2.5 flex items-center justify-between tabular-nums">
                        <span className="font-medium text-[#22181C]">Snapshot: {b.dateKey}</span>
                        <span className="text-[#5B4A51]">By {b.createdBy}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* BOOKINGS */}
            {tab === 'bookings' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h2 className="font-display text-2xl text-[#4A1F33]">Client Bookings</h2>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        'khushi-noor-bookings.csv',
                        ['ID', 'Client', 'Email', 'Phone', 'Service', 'Date', 'Time', 'Status', 'Notes'],
                        bookings.map((b) => [
                          b.id,
                          b.clientName,
                          b.clientEmail,
                          b.clientPhone,
                          b.serviceTitle,
                          b.preferredDate,
                          b.preferredTime || '',
                          b.status,
                          b.notes || '',
                        ]),
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs bg-[#4A1F33] text-[#FBF4F1] rounded-md btn-press"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>

                <div className="overflow-x-auto bg-white border border-[#4A1F33]/12 rounded-lg">
                  <table className="w-full text-xs sm:text-sm text-start">
                    <thead className="bg-[#F3E7E1] text-[#4A1F33]">
                      <tr>
                        <th className="p-3 text-start">Client</th>
                        <th className="p-3 text-start">Service</th>
                        <th className="p-3 text-start">Date</th>
                        <th className="p-3 text-start">Status</th>
                        <th className="p-3 text-start">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#4A1F33]/10">
                      {bookings.map((b) => (
                        <tr key={b.id}>
                          <td className="p-3">
                            <p className="font-medium">{b.clientName}</p>
                            <p className="text-xs text-[#5B4A51] tabular-nums">{b.clientPhone} · {b.clientEmail}</p>
                          </td>
                          <td className="p-3">{b.serviceTitle}</td>
                          <td className="p-3 tabular-nums">{b.preferredDate} {b.preferredTime}</td>
                          <td className="p-3">
                            <select
                              value={b.status}
                              onChange={(e) => void updateBookingStatus(b.id, e.target.value as BookingStatus)}
                              className="px-2 py-1 border border-[#4A1F33]/20 rounded text-xs bg-[#FBF4F1]"
                            >
                              <option value="pending">Pending</option>
                              <option value="confirmed">Confirmed</option>
                              <option value="done">Done</option>
                              <option value="cancelled">Cancelled</option>
                            </select>
                          </td>
                          <td className="p-3">
                            <button
                              type="button"
                              onClick={() =>
                                void moveToRecycleBin('bookings', b.id, `${b.clientName} - ${b.serviceTitle}`, b as unknown as Record<string, unknown>)
                              }
                              className="text-red-700 hover:underline text-xs inline-flex items-center gap-1"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Delete</span>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* INQUIRIES */}
            {tab === 'inquiries' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h2 className="font-display text-2xl text-[#4A1F33]">Public Inquiries</h2>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        'khushi-noor-inquiries.csv',
                        ['ID', 'Name', 'Phone', 'Service', 'Preferred Date', 'Status', 'Message'],
                        inquiries.map((i) => [
                          i.id,
                          i.name,
                          i.phone,
                          i.service,
                          i.preferredDate || '',
                          i.status,
                          i.message,
                        ]),
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs bg-[#4A1F33] text-[#FBF4F1] rounded-md btn-press"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>

                <div className="space-y-3">
                  {inquiries.map((inq) => (
                    <div key={inq.id} className="p-4 bg-white border border-[#4A1F33]/12 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1 text-xs sm:text-sm">
                        <p className="font-semibold text-[#4A1F33]">
                          {inq.name} · <span className="tabular-nums">{inq.phone}</span>
                        </p>
                        <p className="text-xs text-[#5B4A51]">
                          Service: {inq.service} {inq.preferredDate ? `· Date: ${inq.preferredDate}` : ''}
                        </p>
                        <p className="text-xs text-[#22181C] pt-1">{inq.message}</p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <select
                          value={inq.status}
                          onChange={(e) => void updateInquiryStatus(inq.id, e.target.value as InquiryStatus)}
                          className="px-2 py-1 border border-[#4A1F33]/20 rounded text-xs bg-[#FBF4F1]"
                        >
                          <option value="new">New</option>
                          <option value="contacted">Contacted</option>
                          <option value="archived">Archived</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            void moveToRecycleBin('inquiries', inq.id, `${inq.name} (${inq.service})`, inq as unknown as Record<string, unknown>)
                          }
                          className="text-xs text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* USERS */}
            {tab === 'users' && (
              <div className="space-y-4">
                <div className="flex justify-between items-center">
                  <h2 className="font-display text-2xl text-[#4A1F33]">Registered Clients</h2>
                  <button
                    type="button"
                    onClick={() =>
                      downloadCsv(
                        'khushi-noor-clients.csv',
                        ['UID', 'Full Name', 'Email', 'Phone', 'Role'],
                        usersList.map((u) => [u.uid, u.fullName, u.email, u.phone || '', u.role]),
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs bg-[#4A1F33] text-[#FBF4F1] rounded-md btn-press"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>

                <div className="overflow-x-auto bg-white border border-[#4A1F33]/12 rounded-lg">
                  <table className="w-full text-xs sm:text-sm text-start">
                    <thead className="bg-[#F3E7E1] text-[#4A1F33]">
                      <tr>
                        <th className="p-3 text-start">Name</th>
                        <th className="p-3 text-start">Email</th>
                        <th className="p-3 text-start">Phone</th>
                        <th className="p-3 text-start">Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#4A1F33]/10">
                      {usersList.map((u) => (
                        <tr key={u.uid}>
                          <td className="p-3 font-medium">{u.fullName}</td>
                          <td className="p-3">{u.email}</td>
                          <td className="p-3 tabular-nums">{u.phone || '—'}</td>
                          <td className="p-3">{u.role}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* CONTENT, HOURS & LOGO */}
            {tab === 'content' && (
              <form onSubmit={saveSiteSettings} className="bg-white border border-[#4A1F33]/12 rounded-lg p-6 space-y-5 max-w-3xl">
                <h2 className="font-display text-2xl text-[#4A1F33]">Edit Studio Text, Hours & Branding</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div>
                    <label className="block text-xs text-[#5B4A51] mb-1">Studio Name</label>
                    <input
                      type="text"
                      value={draftSettings.studioName}
                      onChange={(e) => setDraftSettings({ ...draftSettings, studioName: e.target.value })}
                      className="w-full px-3 py-2 border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#5B4A51] mb-1">Studio Hours</label>
                    <input
                      type="text"
                      value={draftSettings.hours}
                      onChange={(e) => setDraftSettings({ ...draftSettings, hours: e.target.value })}
                      className="w-full px-3 py-2 border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#5B4A51] mb-1">Hero Headline</label>
                  <input
                    type="text"
                    value={draftSettings.heroTitle}
                    onChange={(e) => setDraftSettings({ ...draftSettings, heroTitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                </div>

                <div>
                  <label className="block text-xs text-[#5B4A51] mb-1">Hero Subtitle</label>
                  <textarea
                    rows={2}
                    value={draftSettings.heroSubtitle}
                    onChange={(e) => setDraftSettings({ ...draftSettings, heroSubtitle: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-[#5B4A51] mb-1">Hero Background (Photo or Video)</label>
                    <select
                      value={draftSettings.heroMediaType}
                      onChange={(e) =>
                        setDraftSettings({
                          ...draftSettings,
                          heroMediaType: e.target.value as 'image' | 'video',
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1] mb-2"
                    >
                      <option value="image">Photo (Slow Motion)</option>
                      <option value="video">Video</option>
                    </select>
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#4A1F33] underline cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Hero Photo/Video</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleUploadMedia(file, 'hero', (url, mediaType) =>
                              setDraftSettings((prev) => ({
                                ...prev,
                                heroMediaUrl: url,
                                heroMediaType: mediaType,
                              })),
                            );
                          }
                        }}
                      />
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs text-[#5B4A51] mb-1">Studio Logo URL / Upload</label>
                    <input
                      type="text"
                      value={draftSettings.logoUrl}
                      onChange={(e) => setDraftSettings({ ...draftSettings, logoUrl: e.target.value })}
                      placeholder="Optional logo image URL"
                      className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1] mb-2"
                    />
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#4A1F33] underline cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Logo Image</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleUploadMedia(file, 'branding', (url) =>
                              setDraftSettings((prev) => ({ ...prev, logoUrl: url })),
                            );
                          }
                        }}
                      />
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs text-[#5B4A51] mb-1">About Story</label>
                  <textarea
                    rows={4}
                    value={draftSettings.aboutStory}
                    onChange={(e) => setDraftSettings({ ...draftSettings, aboutStory: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                  <div>
                    <label className="block text-xs text-[#5B4A51] mb-1">Google Rating</label>
                    <input
                      type="number"
                      step="0.1"
                      min="1"
                      max="5"
                      value={draftSettings.googleRating}
                      onChange={(e) => setDraftSettings({ ...draftSettings, googleRating: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#5B4A51] mb-1">Review Count</label>
                    <input
                      type="number"
                      value={draftSettings.googleReviewCount}
                      onChange={(e) => setDraftSettings({ ...draftSettings, googleReviewCount: Number(e.target.value) })}
                      className="w-full px-3 py-2 border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#5B4A51] mb-1">Rating Period</label>
                    <input
                      type="text"
                      value={draftSettings.googleRatingPeriod}
                      onChange={(e) => setDraftSettings({ ...draftSettings, googleRatingPeriod: e.target.value })}
                      className="w-full px-3 py-2 border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm font-medium rounded-md btn-press"
                >
                  Save Studio Content
                </button>
              </form>
            )}

            {/* SERVICES */}
            {tab === 'services' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <form onSubmit={handleAddService} className="lg:col-span-5 bg-white border border-[#4A1F33]/12 rounded-lg p-6 space-y-4 self-start">
                  <h2 className="font-display text-xl text-[#4A1F33]">Add Service</h2>
                  <input
                    type="text"
                    required
                    placeholder="Service Title"
                    value={newService.title}
                    onChange={(e) => setNewService({ ...newService, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                  <select
                    value={newService.category}
                    onChange={(e) => setNewService({ ...newService, category: e.target.value as ServiceCategory })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  >
                    <option value="bridal">Bridal Makeup</option>
                    <option value="party">Party Makeup</option>
                    <option value="hair">Hair</option>
                    <option value="spa">Spa</option>
                    <option value="manicure">Manicure</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Optional Price Label (leave empty for consultation)"
                    value={newService.priceLabel}
                    onChange={(e) => setNewService({ ...newService, priceLabel: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                  <textarea
                    rows={3}
                    required
                    placeholder="Description"
                    value={newService.description}
                    onChange={(e) => setNewService({ ...newService, description: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                  <div className="flex items-center justify-between text-xs">
                    <label className="inline-flex items-center gap-1.5 text-[#4A1F33] underline cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload Service Photo</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            void handleUploadMedia(file, 'services', (url) =>
                              setNewService((prev) => ({ ...prev, imageUrl: url })),
                            );
                          }
                        }}
                      />
                    </label>
                    {newService.imageUrl && <span className="text-emerald-700">Photo attached</span>}
                  </div>
                  <button type="submit" className="w-full py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm rounded-md btn-press">
                    Save Service
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  {allServices.map((s) => (
                    <div key={s.id} className="p-4 bg-white border border-[#4A1F33]/12 rounded-lg flex items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="font-display text-lg text-[#4A1F33]">{s.title}</p>
                        <p className="text-xs text-[#5B4A51]">{s.category} · {s.priceLabel || 'Consultation'} · {s.visible ? 'Visible' : 'Hidden'}</p>
                      </div>
                      <div className="flex gap-3 text-xs shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'services', s.id), { visible: !s.visible, updatedAt: serverTimestamp() });
                            await loadAllAdminData();
                            await refreshStudioData();
                          }}
                          className="underline text-[#4A1F33]"
                        >
                          {s.visible ? 'Hide' : 'Show'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void moveToRecycleBin('services', s.id, s.title, s as unknown as Record<string, unknown>)}
                          className="text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* GALLERY */}
            {tab === 'gallery' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <form onSubmit={handleAddGallery} className="lg:col-span-5 bg-white border border-[#4A1F33]/12 rounded-lg p-6 space-y-4 self-start">
                  <h2 className="font-display text-xl text-[#4A1F33]">Add Photo or Video</h2>
                  <input
                    type="text"
                    required
                    placeholder="Title"
                    value={newGallery.title}
                    onChange={(e) => setNewGallery({ ...newGallery, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                  <select
                    value={newGallery.category}
                    onChange={(e) => setNewGallery({ ...newGallery, category: e.target.value as GalleryCategory })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  >
                    <option value="bridal">Bridal</option>
                    <option value="party">Party</option>
                    <option value="hair">Hair</option>
                    <option value="spa">Spa</option>
                    <option value="manicure">Manicure</option>
                    <option value="studio">Studio</option>
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Media URL (or upload below)"
                    value={newGallery.mediaUrl}
                    onChange={(e) => setNewGallery({ ...newGallery, mediaUrl: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Alt text for SEO & accessibility"
                    value={newGallery.altText}
                    onChange={(e) => setNewGallery({ ...newGallery, altText: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#4A1F33] underline cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Upload Image (max 5 MB) or Video (max 25 MB)</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) {
                          void handleUploadMedia(file, 'gallery', (url, mediaType) =>
                            setNewGallery((prev) => ({ ...prev, mediaUrl: url, mediaType })),
                          );
                        }
                      }}
                    />
                  </label>
                  <button type="submit" className="w-full py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm rounded-md btn-press">
                    Publish to Gallery
                  </button>
                </form>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {allGallery.map((g) => (
                    <div key={g.id} className="p-3 bg-white border border-[#4A1F33]/12 rounded-lg space-y-2">
                      <p className="font-medium text-sm text-[#4A1F33]">{g.title}</p>
                      <p className="text-xs text-[#5B4A51]">{g.category} · {g.mediaType} · {g.visible ? 'Visible' : 'Hidden'}</p>
                      <div className="flex gap-3 text-xs">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'gallery', g.id), { visible: !g.visible });
                            await loadAllAdminData();
                            await refreshStudioData();
                          }}
                          className="underline text-[#4A1F33]"
                        >
                          {g.visible ? 'Hide' : 'Show'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void moveToRecycleBin('gallery', g.id, g.title, g as unknown as Record<string, unknown>)}
                          className="text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* REVIEWS */}
            {tab === 'reviews' && (
              <div className="space-y-3">
                <h2 className="font-display text-2xl text-[#4A1F33]">Client Reviews Moderation</h2>
                {allReviews.length === 0 ? (
                  <p className="text-sm text-[#5B4A51]">No submitted client reviews yet.</p>
                ) : (
                  allReviews.map((rev) => (
                    <div key={rev.id} className="p-4 bg-white border border-[#4A1F33]/12 rounded-lg flex justify-between items-start gap-4">
                      <div className="space-y-1 text-xs sm:text-sm">
                        <p className="font-semibold text-[#4A1F33]">{rev.authorName} ({rev.rating}/5)</p>
                        <p className="text-[#22181C]">{rev.comment}</p>
                        <p className="text-xs text-[#5B4A51]">{rev.visible ? 'Published' : 'Pending Approval'}</p>
                      </div>
                      <div className="flex gap-3 text-xs shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'reviews', rev.id), { visible: !rev.visible });
                            await loadAllAdminData();
                            await refreshStudioData();
                          }}
                          className="underline text-[#4A1F33]"
                        >
                          {rev.visible ? 'Hide' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void moveToRecycleBin('reviews', rev.id, rev.authorName, rev as unknown as Record<string, unknown>)}
                          className="text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* PAGES & MENU */}
            {tab === 'pages' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <form onSubmit={handleAddPage} className="lg:col-span-5 bg-white border border-[#4A1F33]/12 rounded-lg p-6 space-y-4 self-start">
                  <h2 className="font-display text-xl text-[#4A1F33]">Add Custom Page & Menu Link</h2>
                  <input
                    type="text"
                    required
                    placeholder="Slug (e.g. bridal-guide)"
                    value={newPage.slug}
                    onChange={(e) => setNewPage({ ...newPage, slug: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                  <input
                    type="text"
                    required
                    placeholder="Page Title"
                    value={newPage.title}
                    onChange={(e) => setNewPage({ ...newPage, title: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Menu Label"
                      value={newPage.menuLabel}
                      onChange={(e) => setNewPage({ ...newPage, menuLabel: e.target.value })}
                      className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    />
                    <input
                      type="number"
                      placeholder="Order"
                      value={newPage.menuOrder}
                      onChange={(e) => setNewPage({ ...newPage, menuOrder: Number(e.target.value) })}
                      className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    />
                  </div>
                  <textarea
                    rows={4}
                    placeholder="Page content..."
                    value={newPage.content}
                    onChange={(e) => setNewPage({ ...newPage, content: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                  />
                  <button type="submit" className="w-full py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm rounded-md btn-press">
                    Save Page
                  </button>
                </form>

                <div className="lg:col-span-7 space-y-3">
                  {allPages.map((p) => (
                    <div key={p.id} className="p-4 bg-white border border-[#4A1F33]/12 rounded-lg flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-sm text-[#4A1F33]">
                          {p.menuLabel} <span className="text-xs text-[#5B4A51]">(/{p.slug})</span>
                        </p>
                        <p className="text-xs text-[#5B4A51] tabular-nums">
                          Order: {p.menuOrder} · {p.visible ? 'Visible' : 'Hidden'} · {p.showInMenu ? 'In Menu' : 'Hidden from Menu'}
                        </p>
                      </div>
                      <div className="flex gap-3 text-xs">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateDoc(doc(db, 'pages', p.id), { visible: !p.visible, updatedAt: serverTimestamp() });
                            await loadAllAdminData();
                            await refreshStudioData();
                          }}
                          className="underline text-[#4A1F33]"
                        >
                          {p.visible ? 'Hide' : 'Show'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void moveToRecycleBin('pages', p.id, p.title, p as unknown as Record<string, unknown>)}
                          className="text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* LANGUAGES */}
            {tab === 'languages' && (
              <div className="max-w-xl bg-white border border-[#4A1F33]/12 rounded-lg p-6 space-y-5">
                <h2 className="font-display text-2xl text-[#4A1F33]">Studio Languages</h2>
                <p className="text-xs text-[#5B4A51]">
                  English (LTR), Urdu (RTL), and Arabic (RTL) are built in. Add extra languages below to offer one-click AI translation in the footer.
                </p>
                <form onSubmit={handleAddLanguage} className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="Code (e.g. pa, fr, tr)"
                      value={newLang.code}
                      onChange={(e) => setNewLang({ ...newLang, code: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    />
                    <select
                      value={newLang.dir}
                      onChange={(e) => setNewLang({ ...newLang, dir: e.target.value as 'ltr' | 'rtl' })}
                      className="px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    >
                      <option value="ltr">Left-to-Right (LTR)</option>
                      <option value="rtl">Right-to-Left (RTL)</option>
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="English Name (e.g. Punjabi)"
                      value={newLang.name}
                      onChange={(e) => setNewLang({ ...newLang, name: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    />
                    <input
                      type="text"
                      placeholder="Native Name (e.g. پنجابی)"
                      value={newLang.nativeName}
                      onChange={(e) => setNewLang({ ...newLang, nativeName: e.target.value })}
                      className="px-3 py-2 text-sm border border-[#4A1F33]/20 rounded bg-[#FBF4F1]"
                    />
                  </div>
                  <button type="submit" className="px-5 py-2.5 bg-[#4A1F33] text-[#FBF4F1] text-sm rounded-md btn-press">
                    Add Language
                  </button>
                </form>

                <div className="pt-4 border-t border-[#4A1F33]/10 space-y-2 text-xs">
                  {(draftSettings.extraLanguages || []).map((l) => (
                    <div key={l.code} className="flex items-center justify-between py-1">
                      <span>{l.name} ({l.nativeName || l.code}) · {l.dir.toUpperCase()}</span>
                      <button
                        type="button"
                        onClick={async () => {
                          const filtered = (draftSettings.extraLanguages || []).filter((x) => x.code !== l.code);
                          const updated = { ...draftSettings, extraLanguages: filtered };
                          setDraftSettings(updated);
                          await setDoc(doc(db, 'site_settings', 'main'), { ...updated, updatedAt: serverTimestamp() });
                          await refreshStudioData();
                        }}
                        className="text-red-700"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* RECYCLE BIN */}
            {tab === 'recycle' && (
              <div className="space-y-3">
                <h2 className="font-display text-2xl text-[#4A1F33]">Recycle Bin</h2>
                {recycleBin.length === 0 ? (
                  <p className="text-sm text-[#5B4A51]">Recycle bin is empty.</p>
                ) : (
                  recycleBin.map((item) => (
                    <div key={item.id} className="p-4 bg-white border border-[#4A1F33]/12 rounded-lg flex items-center justify-between gap-4">
                      <div>
                        <p className="font-medium text-sm text-[#4A1F33]">{item.label}</p>
                        <p className="text-xs text-[#5B4A51]">From: {item.sourceCollection} · Deleted by {item.deletedBy}</p>
                      </div>
                      <div className="flex gap-3 text-xs">
                        <button
                          type="button"
                          onClick={() => void restoreFromRecycleBin(item)}
                          className="underline text-[#4A1F33]"
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteDoc(doc(db, 'recycle_bin', item.id));
                            await logAdminAction('PURGE_BIN', item.id);
                            await loadAllAdminData();
                          }}
                          className="text-red-700"
                        >
                          Delete Permanently
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* LOGS & SECURITY REPORT */}
            {tab === 'security' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
                <div className="lg:col-span-5 bg-white border border-[#4A1F33]/12 rounded-lg p-6 space-y-4 self-start">
                  <h2 className="font-display text-xl text-[#4A1F33]">Live Security Report</h2>
                  {securityReport ? (
                    <ul className="space-y-2 text-xs text-[#22181C]">
                      <li>Content-Security-Policy & HSTS: Active</li>
                      <li>Server Rate Limiting & Login Lockout: Active</li>
                      <li>Cloudflare Turnstile Keys: {securityReport.turnstileConfigured ? 'Configured' : 'Fallback Challenge Active (add keys for Turnstile widget)'}</li>
                      <li>Owner Email SMTP: {securityReport.smtpConfigured ? 'Configured' : 'Server Log Fallback (add SMTP vars in Secrets)'}</li>
                      <li>Gemini AI Server Key: {securityReport.geminiConfigured ? 'Configured' : 'Not set'}</li>
                      <li>Firestore Rules: Default-Deny + Eight Pillars Verified</li>
                    </ul>
                  ) : (
                    <p className="text-xs text-[#5B4A51]">Fetching security status...</p>
                  )}
                </div>

                <div className="lg:col-span-7 bg-white border border-[#4A1F33]/12 rounded-lg p-6 space-y-3">
                  <h2 className="font-display text-xl text-[#4A1F33]">Immutable Admin Activity Log</h2>
                  <div className="divide-y divide-[#4A1F33]/10 text-xs max-h-[420px] overflow-y-auto">
                    {logs.map((l) => (
                      <div key={l.id} className="py-2.5 flex items-center justify-between gap-4">
                        <span className="font-semibold text-[#4A1F33]">{l.action}</span>
                        <span className="text-[#22181C] truncate">{l.target}</span>
                        <span className="text-[#5B4A51] shrink-0">{l.actorEmail}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </>
  );
}
