import { supabase } from '../lib/supabase';

export type CourseDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type CourseStatus = 'draft' | 'published' | 'archived';
export type AcademyResourceType = 'pdf' | 'prompt' | 'template' | 'document' | 'external_link';
export type SubmissionStatus =
  | 'not_submitted'
  | 'submitted'
  | 'under_review'
  | 'changes_requested'
  | 'approved'
  | 'rejected';

export interface AcademyCourse {
  id: string;
  title: string;
  slug: string;
  description: string;
  thumbnail_url: string;
  thumbnail_drive_file_id: string;
  price_inr: number;
  price_paise: number;
  difficulty: CourseDifficulty;
  estimated_duration: string;
  learning_objectives: string[];
  requirements: string[];
  status: CourseStatus;
  certificate_enabled: boolean;
  drive_folder_id: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface AcademyModule {
  id: string;
  course_id: string;
  title: string;
  description: string;
  sort_order: number;
  drive_folder_id: string;
  created_at: string;
}

export interface AcademyLesson {
  id: string;
  course_id: string;
  module_id: string;
  title: string;
  description: string;
  drive_file_id: string;
  video_mime_type: string;
  video_duration_seconds: number;
  sort_order: number;
  is_compulsory: boolean;
  is_preview: boolean;
  created_at: string;
}

export interface AcademyLessonResource {
  id: string;
  lesson_id: string;
  course_id: string;
  title: string;
  resource_type: AcademyResourceType;
  drive_file_id: string;
  external_url: string;
  mime_type: string;
  file_size_bytes: number;
  sort_order: number;
}

export interface AcademyEnrollment {
  id: string;
  user_id: string;
  course_id: string;
  order_id: string | null;
  status: 'active' | 'revoked' | 'refunded';
  revoked_reason: string;
  unlocked_at: string;
  last_accessed_lesson_id: string | null;
}

export interface AcademyProgress {
  id: string;
  user_id: string;
  course_id: string;
  lesson_id: string;
  enrollment_id: string;
  playback_position_seconds: number;
  is_completed: boolean;
  completed_at: string | null;
  last_watched_at: string;
}

export interface AcademySubmission {
  id: string;
  user_id: string;
  course_id: string;
  enrollment_id: string;
  project_name: string;
  live_url: string;
  github_url: string;
  description: string;
  technologies: string[];
  attachments: { name: string; driveFileId: string; mimeType?: string }[];
  status: SubmissionStatus;
  submission_number: number;
  latest_feedback: string;
  reviewed_at: string | null;
  submitted_at: string;
}

export interface AcademyCertificate {
  id: string;
  user_id: string;
  course_id: string;
  submission_id: string;
  certificate_number: string;
  verification_token: string;
  student_name: string;
  course_title: string;
  drive_file_id: string;
  status: 'active' | 'revoked';
  revoked_reason: string;
  issued_at: string;
}

export interface AcademyOrder {
  id: string;
  user_id: string;
  course_id: string;
  internal_order_ref: string;
  razorpay_order_id: string;
  razorpay_payment_id: string | null;
  amount_paise: number;
  currency: string;
  status: string;
  paid_at: string | null;
  failure_reason: string;
  metadata: Record<string, any>;
  created_at: string;
}

async function authFetch(path: string, init: RequestInit = {}) {
  const { data } = await supabase.auth.getSession();
  const token = data?.session?.access_token;
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.body && typeof init.body === 'string' && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }
  const res = await fetch(path, { ...init, headers, credentials: 'include' });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Request failed (${res.status})`);
  return body;
}

export function toUserFriendlyError(err: unknown, fallback = 'Something went wrong. Please try again shortly.'): string {
  const raw = typeof err === 'string' ? err : (err as any)?.message || '';
  if (!raw) return fallback;
  const technical = /schema cache|PGRST|public\.|relation "|violates |syntax error|Failed to fetch|NetworkError|Unexpected token/i;
  return technical.test(raw) ? fallback : raw;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${rem.toString().padStart(2, '0')}`;
}

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as any).Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

/**
 * Resumable file upload directly to Google Drive sessionUri with real progress and retries.
 */
