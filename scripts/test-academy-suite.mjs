import assert from 'node:assert/strict';
import fs from 'node:fs';
import { EventEmitter } from 'node:events';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  encryptToken,
  decryptToken,
  parseHttpRange,
  signOAuthState,
  verifyOAuthState,
} from '../server/googleDrive.js';
import {
  signStreamToken,
  verifyStreamToken,
} from '../server/academyRouter.js';
import {
  verifyCheckoutSignature,
  verifyWebhookSignature,
} from '../server/razorpay.js';
import { generateCertificatePdfBuffer } from '../server/certificates.js';
import { handleApiRequest } from '../server/apiRouter.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const results = [];
function pass(name, detail = '') {
  results.push({ name, ok: true, detail });
  console.log(`PASS - ${name}${detail ? ` (${detail})` : ''}`);
}

function mockRequest({ method = 'GET', url = '/', body = '', headers = {} }) {
  const req = new EventEmitter();
  req.method = method;
  req.url = url;
  req.headers = { host: 'localhost:5173', ...headers };
  req.socket = { remoteAddress: '127.0.0.1' };
  queueMicrotask(() => {
    if (body) req.emit('data', Buffer.from(body));
    req.emit('end');
  });
  return req;
}

function mockResponse() {
  const headers = {};
  const chunks = [];
  const res = {
    statusCode: 200,
    setHeader(k, v) {
      headers[k.toLowerCase()] = v;
    },
    end(chunk) {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      res.bodyText = Buffer.concat(chunks).toString('utf8');
      res.doneResolve?.();
    },
  };
  res.done = new Promise((r) => {
    res.doneResolve = r;
  });
  return res;
}

