import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  Award,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FolderOpen,
  GripVertical,
  HardDrive,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Tag,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AcademyCertificate,
  AcademyCourse,
  AcademyLesson,
  AcademyLessonResource,
  AcademyModule,
  AcademyOrder,
  AcademyResourceType,
  academyService,
  AcademySubmission,
  CourseDifficulty,
  CourseStatus,
  formatDuration,
  uploadFileToDriveResumable,
} from '../../services/academyService';
import { slugify } from '../../services/vaultService';

export type AcademyAdminTab =
  | 'academy_overview'
  | 'academy_courses'
  | 'academy_students'
  | 'academy_coupons'
  | 'academy_payments'
  | 'academy_reviews'
  | 'academy_certificates'
  | 'academy_drive';

interface Props {
  activeTab: AcademyAdminTab;
  onFlash: (type: 'ok' | 'err', text: string) => void;
  adminId: string;
}

const EMPTY_COURSE = {
  id: '',
  title: '',
  slug: '',
  description: '',
  thumbnail_url: '',
  price_inr: 1999,
  difficulty: 'Beginner' as CourseDifficulty,
  estimated_duration: '4 Weeks',
  learning_objectives: '',
  requirements: '',
  status: 'draft' as CourseStatus,
  certificate_enabled: true,
};

