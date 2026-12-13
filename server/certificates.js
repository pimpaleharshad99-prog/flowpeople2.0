import crypto from 'node:crypto';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { getSupabaseAdmin } from './supabase.js';
import {
  ensureCertificateFolder,
  getDriveAccessContext,
  uploadBufferToDrive,
} from './googleDrive.js';
import { sendEmailMessage } from './notifications.js';

export async function generateCertificatePdfBuffer({
  certificateNumber,
  studentName,
  courseTitle,
  issuedAt,
  verificationUrl,
}) {
  const doc = await PDFDocument.create();
  const page = doc.addPage([842, 595]); // A4 Landscape
  const { width, height } = page.getSize();

  const fontSans = await doc.embedFont(StandardFonts.Helvetica);
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontSerif = await doc.embedFont(StandardFonts.TimesRomanBoldItalic);

  // Subtle crisp editorial light-slate certificate surface
  page.drawRectangle({ x: 0, y: 0, width, height, color: rgb(0.98, 0.985, 0.995) });
  page.drawRectangle({
    x: 28,
    y: 28,
    width: width - 56,
    height: height - 56,
    borderColor: rgb(0.486, 0.424, 1),
    borderWidth: 2,
  });
  page.drawRectangle({
    x: 38,
    y: 38,
    width: width - 76,
    height: height - 76,
    borderColor: rgb(0.84, 0.86, 0.92),
    borderWidth: 1,
  });

  page.drawText('FLUXORA ACADEMY', {
    x: 72,
    y: height - 92,
    size: 13,
    font: fontBold,
    color: rgb(0.31, 0.27, 0.9),
  });

  page.drawText('CERTIFICATE OF COMPLETION', {
    x: 72,
    y: height - 135,
    size: 30,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16),
  });

  page.drawText('This certifies that', {
    x: 72,
    y: height - 195,
    size: 14,
    font: fontSans,
    color: rgb(0.38, 0.43, 0.52),
  });

  page.drawText(studentName || 'Fluxora Learner', {
    x: 72,
    y: height - 245,
    size: 36,
    font: fontSerif,
    color: rgb(0.06, 0.09, 0.16),
  });

  page.drawText(
    'has completed all required coursework and passed the practical project assessment for',
    {
      x: 72,
      y: height - 295,
      size: 14,
      font: fontSans,
      color: rgb(0.38, 0.43, 0.52),
    }
  );

  page.drawText(courseTitle, {
    x: 72,
    y: height - 335,
    size: 22,
    font: fontBold,
    color: rgb(0.15, 0.39, 0.92),
  });

  const dateText = new Date(issuedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  page.drawText(`Certificate ID: ${certificateNumber}`, {
    x: 72,
    y: 112,
    size: 11,
    font: fontBold,
    color: rgb(0.12, 0.16, 0.23),
  });
  page.drawText(`Issued On: ${dateText}`, {
    x: 72,
    y: 92,
    size: 11,
    font: fontSans,
    color: rgb(0.38, 0.43, 0.52),
  });
  page.drawText(`Verify Authenticity: ${verificationUrl}`, {
    x: 72,
    y: 72,
    size: 10,
    font: fontSans,
    color: rgb(0.31, 0.27, 0.9),
  });

  page.drawText('Fluxora by Fluxora HQ', {
    x: width - 220,
    y: 92,
    size: 12,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16),
  });
  page.drawText('Authorized Verification', {
    x: width - 220,
    y: 74,
    size: 10,
    font: fontSans,
    color: rgb(0.38, 0.43, 0.52),
  });

  return Buffer.from(await doc.save());
}

/**
 * Enforce all 4 eligibility checks and issue certificate idempotently.
 */
