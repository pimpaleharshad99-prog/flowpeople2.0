import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { getSupabaseAdmin } from './supabase.js';
import { sendEmailMessage } from './notifications.js';

export function getRazorpayConfig() {
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
  return {
    keyId,
    keySecret,
    webhookSecret,
    configured: Boolean(keyId && keySecret),
  };
}

export function getRazorpayClient() {
  const { keyId, keySecret, configured } = getRazorpayConfig();
  if (!configured) {
    throw new Error('Razorpay credentials missing: set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on server.');
  }
  return new Razorpay({ key_id: keyId, key_secret: keySecret });
}

export function timingSafeHexCompare(a, b) {
  if (!a || !b || typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a.trim().toLowerCase(), 'utf8');
  const bufB = Buffer.from(b.trim().toLowerCase(), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Official Razorpay Checkout payment signature verification:
 * HMAC_SHA256(razorpay_order_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
 */
export function verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature, secret }) {
  const keySecret = secret || getRazorpayConfig().keySecret;
  if (!keySecret || !razorpayOrderId || !razorpayPaymentId || !signature) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
  return timingSafeHexCompare(expected, signature);
}

/**
 * Official Razorpay Webhook signature verification over exact raw request body
 */
export function verifyWebhookSignature(rawBody, signature, secret) {
  const webhookSecret = secret || getRazorpayConfig().webhookSecret;
  if (!webhookSecret || !rawBody || !signature) return false;
  const expected = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');
  return timingSafeHexCompare(expected, signature);
}

export async function evaluateCouponForCourse({ supabase, couponCode, courseId, basePaise }) {
  const normalized = String(couponCode || '').trim().toUpperCase();
  if (!normalized) {
    return { valid: false, error: 'Please enter a coupon code.' };
  }

  const { data: coupon, error } = await supabase
    .from('academy_coupons')
    .select('*')
    .eq('code', normalized)
    .maybeSingle();

  if (error || !coupon) {
    return { valid: false, error: 'Coupon code not found.' };
  }
  if (!coupon.is_active) {
    return { valid: false, error: 'This coupon code is no longer active.' };
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() <= Date.now()) {
    return { valid: false, error: 'This coupon code has expired.' };
  }
  if (coupon.max_uses !== null && Number(coupon.used_count) >= Number(coupon.max_uses)) {
    return { valid: false, error: 'This coupon code has reached its usage limit.' };
  }
  if (coupon.course_id && coupon.course_id !== courseId) {
    return { valid: false, error: 'This coupon code is not valid for this course.' };
  }

  let discountPaise = 0;
  if (coupon.discount_type === 'percent') {
    const pct = Math.max(1, Math.min(100, Number(coupon.discount_value)));
    discountPaise = Math.round((basePaise * pct) / 100);
  } else {
    discountPaise = Math.min(basePaise, Math.round(Number(coupon.discount_value) * 100));
  }

  const finalPaise = Math.max(0, basePaise - discountPaise);
  return {
    valid: true,
    coupon,
    code: coupon.code,
    discountType: coupon.discount_type,
    discountValue: Number(coupon.discount_value),
    basePaise,
    discountPaise,
    finalPaise,
  };
}

export async function createCourseOrder({ user, courseId, couponCode = '' }) {
  const supabase = getSupabaseAdmin();
  const { data: course, error: courseErr } = await supabase
    .from('academy_courses')
    .select('id, title, price_inr, price_paise, status')
    .eq('id', courseId)
    .single();

  if (courseErr || !course) {
    return { statusCode: 404, body: { error: 'Course not found.' } };
  }
  if (course.status !== 'published') {
    return { statusCode: 400, body: { error: 'Course is not available for purchase.' } };
  }

  const basePaise = Number(course.price_paise || Math.round(Number(course.price_inr) * 100));
  if (!Number.isInteger(basePaise) || basePaise <= 0) {
    return { statusCode: 400, body: { error: 'Invalid course price configured.' } };
  }

  const { data: existingEnrollment } = await supabase
    .from('academy_enrollments')
    .select('id, status')
    .eq('user_id', user.id)
    .eq('course_id', course.id)
    .maybeSingle();

  if (existingEnrollment?.status === 'active') {
    return { statusCode: 409, body: { error: 'You are already enrolled in this course.' } };
  }

  let amountPaise = basePaise;
  let appliedCouponCode = '';
  let discountPaise = 0;

  if (String(couponCode || '').trim()) {
    const evalRes = await evaluateCouponForCourse({
      supabase,
      couponCode,
      courseId: course.id,
      basePaise,
    });
    if (!evalRes.valid) {
      return { statusCode: 400, body: { error: evalRes.error } };
    }
    amountPaise = evalRes.finalPaise;
    appliedCouponCode = evalRes.code;
    discountPaise = evalRes.discountPaise;
  }

  const internalOrderRef = `FXA_${Date.now()}_${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

  // 100% coupon unlock (Razorpay does not accept zero-amount checkout orders)
  if (amountPaise === 0 && appliedCouponCode) {
    const nowIso = new Date().toISOString();
    const { data: savedOrder, error: orderErr } = await supabase
      .from('academy_orders')
      .insert([
        {
          user_id: user.id,
          course_id: course.id,
          internal_order_ref: internalOrderRef,
          amount_paise: 0,
          discount_paise: discountPaise,
          coupon_code: appliedCouponCode,
          currency: 'INR',
          status: 'paid',
          paid_at: nowIso,
          metadata: { course_title: course.title, student_email: user.email, free_coupon: true },
        },
      ])
      .select()
      .single();

    if (orderErr || !savedOrder) {
      return { statusCode: 500, body: { error: 'Could not redeem coupon right now.' } };
    }

    await supabase.from('academy_enrollments').upsert(
      {
        user_id: user.id,
        course_id: course.id,
        order_id: savedOrder.id,
        status: 'active',
        revoked_reason: '',
        revoked_at: null,
        revoked_by: null,
        unlocked_at: nowIso,
        updated_at: nowIso,
      },
      { onConflict: 'user_id,course_id' }
    );
    await supabase.rpc('increment_academy_coupon_usage', { p_code: appliedCouponCode });
    await supabase.from('academy_audit_logs').insert([
      {
        actor_id: user.id,
        action: 'coupon_free_unlock',
        entity_type: 'academy_order',
        entity_id: savedOrder.id,
        details: { coupon_code: appliedCouponCode, course_id: course.id },
      },
    ]);
    await notifyEnrollmentUnlocked(savedOrder, user.email).catch(() => {});

    return {
      statusCode: 200,
      body: {
        freeUnlock: true,
        enrolled: true,
        orderId: savedOrder.id,
        courseId: course.id,
        courseTitle: course.title,
        couponCode: appliedCouponCode,
        discountPaise,
        amount: 0,
      },
    };
  }

  const { keyId } = getRazorpayConfig();
  const razorpay = getRazorpayClient();

  const rpOrder = await razorpay.orders.create({
    amount: amountPaise,
    currency: 'INR',
    receipt: internalOrderRef,
    notes: {
      internal_order_ref: internalOrderRef,
      course_id: course.id,
      user_id: user.id,
      coupon_code: appliedCouponCode || undefined,
    },
  });

  const { data: savedOrder, error: orderErr } = await supabase
    .from('academy_orders')
    .insert([
      {
        user_id: user.id,
        course_id: course.id,
        internal_order_ref: internalOrderRef,
        razorpay_order_id: rpOrder.id,
        amount_paise: amountPaise,
        discount_paise: discountPaise,
        coupon_code: appliedCouponCode,
        currency: 'INR',
        status: 'pending',
        metadata: { course_title: course.title, student_email: user.email },
      },
    ])
    .select()
    .single();

  if (orderErr || !savedOrder) {
    console.error('Failed storing academy order:', orderErr?.message);
    return { statusCode: 500, body: { error: 'Could not initialize payment order.' } };
  }

  await supabase.from('academy_audit_logs').insert([
    {
      actor_id: user.id,
      action: 'razorpay_order_created',
      entity_type: 'academy_order',
      entity_id: savedOrder.id,
      details: {
        razorpay_order_id: rpOrder.id,
        amount_paise: amountPaise,
        discount_paise: discountPaise,
        coupon_code: appliedCouponCode || null,
        course_id: course.id,
      },
    },
  ]);

  return {
    statusCode: 201,
    body: {
      orderId: savedOrder.id,
      internalOrderRef,
      razorpayOrderId: rpOrder.id,
      razorpayKeyId: keyId,
      amount: amountPaise,
      discountPaise,
      couponCode: appliedCouponCode,
      currency: 'INR',
      courseTitle: course.title,
      student: { name: user.name, email: user.email },
    },
  };
}

export async function verifyAndUnlockCourse({
  user,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
}) {
  if (!verifyCheckoutSignature({ razorpayOrderId, razorpayPaymentId, signature: razorpaySignature })) {
    return { statusCode: 400, body: { error: 'Invalid payment signature.' } };
  }

  const supabase = getSupabaseAdmin();
  const { data: order, error: orderErr } = await supabase
    .from('academy_orders')
    .select('*')
    .eq('razorpay_order_id', razorpayOrderId)
    .single();

  if (orderErr || !order) {
    return { statusCode: 404, body: { error: 'Order record not found.' } };
  }
  if (order.user_id !== user.id) {
    return { statusCode: 403, body: { error: 'Order does not belong to authenticated account.' } };
  }
  if (order.razorpay_payment_id && order.razorpay_payment_id !== razorpayPaymentId) {
    return { statusCode: 409, body: { error: 'Order already settled with another payment ID.' } };
  }

  // Server-to-server check with Razorpay Payments API to confirm captured/authorized status & exact amount
  const razorpay = getRazorpayClient();
  const rpPayment = await razorpay.payments.fetch(razorpayPaymentId);
  if (
    !rpPayment ||
    rpPayment.order_id !== razorpayOrderId ||
    rpPayment.currency !== order.currency ||
    Number(rpPayment.amount) !== Number(order.amount_paise)
  ) {
    return { statusCode: 400, body: { error: 'Payment amount, order, or currency mismatch.' } };
  }
  if (!['captured', 'authorized'].includes(rpPayment.status)) {
    return { statusCode: 402, body: { error: `Payment status is ${rpPayment.status}, not confirmed.` } };
  }

  // Only permanently unlock enrollment on captured payment (authorized may still require capture unless auto-captured)
  if (rpPayment.status !== 'captured') {
    await supabase
      .from('academy_orders')
      .update({
        status: 'authorized',
        razorpay_payment_id: razorpayPaymentId,
        razorpay_signature: razorpaySignature,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);
    return {
      statusCode: 202,
      body: {
        verified: true,
        status: 'authorized',
        message: 'Payment authorized; enrollment unlocks once payment capture confirms.',
      },
    };
  }

  const wasAlreadyPaid = order.status === 'paid';
  const { data: enrollmentId, error: unlockErr } = await supabase.rpc(
    'confirm_academy_payment_and_unlock',
    {
      p_order_id: order.id,
      p_razorpay_payment_id: razorpayPaymentId,
      p_razorpay_signature: razorpaySignature,
      p_paid_at: new Date().toISOString(),
    }
  );

  if (unlockErr) {
    console.error('Atomic enrollment unlock error:', unlockErr.message);
    return { statusCode: 500, body: { error: 'Payment captured, enrollment confirmation failed.' } };
  }

  if (!wasAlreadyPaid && order.coupon_code) {
    await supabase.rpc('increment_academy_coupon_usage', { p_code: order.coupon_code });
  }

  await notifyEnrollmentUnlocked(order, user.email).catch(() => {});

  return {
    statusCode: 200,
    body: { verified: true, status: 'paid', enrollmentId, courseId: order.course_id },
  };
}

export async function processRazorpayWebhook({ rawBody, signature, eventIdHeader }) {
  if (!verifyWebhookSignature(rawBody, signature)) {
    return { statusCode: 400, body: { error: 'Invalid webhook signature.' } };
  }

  let payload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { statusCode: 400, body: { error: 'Invalid webhook JSON.' } };
  }

  const eventType = payload?.event || '';
  const paymentEntity = payload?.payload?.payment?.entity;
  const refundEntity = payload?.payload?.refund?.entity;
  const orderEntity = payload?.payload?.order?.entity;

  const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id || '';
  const razorpayPaymentId = paymentEntity?.id || refundEntity?.payment_id || '';
  const dedupId =
    eventIdHeader ||
    `${eventType}:${razorpayOrderId || refundEntity?.id || crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 16)}`;

  const supabase = getSupabaseAdmin();

  // Deduplicate idempotently via unique constraint on event_id
  const { data: existingEvt } = await supabase
    .from('academy_payment_events')
    .select('id')
    .eq('event_id', dedupId)
    .maybeSingle();

  if (existingEvt) {
    return { statusCode: 200, body: { ok: true, duplicate: true } };
  }

  let order = null;
  if (razorpayOrderId) {
    const { data } = await supabase
      .from('academy_orders')
      .select('*')
      .eq('razorpay_order_id', razorpayOrderId)
      .maybeSingle();
    order = data;
  } else if (razorpayPaymentId) {
    const { data } = await supabase
      .from('academy_orders')
      .select('*')
      .eq('razorpay_payment_id', razorpayPaymentId)
      .maybeSingle();
    order = data;
  }

  await supabase.from('academy_payment_events').insert([
    {
      event_id: dedupId,
      event_type: eventType,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      order_id: order?.id || null,
      payload,
    },
  ]);

  if (!order) {
    return { statusCode: 200, body: { ok: true, ignored: 'Order not matched locally' } };
  }

  if (eventType === 'payment.authorized' && order.status === 'pending') {
    await supabase
      .from('academy_orders')
      .update({
        status: 'authorized',
        razorpay_payment_id: razorpayPaymentId || order.razorpay_payment_id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);
  } else if (eventType === 'payment.captured' || eventType === 'order.paid') {
    const paidAmount = Number(paymentEntity?.amount || orderEntity?.amount_paid || 0);
    const currency = paymentEntity?.currency || orderEntity?.currency || 'INR';
    if (paidAmount !== Number(order.amount_paise) || currency !== order.currency) {
      return { statusCode: 400, body: { error: 'Webhook amount/currency mismatch.' } };
    }
    const wasAlreadyPaid = order.status === 'paid';
    await supabase.rpc('confirm_academy_payment_and_unlock', {
      p_order_id: order.id,
      p_razorpay_payment_id: razorpayPaymentId || '',
      p_razorpay_signature: '',
      p_paid_at: new Date().toISOString(),
    });
    if (!wasAlreadyPaid && order.coupon_code) {
      await supabase.rpc('increment_academy_coupon_usage', { p_code: order.coupon_code });
    }
    const studentEmail = order.metadata?.student_email;
    if (studentEmail) await notifyEnrollmentUnlocked(order, studentEmail).catch(() => {});
  } else if (eventType === 'payment.failed' && order.status !== 'paid') {
    await supabase
      .from('academy_orders')
      .update({
        status: 'failed',
        razorpay_payment_id: razorpayPaymentId || order.razorpay_payment_id,
        failure_reason: paymentEntity?.error_description || paymentEntity?.error_reason || 'Payment failed',
        updated_at: new Date().toISOString(),
      })
      .eq('id', order.id);
  } else if ((eventType === 'refund.created' || eventType === 'refund.processed') && refundEntity) {
    const refundAmount = Number(refundEntity.amount || 0);
    const isProcessed = eventType === 'refund.processed' || refundEntity.status === 'processed';
    const isFullRefund = isProcessed && refundAmount >= Number(order.amount_paise);

    const { data: enrollment } = await supabase
      .from('academy_enrollments')
      .select('id')
      .eq('order_id', order.id)
      .maybeSingle();

    await supabase.from('academy_refunds').upsert(
      {
        order_id: order.id,
        enrollment_id: enrollment?.id || null,
        razorpay_refund_id: refundEntity.id,
        razorpay_payment_id: razorpayPaymentId,
        amount_paise: refundAmount > 0 ? refundAmount : order.amount_paise,
        currency: refundEntity.currency || 'INR',
        status: isProcessed ? 'processed' : 'initiated',
        reason: refundEntity.notes?.reason || `Webhook: ${eventType}`,
        revoke_access: isFullRefund,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'razorpay_refund_id' }
    );

    const newOrderStatus = isFullRefund
      ? 'refunded'
      : isProcessed
      ? 'partially_refunded'
      : 'refund_initiated';

    await supabase
      .from('academy_orders')
      .update({ status: newOrderStatus, updated_at: new Date().toISOString() })
      .eq('id', order.id);

    // Only automatically transition enrollment to refunded after a full processed refund
    if (isFullRefund && enrollment?.id) {
      await supabase
        .from('academy_enrollments')
        .update({
          status: 'refunded',
          revoked_reason: 'Full refund processed via Razorpay webhook',
          revoked_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', enrollment.id);
    }
  }

  return { statusCode: 200, body: { ok: true } };
}

async function notifyEnrollmentUnlocked(order, email) {
  if (!email) return;
  const courseTitle = order.metadata?.course_title || 'your Fluxora Academy course';
  await sendEmailMessage({
    to: email,
    subject: `Enrollment Unlocked: ${courseTitle} — Fluxora Academy`,
    text: `Your payment (${order.internal_order_ref}) has been verified and ${courseTitle} is now unlocked in My Learning: https://fluxorahq.vercel.app/vault/my-learning`,
    html: `<p>Your payment (<strong>${order.internal_order_ref}</strong>) has been verified.</p><p><strong>${courseTitle}</strong> is now unlocked in your Vault account: <a href="https://fluxorahq.vercel.app/vault/my-learning">Open My Learning</a>.</p>`,
    idempotencyKey: `enroll-${order.id}`,
  });
}
