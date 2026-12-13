// server/notifications.js
// =====================================================================
// FLOWPEOPLE INQUIRY NOTIFICATION SYSTEM
// Dispatches immediate alerts via Email (SMTP / Gmail) and Webhooks
// =====================================================================
import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import dotenv from 'dotenv';

dotenv.config();

const DEFAULT_ADMIN_EMAIL = 'pimpaleharshad99@gmail.com';
const DEFAULT_EMAIL_FROM = 'Fluxora <onboarding@resend.dev>';

/**
 * Create SMTP transporter if credentials exist in environment
 */
function createTransporter() {
  const host = process.env.SMTP_HOST || (process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS ? 'smtp.gmail.com' : null);
  const port = parseInt(process.env.SMTP_PORT || '465', 10);
  const user = process.env.SMTP_USER || process.env.GMAIL_USER || process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
  const pass = process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD;

  if (!host || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  });
}

export async function sendEmailMessage({ to, subject, html, text, replyTo, idempotencyKey }) {
  const emailFrom = process.env.EMAIL_FROM || DEFAULT_EMAIL_FROM;
  const recipients = Array.isArray(to)
    ? to
    : String(to || '')
        .split(',')
        .map((e) => e.trim())
        .filter(Boolean);
  if (recipients.length === 0) return { ok: false, error: 'No recipients' };

  const resendKey = process.env.RESEND_API_KEY;
  if (resendKey && resendKey !== 're_your_actual_key') {
    try {
      const resend = new Resend(resendKey);
      const { data, error } = await resend.emails.send(
        {
          from: emailFrom,
          to: recipients,
          replyTo: replyTo || undefined,
          subject,
          html,
          text,
        },
        idempotencyKey ? { idempotencyKey } : undefined
      );
      if (error) {
        console.error('[Notification] Resend API error:', error.message || error);
      } else {
        console.log(`[Notification] Resend email sent (id: ${data?.id}) to ${recipients.join(', ')}`);
        return { ok: true, id: data?.id };
      }
    } catch (err) {
      console.error('[Notification] Resend unexpected error:', err?.message);
    }
  }

  try {
    const transporter = createTransporter();
    if (transporter) {
      await transporter.sendMail({
        from: emailFrom,
        to: recipients.join(', '),
        subject,
        text,
        html,
      });
      console.log(`[Notification] SMTP email dispatched to ${recipients.join(', ')}`);
      return { ok: true };
    }
  } catch (err) {
    console.error('[Notification] Failed to send email:', err.message);
  }
  return { ok: false };
}

/**
 * Dispatch an email and/or webhook notification for a new incoming lead
 */
