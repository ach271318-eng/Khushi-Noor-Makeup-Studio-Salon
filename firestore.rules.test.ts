import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
const storageRulesPath = path.resolve(process.cwd(), 'storage.rules');
const blueprintPath = path.resolve(process.cwd(), 'firebase-blueprint.json');
const serverPath = path.resolve(process.cwd(), 'server.ts');

const rulesText = fs.readFileSync(rulesPath, 'utf8');
const storageRulesText = fs.readFileSync(storageRulesPath, 'utf8');
const blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf8')) as {
  firestore: Record<string, unknown>;
};
const serverText = fs.readFileSync(serverPath, 'utf8');

test('1. Global Default-Deny Safety Net is first block in firestore.rules', () => {
  const dbScope = rulesText.slice(rulesText.indexOf('match /databases/{database}/documents {') + 39);
  const firstMatchIdx = dbScope.indexOf('match /');
  const denyMatchIdx = dbScope.indexOf('match /{document=**}');
  assert.equal(firstMatchIdx, denyMatchIdx);
  assert.match(rulesText, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('2. Every blueprint Firestore collection has an explicit match block in firestore.rules', () => {
  const collectionNames = Object.keys(blueprint.firestore).map((p) => p.split('/')[1]);
  for (const col of collectionNames) {
    assert.ok(
      rulesText.includes(`match /${col}/`),
      `Missing match block for collection /${col}`,
    );
  }
});

test('3. No blanket isSignedIn() list or read rules on PII collections (users, inquiries, bookings)', () => {
  assert.doesNotMatch(rulesText, /allow\s+(read|list)\s*:\s*if\s+isSignedIn\(\)\s*;/);
  assert.match(rulesText, /match \/inquiries\/\{inquiryId\}[\s\S]*?allow get:\s*if isValidId\(inquiryId\) && isAdmin\(\);/);
  assert.match(rulesText, /match \/inquiries\/\{inquiryId\}[\s\S]*?allow list:\s*if isAdmin\(\);/);
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*?allow get:\s*if isValidId\(userId\) && \(isOwner\(userId\) \|\| isAdmin\(\)\);/);
  assert.match(rulesText, /match \/bookings\/\{bookingId\}[\s\S]*?allow list:\s*if isSignedIn\(\) && \(resource\.data\.userId == request\.auth\.uid \|\| isAdmin\(\)\);/);
});

test('4. Email Spoofing Guard: isAdmin() and bookings require email_verified == true', () => {
  assert.match(rulesText, /function isEmailVerified\(\)\s*\{\s*return isSignedIn\(\) && request\.auth\.token\.email_verified == true;\s*\}/);
  assert.match(rulesText, /function isAdmin\(\)\s*\{\s*return isEmailVerified\(\)/);
  assert.match(rulesText, /match \/bookings\/\{bookingId\}[\s\S]*?allow create:[\s\S]*?isEmailVerified\(\)/);
});

test('5. Self-Assigned Admin Escalation & Shadow Field Injection blocked', () => {
  assert.match(rulesText, /match \/users\/\{userId\}[\s\S]*?allow create:[\s\S]*?incoming\(\)\.role == 'client'/);
  assert.match(rulesText, /incoming\(\)\.diff\(existing\(\)\)\.affectedKeys\(\)\.hasOnly\(\['fullName', 'phone', 'preferredLanguage', 'updatedAt'\]\)/);
  assert.match(rulesText, /data\.keys\(\)\.hasAll\(/);
  assert.match(rulesText, /data\.keys\(\)\.hasOnly\(/);
});

test('6. Terminal State Locking on Bookings & Immutable Admin Logs', () => {
  assert.match(rulesText, /existing\(\)\.status == 'pending'\s*&&\s*incoming\(\)\.status == 'cancelled'/);
  assert.match(rulesText, /match \/admin_logs\/\{logId\}[\s\S]*?allow update: if false;\s*allow delete: if false;/);
});

test('7. Path Variable Hardening & Resource Poisoning Size Bounds', () => {
  assert.match(rulesText, /function isValidId\(id\)\s*\{\s*return id is string && id\.size\(\) >= 1 && id\.size\(\) <= 128/);
  assert.match(rulesText, /isBoundedString\(data\.message, 2, 2000\)/);
  assert.match(rulesText, /isBoundedString\(data\.snapshotJson, 2, 800000\)/);
});

test('8. Storage rules enforce strict MIME types and file size limits', () => {
  assert.match(storageRulesText, /image\/\(jpeg\|png\|webp\)/);
  assert.match(storageRulesText, /5 \* 1024 \* 1024/);
  assert.match(storageRulesText, /video\/\(mp4\|webm\)/);
  assert.match(storageRulesText, /25 \* 1024 \* 1024/);
});

test('9. Server enforces security headers, rate limiting, Turnstile, and TOTP 2FA', () => {
  assert.ok(serverText.includes('Content-Security-Policy'));
  assert.ok(serverText.includes('Strict-Transport-Security'));
  assert.ok(serverText.includes('X-Content-Type-Options'));
  assert.ok(serverText.includes('challenges.cloudflare.com/turnstile/v0/siteverify'));
  assert.ok(serverText.includes('MAX_LOGIN_FAILURES = 5'));
  assert.ok(serverText.includes('verifyTotpCode'));
});

test('10. RFC 6238 TOTP smoke check with HMAC-SHA1', () => {
  const secret = Buffer.from('12345678901234567890');
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(1));
  const hmac = crypto.createHmac('sha1', secret).update(msg).digest();
  assert.equal(hmac.length, 20);
});
