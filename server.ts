import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import nodemailer from 'nodemailer';
import QRCode from 'qrcode';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8')) as {
  projectId: string;
  firestoreDatabaseId?: string;
};

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

const OWNER_EMAIL = (process.env.OWNER_EMAIL || 'ach271318@gmail.com').trim().toLowerCase();
const SERVER_SIGNING_SECRET =
  process.env.ADMIN_2FA_SECRET || crypto.randomBytes(32).toString('hex');

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '512kb' }));

// Security Headers Middleware
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com https://apis.google.com https://www.gstatic.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://firebasestorage.googleapis.com https://*.googleusercontent.com",
      "media-src 'self' blob: https://firebasestorage.googleapis.com",
      "connect-src 'self' https://*.googleapis.com https://*.firebaseio.com https://firestore.googleapis.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firebasestorage.googleapis.com https://challenges.cloudflare.com wss://*.firebaseio.com",
      "frame-src 'self' https://challenges.cloudflare.com https://*.firebaseapp.com https://accounts.google.com",
      "object-src 'none'",
      "base-uri 'self'",
    ].join('; '),
  );
  next();
});

// Rate Limiting & Login Lockout Stores
interface RateEntry {
  count: number;
  resetAt: number;
}
const rateBuckets = new Map<string, RateEntry>();

function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const entry = rateBuckets.get(key);
    if (!entry || now > entry.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= maxRequests) {
      const retrySec = Math.ceil((entry.resetAt - now) / 1000);
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({
        error: `Too many requests. Please wait ${retrySec} seconds before trying again.`,
      });
    }
    entry.count += 1;
    return next();
  };
}

interface LockoutEntry {
  failures: number;
  lockedUntil: number;
}
const loginLockouts = new Map<string, LockoutEntry>();
const MAX_LOGIN_FAILURES = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000;

function getLockoutKey(req: Request, email: string): string {
  const ip = req.ip || 'unknown';
  return `${email.trim().toLowerCase()}|${ip}`;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/[<>]/g, '')
    .trim()
    .slice(0, maxLen);
}

// Base32 & RFC 6238 TOTP Helpers
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(bytes = 20): string {
  const buf = crypto.randomBytes(bytes);
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < buf.length; i += 1) {
    value = (value << 8) | buf[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function computeTotpCode(secret: string, counter: number): string {
  const key = decodeBase32(secret);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(code % 1000000).padStart(6, '0');
}

function verifyTotpCode(secret: string, token: string): boolean {
  const clean = token.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) return false;
  const currentCounter = Math.floor(Date.now() / 1000 / 30);
  for (let offset = -1; offset <= 1; offset += 1) {
    if (computeTotpCode(secret, currentCounter + offset) === clean) {
      return true;
    }
  }
  return false;
}

function signToken(payload: Record<string, unknown>, ttlMs: number): string {
  const data = Buffer.from(
    JSON.stringify({ ...payload, exp: Date.now() + ttlMs }),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', SERVER_SIGNING_SECRET)
    .update(data)
    .digest('base64url');
  return `${data}.${sig}`;
}

function verifySignedToken(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expected = crypto
    .createHmac('sha256', SERVER_SIGNING_SECRET)
    .update(data)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as Record<
      string,
      unknown
    >;
    if (typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

// Cloudflare Turnstile & Fallback Anti-CSRF Verification
async function verifyTurnstileOrChallenge(
  req: Request,
  turnstileToken: unknown,
  challengeToken: unknown,
): Promise<{ ok: boolean; mode: string }> {
  const secretKey = process.env.TURNSTILE_SECRET_KEY;
  if (secretKey) {
    if (typeof turnstileToken !== 'string' || !turnstileToken.trim()) {
      return { ok: false, mode: 'turnstile' };
    }
    const form = new URLSearchParams();
    form.append('secret', secretKey);
    form.append('response', turnstileToken.trim());
    if (req.ip) form.append('remoteip', req.ip);
    try {
      const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
        method: 'POST',
        body: form,
      });
      const result = (await resp.json()) as { success?: boolean };
      return { ok: Boolean(result.success), mode: 'turnstile' };
    } catch {
      return { ok: false, mode: 'turnstile' };
    }
  }

  // Fallback HMAC anti-CSRF challenge when Turnstile keys aren't set yet
  if (typeof challengeToken !== 'string') {
    return { ok: false, mode: 'challenge' };
  }
  const verified = verifySignedToken(challengeToken);
  return { ok: Boolean(verified && verified.kind === 'human_challenge'), mode: 'challenge' };
}

// Firebase ID Token Auth Middleware
interface AuthenticatedRequest extends Request {
  authUser?: {
    uid: string;
    email?: string;
    email_verified?: boolean;
  };
}

async function requireFirebaseAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  const idToken = authHeader.slice(7).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(idToken);
    req.authUser = {
      uid: decoded.uid,
      email: decoded.email,
      email_verified: decoded.email_verified,
    };
    return next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

async function requireAdminAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction,
) {
  await requireFirebaseAuth(req, res, () => {
    const user = req.authUser;
    if (
      !user ||
      !user.email_verified ||
      (user.email || '').toLowerCase() !== OWNER_EMAIL
    ) {
      return res.status(403).json({ error: 'Admin access denied.' });
    }
    return next();
  });
}

// Nodemailer Email Helper
async function sendOwnerAlertEmail(subject: string, htmlBody: string, textBody: string) {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = Number(process.env.SMTP_PORT || '587');
  const from = process.env.SMTP_FROM || user || `noreply@khushinoorstudio.pk`;

  if (!host || !user || !pass) {
    console.info(`[EMAIL LOG - SMTP UNCONFIGURED] To: ${OWNER_EMAIL} | Subject: ${subject}\n${textBody}`);
    return { sent: false, mode: 'logged' as const };
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from,
    to: OWNER_EMAIL,
    subject,
    text: textBody,
    html: htmlBody,
  });
  return { sent: true, mode: 'smtp' as const };
}

