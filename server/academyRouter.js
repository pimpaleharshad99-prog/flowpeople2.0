import crypto from 'node:crypto';
import { getSupabaseAdmin } from './supabase.js';
import { validateAuthenticatedUser, validateSessionFromRequest, getClientIp, checkRateLimit, recordFailedAttempt } from './auth.js';
import {
  buildDriveAuthUrl,
  deleteDriveFile,
  ensureCourseAssetFolder,
  ensureStudentProjectFolder,
  exchangeCodeAndConnectDrive,
  getDriveAccessContext,
  initResumableUpload,
  streamDriveFile,
  verifyOAuthState,
} from './googleDrive.js';
import {
  createCourseOrder,
  evaluateCouponForCourse,
  getRazorpayClient,
  processRazorpayWebhook,
  verifyAndUnlockCourse,
} from './razorpay.js';
import { generateCertificatePdfBuffer, issueCertificateForSubmission } from './certificates.js';
import { sendEmailMessage } from './notifications.js';

function json(res, statusCode, data) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json');
  return res.end(JSON.stringify(data));
}

function getStreamSecret() {
  const raw =
    process.env.DRIVE_TOKEN_ENCRYPTION_KEY ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    'dev-stream-secret';
  return crypto.createHash('sha256').update(raw).digest();
}