export async function issueCertificateForSubmission({ submissionId, reviewerId, originUrl }) {
  const supabase = getSupabaseAdmin();

  const { data: submission, error: subErr } = await supabase
    .from('academy_project_submissions')
    .select('*')
    .eq('id', submissionId)
    .single();

  if (subErr || !submission) throw new Error('Submission not found.');
  if (submission.status !== 'approved') {
    throw new Error('Project must be approved before certificate issuance.');
  }

  // Idempotent return if already issued
  const { data: existingCert } = await supabase
    .from('academy_certificates')
    .select('*')
    .eq('user_id', submission.user_id)
    .eq('course_id', submission.course_id)
    .maybeSingle();

  if (existingCert) return existingCert;

  // Check 1: Active enrollment
  const { data: enrollment } = await supabase
    .from('academy_enrollments')
    .select('id, status')
    .eq('id', submission.enrollment_id)
    .eq('status', 'active')
    .maybeSingle();
  if (!enrollment) throw new Error('Student enrollment is not active.');

  // Check 2: Course certificate enabled + compulsory lessons completed
  const { data: course } = await supabase
    .from('academy_courses')
    .select('id, title, certificate_enabled')
    .eq('id', submission.course_id)
    .single();
  if (!course || !course.certificate_enabled) {
    throw new Error('Certificates are not enabled for this course.');
  }

  const { data: compulsoryLessons } = await supabase
    .from('academy_lessons')
    .select('id')
    .eq('course_id', submission.course_id)
    .eq('is_compulsory', true);

  if (compulsoryLessons && compulsoryLessons.length > 0) {
    const { data: completedRows } = await supabase
      .from('academy_lesson_progress')
      .select('lesson_id')
      .eq('user_id', submission.user_id)
      .eq('course_id', submission.course_id)
      .eq('is_completed', true);

    const completedSet = new Set((completedRows || []).map((r) => r.lesson_id));
    const missing = compulsoryLessons.some((l) => !completedSet.has(l.id));
    if (missing) {
      throw new Error('Student has not completed all compulsory lessons.');
    }
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name, email')
    .eq('id', submission.user_id)
    .maybeSingle();

  const studentName = profile?.full_name || profile?.email?.split('@')[0] || 'Fluxora Learner';
  const { data: certNumber, error: seqErr } = await supabase.rpc('next_certificate_number');
  if (seqErr || !certNumber) throw new Error('Failed generating certificate number.');

  const verificationToken = crypto.randomBytes(18).toString('base64url');
  const issuedAt = new Date().toISOString();
  const baseUrl = originUrl || process.env.FRONTEND_URL || 'https://fluxorahq.vercel.app';
  const verificationUrl = `${baseUrl.replace(/\/+$/, '')}/verify/${verificationToken}`;

  let driveFileId = '';
  try {
    const pdfBuffer = await generateCertificatePdfBuffer({
      certificateNumber: certNumber,
      studentName,
      courseTitle: course.title,
      issuedAt,
      verificationUrl,
    });
    const { accessToken, connection } = await getDriveAccessContext();
    const certFolder = await ensureCertificateFolder(accessToken, connection, course.id);
    const uploaded = await uploadBufferToDrive({
      accessToken,
      parentFolderId: certFolder,
      fileName: `${certNumber}.pdf`,
      mimeType: 'application/pdf',
      buffer: pdfBuffer,
    });
    driveFileId = uploaded.id || '';
  } catch (driveErr) {
    // Allow certificate issuance even if Drive isn't connected yet; PDF download falls back to on-demand generation
    console.warn('[Certificate] Drive archival skipped:', driveErr?.message);
  }

  const { data: created, error: insertErr } = await supabase
    .from('academy_certificates')
    .insert([
      {
        user_id: submission.user_id,
        course_id: submission.course_id,
        submission_id: submission.id,
        certificate_number: certNumber,
        verification_token: verificationToken,
        student_name: studentName,
        course_title: course.title,
        drive_file_id: driveFileId,
        status: 'active',
        issued_at: issuedAt,
      },
    ])
    .select()
    .single();

  if (insertErr) throw new Error(insertErr.message);

  await supabase.from('academy_audit_logs').insert([
    {
      actor_id: reviewerId,
      action: 'certificate_issued',
      entity_type: 'academy_certificate',
      entity_id: created.id,
      details: { certificate_number: certNumber, course_id: course.id, user_id: submission.user_id },
    },
  ]);

  if (profile?.email) {
    await sendEmailMessage({
      to: profile.email,
      subject: `Certificate Issued: ${course.title} (${certNumber})`,
      text: `Congratulations ${studentName}! Your project was approved and certificate ${certNumber} is now available in My Certificates. Verify anytime at ${verificationUrl}`,
      html: `<p>Congratulations <strong>${studentName}</strong>!</p><p>Your project for <strong>${course.title}</strong> has been approved and your certificate <strong>${certNumber}</strong> is ready.</p><p><a href="${verificationUrl}">Verify Certificate</a></p>`,
      idempotencyKey: `cert-${created.id}`,
    }).catch(() => {});
  }

  return created;
}