// ---------------- API ROUTES ----------------

app.get('/api/config/public', (_req: Request, res: Response) => {
  res.json({
    turnstileSiteKey: process.env.VITE_TURNSTILE_SITE_KEY || '',
    turnstileEnabled: Boolean(
      process.env.TURNSTILE_SECRET_KEY && process.env.VITE_TURNSTILE_SITE_KEY,
    ),
    emailConfigured: Boolean(
      process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS,
    ),
  });
});

app.get('/api/security/challenge', rateLimit('challenge', 60, 15 * 60 * 1000), (_req: Request, res: Response) => {
  const token = signToken({ kind: 'human_challenge', nonce: crypto.randomUUID() }, 30 * 60 * 1000);
  res.json({ challengeToken: token });
});

// Login Lockout Endpoints
app.post('/api/auth/check-lockout', rateLimit('auth_check', 30, 15 * 60 * 1000), (req: Request, res: Response) => {
  const email = sanitizeText(req.body?.email, 180);
  if (!email) return res.status(400).json({ error: 'Email is required.' });
  const key = getLockoutKey(req, email);
  const entry = loginLockouts.get(key);
  if (entry && entry.lockedUntil > Date.now()) {
    const minutesLeft = Math.ceil((entry.lockedUntil - Date.now()) / 60000);
    return res.status(423).json({
      locked: true,
      message: `Too many failed sign-in attempts. Please wait ${minutesLeft} minute(s) before trying again.`,
    });
  }
  return res.json({ locked: false });
});

app.post('/api/auth/record-failure', rateLimit('auth_fail', 30, 15 * 60 * 1000), (req: Request, res: Response) => {
  const email = sanitizeText(req.body?.email, 180);
  if (!email) return res.status(400).json({ error: 'Email is required.' });
  const key = getLockoutKey(req, email);
  const now = Date.now();
  const prev = loginLockouts.get(key);
  const failures = prev && prev.lockedUntil > now ? prev.failures + 1 : (prev?.failures || 0) + 1;
  const lockedUntil = failures >= MAX_LOGIN_FAILURES ? now + LOCKOUT_DURATION_MS : 0;
  loginLockouts.set(key, { failures, lockedUntil });
  return res.json({
    failures,
    locked: lockedUntil > now,
    remainingAttempts: Math.max(0, MAX_LOGIN_FAILURES - failures),
  });
});

app.post('/api/auth/clear-failures', requireFirebaseAuth, (req: AuthenticatedRequest, res: Response) => {
  const email = req.authUser?.email || '';
  if (email) {
    loginLockouts.delete(getLockoutKey(req, email));
  }
  return res.json({ cleared: true });
});

// Turnstile verification endpoint for Login & Registration
app.post('/api/security/verify-human', rateLimit('verify_human', 30, 15 * 60 * 1000), async (req: Request, res: Response) => {
  const check = await verifyTurnstileOrChallenge(
    req,
    req.body?.turnstileToken,
    req.body?.challengeToken,
  );
  if (!check.ok) {
    return res.status(400).json({ error: 'Human verification failed. Please complete the security check.' });
  }
  return res.json({ verified: true, mode: check.mode });
});