export function signStreamToken({ userId, lessonId, ttlMs = 15 * 60 * 1000 }) {
  const payload = Buffer.from(
    JSON.stringify({ uid: userId || 'preview', lid: lessonId, exp: Date.now() + ttlMs })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', getStreamSecret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifyStreamToken(token, lessonId) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', getStreamSecret()).update(payload).digest('base64url');
  if (sig.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (parsed.lid !== lessonId || !parsed.exp || Date.now() > parsed.exp) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function readRawBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error('PAYLOAD_TOO_LARGE'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function isSafeHttpUrl(val) {
  if (!val) return false;
  try {
    const u = new URL(val);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

export async function handleAcademyRequest(req, res, pathname, url, parseJsonBody) {
  const supabase = getSupabaseAdmin();

  // -------------------------------------------------------------------
  // 1. RAZORPAY WEBHOOK (raw body, server-to-server)
  // -------------------------------------------------------------------
  if (pathname === '/api/academy/razorpay-webhook' && req.method === 'POST') {
    let rawBody = '';
    try {
      rawBody = await readRawBody(req, 512 * 1024);
    } catch {
      return json(res, 413, { error: 'Webhook payload too large.' });
    }
    const signature = req.headers['x-razorpay-signature'];
    const eventIdHeader = req.headers['x-razorpay-event-id'];
    const result = await processRazorpayWebhook({ rawBody, signature, eventIdHeader });
    return json(res, result.statusCode, result.body);
  }

  // -------------------------------------------------------------------
  // 2. PUBLIC CERTIFICATE VERIFICATION: GET /api/academy/verify/:token
  // -------------------------------------------------------------------
  if (pathname.startsWith('/api/academy/verify/') && req.method === 'GET') {
    const token = decodeURIComponent(pathname.replace('/api/academy/verify/', '').trim());
    if (!token) return json(res, 400, { error: 'Verification token required.' });
    const { data, error } = await supabase.rpc('verify_certificate_public', { p_token: token });
    if (error || !data || data.length === 0) {
      return json(res, 404, { error: 'Certificate not found.' });
    }
    return json(res, 200, { certificate: data[0] });
  }

  // -------------------------------------------------------------------
  // 3. GOOGLE DRIVE OAUTH 2.0 (Admin Only)
  // -------------------------------------------------------------------
  if (pathname === '/api/academy/drive/status' && req.method === 'GET') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });

    const { data: conn } = await supabase
      .from('academy_drive_connections')
      .select('id, connected_email, root_folder_id, courses_folder_id, projects_folder_id, certificates_folder_id, status, connected_at, updated_at')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    return json(res, 200, {
      connection: conn || { status: 'disconnected' },
      oauthConfigured: Boolean(process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET),
    });
  }

  if (pathname === '/api/academy/drive/auth-url' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });
    try {
      const authUrl = buildDriveAuthUrl(req, admin.id);
      return json(res, 200, { authUrl });
    } catch (err) {
      return json(res, 400, { error: err.message });
    }
  }

  if (pathname === '/api/academy/drive/callback' && req.method === 'GET') {
    const code = url.searchParams.get('code');
    const state = url.searchParams.get('state');
    const oauthErr = url.searchParams.get('error');
    const proto = req.headers['x-forwarded-proto'] || url.protocol.replace(':', '') || 'http';
    const host = req.headers['x-forwarded-host'] || req.headers.host || url.host;
    const frontendUrl = `${proto}://${host}`.replace(/\/+$/, '');

    if (oauthErr || !code || !state) {
      res.statusCode = 302;
      res.setHeader('Location', `${frontendUrl}/vault/admin?drive=error`);
      return res.end();
    }

    const parsedState = verifyOAuthState(state);
    if (!parsedState) {
      return json(res, 400, { error: 'Invalid or expired OAuth state.' });
    }

    try {
      await exchangeCodeAndConnectDrive(req, code, parsedState.adminId);
      res.statusCode = 302;
      res.setHeader('Location', `${frontendUrl}/vault/admin?drive=connected`);
      return res.end();
    } catch (err) {
      console.error('Drive callback error:', err.message);
      res.statusCode = 302;
      res.setHeader('Location', `${frontendUrl}/vault/admin?drive=error`);
      return res.end();
    }
  }

  if (pathname === '/api/academy/drive/disconnect' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });
    await supabase
      .from('academy_drive_connections')
      .update({ status: 'disconnected', refresh_token_encrypted: '', updated_at: new Date().toISOString() })
      .neq('status', 'disconnected');
    return json(res, 200, { ok: true });
  }

  // Initialize a resumable upload to Google Drive (Admin for courses/lessons/resources; Enrolled students for project screenshots)
  if (pathname === '/api/academy/drive/upload-init' && req.method === 'POST') {
    const user = await validateAuthenticatedUser(req);
    if (!user) return json(res, 401, { error: 'Authentication required.' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { scope, courseId, moduleId, category, fileName, mimeType, fileSize } = bodyResult.data;

    if (!fileName || !courseId) {
      return json(res, 400, { error: 'fileName and courseId are required.' });
    }

    const admin = await validateSessionFromRequest(req);
    if (scope === 'student_project') {
      const { data: enr } = await supabase
        .from('academy_enrollments')
        .select('id')
        .eq('user_id', user.id)
        .eq('course_id', courseId)
        .eq('status', 'active')
        .maybeSingle();
      if (!enr && !admin) {
        return json(res, 403, { error: 'Active enrollment required to upload project files.' });
      }
    } else if (!admin) {
      return json(res, 403, { error: 'Admin permission required.' });
    }

    try {
      const { accessToken, connection } = await getDriveAccessContext();
      const parentFolderId =
        scope === 'student_project'
          ? await ensureStudentProjectFolder(accessToken, connection, user.id, courseId)
          : await ensureCourseAssetFolder(accessToken, connection, { courseId, moduleId, category });

      const origin = req.headers.origin;
      const sessionUri = await initResumableUpload({
        accessToken,
        parentFolderId,
        fileName,
        mimeType: mimeType || 'application/octet-stream',
        fileSize: Number(fileSize || 0),
        origin,
      });

      return json(res, 200, { sessionUri, parentFolderId });
    } catch (err) {
      return json(res, 502, { error: err.message });
    }
  }

  // Explicit Drive file deletion (Admin only; never called on simple DB association removal)
  if (pathname === '/api/academy/drive/delete-file' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { driveFileId } = bodyResult.data;
    if (!driveFileId || typeof driveFileId !== 'string') {
      return json(res, 400, { error: 'driveFileId is required.' });
    }

    try {
      const { accessToken } = await getDriveAccessContext();
      await deleteDriveFile(accessToken, driveFileId);
      await supabase.from('academy_audit_logs').insert([
        {
          actor_id: admin.id,
          action: 'drive_file_deleted',
          entity_type: 'drive_file',
          entity_id: driveFileId,
        },
      ]);
      return json(res, 200, { ok: true });
    } catch (err) {
      return json(res, 502, { error: err.message });
    }
  }

  // -------------------------------------------------------------------
  // 4. PRIVATE VIDEO STREAMING & RESOURCE DOWNLOADS
  // -------------------------------------------------------------------
  if (pathname === '/api/academy/video-token' && req.method === 'POST') {
    const ip = getClientIp(req);
    const limit = checkRateLimit(`vtok:${ip}`);
    if (!limit.allowed) return json(res, 429, { error: 'Too many playback requests.' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { lessonId } = bodyResult.data;
    if (!lessonId) return json(res, 400, { error: 'lessonId required.' });

    const { data: lesson, error: lessonErr } = await supabase
      .from('academy_lessons')
      .select('id, course_id, drive_file_id, is_preview, academy_courses!inner(status)')
      .eq('id', lessonId)
      .single();

    if (lessonErr || !lesson || !lesson.drive_file_id) {
      return json(res, 404, { error: 'Lesson video not found.' });
    }

    const user = await validateAuthenticatedUser(req);
    const admin = user ? await validateSessionFromRequest(req) : null;

    if (!admin) {
      const isPublishedPreview = lesson.is_preview && lesson.academy_courses?.status === 'published';
      if (!isPublishedPreview) {
        if (!user) return json(res, 401, { error: 'Please sign in to access this lesson.' });
        const { data: enr } = await supabase
          .from('academy_enrollments')
          .select('id')
          .eq('user_id', user.id)
          .eq('course_id', lesson.course_id)
          .eq('status', 'active')
          .maybeSingle();
        if (!enr) return json(res, 403, { error: 'Active enrollment required for this lesson.' });
      }
    }

    const streamToken = signStreamToken({ userId: user?.id || 'preview', lessonId });
    return json(res, 200, { streamToken, lessonId });
  }

  if (pathname.startsWith('/api/academy/video/') && (req.method === 'GET' || req.method === 'HEAD')) {
    const lessonId = decodeURIComponent(pathname.replace('/api/academy/video/', '').trim());
    if (!lessonId) return json(res, 400, { error: 'lessonId required.' });

    const st = url.searchParams.get('st');
    const tokenClaims = st ? verifyStreamToken(st, lessonId) : null;
    const headerUser = !tokenClaims ? await validateAuthenticatedUser(req) : null;
    const effectiveUserId = tokenClaims?.uid || headerUser?.id || null;

    const { data: lesson } = await supabase
      .from('academy_lessons')
      .select('id, course_id, drive_file_id, is_preview, academy_courses!inner(status)')
      .eq('id', lessonId)
      .maybeSingle();

    if (!lesson || !lesson.drive_file_id) {
      return json(res, 404, { error: 'Lesson video unavailable.' });
    }

    const isPreviewAllowed = lesson.is_preview && lesson.academy_courses?.status === 'published';
    if (!isPreviewAllowed) {
      if (!effectiveUserId || effectiveUserId === 'preview') {
        return json(res, 401, { error: 'Unauthorized video access.' });
      }
      const admin = headerUser ? await validateSessionFromRequest(req) : null;
      if (!admin) {
        const { data: enr } = await supabase
          .from('academy_enrollments')
          .select('id')
          .eq('user_id', effectiveUserId)
          .eq('course_id', lesson.course_id)
          .eq('status', 'active')
          .maybeSingle();
        if (!enr) return json(res, 403, { error: 'Enrollment not active.' });
      }
    }

    try {
      return await streamDriveFile({ fileId: lesson.drive_file_id, req, res });
    } catch (err) {
      console.error('Video streaming error:', err.message);
      return json(res, 502, { error: 'Unable to stream video from Drive.' });
    }
  }

  if (pathname.startsWith('/api/academy/resource/') && req.method === 'GET') {
    const user = await validateAuthenticatedUser(req);
    if (!user) return json(res, 401, { error: 'Sign in required.' });

    const resourceId = decodeURIComponent(pathname.replace('/api/academy/resource/', '').trim());
    const { data: resource } = await supabase
      .from('academy_lesson_resources')
      .select('*')
      .eq('id', resourceId)
      .maybeSingle();

    if (!resource) return json(res, 404, { error: 'Resource not found.' });

    const admin = await validateSessionFromRequest(req);
    if (!admin) {
      const { data: enr } = await supabase
        .from('academy_enrollments')
        .select('id')
        .eq('user_id', user.id)
        .eq('course_id', resource.course_id)
        .eq('status', 'active')
        .maybeSingle();
      if (!enr) return json(res, 403, { error: 'Enrollment required to download resource.' });
    }

    if (resource.resource_type === 'external_link' && resource.external_url) {
      return json(res, 200, { externalUrl: resource.external_url });
    }
    if (!resource.drive_file_id) {
      return json(res, 404, { error: 'No Drive file attached to this resource.' });
    }

    try {
      return await streamDriveFile({
        fileId: resource.drive_file_id,
        req,
        res,
        forceDownloadFileName: `${resource.title || 'resource'}`,
      });
    } catch (err) {
      return json(res, 502, { error: err.message });
    }
  }

  // -------------------------------------------------------------------
  // 5. COUPONS, RAZORPAY ORDERS, VERIFICATION & ADMIN REFUNDS
  // -------------------------------------------------------------------
  if (pathname === '/api/academy/validate-coupon' && req.method === 'POST') {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`coupon:${ip}`);
    if (!rl.allowed) return json(res, 429, { error: 'Too many coupon attempts. Try again shortly.' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { courseId, couponCode } = bodyResult.data;
    if (!courseId || !couponCode) {
      return json(res, 400, { error: 'courseId and couponCode are required.' });
    }

    const { data: course } = await supabase
      .from('academy_courses')
      .select('id, price_inr, price_paise, status')
      .eq('id', courseId)
      .maybeSingle();

    if (!course || course.status !== 'published') {
      return json(res, 404, { error: 'Course not available.' });
    }

    const basePaise = Number(course.price_paise || Math.round(Number(course.price_inr) * 100));
    const evalRes = await evaluateCouponForCourse({ supabase, couponCode, courseId: course.id, basePaise });
    if (!evalRes.valid) {
      recordFailedAttempt(`coupon:${ip}`);
      return json(res, 400, { error: evalRes.error });
    }

    return json(res, 200, {
      valid: true,
      code: evalRes.code,
      discountType: evalRes.discountType,
      discountValue: evalRes.discountValue,
      basePaise: evalRes.basePaise,
      discountPaise: evalRes.discountPaise,
      finalPaise: evalRes.finalPaise,
    });
  }

  if (pathname === '/api/academy/create-razorpay-order' && req.method === 'POST') {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`order:${ip}`);
    if (!rl.allowed) return json(res, 429, { error: 'Too many order attempts. Try again shortly.' });

    const user = await validateAuthenticatedUser(req);
    if (!user) return json(res, 401, { error: 'Please sign in before purchasing a course.' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { courseId, couponCode } = bodyResult.data;
    if (!courseId || typeof courseId !== 'string') {
      return json(res, 400, { error: 'courseId is required.' });
    }

    try {
      const result = await createCourseOrder({ user, courseId, couponCode: couponCode || '' });
      if (result.statusCode >= 400) recordFailedAttempt(`order:${ip}`);
      return json(res, result.statusCode, result.body);
    } catch (err) {
      console.error('create-razorpay-order error:', err.message);
      return json(res, 500, { error: err.message || 'Payment order creation failed.' });
    }
  }

  if (pathname === '/api/academy/verify-razorpay-payment' && req.method === 'POST') {
    const user = await validateAuthenticatedUser(req);
    if (!user) return json(res, 401, { error: 'Authentication required.' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = bodyResult.data;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return json(res, 400, { error: 'Missing Razorpay payment verification parameters.' });
    }

    try {
      const result = await verifyAndUnlockCourse({
        user,
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        razorpaySignature: razorpay_signature,
      });
      return json(res, result.statusCode, result.body);
    } catch (err) {
      console.error('verify-razorpay-payment error:', err.message);
      return json(res, 500, { error: 'Payment verification error.' });
    }
  }

  if (pathname === '/api/academy/admin/refund' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Admin authorization required.' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { orderId, amountPaise, reason, revokeAccess } = bodyResult.data;
    if (!orderId || !reason) {
      return json(res, 400, { error: 'orderId and reason are required.' });
    }

    const { data: order } = await supabase
      .from('academy_orders')
      .select('*')
      .eq('id', orderId)
      .single();
    if (!order || !order.razorpay_payment_id) {
      return json(res, 404, { error: 'Paid order not found.' });
    }

    const refundAmount = amountPaise ? Number(amountPaise) : Number(order.amount_paise);
    if (!Number.isInteger(refundAmount) || refundAmount <= 0 || refundAmount > Number(order.amount_paise)) {
      return json(res, 400, { error: 'Invalid refund amount.' });
    }

    try {
      const razorpay = getRazorpayClient();
      const rpRefund = await razorpay.payments.refund(order.razorpay_payment_id, {
        amount: refundAmount,
        notes: { reason: String(reason).slice(0, 200), admin_id: admin.id },
      });

      const { data: enrollment } = await supabase
        .from('academy_enrollments')
        .select('id')
        .eq('order_id', order.id)
        .maybeSingle();

      const isFull = rpRefund.status === 'processed' && refundAmount >= Number(order.amount_paise);

      await supabase.from('academy_refunds').insert([
        {
          order_id: order.id,
          enrollment_id: enrollment?.id || null,
          razorpay_refund_id: rpRefund.id,
          razorpay_payment_id: order.razorpay_payment_id,
          amount_paise: refundAmount,
          currency: 'INR',
          status: rpRefund.status === 'processed' ? 'processed' : 'initiated',
          reason: String(reason),
          revoke_access: Boolean(revokeAccess || isFull),
          initiated_by: admin.id,
        },
      ]);

      await supabase
        .from('academy_orders')
        .update({
          status: isFull ? 'refunded' : 'refund_initiated',
          updated_at: new Date().toISOString(),
        })
        .eq('id', order.id);

      if ((revokeAccess || isFull) && enrollment?.id) {
        await supabase
          .from('academy_enrollments')
          .update({
            status: 'refunded',
            revoked_reason: String(reason),
            revoked_by: admin.id,
            revoked_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          })
          .eq('id', enrollment.id);
      }

      await supabase.from('academy_audit_logs').insert([
        {
          actor_id: admin.id,
          action: 'admin_refund_issued',
          entity_type: 'academy_order',
          entity_id: order.id,
          details: { razorpay_refund_id: rpRefund.id, amount_paise: refundAmount, revokeAccess: Boolean(revokeAccess || isFull) },
        },
      ]);

      return json(res, 200, { ok: true, refund: rpRefund });
    } catch (err) {
      return json(res, 502, { error: err.message || 'Razorpay refund request failed.' });
    }
  }

  // -------------------------------------------------------------------
  // 6. FINAL PROJECT SUBMISSIONS & ADMIN REVIEWS + CERTIFICATES
  // -------------------------------------------------------------------
  if (pathname === '/api/academy/projects/submit' && req.method === 'POST') {
    const user = await validateAuthenticatedUser(req);
    if (!user) return json(res, 401, { error: 'Authentication required.' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { courseId, projectName, liveUrl, githubUrl, description, technologies, attachments } =
      bodyResult.data;

    if (!courseId || !projectName || !isSafeHttpUrl(liveUrl) || !isSafeHttpUrl(githubUrl)) {
      return json(res, 400, {
        error: 'courseId, projectName, valid liveUrl (http/https), and valid githubUrl are required.',
      });
    }

    const { data: enrollment } = await supabase
      .from('academy_enrollments')
      .select('id, status')
      .eq('user_id', user.id)
      .eq('course_id', courseId)
      .eq('status', 'active')
      .maybeSingle();

    if (!enrollment) {
      return json(res, 403, { error: 'Active enrollment required to submit project.' });
    }

    // Enforce compulsory lesson completion server-side
    const { data: compulsoryLessons } = await supabase
      .from('academy_lessons')
      .select('id')
      .eq('course_id', courseId)
      .eq('is_compulsory', true);

    if (compulsoryLessons && compulsoryLessons.length > 0) {
      const { data: completedRows } = await supabase
        .from('academy_lesson_progress')
        .select('lesson_id')
        .eq('user_id', user.id)
        .eq('course_id', courseId)
        .eq('is_completed', true);
      const completedSet = new Set((completedRows || []).map((r) => r.lesson_id));
      const missing = compulsoryLessons.some((l) => !completedSet.has(l.id));
      if (missing) {
        return json(res, 403, { error: 'Complete all compulsory lessons before submitting your project.' });
      }
    }

    const { data: existing } = await supabase
      .from('academy_project_submissions')
      .select('id, submission_number, status')
      .eq('user_id', user.id)
      .eq('course_id', courseId)
      .maybeSingle();

    if (existing?.status === 'approved') {
      return json(res, 409, { error: 'Project is already approved.' });
    }

    const cleanTech = Array.isArray(technologies) ? technologies.slice(0, 20).map(String) : [];
    const cleanAttach = Array.isArray(attachments) ? attachments.slice(0, 10) : [];
    const now = new Date().toISOString();

    const payload = {
      user_id: user.id,
      course_id: courseId,
      enrollment_id: enrollment.id,
      project_name: String(projectName).trim().slice(0, 140),
      live_url: String(liveUrl).trim(),
      github_url: String(githubUrl).trim(),
      description: String(description || '').trim().slice(0, 4000),
      technologies: cleanTech,
      attachments: cleanAttach,
      status: 'submitted',
      submission_number: (existing?.submission_number || 0) + 1,
      submitted_at: now,
      updated_at: now,
    };

    const { data: saved, error: saveErr } = existing?.id
      ? await supabase.from('academy_project_submissions').update(payload).eq('id', existing.id).select().single()
      : await supabase.from('academy_project_submissions').insert([payload]).select().single();

    if (saveErr) return json(res, 500, { error: saveErr.message });
    return json(res, 200, { submission: saved });
  }

  if (pathname === '/api/academy/admin/review-submission' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Admin authorization required.' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { submissionId, decision, feedback } = bodyResult.data;
    if (!submissionId || !['under_review', 'changes_requested', 'approved', 'rejected'].includes(decision)) {
      return json(res, 400, { error: 'Invalid submissionId or review decision.' });
    }

    const { data: sub, error: subErr } = await supabase
      .from('academy_project_submissions')
      .select('*')
      .eq('id', submissionId)
      .single();

    if (subErr || !sub) return json(res, 404, { error: 'Submission not found.' });

    const now = new Date().toISOString();
    const { data: updatedSub, error: updErr } = await supabase
      .from('academy_project_submissions')
      .update({
        status: decision,
        latest_feedback: String(feedback || ''),
        reviewed_by: admin.id,
        reviewed_at: now,
        updated_at: now,
      })
      .eq('id', submissionId)
      .select()
      .single();

    if (updErr) return json(res, 500, { error: updErr.message });

    await supabase.from('academy_submission_reviews').insert([
      {
        submission_id: submissionId,
        reviewer_id: admin.id,
        decision,
        feedback: String(feedback || ''),
        submission_snapshot: {
          project_name: sub.project_name,
          live_url: sub.live_url,
          github_url: sub.github_url,
          submission_number: sub.submission_number,
        },
      },
    ]);

    let certificate = null;
    if (decision === 'approved') {
      try {
        const originUrl = `${url.protocol}//${url.host}`;
        certificate = await issueCertificateForSubmission({
          submissionId,
          reviewerId: admin.id,
          originUrl,
        });
      } catch (certErr) {
        console.error('Certificate issuance warning:', certErr.message);
      }
    }

    // Notify student on status update
    const { data: studentProfile } = await supabase
      .from('profiles')
      .select('email, full_name')
      .eq('id', sub.user_id)
      .maybeSingle();

    if (studentProfile?.email) {
      await sendEmailMessage({
        to: studentProfile.email,
        subject: `Project Review Update (${decision.replace('_', ' ')}): ${sub.project_name}`,
        text: `Hi ${studentProfile.full_name || 'Learner'}, your project "${sub.project_name}" status is now ${decision}. Feedback: ${feedback || 'See My Projects in Vault.'}`,
        html: `<p>Hi ${studentProfile.full_name || 'Learner'},</p><p>Your project <strong>${sub.project_name}</strong> was reviewed with status: <strong>${decision}</strong>.</p>${feedback ? `<p><strong>Feedback:</strong> ${feedback}</p>` : ''}<p><a href="https://fluxorahq.vercel.app/vault/my-projects">View in My Projects</a></p>`,
      }).catch(() => {});
    }

    return json(res, 200, { submission: updatedSub, certificate });
  }

  // Download Certificate PDF (authenticated owner or admin; streams Drive PDF or falls back to on-demand generation)
  if (pathname.startsWith('/api/academy/certificates/') && pathname.endsWith('/download') && req.method === 'GET') {
    const user = await validateAuthenticatedUser(req);
    if (!user) return json(res, 401, { error: 'Authentication required.' });

    const certId = decodeURIComponent(
      pathname.replace('/api/academy/certificates/', '').replace('/download', '').trim()
    );
    const { data: cert } = await supabase
      .from('academy_certificates')
      .select('*')
      .eq('id', certId)
      .maybeSingle();

    if (!cert) return json(res, 404, { error: 'Certificate not found.' });
    const admin = await validateSessionFromRequest(req);
    if (!admin && cert.user_id !== user.id) {
      return json(res, 403, { error: 'Forbidden' });
    }
    if (cert.status === 'revoked' && !admin) {
      return json(res, 403, { error: 'This certificate has been revoked.' });
    }

    if (cert.drive_file_id) {
      try {
        return await streamDriveFile({
          fileId: cert.drive_file_id,
          req,
          res,
          forceDownloadFileName: `${cert.certificate_number}.pdf`,
        });
      } catch {}
    }

    const baseUrl = process.env.FRONTEND_URL || `${url.protocol}//${url.host}`;
    const pdfBuffer = await generateCertificatePdfBuffer({
      certificateNumber: cert.certificate_number,
      studentName: cert.student_name,
      courseTitle: cert.course_title,
      issuedAt: cert.issued_at,
      verificationUrl: `${baseUrl.replace(/\/+$/, '')}/verify/${cert.verification_token}`,
    });

    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${cert.certificate_number}.pdf"`);
    res.setHeader('Content-Length', String(pdfBuffer.length));
    return res.end(pdfBuffer);
  }

  if (pathname === '/api/academy/admin/revoke-certificate' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Admin authorization required.' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { certificateId, reason } = bodyResult.data;
    if (!certificateId || !reason) {
      return json(res, 400, { error: 'certificateId and reason are required.' });
    }

    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('academy_certificates')
      .update({
        status: 'revoked',
        revoked_reason: String(reason),
        revoked_by: admin.id,
        revoked_at: now,
      })
      .eq('id', certificateId)
      .select()
      .single();

    if (error) return json(res, 500, { error: error.message });

    await supabase.from('academy_audit_logs').insert([
      {
        actor_id: admin.id,
        action: 'certificate_revoked',
        entity_type: 'academy_certificate',
        entity_id: certificateId,
        details: { reason: String(reason) },
      },
    ]);

    return json(res, 200, { certificate: data });
  }

  // Admin: Manual course enrollment grant (for testing/scholarships)
  if (pathname === '/api/academy/admin/enroll' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { userId, courseId } = bodyResult.data;
    if (!userId || !courseId) return json(res, 400, { error: 'userId and courseId are required.' });

    const { data, error } = await supabase
      .from('academy_enrollments')
      .upsert(
        {
          user_id: userId,
          course_id: courseId,
          status: 'active',
          revoked_reason: '',
          revoked_at: null,
          revoked_by: null,
          unlocked_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,course_id' }
      )
      .select()
      .single();

    if (error) return json(res, 500, { error: error.message });
    await supabase.from('academy_audit_logs').insert([
      {
        actor_id: admin.id,
        action: 'admin_manual_enroll',
        entity_type: 'academy_enrollment',
        entity_id: data.id,
        details: { user_id: userId, course_id: courseId },
      },
    ]);
    return json(res, 200, { enrollment: data });
  }

  // Admin: Delete a user (student or superadmin) from Auth & profiles
  if (pathname === '/api/academy/admin/delete-user' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { userId } = bodyResult.data;
    if (!userId || typeof userId !== 'string') {
      return json(res, 400, { error: 'userId is required.' });
    }
    if (userId === admin.id) {
      return json(res, 400, { error: 'You cannot delete your own active admin account.' });
    }

    const { data: targetProfile } = await supabase
      .from('profiles')
      .select('id, email, role')
      .eq('id', userId)
      .maybeSingle();

    // Remove restrictive order FKs first so auth user deletion cascades cleanly
    const { error: ordersErr } = await supabase
      .from('academy_orders')
      .delete()
      .eq('user_id', userId);
    if (ordersErr) return json(res, 500, { error: ordersErr.message });

    const { error: authErr } = await supabase.auth.admin.deleteUser(userId);
    if (authErr && !/not found/i.test(authErr.message || '')) {
      return json(res, 500, { error: authErr.message });
    }

    const { error: profErr } = await supabase.from('profiles').delete().eq('id', userId);
    if (profErr) return json(res, 500, { error: profErr.message });

    await supabase.from('academy_audit_logs').insert([
      {
        actor_id: admin.id,
        action: 'admin_delete_user',
        entity_type: 'profile',
        entity_id: userId,
        details: { email: targetProfile?.email || null, role: targetProfile?.role || null },
      },
    ]);

    return json(res, 200, { deleted: true, userId });
  }

  // Admin: Activate or deactivate an existing course enrollment
  if (pathname === '/api/academy/admin/toggle-enrollment' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { enrollmentId, status, reason } = bodyResult.data;
    if (!enrollmentId || !['active', 'revoked'].includes(status)) {
      return json(res, 400, { error: 'Valid enrollmentId and status (active | revoked) are required.' });
    }

    const nowIso = new Date().toISOString();
    const { data, error } = await supabase
      .from('academy_enrollments')
      .update({
        status,
        revoked_reason: status === 'revoked' ? String(reason || 'Deactivated by admin') : '',
        revoked_at: status === 'revoked' ? nowIso : null,
        revoked_by: status === 'revoked' ? admin.id : null,
        unlocked_at: status === 'active' ? nowIso : undefined,
        updated_at: nowIso,
      })
      .eq('id', enrollmentId)
      .select()
      .single();

    if (error || !data) return json(res, 404, { error: error?.message || 'Enrollment not found.' });
    await supabase.from('academy_audit_logs').insert([
      {
        actor_id: admin.id,
        action: status === 'active' ? 'admin_activate_enrollment' : 'admin_deactivate_enrollment',
        entity_type: 'academy_enrollment',
        entity_id: enrollmentId,
        details: { status, user_id: data.user_id, course_id: data.course_id },
      },
    ]);
    return json(res, 200, { enrollment: data });
  }

  // Admin: Permanently delete a student's course enrollment (cascades lesson progress & submissions)
  if (pathname === '/api/academy/admin/delete-enrollment' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { enrollmentId } = bodyResult.data;
    if (!enrollmentId || typeof enrollmentId !== 'string') {
      return json(res, 400, { error: 'enrollmentId is required.' });
    }

    const { data: existing } = await supabase
      .from('academy_enrollments')
      .select('id, user_id, course_id')
      .eq('id', enrollmentId)
      .maybeSingle();
    if (!existing) return json(res, 404, { error: 'Enrollment not found.' });

    const { error } = await supabase.from('academy_enrollments').delete().eq('id', enrollmentId);
    if (error) return json(res, 500, { error: error.message });

    await supabase.from('academy_audit_logs').insert([
      {
        actor_id: admin.id,
        action: 'admin_delete_enrollment',
        entity_type: 'academy_enrollment',
        entity_id: enrollmentId,
        details: { user_id: existing.user_id, course_id: existing.course_id },
      },
    ]);
    return json(res, 200, { deleted: true, enrollmentId });
  }

  // Admin: Create or update coupon code
  if (pathname === '/api/academy/admin/coupons' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { id, code, discount_type, discount_value, course_id, max_uses, expires_at, is_active } = bodyResult.data;

    // Quick toggle mode when only id + is_active is sent
    if (id && code === undefined && typeof is_active === 'boolean') {
      const { data, error } = await supabase
        .from('academy_coupons')
        .update({ is_active, updated_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single();
      if (error || !data) return json(res, 404, { error: error?.message || 'Coupon not found.' });
      return json(res, 200, { coupon: data });
    }

    const cleanCode = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleanCode.length < 3) {
      return json(res, 400, { error: 'Coupon code must be at least 3 letters/numbers (A-Z, 0-9, -, _).' });
    }
    if (!['percent', 'fixed'].includes(discount_type)) {
      return json(res, 400, { error: 'discount_type must be percent or fixed.' });
    }
    const val = Math.round(Number(discount_value));
    if (!Number.isFinite(val) || val <= 0 || (discount_type === 'percent' && val > 100)) {
      return json(res, 400, {
        error: discount_type === 'percent' ? 'Percent discount must be 1 to 100.' : 'Fixed discount must be > 0 INR.',
      });
    }
    const parsedMax = max_uses ? Math.round(Number(max_uses)) : null;
    if (parsedMax !== null && (!Number.isFinite(parsedMax) || parsedMax <= 0)) {
      return json(res, 400, { error: 'max_uses must be empty or > 0.' });
    }

    const payload = {
      code: cleanCode,
      discount_type,
      discount_value: val,
      course_id: course_id || null,
      max_uses: parsedMax,
      expires_at: expires_at ? new Date(expires_at).toISOString() : null,
      is_active: is_active !== false,
      updated_at: new Date().toISOString(),
    };

    const query = id
      ? supabase.from('academy_coupons').update(payload).eq('id', id).select().single()
      : supabase.from('academy_coupons').insert([{ ...payload, created_by: admin.id }]).select().single();

    const { data, error } = await query;
    if (error) {
      const dup = /unique|duplicate/i.test(error.message || '');
      return json(res, dup ? 409 : 500, { error: dup ? `Coupon code "${cleanCode}" already exists.` : error.message });
    }
    return json(res, 200, { coupon: data });
  }

  // Admin: Delete coupon code
  if (pathname === '/api/academy/admin/delete-coupon' && req.method === 'POST') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });

    const bodyResult = await parseJsonBody(req);
    if (!bodyResult.ok) return json(res, bodyResult.statusCode, { error: bodyResult.error });
    const { couponId } = bodyResult.data;
    if (!couponId || typeof couponId !== 'string') {
      return json(res, 400, { error: 'couponId is required.' });
    }

    const { error } = await supabase.from('academy_coupons').delete().eq('id', couponId);
    if (error) return json(res, 500, { error: error.message });
    return json(res, 200, { deleted: true, couponId });
  }

  // Admin: Students & Payments & Enrollments enriched view
  if (pathname === '/api/academy/admin/overview' && req.method === 'GET') {
    const admin = await validateSessionFromRequest(req);
    if (!admin) return json(res, 401, { error: 'Unauthorized' });

    const [coursesRes, enrollRes, ordersRes, subsRes, certsRes, refundsRes, profilesRes, couponsRes] =
      await Promise.all([
        supabase.from('academy_courses').select('*').order('created_at', { ascending: false }),
        supabase.from('academy_enrollments').select('*').order('created_at', { ascending: false }),
        supabase.from('academy_orders').select('*').order('created_at', { ascending: false }),
        supabase.from('academy_project_submissions').select('*').order('submitted_at', { ascending: false }),
        supabase.from('academy_certificates').select('*').order('issued_at', { ascending: false }),
        supabase.from('academy_refunds').select('*').order('created_at', { ascending: false }),
        supabase
          .from('profiles')
          .select('id, full_name, email, role, is_active, created_at')
          .order('created_at', { ascending: false }),
        supabase.from('academy_coupons').select('*').order('created_at', { ascending: false }),
      ]);

    return json(res, 200, {
      courses: coursesRes.data || [],
      enrollments: enrollRes.data || [],
      orders: ordersRes.data || [],
      submissions: subsRes.data || [],
      certificates: certsRes.data || [],
      refunds: refundsRes.data || [],
      students: profilesRes.data || [],
      coupons: couponsRes.data || [],
    });
  }

  return json(res, 404, { error: `Cannot ${req.method} ${pathname}` });
}