async function runTests() {
  // 1. AES-256-GCM Refresh Token Encryption
  const enc = encryptToken('1//0gFakeRefreshTokenXYZ');
  assert.notEqual(enc, '1//0gFakeRefreshTokenXYZ');
  assert.equal(decryptToken(enc), '1//0gFakeRefreshTokenXYZ');
  assert.throws(() => decryptToken(enc.slice(0, -4) + 'AAAA'));
  pass('AES-256-GCM Drive refresh token encryption & tamper detection');

  // 2. OAuth CSRF State Signing
  const state = signOAuthState('admin-uuid-123');
  const verifiedState = verifyOAuthState(state);
  assert.equal(verifiedState?.adminId, 'admin-uuid-123');
  assert.equal(verifyOAuthState(state + 'x'), null);
  pass('Google OAuth HMAC state signing & verification');

  // 3. Video Stream Token Signing
  const st = signStreamToken({ userId: 'student-1', lessonId: 'lesson-99' });
  assert.equal(verifyStreamToken(st, 'lesson-99')?.uid, 'student-1');
  assert.equal(verifyStreamToken(st, 'lesson-other'), null);
  assert.equal(verifyStreamToken(st + 'x', 'lesson-99'), null);
  pass('Private video stream token bound to lessonId & tamper-proof');

  // 4. HTTP Range Header Parsing (206 Partial Content & 416 handling)
  assert.deepEqual(parseHttpRange('bytes=0-1023', 10000), { invalid: false, start: 0, end: 1023 });
  assert.deepEqual(parseHttpRange('bytes=5000-', 10000), { invalid: false, start: 5000, end: 9999 });
  assert.deepEqual(parseHttpRange('bytes=-500', 10000), { invalid: false, start: 9500, end: 9999 });
  assert.equal(parseHttpRange('bytes=20000-21000', 10000).invalid, true);
  assert.equal(parseHttpRange('bytes=bad-range', 10000).invalid, true);
  pass('HTTP Range parser handles 206 slices & invalid 416 bounds');

  // 5. Razorpay Checkout & Webhook HMAC-SHA256 Verification
  const crypto = await import('node:crypto');
  const testSecret = 'rzp_test_secret_123';
  const orderId = 'order_test_1';
  const payId = 'pay_test_1';
  const goodSig = crypto.createHmac('sha256', testSecret).update(`${orderId}|${payId}`).digest('hex');
  assert.equal(
    verifyCheckoutSignature({
      razorpayOrderId: orderId,
      razorpayPaymentId: payId,
      signature: goodSig,
      secret: testSecret,
    }),
    true
  );
  assert.equal(
    verifyCheckoutSignature({
      razorpayOrderId: orderId,
      razorpayPaymentId: payId,
      signature: goodSig.replace(/^./, goodSig[0] === 'a' ? 'b' : 'a'),
      secret: testSecret,
    }),
    false
  );

  const whSecret = 'whsec_test_123';
  const rawWh = JSON.stringify({ event: 'payment.captured', payload: {} });
  const whSig = crypto.createHmac('sha256', whSecret).update(rawWh).digest('hex');
  assert.equal(verifyWebhookSignature(rawWh, whSig, whSecret), true);
  assert.equal(verifyWebhookSignature(rawWh + ' ', whSig, whSecret), false);
  pass('Razorpay Checkout & Webhook HMAC-SHA256 signature verification');

  // 6. Certificate PDF Generation (pdf-lib)
  const pdfBuf = await generateCertificatePdfBuffer({
    certificateNumber: 'FX-2026-000001',
    studentName: 'Test Student',
    courseTitle: 'Full-Stack AI Systems',
    issuedAt: '2026-12-13T12:00:00Z',
    verificationUrl: 'https://fluxorahq.vercel.app/verify/abc123',
  });
  assert.ok(Buffer.isBuffer(pdfBuf) && pdfBuf.length > 1000);
  assert.equal(pdfBuf.subarray(0, 5).toString('utf8'), '%PDF-');
  pass('Certificate PDF generated via pdf-lib', `${pdfBuf.length} bytes`);

  // 7. Unauthenticated Router Endpoints Protection (401 / 400 checks)
  const protectedCalls = [
    { method: 'POST', url: '/api/academy/create-razorpay-order', body: '{"courseId":"1"}', expected: 401 },
    { method: 'POST', url: '/api/academy/verify-razorpay-payment', body: '{}', expected: 401 },
    { method: 'POST', url: '/api/academy/projects/submit', body: '{}', expected: 401 },
    { method: 'GET', url: '/api/academy/admin/overview', expected: 401 },
    { method: 'GET', url: '/api/academy/drive/status', expected: 401 },
    { method: 'POST', url: '/api/academy/admin/review-submission', body: '{}', expected: 401 },
    { method: 'POST', url: '/api/academy/admin/revoke-certificate', body: '{}', expected: 401 },
    { method: 'POST', url: '/api/academy/admin/refund', body: '{}', expected: 401 },
    { method: 'POST', url: '/api/academy/admin/enroll', body: '{}', expected: 401 },
    { method: 'POST', url: '/api/academy/admin/delete-user', body: '{}', expected: 401 },
    { method: 'POST', url: '/api/academy/admin/toggle-enrollment', body: '{}', expected: 401 },
    { method: 'POST', url: '/api/academy/admin/delete-enrollment', body: '{}', expected: 401 },
    { method: 'POST', url: '/api/academy/admin/coupons', body: '{}', expected: 401 },
    { method: 'POST', url: '/api/academy/admin/delete-coupon', body: '{}', expected: 401 },
    { method: 'POST', url: '/api/academy/validate-coupon', body: '{}', expected: 400 },
    { method: 'POST', url: '/api/academy/razorpay-webhook', body: '{"event":"order.paid"}', expected: 400 },
  ];

  for (const tc of protectedCalls) {
    const req = mockRequest(tc);
    const res = mockResponse();
    await handleApiRequest(req, res);
    await res.done;
    assert.equal(res.statusCode, tc.expected, `${tc.method} ${tc.url} expected ${tc.expected}, got ${res.statusCode}`);
  }
  pass('All protected Academy API routes reject unauthenticated & invalid requests', `${protectedCalls.length} endpoints`);

  // 8. Migration SQL Policy & Privilege-Escalation Static Guard Checks
  const migSql = fs.readFileSync(
    path.resolve(__dirname, '../supabase/migrations/20261213_fluxora_academy.sql'),
    'utf8'
  );
  const requiredTables = [
    'academy_courses',
    'academy_modules',
    'academy_lessons',
    'academy_lesson_resources',
    'academy_orders',
    'academy_enrollments',
    'academy_payment_events',
    'academy_refunds',
    'academy_lesson_progress',
    'academy_project_submissions',
    'academy_submission_reviews',
    'academy_certificates',
    'academy_drive_connections',
    'academy_audit_logs',
  ];
  for (const tbl of requiredTables) {
    assert.ok(migSql.includes(`alter table public.${tbl} enable row level security`), `Missing RLS on ${tbl}`);
  }
  assert.ok(migSql.includes("guard_profile_privilege_escalation"), 'Missing privilege escalation guard');
  assert.ok(migSql.includes("'student'"), 'Missing hardened student default role in handle_new_user');
  assert.ok(migSql.includes('confirm_academy_payment_and_unlock'), 'Missing atomic payment unlock RPC');
  pass('Migration SQL enforces RLS on all 14 tables + student role hardening + atomic unlock');

  console.log(`\nSummary: ${results.length}/${results.length} passed`);
}

runTests().catch((err) => {
  console.error('TEST FAILURE:', err);
  process.exit(1);
});