// Inquiry Email Notification
app.post('/api/notify/inquiry', rateLimit('inquiry_notify', 10, 15 * 60 * 1000), async (req: Request, res: Response) => {
  const human = await verifyTurnstileOrChallenge(
    req,
    req.body?.turnstileToken,
    req.body?.challengeToken,
  );
  if (!human.ok) {
    return res.status(400).json({ error: 'Security verification failed.' });
  }

  const name = sanitizeText(req.body?.name, 120);
  const phone = sanitizeText(req.body?.phone, 32);
  const service = sanitizeText(req.body?.service, 120);
  const preferredDate = sanitizeText(req.body?.preferredDate, 32);
  const message = sanitizeText(req.body?.message, 2000);

  if (name.length < 2 || phone.length < 7 || service.length < 2 || message.length < 2) {
    return res.status(400).json({ error: 'Invalid inquiry details.' });
  }

  try {
    const emailResult = await sendOwnerAlertEmail(
      `New Studio Inquiry: ${service} — ${name}`,
      `<div style="font-family:sans-serif;color:#22181C;max-width:560px">
        <h2 style="color:#4A1F33;">New Inquiry — Khushi Noor Makeup Studio & Salon</h2>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Phone:</strong> ${phone}</p>
        <p><strong>Service:</strong> ${service}</p>
        <p><strong>Preferred Date:</strong> ${preferredDate || 'Not specified'}</p>
        <p><strong>Message:</strong><br/>${message}</p>
      </div>`,
      `New Inquiry\nName: ${name}\nPhone: ${phone}\nService: ${service}\nPreferred Date: ${preferredDate || 'Not specified'}\nMessage: ${message}`,
    );
    return res.json({ ok: true, email: emailResult });
  } catch (err) {
    console.error('Inquiry email alert error:', err);
    return res.status(200).json({ ok: true, email: { sent: false, mode: 'error' } });
  }
});

// Registration Email Notification
app.post('/api/notify/registration', rateLimit('reg_notify', 15, 15 * 60 * 1000), requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  const fullName = sanitizeText(req.body?.fullName, 120);
  const phone = sanitizeText(req.body?.phone, 32);
  const email = sanitizeText(req.authUser?.email || req.body?.email, 180);

  try {
    const emailResult = await sendOwnerAlertEmail(
      `New Client Account Registered: ${fullName || email}`,
      `<div style="font-family:sans-serif;color:#22181C;max-width:560px">
        <h2 style="color:#4A1F33;">New Client Registration</h2>
        <p><strong>Name:</strong> ${fullName}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Phone:</strong> ${phone || 'Not provided'}</p>
        <p><strong>User ID:</strong> ${req.authUser?.uid}</p>
      </div>`,
      `New Client Registration\nName: ${fullName}\nEmail: ${email}\nPhone: ${phone || 'Not provided'}\nUID: ${req.authUser?.uid}`,
    );
    return res.json({ ok: true, email: emailResult });
  } catch (err) {
    console.error('Registration email alert error:', err);
    return res.json({ ok: true, email: { sent: false, mode: 'error' } });
  }
});

// Booking Email Notification
app.post('/api/notify/booking', rateLimit('book_notify', 15, 15 * 60 * 1000), requireFirebaseAuth, async (req: AuthenticatedRequest, res: Response) => {
  if (!req.authUser?.email_verified) {
    return res.status(403).json({ error: 'Email verification is required for bookings.' });
  }
  const clientName = sanitizeText(req.body?.clientName, 120);
  const clientPhone = sanitizeText(req.body?.clientPhone, 32);
  const serviceTitle = sanitizeText(req.body?.serviceTitle, 140);
  const preferredDate = sanitizeText(req.body?.preferredDate, 32);
  const preferredTime = sanitizeText(req.body?.preferredTime, 32);
  const notes = sanitizeText(req.body?.notes, 1500);
  const clientEmail = req.authUser.email || '';

  try {
    const emailResult = await sendOwnerAlertEmail(
      `New Appointment Booking: ${serviceTitle} — ${clientName}`,
      `<div style="font-family:sans-serif;color:#22181C;max-width:560px">
        <h2 style="color:#4A1F33;">New Booking Request</h2>
        <p><strong>Client:</strong> ${clientName} (${clientEmail})</p>
        <p><strong>Phone:</strong> ${clientPhone}</p>
        <p><strong>Service:</strong> ${serviceTitle}</p>
        <p><strong>Preferred Date:</strong> ${preferredDate}</p>
        <p><strong>Preferred Time:</strong> ${preferredTime || 'Flexible'}</p>
        <p><strong>Notes:</strong> ${notes || 'None'}</p>
      </div>`,
      `New Booking Request\nClient: ${clientName} (${clientEmail})\nPhone: ${clientPhone}\nService: ${serviceTitle}\nDate: ${preferredDate}\nTime: ${preferredTime || 'Flexible'}\nNotes: ${notes || 'None'}`,
    );
    return res.json({ ok: true, email: emailResult });
  } catch (err) {
    console.error('Booking email alert error:', err);
    return res.json({ ok: true, email: { sent: false, mode: 'error' } });
  }
});