export async function sendLeadNotification(lead) {
  const adminEmail = process.env.ADMIN_EMAIL || DEFAULT_ADMIN_EMAIL;
  const recipients = adminEmail
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);

  const subject = `🔔 [Fluxora Lead] New Inquiry: ${lead.full_name || 'Prospect'} (${lead.interested_plan || lead.inquiry_type || 'Custom Plan'})`;

  const htmlContent = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E2E8F0; border-radius: 16px; background-color: #FFFFFF; color: #0F172A;">
      <div style="border-bottom: 2px solid #4F46E5; padding-bottom: 16px; margin-bottom: 20px;">
        <h2 style="margin: 0; color: #4F46E5; font-size: 22px;">FlowPeople by Fluxora</h2>
        <p style="margin: 4px 0 0; color: #64748B; font-size: 14px;">Instant Lead Alert Notification</p>
      </div>

      <div style="background-color: #F8FAFC; border-radius: 12px; padding: 18px; margin-bottom: 24px; border: 1px solid #E2E8F0;">
        <h3 style="margin: 0 0 12px; font-size: 16px; color: #1E293B;">Lead Information</h3>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr>
            <td style="padding: 6px 0; color: #64748B; width: 140px;"><strong>Full Name:</strong></td>
            <td style="padding: 6px 0; color: #0F172A; font-weight: 600;">${lead.full_name || 'Not provided'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748B;"><strong>Work Email:</strong></td>
            <td style="padding: 6px 0; color: #2563EB; font-weight: 600;"><a href="mailto:${lead.business_email}" style="color: #2563EB; text-decoration: none;">${lead.business_email}</a></td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748B;"><strong>Phone:</strong></td>
            <td style="padding: 6px 0; color: #0F172A;">${lead.phone_number || lead.phone || 'Not provided'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748B;"><strong>Company:</strong></td>
            <td style="padding: 6px 0; color: #0F172A;">${lead.company_name || 'Direct Inquiry'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748B;"><strong>Team Size:</strong></td>
            <td style="padding: 6px 0; color: #0F172A;">${lead.employee_count || 'Not specified'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748B;"><strong>Interested Plan:</strong></td>
            <td style="padding: 6px 0; color: #4F46E5; font-weight: 600;">${lead.interested_plan || 'General'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748B;"><strong>Inquiry Type:</strong></td>
            <td style="padding: 6px 0; color: #0F172A;">${lead.inquiry_type || 'Pricing Enquiry'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748B;"><strong>Source:</strong></td>
            <td style="padding: 6px 0; color: #64748B;">${lead.source || 'website'}</td>
          </tr>
          <tr>
            <td style="padding: 6px 0; color: #64748B;"><strong>Received At:</strong></td>
            <td style="padding: 6px 0; color: #64748B;">${new Date().toISOString()}</td>
          </tr>
        </table>
      </div>

      ${lead.message ? `
      <div style="background-color: #EEF2FF; border-left: 4px solid #4F46E5; border-radius: 8px; padding: 14px; margin-bottom: 24px;">
        <strong style="color: #312E81; font-size: 13px; text-transform: uppercase;">Inquiry Message / Notes:</strong>
        <p style="margin: 6px 0 0; color: #1E1B4B; font-size: 14px; line-height: 1.5;">${lead.message}</p>
      </div>` : ''}

      <div style="text-align: center; margin: 28px 0 16px;">
        <a href="https://fluxorahq.vercel.app/vault/admin" style="background: linear-gradient(135deg, #2563EB 0%, #4F46E5 100%); color: #FFFFFF; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 28px; border-radius: 9999px; display: inline-block;">
          Open Admin Dashboard &rarr;
        </a>
      </div>

      <div style="border-top: 1px solid #E2E8F0; padding-top: 14px; font-size: 12px; color: #94A3B8; text-align: center;">
        Sent automatically by Fluxora Inquiry Engine • Powered by Supabase PostgreSQL
      </div>
    </div>
  `;

  const textContent = `
🔔 NEW FLUXORA INQUIRY
========================================
Full Name: ${lead.full_name || 'Not provided'}
Email: ${lead.business_email}
Phone: ${lead.phone_number || lead.phone || 'Not provided'}
Company: ${lead.company_name || 'Direct Inquiry'}
Employees: ${lead.employee_count || 'Not specified'}
Plan: ${lead.interested_plan || 'General'}
Type: ${lead.inquiry_type || 'Pricing Enquiry'}
Source: ${lead.source || 'website'}
Time: ${new Date().toISOString()}
Message: ${lead.message || 'None'}
========================================
Review in Admin Dashboard: https://fluxorahq.vercel.app/vault/admin
  `.trim();

  await sendEmailMessage({
    to: recipients,
    subject,
    html: htmlContent,
    text: textContent,
    replyTo: lead.business_email || undefined,
    idempotencyKey: lead.id ? `lead-${lead.id}` : undefined,
  });

  // 2. Try sending webhook notification if WEBHOOK_URL is configured
  const webhookUrl = process.env.NOTIFICATION_WEBHOOK_URL || process.env.SLACK_WEBHOOK_URL || process.env.DISCORD_WEBHOOK_URL;
  if (webhookUrl) {
    try {
      await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `🔔 *New FlowPeople Lead*\n*Name:* ${lead.full_name}\n*Email:* ${lead.business_email}\n*Plan:* ${lead.interested_plan}\n*Employees:* ${lead.employee_count}\n*Company:* ${lead.company_name}`,
          lead,
        }),
      });
      console.log('[Notification] Webhook dispatched successfully.');
    } catch (err) {
      console.error('[Notification] Webhook dispatch error:', err.message);
    }
  }
}