export async function uploadFileToDriveResumable(params: {
  file: File;
  scope: 'course_asset' | 'student_project';
  courseId: string;
  moduleId?: string;
  category?: 'video' | 'pdf' | 'prompt' | 'template' | 'document';
  onProgress?: (pct: number) => void;
}): Promise<{ id: string; name: string; mimeType: string; size: number }> {
  const { sessionUri } = await authFetch('/api/academy/drive/upload-init', {
    method: 'POST',
    body: JSON.stringify({
      scope: params.scope,
      courseId: params.courseId,
      moduleId: params.moduleId,
      category: params.category || 'pdf',
      fileName: params.file.name,
      mimeType: params.file.type || 'application/octet-stream',
      fileSize: params.file.size,
    }),
  });

  const attemptUpload = (startByte = 0, retries = 2): Promise<any> =>
    new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const slice = startByte > 0 ? params.file.slice(startByte) : params.file;
      xhr.open('PUT', sessionUri, true);
      xhr.setRequestHeader('Content-Type', params.file.type || 'application/octet-stream');
      if (startByte > 0) {
        xhr.setRequestHeader(
          'Content-Range',
          `bytes ${startByte}-${params.file.size - 1}/${params.file.size}`
        );
      }

      xhr.upload.onprogress = (ev) => {
        if (ev.lengthComputable && params.onProgress) {
          const pct = Math.min(100, Math.round(((startByte + ev.loaded) / params.file.size) * 100));
          params.onProgress(pct);
        }
      };

      xhr.onload = async () => {
        if (xhr.status === 200 || xhr.status === 201) {
          try {
            const parsed = JSON.parse(xhr.responseText);
            resolve({
              id: parsed.id,
              name: parsed.name || params.file.name,
              mimeType: parsed.mimeType || params.file.type,
              size: Number(parsed.size || params.file.size),
            });
          } catch {
            reject(new Error('Invalid Drive upload response.'));
          }
          return;
        }
        if (retries > 0 && xhr.status >= 500) {
          try {
            const out = await attemptUpload(startByte, retries - 1);
            resolve(out);
          } catch (e) {
            reject(e);
          }
          return;
        }
        reject(new Error(`Google Drive upload failed (${xhr.status})`));
      };

      xhr.onerror = async () => {
        if (retries > 0) {
          try {
            const out = await attemptUpload(startByte, retries - 1);
            resolve(out);
          } catch (e) {
            reject(e);
          }
        } else {
          reject(new Error('Network error during Drive upload.'));
        }
      };

      xhr.send(slice);
    });

  return attemptUpload();
}

