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
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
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
  }>({
    courses: [],
    enrollments: [],
    orders: [],
    submissions: [],
    certificates: [],
    refunds: [],
    students: [],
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
              <p className="text-sm text-[#9ca3af]">
                Courses, Razorpay revenue, student enrollments, reviews, and certificates.
              </p>
            </div>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#12141a] px-3.5 py-2 text-xs hover:bg-white/5"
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
              <div key={m.label} className="rounded-xl border border-white/10 bg-[#12141a] p-4">
                <p className="text-xs text-[#9ca3af]">{m.label}</p>
                <p className="text-xl font-semibold mt-1">{loading ? '—' : m.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-white/10 bg-[#12141a] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <HardDrive className="w-5 h-5 text-[#7c6cff]" />
              <div>
                <p className="text-sm font-medium">
                  Google Drive Storage: {driveStatus.connection?.status === 'connected' ? 'Connected' : 'Not Connected'}
                </p>
                <p className="text-xs text-[#9ca3af]">
                  {driveStatus.connection?.connected_email || 'Connect Google Drive OAuth in Drive Settings to upload course videos & PDFs.'}
                </p>
              </div>
            </div>
            <Link
              to="/vault/courses"
              className="inline-flex items-center gap-1.5 text-xs text-[#7c6cff] hover:underline"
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
          <form onSubmit={handleSaveCourse} className="rounded-xl border border-white/10 bg-[#12141a] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold">
                {courseForm.id ? 'Edit Course' : 'Create New Course'}
              </h3>
              {courseForm.id && (
                <button
                  type="button"
                  onClick={() => setCourseForm(EMPTY_COURSE)}
                  className="text-xs text-[#9ca3af] underline"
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
                className="rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-sm"
              />
              <input
                value={courseForm.slug}
                onChange={(e) => setCourseForm((p) => ({ ...p, slug: e.target.value }))}
                placeholder="Slug (auto if blank)"
                className="rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-sm"
              />
              <input
                type="number"
                min={0}
                value={courseForm.price_inr}
                onChange={(e) => setCourseForm((p) => ({ ...p, price_inr: Number(e.target.value) }))}
                placeholder="Price (INR)"
                className="rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-sm"
              />
            </div>

            <textarea
              rows={2}
              value={courseForm.description}
              onChange={(e) => setCourseForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="Course description..."
              className="w-full rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-sm"
            />

            <div className="grid sm:grid-cols-4 gap-3">
              <select
                value={courseForm.difficulty}
                onChange={(e) => setCourseForm((p) => ({ ...p, difficulty: e.target.value as CourseDifficulty }))}
                className="rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-sm"
              >
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </select>
              <input
                value={courseForm.estimated_duration}
                onChange={(e) => setCourseForm((p) => ({ ...p, estimated_duration: e.target.value }))}
                placeholder="Duration (e.g., 6 Weeks)"
                className="rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-sm"
              />
              <select
                value={courseForm.status}
                onChange={(e) => setCourseForm((p) => ({ ...p, status: e.target.value as CourseStatus }))}
                className="rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-sm"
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
                className="rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-sm"
              />
              <textarea
                rows={2}
                value={courseForm.learning_objectives}
                onChange={(e) => setCourseForm((p) => ({ ...p, learning_objectives: e.target.value }))}
                placeholder="Learning objectives (one per line)"
                className="rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-xs"
              />
              <textarea
                rows={2}
                value={courseForm.requirements}
                onChange={(e) => setCourseForm((p) => ({ ...p, requirements: e.target.value }))}
                placeholder="Requirements (one per line)"
                className="rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-xs"
              />
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-[#7c6cff] px-4 py-2 text-sm font-medium text-white"
            >
              <Plus className="w-4 h-4" /> {courseForm.id ? 'Update Course' : 'Save Course'}
            </button>
          </form>

          {/* Course List */}
          <div className="rounded-xl border border-white/10 bg-[#12141a] divide-y divide-white/10">
            {overview.courses.map((c) => (
              <div key={c.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-sm">
                    {c.title} · ₹{Number(c.price_inr).toLocaleString('en-IN')}
                  </p>
                  <p className="text-xs text-[#9ca3af]">
                    /{c.slug} · {c.difficulty} · {c.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedCourseId(c.id)}
                    className={`px-3 py-1 rounded border ${
                      selectedCourseId === c.id
                        ? 'border-[#7c6cff] bg-[#7c6cff]/20 text-white'
                        : 'border-white/15 text-[#9ca3af]'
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
                    className="px-2.5 py-1 text-[#7c6cff]"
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
                    className="px-2.5 py-1 border border-white/15 rounded"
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
                    className="px-2 py-1 text-red-400"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
            {overview.courses.length === 0 && (
              <p className="p-6 text-sm text-[#9ca3af]">No courses created yet.</p>
            )}
          </div>

          {/* Module, Lesson & Resource Builder for Selected Course */}
          {selectedCourseId && courseMap.has(selectedCourseId) && (
            <div className="space-y-6 rounded-xl border border-white/10 bg-[#12141a] p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                <h3 className="text-lg font-semibold">
                  Curriculum: {courseMap.get(selectedCourseId)?.title}
                </h3>
                {uploadPct !== null && (
                  <span className="text-xs font-medium text-[#4cc9f0]">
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
                  className="flex-1 min-w-[220px] rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-sm"
                />
                <button type="submit" className="rounded-lg bg-[#7c6cff] px-4 py-2 text-sm text-white">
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
                      className="rounded-xl border border-white/10 bg-[#08090a] p-4 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 font-medium text-sm">
                          <GripVertical className="w-4 h-4 text-[#6b7280] cursor-grab" />
                          <span>{m.title}</span>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Delete module "${m.title}" and its lessons?`)) return;
                            await academyService.deleteModule(m.id);
                            await loadCurriculum(selectedCourseId);
                          }}
                          className="text-xs text-red-400"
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
                              className="rounded-lg border border-white/10 bg-[#12141a] p-3 space-y-2"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-sm font-medium">
                                    {idx + 1}. {l.title}{' '}
                                    <span className="text-xs text-[#9ca3af]">
                                      ({formatDuration(l.video_duration_seconds)}) ·{' '}
                                      {l.is_compulsory ? 'Required' : 'Optional'}
                                      {l.is_preview ? ' · Free Preview' : ''}
                                    </span>
                                  </p>
                                  <p className="text-[11px] text-[#6b7280]">
                                    Drive Video ID: {l.drive_file_id || 'Not uploaded'}
                                  </p>
                                </div>
                                <div className="flex items-center gap-1.5 text-xs">
                                  <button type="button" onClick={() => handleMoveLesson(l, -1)} className="p-1 border border-white/10 rounded">
                                    <ArrowUp className="w-3.5 h-3.5" />
                                  </button>
                                  <button type="button" onClick={() => handleMoveLesson(l, 1)} className="p-1 border border-white/10 rounded">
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
                                    className="px-2 py-1 text-[#7c6cff]"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      await academyService.deleteLesson(l.id);
                                      await loadCurriculum(selectedCourseId);
                                    }}
                                    className="px-2 py-1 text-red-400"
                                  >
                                    Delete
                                  </button>
                                </div>
                              </div>

                              {lResources.length > 0 && (
                                <div className="space-y-1 border-t border-white/10 pt-2">
                                  {lResources.map((r) => (
                                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#9ca3af]">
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
                                          className="text-amber-300 hover:underline"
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
                                            className="text-red-400 hover:underline"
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
              <form onSubmit={handleSaveLesson} className="rounded-xl border border-white/10 bg-[#08090a] p-4 space-y-3">
                <h4 className="text-sm font-semibold">
                  {lessonForm.id ? 'Edit Lesson' : 'Add Lesson'}
                </h4>
                <div className="grid sm:grid-cols-3 gap-3">
                  <select
                    required
                    value={lessonForm.module_id}
                    onChange={(e) => setLessonForm((p) => ({ ...p, module_id: e.target.value }))}
                    className="rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-sm"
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
                    className="rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    value={lessonForm.video_duration_seconds}
                    onChange={(e) => setLessonForm((p) => ({ ...p, video_duration_seconds: Number(e.target.value) }))}
                    placeholder="Duration (seconds)"
                    className="rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-sm"
                  />
                </div>
                <input
                  value={lessonForm.description}
                  onChange={(e) => setLessonForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Lesson summary"
                  className="w-full rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-sm"
                />
                <div className="grid sm:grid-cols-2 gap-3 items-center">
                  <input
                    value={lessonForm.drive_file_id}
                    onChange={(e) => setLessonForm((p) => ({ ...p, drive_file_id: e.target.value }))}
                    placeholder="Google Drive Video File ID (or upload below)"
                    className="rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-sm"
                  />
                  <label className="inline-flex items-center gap-2 text-xs cursor-pointer rounded-lg border border-white/15 px-3 py-2 hover:bg-white/5">
                    <Upload className="w-4 h-4 text-[#7c6cff]" />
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
                <button type="submit" className="rounded-lg bg-[#7c6cff] px-4 py-2 text-xs font-medium text-white">
                  {lessonForm.id ? 'Update Lesson' : 'Save Lesson'}
                </button>
              </form>

              {/* Attach Learning Resource */}
              <div className="rounded-xl border border-white/10 bg-[#08090a] p-4 space-y-3">
                <h4 className="text-sm font-semibold">Attach Lesson Resource (Drive or Link)</h4>
                <div className="grid sm:grid-cols-4 gap-2">
                  <select
                    value={resForm.lesson_id}
                    onChange={(e) => setResForm((p) => ({ ...p, lesson_id: e.target.value }))}
                    className="rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-xs"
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
                    className="rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-xs"
                  />
                  <select
                    value={resForm.resource_type}
                    onChange={(e) => setResForm((p) => ({ ...p, resource_type: e.target.value as AcademyResourceType }))}
                    className="rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-xs"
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
                      className="rounded-lg bg-[#7c6cff] px-3 py-2 text-xs text-white"
                    >
                      Attach Link
                    </button>
                  ) : (
                    <label className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#7c6cff] px-3 py-2 text-xs text-white cursor-pointer">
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
                    className="w-full rounded-lg border border-white/10 bg-[#12141a] px-3 py-2 text-xs"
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
            <h2 className="text-2xl font-semibold">Students &amp; Enrollments</h2>
            <button
              type="button"
              onClick={loadOverview}
              className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-[#12141a] px-3 py-1.5 text-xs hover:bg-white/5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
          </div>

          {/* Registered Learners & Admins */}
          <div className="rounded-xl border border-white/10 bg-[#12141a] overflow-x-auto">
            <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              Users &amp; Learners ({overview.students.length} total • {overview.students.filter((s) => s.role === 'student' || !s.role).length} students)
            </div>
            <table className="w-full min-w-[740px] text-sm text-left">
              <thead className="border-b border-white/10 text-xs uppercase text-[#9ca3af]">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Enrollments</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {overview.students.map((st) => {
                  const enrCount = overview.enrollments.filter(
                    (e) => e.user_id === st.id && e.status === 'active'
                  ).length;
                  return (
                    <tr key={st.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{st.full_name || 'Learner'}</p>
                        <p className="text-xs text-[#9ca3af]">{st.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">{st.role || 'student'}</td>
                      <td className="px-4 py-3 text-xs">{enrCount} active</td>
                      <td className="px-4 py-3 text-xs text-[#9ca3af]">
                        {st.created_at ? new Date(st.created_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-2">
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
                                  onFlash('ok', `Granted course access to ${st.email}.`);
                                } catch (err: any) {
                                  onFlash('err', err.message);
                                }
                              }}
                              className="rounded border border-white/15 bg-[#08090a] px-2 py-1 text-xs"
                            >
                              <option value="">+ Enroll in course...</option>
                              {overview.courses.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.title}
                                </option>
                              ))}
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              const roleLabel = st.role || 'student';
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
                            className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-rose-500/10 px-2 py-1 text-xs text-rose-300 hover:bg-rose-500/20"
                            title={`Delete ${st.email}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {overview.students.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-sm text-[#9ca3af]">
                      No registered users found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Course Enrollments */}
          <div className="rounded-xl border border-white/10 bg-[#12141a] overflow-x-auto">
            <div className="px-4 py-3 border-b border-white/10 text-xs font-semibold uppercase tracking-wider text-[#9ca3af]">
              Course Enrollments ({overview.enrollments.length})
            </div>
            <table className="w-full min-w-[680px] text-sm text-left">
              <thead className="border-b border-white/10 text-xs uppercase text-[#9ca3af]">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Unlocked</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {overview.enrollments.map((enr) => {
                  const st = studentMap.get(enr.user_id);
                  const cr = courseMap.get(enr.course_id);
                  return (
                    <tr key={enr.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{st?.full_name || enr.user_id}</p>
                        <p className="text-xs text-[#9ca3af]">{st?.email}</p>
                      </td>
                      <td className="px-4 py-3">{cr?.title || enr.course_id}</td>
                      <td className="px-4 py-3 text-xs">{enr.status}</td>
                      <td className="px-4 py-3 text-xs text-[#9ca3af]">
                        {new Date(enr.unlocked_at).toLocaleDateString()}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            const nextStatus = enr.status === 'active' ? 'revoked' : 'active';
                            const reason =
                              nextStatus === 'revoked'
                                ? window.prompt('Revocation reason:') || 'Revoked by administrator'
                                : '';
                            await academyService.toggleEnrollmentStatus(enr.id, nextStatus, reason);
                            await loadOverview();
                          }}
                          className="text-xs text-[#7c6cff] hover:underline"
                        >
                          {enr.status === 'active' ? 'Revoke Access' : 'Restore Access'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {overview.enrollments.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-sm text-[#9ca3af]">
                      No course enrollments yet.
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
            <CreditCard className="w-5 h-5 text-[#7c6cff]" />
            <h2 className="text-2xl font-semibold">Razorpay Payments &amp; Refunds</h2>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#12141a] overflow-x-auto">
            <table className="w-full min-w-[780px] text-sm text-left">
              <thead className="border-b border-white/10 text-xs uppercase text-[#9ca3af]">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Course</th>
                  <th className="px-4 py-3">Order / Payment ID</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Refund</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {overview.orders.map((o) => {
                  const st = studentMap.get(o.user_id);
                  const cr = courseMap.get(o.course_id);
                  return (
                    <tr key={o.id}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{st?.full_name || 'Student'}</p>
                        <p className="text-xs text-[#9ca3af]">{st?.email}</p>
                      </td>
                      <td className="px-4 py-3">{cr?.title || o.course_id}</td>
                      <td className="px-4 py-3 text-xs font-mono">
                        <div>{o.internal_order_ref}</div>
                        <div className="text-[#9ca3af]">{o.razorpay_order_id}</div>
                        <div className="text-[#4cc9f0]">{o.razorpay_payment_id || 'Pending'}</div>
                      </td>
                      <td className="px-4 py-3">
                        ₹{(o.amount_paise / 100).toLocaleString('en-IN')} {o.currency}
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
                            className="text-xs text-red-400 hover:underline"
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
                <div key={sub.id} className="rounded-xl border border-white/10 bg-[#12141a] p-5 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-base">
                        {sub.project_name} <span className="text-xs text-[#7c6cff]">({sub.status})</span>
                      </p>
                      <p className="text-xs text-[#9ca3af]">
                        {st?.full_name} ({st?.email}) · {cr?.title} · Attempt #{sub.submission_number}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2 text-xs">
                      <a
                        href={sub.live_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-white/15 px-3 py-1 hover:bg-white/5"
                      >
                        Live URL <ExternalLink className="w-3 h-3" />
                      </a>
                      <a
                        href={sub.github_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-white/15 px-3 py-1 hover:bg-white/5"
                      >
                        GitHub Repo <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                  <p className="text-sm text-[#d1d5db]">{sub.description}</p>
                  <div className="flex flex-wrap gap-2">
                    <input
                      value={draft}
                      onChange={(e) => setReviewFeedback((p) => ({ ...p, [sub.id]: e.target.value }))}
                      placeholder="Reviewer feedback for student..."
                      className="flex-1 min-w-[240px] rounded-lg border border-white/10 bg-[#08090a] px-3 py-2 text-xs"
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
                            ? 'bg-red-600/80 text-white'
                            : 'border border-white/15 text-white hover:bg-white/5'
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
              <p className="text-sm text-[#9ca3af] rounded-xl border border-white/10 bg-[#12141a] p-6">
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
            <Award className="w-5 h-5 text-[#7c6cff]" />
            <h2 className="text-2xl font-semibold">Certificates</h2>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#12141a] divide-y divide-white/10">
            {overview.certificates.map((cert) => (
              <div key={cert.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">
                    {cert.certificate_number} · {cert.student_name}
                  </p>
                  <p className="text-xs text-[#9ca3af]">
                    {cert.course_title} · Issued {new Date(cert.issued_at).toLocaleDateString()} · Status: {cert.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Link
                    to={`/verify/${cert.verification_token}`}
                    target="_blank"
                    className="rounded border border-white/15 px-3 py-1 hover:bg-white/5"
                  >
                    Public Verify
                  </Link>
                  <button
                    type="button"
                    onClick={() => academyService.downloadCertificatePdf(cert.id, cert.certificate_number)}
                    className="rounded bg-[#7c6cff] px-3 py-1 text-white"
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
                      className="rounded border border-red-500/40 px-3 py-1 text-red-400"
                    >
                      Revoke
                    </button>
                  )}
                </div>
              </div>
            ))}
            {overview.certificates.length === 0 && (
              <p className="p-6 text-sm text-[#9ca3af]">No certificates issued yet.</p>
            )}
          </div>
        </div>
      )}

      {/* GOOGLE DRIVE INTEGRATION & ACADEMY SETTINGS */}
      {activeTab === 'academy_drive' && (
        <div className="space-y-6 max-w-2xl">
          <h2 className="text-2xl font-semibold">Google Drive &amp; Academy Settings</h2>

          <div className="rounded-xl border border-white/10 bg-[#12141a] p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FolderOpen className="w-5 h-5 text-[#7c6cff]" />
                <div>
                  <p className="text-sm font-semibold">Google Drive OAuth 2.0 Storage</p>
                  <p className="text-xs text-[#9ca3af]">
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
                  className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs text-red-400"
                >
                  Disconnect
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleConnectDrive}
                  className="rounded-lg bg-[#7c6cff] px-4 py-2 text-xs font-medium text-white"
                >
                  Connect Google Drive
                </button>
              )}
            </div>

            {!driveStatus.oauthConfigured && (
              <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Set <code>GOOGLE_OAUTH_CLIENT_ID</code> and <code>GOOGLE_OAUTH_CLIENT_SECRET</code> in your
                  server environment variables before connecting Google Drive.
                </span>
              </div>
            )}

            {driveStatus.connection?.root_folder_id && (
              <div className="text-xs text-[#9ca3af] space-y-1 border-t border-white/10 pt-3 font-mono">
                <div>Root (`Fluxora Academy`): {driveStatus.connection.root_folder_id}</div>
                <div>Courses Folder: {driveStatus.connection.courses_folder_id}</div>
                <div>Projects Folder: {driveStatus.connection.projects_folder_id}</div>
                <div>Certificates Folder: {driveStatus.connection.certificates_folder_id}</div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-[#12141a] p-6 space-y-2 text-xs text-[#9ca3af]">
            <p className="text-sm font-semibold text-white">Razorpay Webhook Endpoint</p>
            <p>Configure this URL in Razorpay Dashboard → Webhooks (events: <code>payment.authorized</code>, <code>payment.captured</code>, <code>payment.failed</code>, <code>order.paid</code>, <code>refund.created</code>, <code>refund.processed</code>):</p>
            <code className="block rounded bg-[#08090a] p-2 text-[#4cc9f0]">
              {window.location.origin}/api/academy/razorpay-webhook
            </code>
          </div>
        </div>
      )}
    </div>
  );
}