export default function AcademyAdminPanel({ activeTab, onFlash, adminId }: Props) {
  const [loading, setLoading] = useState(false);
  const [overview, setOverview] = useState<{
    courses: AcademyCourse[];
    enrollments: any[];
    orders: AcademyOrder[];
    submissions: AcademySubmission[];
    certificates: AcademyCertificate[];
    refunds: any[];
    students: { id: string; full_name: string; email: string; role?: string; is_active?: boolean; created_at?: string }[];
    coupons: any[];
  }>({
    courses: [],
    enrollments: [],
    orders: [],
    submissions: [],
    certificates: [],
    refunds: [],
    students: [],
    coupons: [],
  });

  const [driveStatus, setDriveStatus] = useState<{
    connection: any;
    oauthConfigured: boolean;
  }>({ connection: { status: 'disconnected' }, oauthConfigured: false });

  // Course / Module / Lesson Builder State
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE);
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [modules, setModules] = useState<AcademyModule[]>([]);
  const [lessons, setLessons] = useState<AcademyLesson[]>([]);
  const [resources, setResources] = useState<AcademyLessonResource[]>([]);

  const [modTitle, setModTitle] = useState('');
  const [lessonForm, setLessonForm] = useState({
    id: '',
    module_id: '',
    title: '',
    description: '',
    drive_file_id: '',
    video_duration_seconds: 300,
    is_compulsory: true,
    is_preview: false,
  });
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [dragModuleId, setDragModuleId] = useState<string | null>(null);

  const [resForm, setResForm] = useState({
    lesson_id: '',
    title: '',
    resource_type: 'pdf' as AcademyResourceType,
    external_url: '',
    drive_file_id: '',
  });

  // Review feedback drafts
  const [reviewFeedback, setReviewFeedback] = useState<Record<string, string>>({});

  // Students filter & quick course activation
  const [studentSearch, setStudentSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | 'student' | 'superadmin'>('all');
  const [quickUserId, setQuickUserId] = useState('');
  const [quickCourseId, setQuickCourseId] = useState('');

  // Coupons form
  const [couponForm, setCouponForm] = useState({
    code: '',
    discount_type: 'percent' as 'percent' | 'fixed',
    discount_value: 20,
    course_id: '',
    max_uses: '',
    expires_at: '',
  });
  const [savingCoupon, setSavingCoupon] = useState(false);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return overview.students.filter((st) => {
      const stRole = st.role || 'student';
      if (roleFilter === 'student' && stRole !== 'student') return false;
      if (roleFilter === 'superadmin' && !['admin', 'superadmin'].includes(stRole)) return false;
      if (!q) return true;
      return (
        (st.full_name || '').toLowerCase().includes(q) ||
        (st.email || '').toLowerCase().includes(q)
      );
    });
  }, [overview.students, studentSearch, roleFilter]);

  const studentMap = useMemo(
    () => new Map(overview.students.map((s) => [s.id, s])),
    [overview.students]
  );
  const courseMap = useMemo(
    () => new Map(overview.courses.map((c) => [c.id, c])),
    [overview.courses]
  );

  const loadOverview = async () => {
    setLoading(true);
    try {
      const [ov, drv] = await Promise.all([
        academyService.getAdminOverview(),
        academyService.getDriveStatus().catch(() => ({ connection: { status: 'disconnected' }, oauthConfigured: false })),
      ]);
      setOverview(ov);
      setDriveStatus(drv);
      if (!selectedCourseId && ov.courses?.length > 0) {
        setSelectedCourseId(ov.courses[0].id);
      }
    } catch (err: any) {
      onFlash('err', err.message || 'Could not load Academy overview.');
    } finally {
      setLoading(false);
    }
  };

  const loadCurriculum = async (courseId: string) => {
    const course = courseMap.get(courseId);
    if (!course) return;
    try {
      const [syl, res] = await Promise.all([
        academyService.getCourseSyllabus(course.slug),
        academyService.getCourseResources(course.id),
      ]);
      setModules(syl.modules);
      setLessons(syl.lessons);
      setResources(res);
      if (syl.modules.length > 0) {
        setLessonForm((p) => (p.module_id ? p : { ...p, module_id: syl.modules[0].id }));
      }
    } catch (err: any) {
      onFlash('err', err.message || 'Failed loading curriculum.');
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  useEffect(() => {
    if (selectedCourseId && courseMap.has(selectedCourseId)) {
      loadCurriculum(selectedCourseId);
    }
  }, [selectedCourseId, overview.courses.length]);

  const metrics = useMemo(() => {
    const paidOrders = overview.orders.filter((o) => o.status === 'paid');
    const revenueInr = paidOrders.reduce((acc, o) => acc + Number(o.amount_paise || 0) / 100, 0);
    const activeEnrollments = overview.enrollments.filter((e) => e.status === 'active').length;
    const pendingReviews = overview.submissions.filter((s) =>
      ['submitted', 'under_review'].includes(s.status)
    ).length;
    return {
      courses: overview.courses.length,
      enrollments: activeEnrollments,
      revenueInr,
      pendingReviews,
      certificates: overview.certificates.filter((c) => c.status === 'active').length,
    };
  }, [overview]);

  // Course CRUD
  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!courseForm.title.trim()) return onFlash('err', 'Course title required.');
    try {
      const saved = await academyService.saveCourse(
        {
          title: courseForm.title.trim(),
          slug: slugify(courseForm.slug || courseForm.title),
          description: courseForm.description.trim(),
          thumbnail_url: courseForm.thumbnail_url.trim(),
          price_inr: Number(courseForm.price_inr) || 0,
          difficulty: courseForm.difficulty,
          estimated_duration: courseForm.estimated_duration.trim(),
          learning_objectives: courseForm.learning_objectives
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          requirements: courseForm.requirements
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean),
          status: courseForm.status,
          certificate_enabled: courseForm.certificate_enabled,
          created_by: adminId,
        },
        courseForm.id || undefined
      );
      setCourseForm(EMPTY_COURSE);
      setSelectedCourseId(saved.id);
      await loadOverview();
      onFlash('ok', courseForm.id ? 'Course updated.' : 'Course created.');
    } catch (err: any) {
      onFlash('err', err.message || 'Course save failed.');
    }
  };

  // Module Builder + Drag Reorder
  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !modTitle.trim()) return;
    try {
      await academyService.saveModule({
        course_id: selectedCourseId,
        title: modTitle.trim(),
        sort_order: modules.length + 1,
      });
      setModTitle('');
      await loadCurriculum(selectedCourseId);
      onFlash('ok', 'Module added.');
    } catch (err: any) {
      onFlash('err', err.message);
    }
  };

  const handleReorderModules = async (ordered: AcademyModule[]) => {
    setModules(ordered);
    try {
      await Promise.all(
        ordered.map((m, idx) => academyService.saveModule({ sort_order: idx + 1 }, m.id))
      );
    } catch (err: any) {
      onFlash('err', err.message);
    }
  };

  const handleMoveLesson = async (lesson: AcademyLesson, dir: -1 | 1) => {
    const siblings = lessons
      .filter((l) => l.module_id === lesson.module_id)
      .sort((a, b) => a.sort_order - b.sort_order);
    const idx = siblings.findIndex((s) => s.id === lesson.id);
    const target = idx + dir;
    if (target < 0 || target >= siblings.length) return;
    const copy = [...siblings];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    await Promise.all(copy.map((l, i) => academyService.saveLesson({ sort_order: i + 1 }, l.id)));
    await loadCurriculum(selectedCourseId);
  };

  const detectVideoDuration = (file: File): Promise<number> =>
    new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const vid = document.createElement('video');
      vid.preload = 'metadata';
      vid.onloadedmetadata = () => {
        const secs = Number.isFinite(vid.duration) ? Math.round(vid.duration) : 0;
        URL.revokeObjectURL(url);
        resolve(secs);
      };
      vid.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(0);
      };
      vid.src = url;
    });

  const handleVideoFileUpload = async (file: File) => {
    if (!selectedCourseId || !lessonForm.module_id) {
      return onFlash('err', 'Select a course and module first before uploading video.');
    }
    try {
      setUploadPct(0);
      const [detectedDuration, uploaded] = await Promise.all([
        detectVideoDuration(file),
        uploadFileToDriveResumable({
          file,
          scope: 'course_asset',
          courseId: selectedCourseId,
          moduleId: lessonForm.module_id,
          category: 'video',
          onProgress: setUploadPct,
        }),
      ]);
      const fallbackTitle = file.name.replace(/\.[^/.]+$/, '').replace(/[-_]+/g, ' ').trim();
      setLessonForm((p) => ({
        ...p,
        drive_file_id: uploaded.id,
        title: p.title.trim() ? p.title : fallbackTitle,
        video_duration_seconds: detectedDuration > 0 ? detectedDuration : p.video_duration_seconds,
      }));
      onFlash('ok', `Video uploaded to Drive (${uploaded.name}).`);
    } catch (err: any) {
      onFlash('err', err.message || 'Drive video upload failed.');
    } finally {
      setUploadPct(null);
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !lessonForm.module_id || !lessonForm.title.trim()) {
      return onFlash('err', 'Select a module and enter lesson title.');
    }
    try {
      const moduleLessonsCount = lessons.filter((l) => l.module_id === lessonForm.module_id).length;
      await academyService.saveLesson(
        {
          course_id: selectedCourseId,
          module_id: lessonForm.module_id,
          title: lessonForm.title.trim(),
          description: lessonForm.description.trim(),
          drive_file_id: lessonForm.drive_file_id.trim(),
          video_duration_seconds: Number(lessonForm.video_duration_seconds) || 0,
          is_compulsory: lessonForm.is_compulsory,
          is_preview: lessonForm.is_preview,
          ...(lessonForm.id ? {} : { sort_order: moduleLessonsCount + 1 }),
        },
        lessonForm.id || undefined
      );
      setLessonForm({
        id: '',
        module_id: lessonForm.module_id,
        title: '',
        description: '',
        drive_file_id: '',
        video_duration_seconds: 300,
        is_compulsory: true,
        is_preview: false,
      });
      await loadCurriculum(selectedCourseId);
      onFlash('ok', lessonForm.id ? 'Lesson updated.' : 'Lesson created.');
    } catch (err: any) {
      onFlash('err', err.message);
    }
  };

  const handleResourceUpload = async (file: File) => {
    if (!selectedCourseId || !resForm.lesson_id) {
      return onFlash('err', 'Select a lesson first.');
    }
    try {
      setUploadPct(0);
      const cat =
        resForm.resource_type === 'prompt'
          ? 'prompt'
          : resForm.resource_type === 'template'
          ? 'template'
          : 'pdf';
      const lesson = lessons.find((l) => l.id === resForm.lesson_id);
      const uploaded = await uploadFileToDriveResumable({
        file,
        scope: 'course_asset',
        courseId: selectedCourseId,
        moduleId: lesson?.module_id,
        category: cat,
        onProgress: setUploadPct,
      });
      await academyService.addLessonResource({
        lesson_id: resForm.lesson_id,
        course_id: selectedCourseId,
        title: resForm.title.trim() || file.name,
        resource_type: resForm.resource_type,
        drive_file_id: uploaded.id,
        mime_type: uploaded.mimeType,
        file_size_bytes: uploaded.size,
      });
      setResForm({ lesson_id: resForm.lesson_id, title: '', resource_type: 'pdf', external_url: '', drive_file_id: '' });
      await loadCurriculum(selectedCourseId);
      onFlash('ok', 'Resource uploaded to Drive and attached to lesson.');
    } catch (err: any) {
      onFlash('err', err.message);
    } finally {
      setUploadPct(null);
    }
  };

  const handleConnectDrive = async () => {
    try {
      const { authUrl } = await academyService.getDriveAuthUrl();
      window.location.href = authUrl;
    } catch (err: any) {
      onFlash('err', err.message);
    }
  };

  return (
    <div className="space-y-6">
      {/* OVERVIEW */}
      {activeTab === 'academy_overview' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-semibold">Academy Overview</h2>
              <p className="text-sm text-slate-500">
                Courses, Razorpay revenue, student enrollments, reviews, and certificates.
              </p>
            </div>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white shadow-sm px-3.5 py-2 text-xs hover:bg-slate-100"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Courses', value: metrics.courses },
              { label: 'Active Enrollments', value: metrics.enrollments },
              { label: 'Paid Revenue (INR)', value: `₹${metrics.revenueInr.toLocaleString('en-IN')}` },
              { label: 'Pending Reviews', value: metrics.pendingReviews },
              { label: 'Active Certificates', value: metrics.certificates },
            ].map((m) => (
              <div key={m.label} className="rounded-xl border border-slate-200 bg-white shadow-sm p-4">
                <p className="text-xs text-slate-500">{m.label}</p>
                <p className="text-xl font-semibold mt-1">{loading ? '—' : m.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <HardDrive className="w-5 h-5 text-[#4F46E5]" />
              <div>
                <p className="text-sm font-medium">
                  Google Drive Storage: {driveStatus.connection?.status === 'connected' ? 'Connected' : 'Not Connected'}
                </p>
                <p className="text-xs text-slate-500">
                  {driveStatus.connection?.connected_email || 'Connect Google Drive OAuth in Drive Settings to upload course videos & PDFs.'}
                </p>
              </div>
            </div>
            <Link
              to="/vault/courses"
              className="inline-flex items-center gap-1.5 text-xs text-[#4F46E5] hover:underline"
            >
              View Public Course Catalog <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* COURSE, MODULE, LESSON & RESOURCE BUILDER */}
      {activeTab === 'academy_courses' && (
        <div className="space-y-8">
          <h2 className="text-2xl font-semibold">Course &amp; Curriculum Builder</h2>

          {/* Create / Edit Course */}
          <form onSubmit={handleSaveCourse} className="rounded-xl border border-slate-200 bg-white shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">
                {courseForm.id ? 'Edit Course' : 'Create New Course'}
              </h3>
              {courseForm.id && (
                <button
                  type="button"
                  onClick={() => setCourseForm(EMPTY_COURSE)}
                  className="text-xs text-slate-500 underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <input
                required
                value={courseForm.title}
                onChange={(e) => setCourseForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Course Title *"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <input
                value={courseForm.slug}
                onChange={(e) => setCourseForm((p) => ({ ...p, slug: e.target.value }))}
                placeholder="Slug (auto if blank)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={0}
                value={courseForm.price_inr}
                onChange={(e) => setCourseForm((p) => ({ ...p, price_inr: Number(e.target.value) }))}
                placeholder="Price (INR)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
            </div>

            <textarea
              rows={2}
              value={courseForm.description}
              onChange={(e) => setCourseForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Course description..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
            />

            <div className="grid sm:grid-cols-4 gap-3">
              <select
                value={courseForm.difficulty}
                onChange={(e) => setCourseForm((p) => ({ ...p, difficulty: e.target.value as CourseDifficulty }))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              <input
                value={courseForm.estimated_duration}
                onChange={(e) => setCourseForm((p) => ({ ...p, estimated_duration: e.target.value }))}
                placeholder="Duration (e.g., 6 Weeks)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <select
                value={courseForm.status}
                onChange={(e) => setCourseForm((p) => ({ ...p, status: e.target.value as CourseStatus }))}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </select>
              <label className="flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={courseForm.certificate_enabled}
                  onChange={(e) => setCourseForm((p) => ({ ...p, certificate_enabled: e.target.checked }))}
                  className="accent-[#7c6cff]"
                />
                Certificate Eligible
              </label>
            </div>

            <div className="grid sm:grid-cols-3 gap-3">
              <input
                value={courseForm.thumbnail_url}
                onChange={(e) => setCourseForm((p) => ({ ...p, thumbnail_url: e.target.value }))}
                placeholder="Cover Thumbnail URL"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                value={courseForm.learning_objectives}
                onChange={(e) => setCourseForm((p) => ({ ...p, learning_objectives: e.target.value }))}
                placeholder="Learning objectives (one per line)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                value={courseForm.requirements}
                onChange={(e) => setCourseForm((p) => ({ ...p, requirements: e.target.value }))}
                placeholder="Requirements (one per line)"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-4 py-2 text-sm font-medium text-white"
            >
              <Plus className="w-4 h-4" /> {courseForm.id ? 'Update Course' : 'Save Course'}
            </button>
          </form>

          {/* Course List */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-200">
            {overview.courses.map((c) => (
              <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-sm">
                    {c.title} · ₹{Number(c.price_inr).toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-slate-500">
                    /{c.slug} · {c.difficulty} · {c.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(c.id)}
                    className={`px-3 py-1 rounded border ${
                      selectedCourseId === c.id
                        ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5] border-[#4F46E5]'
                        : 'border-slate-300 text-slate-500'
                    }`}
                  >
                    Manage Curriculum
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCourseForm({
                        id: c.id,
                        title: c.title,
                        slug: c.slug,
                        description: c.description || '',
                        thumbnail_url: c.thumbnail_url || '',
                        price_inr: Number(c.price_inr),
                        difficulty: c.difficulty,
                        estimated_duration: c.estimated_duration || '',
                        learning_objectives: (c.learning_objectives || []).join('\n'),
                        requirements: (c.requirements || []).join('\n'),
                        status: c.status,
                        certificate_enabled: c.certificate_enabled,
                      })
                    }
                    className="px-2.5 py-1 text-[#4F46E5]"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await academyService.saveCourse(
                        { status: c.status === 'published' ? 'draft' : 'published' },
                        c.id
                      );
                      await loadOverview();
                    }}
                    className="px-2.5 py-1 border border-slate-300 rounded"
                  >
                    {c.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!window.confirm(`Delete course "${c.title}"?`)) return;
                      await academyService.deleteCourse(c.id);
                      await loadOverview();
                    }}
                    className="px-2 py-1 text-rose-600"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
            {overview.courses.length === 0 && (
              <p className="p-6 text-sm text-slate-500">No courses created yet.</p>
            )}
          </div>

          {/* Module, Lesson & Resource Builder for Selected Course */}
          {selectedCourseId && courseMap.has(selectedCourseId) && (
            <div className="space-y-6 rounded-xl border border-slate-200 bg-white shadow-sm p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <h3 className="text-lg font-semibold">
                  Curriculum: {courseMap.get(selectedCourseId)?.title}
                </h3>
                {uploadPct !== null && (
                  <span className="text-xs font-medium text-indigo-600">
                    Uploading to Google Drive... {uploadPct}%
                  </span>
                )}
              </div>

              {/* Add Module */}
              <form onSubmit={handleAddModule} className="flex flex-wrap gap-2">
                <input
                  value={modTitle}
                  onChange={(e) => setModTitle(e.target.value)}
                  placeholder="New module title (e.g., Module 1: Architecture)"
                  className="flex-1 min-w-[220px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <button type="submit" className="rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-4 py-2 text-sm text-white">
                  Add Module
                </button>
              </form>

              {/* Modules (drag-and-drop reorder) & Lessons */}
              <div className="space-y-4">
                {modules.map((m) => {
                  const modLessons = lessons
                    .filter((l) => l.module_id === m.id)
                    .sort((a, b) => a.sort_order - b.sort_order);
                  return (
                    <div
                      key={m.id}
                      draggable
                      onDragStart={() => setDragModuleId(m.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (!dragModuleId || dragModuleId === m.id) return;
                        const copy = [...modules];
                        const from = copy.findIndex((x) => x.id === dragModuleId);
                        const to = copy.findIndex((x) => x.id === m.id);
                        const [moved] = copy.splice(from, 1);
                        copy.splice(to, 0, moved);
                        handleReorderModules(copy);
                        setDragModuleId(null);
                      }}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-medium text-sm">
                          <GripVertical className="w-4 h-4 text-slate-400 cursor-grab" />
                          <span>{m.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Delete module "${m.title}" and its lessons?`)) return;
                            await academyService.deleteModule(m.id);
                            await loadCurriculum(selectedCourseId);
                          }}
                          className="text-xs text-rose-600"
                        >
                          Delete Module
                        </button>
                      </div>

                      <div className="space-y-2 pl-5">
                        {modLessons.map((l, idx) => {
                          const lResources = resources.filter((r) => r.lesson_id === l.id);
                          return (
                            <div
                              key={l.id}
                              className="rounded-lg border border-slate-200 bg-white shadow-sm p-3 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-sm font-medium">
                                    {idx + 1}. {l.title}{' '}
                                    <span className="text-xs text-slate-500">
                                      ({formatDuration(l.video_duration_seconds)}) ·{' '}
                                      {l.is_compulsory ? 'Required' : 'Optional'}
                                      {l.is_preview ? ' · Free Preview' : ''}
                                    </span>
                                  </p>
                                  <p className="text-[11px] text-slate-400">
                                    Drive Video ID: {l.drive_file_id || 'Not uploaded'}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5 text-xs">
                                  <button type="button" onClick={() => handleMoveLesson(l, -1)} className="p-1 border border-slate-200 rounded">
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button type="button" onClick={() => handleMoveLesson(l, 1)} className="p-1 border border-slate-200 rounded">
                                    <ArrowDown className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLessonForm({
                                        id: l.id,
                                        module_id: l.module_id,
                                        title: l.title,
                                        description: l.description || '',
                                        drive_file_id: l.drive_file_id || '',
                                        video_duration_seconds: l.video_duration_seconds,
                                        is_compulsory: l.is_compulsory,
                                        is_preview: l.is_preview,
                                      })
                                    }
                                    className="px-2 py-1 text-[#4F46E5]"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await academyService.deleteLesson(l.id);
                                      await loadCurriculum(selectedCourseId);
                                    }}
                                    className="px-2 py-1 text-rose-600"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>

                              {lResources.length > 0 && (
                                <div className="space-y-1 border-t border-slate-200 pt-2">
                                  {lResources.map((r) => (
                                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                                      <span>
                                        [{r.resource_type}] {r.title}
                                      </span>
                                      <div className="flex gap-2">
                                        <button
                                          type="button"
                                          onClick={async () => {
                                            await academyService.removeResourceAssociation(r.id);
                                            await loadCurriculum(selectedCourseId);
                                            onFlash('ok', 'Resource link removed from course (Drive file kept).');
                                          }}
                                          className="text-amber-700 hover:underline"
                                        >
                                          Remove from course
                                        </button>
                                        {r.drive_file_id && (
                                          <button
                                            type="button"
                                            onClick={async () => {
                                              if (!window.confirm('Permanently delete this file from Google Drive AND database?')) return;
                                              await academyService.deleteDriveFile(r.drive_file_id);
                                              await academyService.removeResourceAssociation(r.id);
                                              await loadCurriculum(selectedCourseId);
                                              onFlash('ok', 'Deleted from Google Drive.');
                                            }}
                                            className="text-rose-600 hover:underline"
                                          >
                                            Delete from Drive
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Add / Edit Lesson Form */}
              <form onSubmit={handleSaveLesson} className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <h4 className="text-sm font-semibold">
                  {lessonForm.id ? 'Edit Lesson' : 'Add Lesson'}
                </h4>
                <div className="grid sm:grid-cols-3 gap-3">
                  <select
                    required
                    value={lessonForm.module_id}
                    onChange={(e) => setLessonForm((p) => ({ ...p, module_id: e.target.value }))}
                    className="rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-sm"
                  >
                    <option value="">Select Module *</option>
                    {modules.map((m) => (
                      <option key={m.id} value={m.id}>{m.title}</option>
                    ))}
                  </select>
                  <input
                    required
                    value={lessonForm.title}
                    onChange={(e) => setLessonForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Lesson Title *"
                    className="rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    value={lessonForm.video_duration_seconds}
                    onChange={(e) => setLessonForm((p) => ({ ...p, video_duration_seconds: Number(e.target.value) }))}
                    placeholder="Duration (seconds)"
                    className="rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-sm"
                  />
                </div>
                <input
                  value={lessonForm.description}
                  onChange={(e) => setLessonForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Lesson summary"
                  className="w-full rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-sm"
                />
                <div className="grid sm:grid-cols-2 gap-3 items-center">
                  <input
                    value={lessonForm.drive_file_id}
                    onChange={(e) => setLessonForm((p) => ({ ...p, drive_file_id: e.target.value }))}
                    placeholder="Google Drive Video File ID (or upload below)"
                    className="rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-sm"
                  />
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer rounded-lg border border-slate-300 px-3 py-2 hover:bg-slate-100">
                    <Upload className="w-4 h-4 text-[#4F46E5]" />
                    <span>Upload Video to Drive (Resumable)</span>
                    <input
                      type="file"
                      accept="video/*"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleVideoFileUpload(e.target.files[0])}
                    />
                  </label>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={lessonForm.is_compulsory}
                      onChange={(e) => setLessonForm((p) => ({ ...p, is_compulsory: e.target.checked }))}
                    />
                    Required for completion
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={lessonForm.is_preview}
                      onChange={(e) => setLessonForm((p) => ({ ...p, is_preview: e.target.checked }))}
                    />
                    Free preview lesson
                  </label>
                </div>
                <button type="submit" className="rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-4 py-2 text-xs font-medium text-white">
                  {lessonForm.id ? 'Update Lesson' : 'Save Lesson'}
                </button>
              </form>

              {/* Attach Learning Resource */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <h4 className="text-sm font-semibold">Attach Lesson Resource (Drive or Link)</h4>
                <div className="grid sm:grid-cols-4 gap-2">
                  <select
                    value={resForm.lesson_id}
                    onChange={(e) => setResForm((p) => ({ ...p, lesson_id: e.target.value }))}
                    className="rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-xs"
                  >
                    <option value="">Select Lesson *</option>
                    {lessons.map((l) => (
                      <option key={l.id} value={l.id}>{l.title}</option>
                    ))}
                  </select>
                  <input
                    value={resForm.title}
                    onChange={(e) => setResForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Resource Title"
                    className="rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-xs"
                  />
                  <select
                    value={resForm.resource_type}
                    onChange={(e) => setResForm((p) => ({ ...p, resource_type: e.target.value as AcademyResourceType }))}
                    className="rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-xs"
                  >
                    <option value="pdf">PDF</option>
                    <option value="prompt">Prompt Pack</option>
                    <option value="template">Template</option>
                    <option value="document">Document</option>
                    <option value="external_link">External URL</option>
                  </select>
                  {resForm.resource_type === 'external_link' ? (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!resForm.lesson_id || !resForm.external_url.trim()) return;
                        await academyService.addLessonResource({
                          lesson_id: resForm.lesson_id,
                          course_id: selectedCourseId,
                          title: resForm.title || 'External Link',
                          resource_type: 'external_link',
                          external_url: resForm.external_url.trim(),
                        });
                        setResForm({ ...resForm, title: '', external_url: '' });
                        await loadCurriculum(selectedCourseId);
                        onFlash('ok', 'External link attached.');
                      }}
                      className="rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-3 py-2 text-xs text-white"
                    >
                      Attach Link
                    </button>
                  ) : (
                    <label className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-3 py-2 text-xs text-white cursor-pointer">
                      <Upload className="w-3.5 h-3.5" /> Upload File
                      <input
                        type="file"
                        className="hidden"
                        onChange={(e) => e.target.files?.[0] && handleResourceUpload(e.target.files[0])}
                      />
                    </label>
                  )}
                </div>
                {resForm.resource_type === 'external_link' && (
                  <input
                    value={resForm.external_url}
                    onChange={(e) => setResForm((p) => ({ ...p, external_url: e.target.value }))}
                    placeholder="https://..."
                    className="w-full rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-xs"
                  />
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* STUDENTS & ENROLLMENTS */}
      {activeTab === 'academy_students' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-[#0F172A]">Students &amp; Course Access</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Activate or deactivate courses, remove enrollments, or manage student and admin accounts.
              </p>
            </div>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-1.5 text-xs font-medium hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {/* Quick Course Activation Bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Quick Course Activation
            </p>
            <div className="grid sm:grid-cols-12 gap-2.5 items-center">
              <select
                value={quickUserId}
                onChange={(e) => setQuickUserId(e.target.value)}
                className="sm:col-span-5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#0F172A] focus:border-[#4F46E5] outline-none"
              >
                <option value="">Select user / learner...</option>
                {overview.students.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.full_name || 'Learner'} ({st.email})
                  </option>
                ))}
              </select>
              <select
                value={quickCourseId}
                onChange={(e) => setQuickCourseId(e.target.value)}
                className="sm:col-span-5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#0F172A] focus:border-[#4F46E5] outline-none"
              >
                <option value="">Select course to activate...</option>
                {overview.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} (₹{Number(c.price_inr).toLocaleString('en-IN')})
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={async () => {
                  if (!quickUserId || !quickCourseId) {
                    onFlash('err', 'Select both a user and a course first.');
                    return;
                  }
                  try {
                    await academyService.grantEnrollment(quickUserId, quickCourseId);
                    await loadOverview();
                    const u = studentMap.get(quickUserId);
                    const cr = courseMap.get(quickCourseId);
                    onFlash('ok', `Activated "${cr?.title || 'course'}" for ${u?.email || 'user'}.`);
                    setQuickCourseId('');
                  } catch (err: any) {
                    onFlash('err', err.message);
                  }
                }}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] px-3 py-2 text-xs font-semibold text-white cursor-pointer transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5" /> Activate
              </button>
            </div>
          </div>

          {/* Search & Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={studentSearch}
                onChange={(e) => setStudentSearch(e.target.value)}
                placeholder="Search by name or email..."
                className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-xs text-[#0F172A] focus:border-[#4F46E5] outline-none"
              />
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1 text-xs">
              {(['all', 'student', 'superadmin'] as const).map((rf) => (
                <button
                  key={rf}
                  type="button"
                  onClick={() => setRoleFilter(rf)}
                  className={`rounded-md px-3 py-1 font-medium capitalize cursor-pointer transition ${
                    roleFilter === rf
                      ? 'bg-[#4F46E5] text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {rf === 'all' ? 'All Users' : rf === 'student' ? 'Students' : 'Admins'}
                </button>
              ))}
            </div>
          </div>

          {/* Registered Learners & Admins */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-600">
              Users &amp; Course Access ({filteredStudents.length} shown •{' '}
              {overview.students.filter((s) => s.role === 'student' || !s.role).length} students)
            </div>
            <table className="w-full min-w-[820px] text-sm text-left">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Courses (Activate / Deactivate / Delete)</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Account</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredStudents.map((st) => {
                  const userEnrs = overview.enrollments.filter((e) => e.user_id === st.id);
                  const roleLabel = st.role || 'student';
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 align-top">
                        <p className="font-semibold text-[#0F172A]">{st.full_name || 'Learner'}</p>
                        <p className="text-xs text-slate-500">{st.email}</p>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            roleLabel === 'student'
                              ? 'bg-sky-50 text-sky-700 border border-sky-200'
                              : 'bg-indigo-50 text-[#4F46E5] border border-indigo-200'
                          }`}
                        >
                          {roleLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {userEnrs.map((enr) => {
                            const cr = courseMap.get(enr.course_id);
                            const isActive = enr.status === 'active';
                            return (
                              <div
                                key={enr.id}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs ${
                                  isActive
                                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                    : 'border-amber-200 bg-amber-50 text-amber-800'
                                }`}
                              >
                                <span className="font-medium max-w-[160px] truncate">
                                  {cr?.title || 'Course'}
                                </span>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      await academyService.toggleEnrollmentStatus(
                                        enr.id,
                                        isActive ? 'revoked' : 'active',
                                        isActive ? 'Deactivated by admin' : ''
                                      );
                                      await loadOverview();
                                      onFlash(
                                        'ok',
                                        `${isActive ? 'Deactivated' : 'Activated'} "${cr?.title || 'course'}" for ${st.email}.`
                                      );
                                    } catch (err: any) {
                                      onFlash('err', err.message);
                                    }
                                  }}
                                  className="hover:opacity-75 cursor-pointer"
                                  title={isActive ? 'Deactivate course access' : 'Activate course access'}
                                >
                                  {isActive ? (
                                    <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                                  ) : (
                                    <PlayCircle className="w-3.5 h-3.5 text-emerald-700" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (
                                      !window.confirm(
                                        `Delete "${cr?.title || 'course'}" enrollment for ${st.email}? Progress for this course will also be deleted.`
                                      )
                                    ) {
                                      return;
                                    }
                                    try {
                                      await academyService.deleteEnrollment(enr.id);
                                      await loadOverview();
                                      onFlash('ok', `Removed "${cr?.title || 'course'}" from ${st.email}.`);
                                    } catch (err: any) {
                                      onFlash('err', err.message);
                                    }
                                  }}
                                  className="text-rose-600 hover:text-rose-800 cursor-pointer"
                                  title="Delete course enrollment"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            );
                          })}
                          {overview.courses.length > 0 && (
                            <select
                              defaultValue=""
                              onChange={async (e) => {
                                const cid = e.target.value;
                                e.target.value = '';
                                if (!cid) return;
                                try {
                                  await academyService.grantEnrollment(st.id, cid);
                                  await loadOverview();
                                  onFlash('ok', `Activated course access for ${st.email}.`);
                                } catch (err: any) {
                                  onFlash('err', err.message);
                                }
                              }}
                              className="rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-xs text-[#0F172A]"
                            >
                              <option value="">+ Activate course...</option>
                              {overview.courses.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.title}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 align-top">
                        {st.created_at ? new Date(st.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-right align-top">
                        <button
                          type="button"
                          onClick={async () => {
                            if (
                              !window.confirm(
                                `Delete ${roleLabel} "${st.email}" permanently? This removes their account, enrollments, and progress.`
                              )
                            ) {
                              return;
                            }
                            try {
                              await academyService.deleteUser(st.id);
                              await loadOverview();
                              onFlash('ok', `Deleted ${st.email}.`);
                            } catch (err: any) {
                              onFlash('err', err.message);
                            }
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                          title={`Delete ${st.email}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Delete User
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-sm text-slate-500">
                      No matching users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* All Course Enrollments */}
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 text-xs font-semibold uppercase tracking-wider text-slate-600">
              All Course Enrollments ({overview.enrollments.length})
            </div>
            <table className="w-full min-w-[680px] text-sm text-left">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Unlocked</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {overview.enrollments.map((enr) => {
                  const st = studentMap.get(enr.user_id);
                  const cr = courseMap.get(enr.course_id);
                  const isActive = enr.status === 'active';
                  return (
                    <tr key={enr.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#0F172A]">{st?.full_name || enr.user_id}</p>
                        <p className="text-xs text-slate-500">{st?.email}</p>
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0F172A]">{cr?.title || enr.course_id}</td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {isActive ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {new Date(enr.unlocked_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              const nextStatus = isActive ? 'revoked' : 'active';
                              try {
                                await academyService.toggleEnrollmentStatus(
                                  enr.id,
                                  nextStatus,
                                  nextStatus === 'revoked' ? 'Deactivated by admin' : ''
                                );
                                await loadOverview();
                                onFlash(
                                  'ok',
                                  `${nextStatus === 'active' ? 'Activated' : 'Deactivated'} enrollment.`
                                );
                              } catch (err: any) {
                                onFlash('err', err.message);
                              }
                            }}
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium cursor-pointer border ${
                              isActive
                                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            }`}
                          >
                            {isActive ? 'Deactivate' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  `Delete enrollment "${cr?.title || 'course'}" for ${st?.email || 'student'} permanently?`
                                )
                              ) {
                                return;
                              }
                              try {
                                await academyService.deleteEnrollment(enr.id);
                                await loadOverview();
                                onFlash('ok', 'Enrollment deleted.');
                              } catch (err: any) {
                                onFlash('err', err.message);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {overview.enrollments.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-sm text-slate-500">
                      No course enrollments yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* COUPON CODES */}
      {activeTab === 'academy_coupons' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-[#0F172A] flex items-center gap-2">
                <Tag className="w-5 h-5 text-[#4F46E5]" />
                <span>Coupon Codes</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Create percentage or flat INR discount codes (use 100% off for instant free scholarship unlock).
              </p>
            </div>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-1.5 text-xs font-medium hover:bg-slate-50 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingCoupon(true);
              try {
                await academyService.saveCoupon({
                  code: couponForm.code.trim().toUpperCase(),
                  discount_type: couponForm.discount_type,
                  discount_value: Number(couponForm.discount_value),
                  course_id: couponForm.course_id || null,
                  max_uses: couponForm.max_uses ? Number(couponForm.max_uses) : null,
                  expires_at: couponForm.expires_at || null,
                  is_active: true,
                });
                setCouponForm({
                  code: '',
                  discount_type: 'percent',
                  discount_value: 20,
                  course_id: '',
                  max_uses: '',
                  expires_at: '',
                });
                await loadOverview();
                onFlash('ok', 'Coupon code created.');
              } catch (err: any) {
                onFlash('err', err.message);
              } finally {
                setSavingCoupon(false);
              }
            }}
            className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm space-y-4"
          >
            <h3 className="text-sm font-semibold text-[#0F172A]">Create New Coupon</h3>
            <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Code *</label>
                <input
                  required
                  value={couponForm.code}
                  onChange={(e) =>
                    setCouponForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                  }
                  placeholder="FLUX50"
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-mono uppercase text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Discount Type</label>
                <select
                  value={couponForm.discount_type}
                  onChange={(e) =>
                    setCouponForm((p) => ({
                      ...p,
                      discount_type: e.target.value as 'percent' | 'fixed',
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#0F172A]"
                >
                  <option value="percent">% Percentage Off</option>
                  <option value="fixed">₹ Flat INR Off</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">
                  {couponForm.discount_type === 'percent' ? 'Percent (1-100) *' : 'INR Off *'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={couponForm.discount_type === 'percent' ? 100 : undefined}
                  required
                  value={couponForm.discount_value}
                  onChange={(e) =>
                    setCouponForm((p) => ({ ...p, discount_value: Number(e.target.value) }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Course Scope</label>
                <select
                  value={couponForm.course_id}
                  onChange={(e) => setCouponForm((p) => ({ ...p, course_id: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#0F172A]"
                >
                  <option value="">All Courses</option>
                  {overview.courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Max Uses</label>
                <input
                  type="number"
                  min={1}
                  value={couponForm.max_uses}
                  onChange={(e) => setCouponForm((p) => ({ ...p, max_uses: e.target.value }))}
                  placeholder="Unlimited"
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#0F172A]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-500 mb-1">Expires On</label>
                <input
                  type="date"
                  value={couponForm.expires_at}
                  onChange={(e) => setCouponForm((p) => ({ ...p, expires_at: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-[#0F172A]"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={savingCoupon}
              className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] px-4 py-2 text-xs font-semibold text-white cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-4 h-4" /> {savingCoupon ? 'Creating...' : 'Create Coupon'}
            </button>
          </form>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm text-left">
              <thead className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Discount</th>
                  <th className="px-4 py-3">Scope</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {overview.coupons.map((cp) => {
                  const scopedCourse = cp.course_id ? courseMap.get(cp.course_id) : null;
                  return (
                    <tr key={cp.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3">
                        <span className="inline-flex rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-bold text-[#4F46E5]">
                          {cp.code}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-[#0F172A]">
                        {cp.discount_type === 'percent'
                          ? `${cp.discount_value}% OFF`
                          : `₹${Number(cp.discount_value).toLocaleString('en-IN')} OFF`}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {scopedCourse ? scopedCourse.title : 'All Courses'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600">
                        {cp.used_count} / {cp.max_uses ?? '∞'}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {cp.expires_at ? new Date(cp.expires_at).toLocaleDateString() : 'Never'}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                            cp.is_active
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {cp.is_active ? 'Active' : 'Paused'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await academyService.toggleCoupon(cp.id, !cp.is_active);
                                await loadOverview();
                              } catch (err: any) {
                                onFlash('err', err.message);
                              }
                            }}
                            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            {cp.is_active ? 'Pause' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!window.confirm(`Delete coupon "${cp.code}"?`)) return;
                              try {
                                await academyService.deleteCoupon(cp.id);
                                await loadOverview();
                                onFlash('ok', `Deleted coupon ${cp.code}.`);
                              } catch (err: any) {
                                onFlash('err', err.message);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {overview.coupons.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-4 py-6 text-center text-sm text-slate-500">
                      No coupons created yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* RAZORPAY PAYMENTS */}
      {activeTab === 'academy_payments' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#4F46E5]" />
            <h2 className="text-2xl font-bold text-[#0F172A]">Razorpay Payments &amp; Refunds</h2>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm text-left">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Order / Payment ID</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Refund</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {overview.orders.map((o: any) => {
                  const st = studentMap.get(o.user_id);
                  const cr = courseMap.get(o.course_id);
                  return (
                    <tr key={o.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{st?.full_name || 'Student'}</p>
                        <p className="text-xs text-slate-500">{st?.email}</p>
                      </td>
                      <td className="px-4 py-3">{cr?.title || o.course_id}</td>
                      <td className="px-4 py-3 text-xs font-mono">
                        <div>{o.internal_order_ref}</div>
                        <div className="text-slate-500">{o.razorpay_order_id}</div>
                        <div className="text-indigo-600">{o.razorpay_payment_id || (o.amount_paise === 0 ? 'Free Coupon' : 'Pending')}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div>₹{(o.amount_paise / 100).toLocaleString('en-IN')} {o.currency}</div>
                        {o.coupon_code && (
                          <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-indigo-50 px-1.5 py-0.5 text-[10px] font-mono text-[#4F46E5]">
                            {o.coupon_code} (-₹{Math.round((o.discount_paise || 0) / 100)})
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs">{o.status}</td>
                      <td className="px-4 py-3 text-right">
                        {o.status === 'paid' && (
                          <button
                            type="button"
                            onClick={async () => {
                              const reason = window.prompt('Enter refund reason (full refund will revoke course access):');
                              if (!reason) return;
                              try {
                                await academyService.issueRefund(o.id, reason, true);
                                await loadOverview();
                                onFlash('ok', 'Refund processed with Razorpay.');
                              } catch (err: any) {
                                onFlash('err', err.message);
                              }
                            }}
                            className="text-xs text-rose-600 hover:underline"
                          >
                            Issue Refund
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* PROJECT SUBMISSIONS & REVIEWS */}
      {activeTab === 'academy_reviews' && (
        <div className="space-y-4">
          <h2 className="text-2xl font-semibold">Project Submissions &amp; Reviews</h2>
          <div className="space-y-4">
            {overview.submissions.map((sub) => {
              const st = studentMap.get(sub.user_id);
              const cr = courseMap.get(sub.course_id);
              const draft = reviewFeedback[sub.id] ?? sub.latest_feedback ?? '';
              return (
                <div key={sub.id} className="rounded-xl border border-slate-200 bg-white shadow-sm p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-base">
                        {sub.project_name} <span className="text-xs text-[#4F46E5]">({sub.status})</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {st?.full_name} ({st?.email}) · {cr?.title} · Attempt #{sub.submission_number}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <a
                        href={sub.live_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-1 hover:bg-slate-100"
                      >
                        Live URL <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={sub.github_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-slate-300 px-3 py-1 hover:bg-slate-100"
                      >
                        GitHub Repo <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700">{sub.description}</p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={draft}
                      onChange={(e) => setReviewFeedback((p) => ({ ...p, [sub.id]: e.target.value }))}
                      placeholder="Reviewer feedback for student..."
                      className="flex-1 min-w-[240px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
                    />
                    {(['under_review', 'changes_requested', 'approved', 'rejected'] as const).map((dec) => (
                      <button
                        key={dec}
                        type="button"
                        onClick={async () => {
                          try {
                            await academyService.reviewSubmission(sub.id, dec, draft);
                            await loadOverview();
                            onFlash('ok', `Submission marked ${dec}.${dec === 'approved' ? ' Certificate issued!' : ''}`);
                          } catch (err: any) {
                            onFlash('err', err.message);
                          }
                        }}
                        className={`rounded-lg px-3 py-2 text-xs font-medium ${
                          dec === 'approved'
                            ? 'bg-emerald-600 text-white'
                            : dec === 'rejected'
                            ? 'bg-rose-600 hover:bg-rose-700 text-white cursor-pointer'
                            : 'border border-slate-300 text-slate-700 hover:bg-slate-100 cursor-pointer'
                        }`}
                      >
                        {dec.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
            {overview.submissions.length === 0 && (
              <p className="text-sm text-slate-500 rounded-xl border border-slate-200 bg-white shadow-sm p-6">
                No student project submissions yet.
              </p>
            )}
          </div>
        </div>
      )}

      {/* CERTIFICATES */}
      {activeTab === 'academy_certificates' && (
        <div className="space-y-4">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-[#4F46E5]" />
            <h2 className="text-2xl font-semibold">Certificates</h2>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-200">
            {overview.certificates.map((cert) => (
              <div key={cert.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">
                    {cert.certificate_number} · {cert.student_name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {cert.course_title} · Issued {new Date(cert.issued_at).toLocaleDateString()} · Status: {cert.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Link
                    to={`/verify/${cert.verification_token}`}
                    target="_blank"
                    className="rounded border border-slate-300 px-3 py-1 hover:bg-slate-100"
                  >
                    Public Verify
                  </Link>
                  <button
                    type="button"
                    onClick={() => academyService.downloadCertificatePdf(cert.id, cert.certificate_number)}
                    className="rounded bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-3 py-1 text-white"
                  >
                    Download PDF
                  </button>
                  {cert.status === 'active' && (
                    <button
                      type="button"
                      onClick={async () => {
                        const reason = window.prompt('Revocation reason:');
                        if (!reason) return;
                        await academyService.revokeCertificate(cert.id, reason);
                        await loadOverview();
                        onFlash('ok', 'Certificate revoked.');
                      }}
                      className="rounded border border-rose-200 bg-rose-50 px-3 py-1 text-rose-700 hover:bg-rose-100 cursor-pointer"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
            {overview.certificates.length === 0 && (
              <p className="p-6 text-sm text-slate-500">No certificates issued yet.</p>
            )}
          </div>
        </div>
      )}

      {/* GOOGLE DRIVE INTEGRATION & ACADEMY SETTINGS */}
      {activeTab === 'academy_drive' && (
        <div className="space-y-6 max-w-2xl">
          <h2 className="text-2xl font-semibold">Google Drive &amp; Academy Settings</h2>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FolderOpen className="w-5 h-5 text-[#4F46E5]" />
                <div>
                  <p className="text-sm font-semibold">Google Drive OAuth 2.0 Storage</p>
                  <p className="text-xs text-slate-500">
                    Status: {driveStatus.connection?.status || 'disconnected'}
                    {driveStatus.connection?.connected_email ? ` (${driveStatus.connection.connected_email})` : ''}
                  </p>
                </div>
              </div>
              {driveStatus.connection?.status === 'connected' ? (
                <button
                  type="button"
                  onClick={async () => {
                    await academyService.disconnectDrive();
                    await loadOverview();
                    onFlash('ok', 'Google Drive disconnected.');
                  }}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-100 cursor-pointer"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConnectDrive}
                  className="rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-4 py-2 text-xs font-medium text-white"
                >
                  Connect Google Drive
                </button>
              )}
            </div>

            {!driveStatus.oauthConfigured && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Set <code>GOOGLE_OAUTH_CLIENT_ID</code> and <code>GOOGLE_OAUTH_CLIENT_SECRET</code> in your
                  server environment variables before connecting Google Drive.
                </span>
              </div>
            )}

            {driveStatus.connection?.root_folder_id && (
              <div className="text-xs text-slate-500 space-y-1 border-t border-slate-200 pt-3 font-mono">
                <div>Root (`Fluxora Academy`): {driveStatus.connection.root_folder_id}</div>
                <div>Courses Folder: {driveStatus.connection.courses_folder_id}</div>
                <div>Projects Folder: {driveStatus.connection.projects_folder_id}</div>
                <div>Certificates Folder: {driveStatus.connection.certificates_folder_id}</div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-6 space-y-2 text-xs text-slate-500">
            <p className="text-sm font-semibold text-[#0F172A]">Razorpay Webhook Endpoint</p>
            <p>Configure this URL in Razorpay Dashboard → Webhooks (events: <code>payment.authorized</code>, <code>payment.captured</code>, <code>payment.failed</code>, <code>order.paid</code>, <code>refund.created</code>, <code>refund.processed</code>):</p>
            <code className="block rounded bg-slate-50 p-2 text-indigo-600">
              {window.location.origin}/api/academy/razorpay-webhook
            </code>
          </div>
        </div>
      )}
    </div>
  );
}