export const academyService = {
  // ---------------- PUBLIC / STUDENT ----------------
  async getPublishedCourses(): Promise<AcademyCourse[]> {
    const { data, error } = await supabase
      .from('academy_courses')
      .select('*')
      .eq('status', 'published')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []) as AcademyCourse[];
  },

  async getCourseSyllabus(slug: string): Promise<{
    course: AcademyCourse | null;
    modules: AcademyModule[];
    lessons: AcademyLesson[];
  }> {
    const { data: course, error } = await supabase
      .from('academy_courses')
      .select('*')
      .eq('slug', slug)
      .maybeSingle();
    if (error) throw error;
    if (!course) return { course: null, modules: [], lessons: [] };

    const [modRes, lesRes] = await Promise.all([
      supabase
        .from('academy_modules')
        .select('*')
        .eq('course_id', course.id)
        .order('sort_order', { ascending: true }),
      supabase
        .from('academy_lessons')
        .select('*')
        .eq('course_id', course.id)
        .order('sort_order', { ascending: true }),
    ]);

    return {
      course: course as AcademyCourse,
      modules: (modRes.data || []) as AcademyModule[],
      lessons: (lesRes.data || []) as AcademyLesson[],
    };
  },

  async getCourseResources(courseId: string): Promise<AcademyLessonResource[]> {
    const { data, error } = await supabase
      .from('academy_lesson_resources')
      .select('*')
      .eq('course_id', courseId)
      .order('sort_order', { ascending: true });
    if (error) throw error;
    return (data || []) as AcademyLessonResource[];
  },

  async getMyEnrollments(): Promise<AcademyEnrollment[]> {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth?.user) return [];
    const { data, error } = await supabase
      .from('academy_enrollments')
      .select('*')
      .eq('user_id', auth.user.id)
      .eq('status', 'active')
      .order('unlocked_at', { ascending: false });
    if (error) throw error;
    return (data || []) as AcademyEnrollment[];
  },

  async getMyCourseProgress(courseId: string): Promise<AcademyProgress[]> {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth?.user) return [];
    const { data, error } = await supabase
      .from('academy_lesson_progress')
      .select('*')
      .eq('user_id', auth.user.id)
      .eq('course_id', courseId);
    if (error) throw error;
    return (data || []) as AcademyProgress[];
  },

  async upsertLessonProgress(payload: {
    courseId: string;
    lessonId: string;
    enrollmentId: string;
    playbackPositionSeconds: number;
    isCompleted?: boolean;
  }) {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth?.user) return;
    const now = new Date().toISOString();
    const record: Record<string, any> = {
      user_id: auth.user.id,
      course_id: payload.courseId,
      lesson_id: payload.lessonId,
      enrollment_id: payload.enrollmentId,
      playback_position_seconds: Math.max(0, Math.floor(payload.playbackPositionSeconds)),
      last_watched_at: now,
    };
    if (typeof payload.isCompleted === 'boolean') {
      record.is_completed = payload.isCompleted;
      record.completed_at = payload.isCompleted ? now : null;
    }
    const { error } = await supabase
      .from('academy_lesson_progress')
      .upsert(record, { onConflict: 'user_id,lesson_id' });
    if (error) throw error;

    await supabase
      .from('academy_enrollments')
      .update({ last_accessed_lesson_id: payload.lessonId, updated_at: now })
      .eq('id', payload.enrollmentId);
  },

  async getVideoStreamUrl(lessonId: string): Promise<string> {
    const res = await authFetch('/api/academy/video-token', {
      method: 'POST',
      body: JSON.stringify({ lessonId }),
    });
    return `/api/academy/video/${encodeURIComponent(lessonId)}?st=${encodeURIComponent(res.streamToken)}`;
  },

  async downloadProtectedResource(resource: AcademyLessonResource) {
    if (resource.resource_type === 'external_link' && resource.external_url) {
      window.open(resource.external_url, '_blank', 'noopener,noreferrer');
      return;
    }
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    const res = await fetch(`/api/academy/resource/${encodeURIComponent(resource.id)}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Download unauthorized or failed.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = resource.title || 'resource';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  // Razorpay Orders & Coupons
  async validateCoupon(courseId: string, couponCode: string): Promise<{
    valid: boolean;
    code: string;
    discountType: 'percent' | 'fixed';
    discountValue: number;
    basePaise: number;
    discountPaise: number;
    finalPaise: number;
  }> {
    const res = await fetch('/api/academy/validate-coupon', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ courseId, couponCode }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || 'Invalid coupon code.');
    return body;
  },

  createRazorpayOrder(courseId: string, couponCode = '') {
    return authFetch('/api/academy/create-razorpay-order', {
      method: 'POST',
      body: JSON.stringify({ courseId, couponCode }),
    });
  },

  verifyRazorpayPayment(payload: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }) {
    return authFetch('/api/academy/verify-razorpay-payment', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Projects & Certificates
  async getMySubmissions(): Promise<AcademySubmission[]> {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth?.user) return [];
    const { data, error } = await supabase
      .from('academy_project_submissions')
      .select('*')
      .eq('user_id', auth.user.id)
      .order('submitted_at', { ascending: false });
    if (error) throw error;
    return (data || []) as AcademySubmission[];
  },

  submitProject(payload: {
    courseId: string;
    projectName: string;
    liveUrl: string;
    githubUrl: string;
    description: string;
    technologies: string[];
    attachments: { name: string; driveFileId: string; mimeType?: string }[];
  }) {
    return authFetch('/api/academy/projects/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async getMyCertificates(): Promise<AcademyCertificate[]> {
    const { data: auth } = await supabase.auth.getUser();
    if (!auth?.user) return [];
    const { data, error } = await supabase
      .from('academy_certificates')
      .select('*')
      .eq('user_id', auth.user.id)
      .order('issued_at', { ascending: false });
    if (error) throw error;
    return (data || []) as AcademyCertificate[];
  },

  async downloadCertificatePdf(certId: string, certNumber: string) {
    const { data } = await supabase.auth.getSession();
    const token = data?.session?.access_token;
    const res = await fetch(`/api/academy/certificates/${encodeURIComponent(certId)}/download`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: 'include',
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Could not download certificate PDF.');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${certNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },

  async verifyCertificatePublic(token: string) {
    const res = await fetch(`/api/academy/verify/${encodeURIComponent(token)}`);
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(body.error || 'Certificate verification failed.');
    return body.certificate;
  },

  // ---------------- ADMIN ----------------
  getAdminOverview() {
    return authFetch('/api/academy/admin/overview');
  },

  getDriveStatus() {
    return authFetch('/api/academy/drive/status');
  },

  getDriveAuthUrl() {
    return authFetch('/api/academy/drive/auth-url', { method: 'POST' });
  },

  disconnectDrive() {
    return authFetch('/api/academy/drive/disconnect', { method: 'POST' });
  },

  deleteDriveFile(driveFileId: string) {
    return authFetch('/api/academy/drive/delete-file', {
      method: 'POST',
      body: JSON.stringify({ driveFileId }),
    });
  },

  async saveCourse(payload: Partial<AcademyCourse>, existingId?: string) {
    const priceInr = Number(payload.price_inr || 0);
    const dataPayload = {
      ...payload,
      price_inr: priceInr,
      price_paise: Math.round(priceInr * 100),
      updated_at: new Date().toISOString(),
    };
    const { data, error } = existingId
      ? await supabase.from('academy_courses').update(dataPayload).eq('id', existingId).select().single()
      : await supabase.from('academy_courses').insert([dataPayload]).select().single();
    if (error) throw error;
    return data as AcademyCourse;
  },

  async deleteCourse(id: string) {
    const { error } = await supabase.from('academy_courses').delete().eq('id', id);
    if (error) throw error;
  },

  async saveModule(payload: Partial<AcademyModule>, existingId?: string) {
    const dataPayload = { ...payload, updated_at: new Date().toISOString() };
    const { data, error } = existingId
      ? await supabase.from('academy_modules').update(dataPayload).eq('id', existingId).select().single()
      : await supabase.from('academy_modules').insert([dataPayload]).select().single();
    if (error) throw error;
    return data as AcademyModule;
  },

  async deleteModule(id: string) {
    const { error } = await supabase.from('academy_modules').delete().eq('id', id);
    if (error) throw error;
  },

  async saveLesson(payload: Partial<AcademyLesson>, existingId?: string) {
    const dataPayload = { ...payload, updated_at: new Date().toISOString() };
    const { data, error } = existingId
      ? await supabase.from('academy_lessons').update(dataPayload).eq('id', existingId).select().single()
      : await supabase.from('academy_lessons').insert([dataPayload]).select().single();
    if (error) throw error;
    return data as AcademyLesson;
  },

  async deleteLesson(id: string) {
    const { error } = await supabase.from('academy_lessons').delete().eq('id', id);
    if (error) throw error;
  },

  async addLessonResource(payload: Partial<AcademyLessonResource>) {
    const { data, error } = await supabase
      .from('academy_lesson_resources')
      .insert([payload])
      .select()
      .single();
    if (error) throw error;
    return data as AcademyLessonResource;
  },

  async removeResourceAssociation(id: string) {
    // Only deletes database link; never accidentally deletes Drive file
    const { error } = await supabase.from('academy_lesson_resources').delete().eq('id', id);
    if (error) throw error;
  },

  reviewSubmission(submissionId: string, decision: SubmissionStatus, feedback: string) {
    return authFetch('/api/academy/admin/review-submission', {
      method: 'POST',
      body: JSON.stringify({ submissionId, decision, feedback }),
    });
  },

  issueRefund(orderId: string, reason: string, revokeAccess: boolean, amountPaise?: number) {
    return authFetch('/api/academy/admin/refund', {
      method: 'POST',
      body: JSON.stringify({ orderId, reason, revokeAccess, amountPaise }),
    });
  },

  revokeCertificate(certificateId: string, reason: string) {
    return authFetch('/api/academy/admin/revoke-certificate', {
      method: 'POST',
      body: JSON.stringify({ certificateId, reason }),
    });
  },

  grantEnrollment(userId: string, courseId: string) {
    return authFetch('/api/academy/admin/enroll', {
      method: 'POST',
      body: JSON.stringify({ userId, courseId }),
    });
  },

  deleteUser(userId: string) {
    return authFetch('/api/academy/admin/delete-user', {
      method: 'POST',
      body: JSON.stringify({ userId }),
    });
  },

  toggleEnrollmentStatus(enrollmentId: string, status: 'active' | 'revoked', reason = '') {
    return authFetch('/api/academy/admin/toggle-enrollment', {
      method: 'POST',
      body: JSON.stringify({ enrollmentId, status, reason }),
    });
  },

  deleteEnrollment(enrollmentId: string) {
    return authFetch('/api/academy/admin/delete-enrollment', {
      method: 'POST',
      body: JSON.stringify({ enrollmentId }),
    });
  },

  saveCoupon(payload: {
    id?: string;
    code: string;
    discount_type: 'percent' | 'fixed';
    discount_value: number;
    course_id?: string | null;
    max_uses?: number | null;
    expires_at?: string | null;
    is_active?: boolean;
  }) {
    return authFetch('/api/academy/admin/coupons', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  toggleCoupon(id: string, is_active: boolean) {
    return authFetch('/api/academy/admin/coupons', {
      method: 'POST',
      body: JSON.stringify({ id, is_active }),
    });
  },

  deleteCoupon(couponId: string) {
    return authFetch('/api/academy/admin/delete-coupon', {
      method: 'POST',
      body: JSON.stringify({ couponId }),
    });
  },
};