// Admin 2FA TOTP Endpoints
app.post('/api/admin/totp/generate', requireAdminAuth, async (req: AuthenticatedRequest, res: Response) => {
  const secret = generateBase32Secret();
  const label = encodeURIComponent(`KhushiNoorStudio:${req.authUser?.email || 'admin'}`);
  const issuer = encodeURIComponent('Khushi Noor Makeup Studio');
  const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}`;
  const qrDataUrl = await QRCode.toDataURL(otpauthUrl, {
    color: { dark: '#4A1F33', light: '#FBF4F1' },
    width: 220,
    margin: 1,
  });
  return res.json({ secret, otpauthUrl, qrDataUrl });
});

app.post('/api/admin/totp/verify', rateLimit('admin_totp', 12, 15 * 60 * 1000), requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const secret = sanitizeText(req.body?.secret, 128);
  const code = sanitizeText(req.body?.code, 16);
  if (!secret || !code) {
    return res.status(400).json({ error: 'Secret and 6-digit authenticator code are required.' });
  }
  const valid = verifyTotpCode(secret, code);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid authenticator code. Please check your device time and try again.' });
  }
  const sessionToken = signToken(
    { kind: 'admin_2fa', uid: req.authUser?.uid, email: req.authUser?.email },
    4 * 60 * 60 * 1000,
  );
  return res.json({ verified: true, twoFactorToken: sessionToken });
});

app.post('/api/admin/totp/check-session', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const token = sanitizeText(req.headers['x-admin-2fa-token'] || req.body?.twoFactorToken, 512);
  const parsed = verifySignedToken(token);
  const valid = Boolean(
    parsed && parsed.kind === 'admin_2fa' && parsed.uid === req.authUser?.uid,
  );
  return res.json({ valid });
});

app.get('/api/admin/security-status', requireAdminAuth, (req: AuthenticatedRequest, res: Response) => {
  const token = sanitizeText(req.headers['x-admin-2fa-token'], 512);
  const parsed = verifySignedToken(token);
  if (!parsed || parsed.kind !== 'admin_2fa' || parsed.uid !== req.authUser?.uid) {
    return res.status(403).json({ error: '2FA verification required.' });
  }
  return res.json({
    headers: {
      csp: true,
      hsts: true,
      noSniff: true,
      referrerPolicy: true,
    },
    turnstileConfigured: Boolean(process.env.TURNSTILE_SECRET_KEY && process.env.VITE_TURNSTILE_SITE_KEY),
    smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    loginLockoutActive: true,
    rateLimitingActive: true,
    firebaseProjectId: firebaseConfig.projectId,
  });
});

// Server-Side Grounded AI Salon Concierge
app.post('/api/ai/chat', rateLimit('ai_chat', 20, 60 * 60 * 1000), async (req: Request, res: Response) => {
  if (!ai) {
    return res.status(503).json({
      error: 'The studio assistant is currently unavailable. Please message us on WhatsApp at +92 305 6890704.',
    });
  }
  const message = sanitizeText(req.body?.message, 600);
  const language = sanitizeText(req.body?.language, 32) || 'English';
  const contextObj = req.body?.salonContext;

  if (message.length < 2) {
    return res.status(400).json({ error: 'Please enter a valid question.' });
  }

  const safeContext =
    contextObj && typeof contextObj === 'object'
      ? JSON.stringify(contextObj).slice(0, 6000)
      : '{}';

  const systemInstruction = `You are the polite, concise salon concierge for "Khushi Noor Makeup Studio & Salon" in Multan, Pakistan.
STRICT RULES:
1. Answer ONLY about Khushi Noor Makeup Studio & Salon using the verified facts and Admin Panel catalog provided below.
2. NEVER invent prices, timings, discounts, policies, or services that are not explicitly listed in the provided studio data.
3. If the visitor asks for a price, slot availability, or detail not present in the provided data, or if you are unsure, politely direct them to WhatsApp booking (+92 305 6890704) or Hair Consultation (+92 301 9622064).
4. Keep responses warm, clear, and under 120 words. Reply in ${language}.
5. Never mention AI models, prompts, or internal systems.

VERIFIED STUDIO FACTS:
- Name: Khushi Noor Makeup Studio & Salon
- Address: Rasheed Abad, Naqshband Colony, Multan 60000 (Plus Code: 6F6V+76)
- Booking / WhatsApp: +92 305 6890704
- Hair Consultation: +92 301 9622064
- Instagram: instagram.com/makeup_by_khushinoor
- Core Services: Bridal makeup, party makeup, hair, spa, manicure
- Google Rating: 4.9 from 8 reviews (December 2026)

LIVE ADMIN PANEL STUDIO CONTENT:
${safeContext}`;

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: message,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: 'low' },
      store: false,
    });
    const reply =
      interaction.output_text?.trim() ||
      'Please reach us on WhatsApp at +92 305 6890704 for assistance.';
    return res.json({ reply });
  } catch (err) {
    console.error('Gemini concierge error:', err);
    return res.status(502).json({
      error: 'Unable to answer right now. Please message us on WhatsApp at +92 305 6890704.',
    });
  }
});

// Server-Side Automatic Language Translation
app.post('/api/ai/translate', rateLimit('ai_translate', 25, 60 * 60 * 1000), async (req: Request, res: Response) => {
  if (!ai) {
    return res.status(503).json({ error: 'Automatic translation is currently unavailable.' });
  }
  const targetLanguage = sanitizeText(req.body?.targetLanguage, 48);
  const strings = req.body?.strings;
  if (!targetLanguage || !strings || typeof strings !== 'object' || Array.isArray(strings)) {
    return res.status(400).json({ error: 'Target language and string dictionary are required.' });
  }

  const entries = Object.entries(strings).slice(0, 80);
  const cleanPayload: Record<string, string> = {};
  for (const [k, v] of entries) {
    if (typeof k === 'string' && typeof v === 'string') {
      cleanPayload[sanitizeText(k, 64)] = sanitizeText(v, 500);
    }
  }

  try {
    const interaction = await ai.interactions.create({
      model: 'gemini-4-hydrogen',
      input: `Translate all JSON string values into ${targetLanguage}. Keep the exact JSON keys untouched. Preserve brand name "Khushi Noor Makeup Studio & Salon", Multan addresses, and phone numbers.\n\n${JSON.stringify(cleanPayload)}`,
      system_instruction: 'Return ONLY a valid JSON object mapping the exact input keys to natural, respectful translations.',
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
      },
      store: false,
    });
    const raw = interaction.output_text?.trim() || '{}';
    const translated = JSON.parse(raw) as Record<string, string>;
    return res.json({ translations: translated });
  } catch (err) {
    console.error('Translation error:', err);
    return res.status(502).json({ error: 'Translation request failed.' });
  }
});

// Dynamic SEO Sitemap & Robots.txt
app.get('/sitemap.xml', (req: Request, res: Response) => {
  const baseUrl =
    process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  const publicRoutes = [
    '/',
    '/about',
    '/services',
    '/gallery',
    '/reviews',
    '/inquiry',
    '/register',
    '/login',
    '/contact',
    '/privacy-policy',
    '/terms',
    '/photo-consent',
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${publicRoutes
  .map(
    (route) => `  <url>
    <loc>${baseUrl.replace(/\/$/, '')}${route}</loc>
    <changefreq>weekly</changefreq>
  </url>`,
  )
  .join('\n')}
</urlset>`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(xml);
});

app.get('/robots.txt', (req: Request, res: Response) => {
  const baseUrl =
    process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(
    `User-agent: *\nAllow: /\nDisallow: /studio-portal\nDisallow: /account\nDisallow: /api/\nSitemap: ${baseUrl.replace(/\/$/, '')}/sitemap.xml\n`,
  );
});

// Vite Dev / Production Static Serving
async function startServer() {
  const PORT = 3000;
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Khushi Noor Studio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup error:', err);
  process.exit(1);
});
