import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Download,
  FolderGit2,
  PlayCircle,
} from 'lucide-react';
import VaultSubNav from '../components/VaultSubNav';
import StudentAuthModal from '../components/academy/StudentAuthModal';
import VideoPlayer from '../components/academy/VideoPlayer';
import { supabase } from '../lib/supabase';
import {
  AcademyCourse,
  AcademyEnrollment,
  AcademyLesson,
  AcademyLessonResource,
  AcademyModule,
  AcademyProgress,
  academyService,
  formatDuration,
} from '../services/academyService';

export default function VaultMyLearningPage() {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();

  const [user, setUser] = useState<any>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [enrollments, setEnrollments] = useState<AcademyEnrollment[]>([]);
  const [courses, setCourses] = useState<AcademyCourse[]>([]);
  const [allCourseProgress, setAllCourseProgress] = useState<Record<string, AcademyProgress[]>>({});
  const [courseLessonsMap, setCourseLessonsMap] = useState<Record<string, AcademyLesson[]>>({});

  // Active course workspace state when :slug is set
  const [activeCourse, setActiveCourse] = useState<AcademyCourse | null>(null);
  const [modules, setModules] = useState<AcademyModule[]>([]);
  const [lessons, setLessons] = useState<AcademyLesson[]>([]);
  const [resources, setResources] = useState<AcademyLessonResource[]>([]);
  const [activeLessonId, setActiveLessonId] = useState<string>('');
  const [resourceErr, setResourceErr] = useState('');

  const loadAll = async () => {
    setLoading(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess?.session?.user || null;
      setUser(authUser);
      if (!authUser) {
        setLoading(false);
        return;
      }

      const myEnr = await academyService.getMyEnrollments();
      setEnrollments(myEnr);

      if (myEnr.length > 0) {
        const courseIds = myEnr.map((e) => e.course_id);
        const [{ data: crRows }, { data: lesRows }] = await Promise.all([
          supabase.from('academy_courses').select('*').in('id', courseIds),
          supabase.from('academy_lessons').select('*').in('course_id', courseIds).order('sort_order', { ascending: true }),
        ]);

        const crs = (crRows || []) as AcademyCourse[];
        setCourses(crs);

        const lMap: Record<string, AcademyLesson[]> = {};
        for (const l of (lesRows || []) as AcademyLesson[]) {
          lMap[l.course_id] = [...(lMap[l.course_id] || []), l];
        }
        setCourseLessonsMap(lMap);

        const progPairs = await Promise.all(
          crs.map(async (c) => [c.id, await academyService.getMyCourseProgress(c.id)] as const)
        );
        setAllCourseProgress(Object.fromEntries(progPairs));

        if (slug) {
          const target = crs.find((c) => c.slug === slug) || null;
          setActiveCourse(target);
          if (target) {
            const [syl, resList] = await Promise.all([
              academyService.getCourseSyllabus(target.slug),
              academyService.getCourseResources(target.id),
            ]);
            setModules(syl.modules);
            setLessons(syl.lessons);
            setResources(resList);
            const enr = myEnr.find((e) => e.course_id === target.id);
            const defaultLessonId = enr?.last_accessed_lesson_id || syl.lessons[0]?.id || '';
            setActiveLessonId(defaultLessonId);
          }
        } else {
          setActiveCourse(null);
        }
      }
    } catch {
      setEnrollments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [slug]);

  const activeEnrollment = useMemo(
    () => (activeCourse ? enrollments.find((e) => e.course_id === activeCourse.id) : undefined),
    [activeCourse, enrollments]
  );

  const activeProgressList = useMemo(
    () => (activeCourse ? allCourseProgress[activeCourse.id] || [] : []),
    [activeCourse, allCourseProgress]
  );

  const completedSet = useMemo(
    () => new Set(activeProgressList.filter((p) => p.is_completed).map((p) => p.lesson_id)),
    [activeProgressList]
  );

  const activeLesson = useMemo(
    () => lessons.find((l) => l.id === activeLessonId) || lessons[0] || null,
    [lessons, activeLessonId]
  );

  const activeLessonProgress = useMemo(
    () => activeProgressList.find((p) => p.lesson_id === activeLesson?.id),
    [activeProgressList, activeLesson]
  );

  const activeLessonIdx = lessons.findIndex((l) => l.id === activeLesson?.id);
  const prevLesson = activeLessonIdx > 0 ? lessons[activeLessonIdx - 1] : null;
  const nextLesson = activeLessonIdx >= 0 && activeLessonIdx < lessons.length - 1 ? lessons[activeLessonIdx + 1] : null;

  const compulsoryStats = useMemo(() => {
    const comp = lessons.filter((l) => l.is_compulsory);
    const done = comp.filter((l) => completedSet.has(l.id)).length;
    const pct = comp.length > 0 ? Math.round((done / comp.length) * 100) : 100;
    return { total: comp.length, done, pct };
  }, [lessons, completedSet]);

  const handleToggleComplete = async (lessonId: string, complete: boolean) => {
    if (!activeCourse || !activeEnrollment) return;
    await academyService.upsertLessonProgress({
      courseId: activeCourse.id,
      lessonId,
      enrollmentId: activeEnrollment.id,
      playbackPositionSeconds: activeLessonProgress?.playback_position_seconds || 0,
      isCompleted: complete,
    });
    const refreshed = await academyService.getMyCourseProgress(activeCourse.id);
    setAllCourseProgress((prev) => ({ ...prev, [activeCourse.id]: refreshed }));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--fx-bg)] pt-28 flex items-center justify-center">
        <div className="h-7 w-7 rounded-full border-2 border-[#7c6cff] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-24 sm:pt-28 pb-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-8">
          <VaultSubNav active="my-learning" />
          <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-10 text-center space-y-4">
            <h1 className="text-2xl font-semibold">Sign in to access My Learning</h1>
            <p className="text-sm text-[var(--fx-mu)]">
              View your enrolled courses, resume video lessons, and track progress.
            </p>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-6 py-2.5 text-sm font-medium"
            >
              Sign In / Create Account
            </button>
          </div>
        </div>
        <StudentAuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={loadAll} />
      </div>
    );
  }

  // Course Player View when slug is specified
  if (slug && activeCourse) {
    const lessonResources = resources.filter((r) => r.lesson_id === activeLesson?.id);

    return (
      <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-20 sm:pt-24 pb-16">
        <div className="mx-auto max-w-7xl px-4 sm:px-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/vault/my-learning" className="inline-flex items-center gap-2 text-sm text-[var(--fx-mu)] hover:text-[var(--fx-tx)]">
              <ArrowLeft className="w-4 h-4" /> My Learning
            </Link>
            <div className="text-xs text-[var(--fx-mu)]">
              Progress: {compulsoryStats.done}/{compulsoryStats.total} compulsory ({compulsoryStats.pct}%)
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            {/* Main Video & Lesson Area */}
            <div className="lg:col-span-8 space-y-5 min-w-0">
              {activeLesson ? (
                <>
                  {activeLesson.drive_file_id ? (
                    <VideoPlayer
                      lessonId={activeLesson.id}
                      initialPositionSeconds={activeLessonProgress?.playback_position_seconds || 0}
                      onProgressSave={(pos) => {
                        if (activeEnrollment) {
                          academyService.upsertLessonProgress({
                            courseId: activeCourse.id,
                            lessonId: activeLesson.id,
                            enrollmentId: activeEnrollment.id,
                            playbackPositionSeconds: pos,
                          });
                        }
                      }}
                      onEnded={() => handleToggleComplete(activeLesson.id, true)}
                    />
                  ) : (
                    <div className="aspect-video rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] flex items-center justify-center text-sm text-[var(--fx-mu)]">
                      Video not yet uploaded for this lesson.
                    </div>
                  )}

                  <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 sm:p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <h1 className="text-xl sm:text-2xl font-semibold">{activeLesson.title}</h1>
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleComplete(activeLesson.id, !completedSet.has(activeLesson.id))
                        }
                        className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-medium border transition ${
                          completedSet.has(activeLesson.id)
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                            : 'border-[var(--fx-line)] hover:border-[#7c6cff]'
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {completedSet.has(activeLesson.id) ? 'Completed' : 'Mark as Completed'}
                      </button>
                    </div>
                    {activeLesson.description && (
                      <p className="text-sm text-[var(--fx-mu)] leading-relaxed">
                        {activeLesson.description}
                      </p>
                    )}

                    {/* Learning Resources */}
                    {lessonResources.length > 0 && (
                      <div className="border-t border-[var(--fx-line)] pt-4 space-y-2">
                        <p className="text-xs uppercase tracking-wider text-[var(--fx-mu)] font-semibold">
                          Lesson Resources
                        </p>
                        {resourceErr && <p className="text-xs text-red-400">{resourceErr}</p>}
                        <div className="flex flex-wrap gap-2">
                          {lessonResources.map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={async () => {
                                setResourceErr('');
                                try {
                                  await academyService.downloadProtectedResource(r);
                                } catch (e: any) {
                                  setResourceErr(e.message);
                                }
                              }}
                              className="inline-flex items-center gap-2 rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3 py-2 text-xs font-medium hover:border-[#7c6cff]"
                            >
                              <Download className="w-3.5 h-3.5 text-[#7c6cff]" />
                              <span>{r.title}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--fx-line)]">
                      {prevLesson ? (
                        <button
                          type="button"
                          onClick={() => setActiveLessonId(prevLesson.id)}
                          className="inline-flex items-center gap-1.5 text-xs text-[var(--fx-mu)] hover:text-[var(--fx-tx)]"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" /> {prevLesson.title}
                        </button>
                      ) : (
                        <span />
                      )}
                      {nextLesson && (
                        <button
                          type="button"
                          onClick={() => setActiveLessonId(nextLesson.id)}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-4 py-1.5 text-xs font-medium"
                        >
                          <span>{nextLesson.title}</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <p className="text-sm text-[var(--fx-mu)]">No lessons in this course yet.</p>
              )}
            </div>

            {/* Sidebar: Modules, Lessons & Project Unlock */}
            <aside className="lg:col-span-4 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 space-y-4">
              <div>
                <h2 className="font-semibold text-base">{activeCourse.title}</h2>
                <div className="mt-2 h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#7c6cff]" style={{ width: `${compulsoryStats.pct}%` }} />
                </div>
              </div>

              <div className="space-y-4 max-h-[520px] overflow-y-auto pr-1">
                {modules.map((mod) => {
                  const modLessons = lessons.filter((l) => l.module_id === mod.id);
                  return (
                    <div key={mod.id} className="space-y-1.5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-[var(--fx-mu)]">
                        {mod.title}
                      </p>
                      {modLessons.map((l) => {
                        const isActive = l.id === activeLesson?.id;
                        const isDone = completedSet.has(l.id);
                        return (
                          <button
                            key={l.id}
                            type="button"
                            onClick={() => setActiveLessonId(l.id)}
                            className={`w-full text-left rounded-lg px-3 py-2 text-xs flex items-center justify-between gap-2 transition ${
                              isActive
                                ? 'bg-[#7c6cff]/20 border border-[#7c6cff]/50 text-[var(--fx-tx)]'
                                : 'hover:bg-white/5 text-[var(--fx-mu)]'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              {isDone ? (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : isActive ? (
                                <PlayCircle className="w-3.5 h-3.5 text-[#7c6cff] shrink-0" />
                              ) : (
                                <Circle className="w-3.5 h-3.5 shrink-0" />
                              )}
                              <span className="truncate">{l.title}</span>
                            </span>
                            <span className="shrink-0">{formatDuration(l.video_duration_seconds)}</span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </div>

              <div className="border-t border-[var(--fx-line)] pt-4">
                {compulsoryStats.pct === 100 ? (
                  <button
                    type="button"
                    onClick={() => navigate('/vault/my-projects')}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-emerald-500 text-white py-2.5 text-xs font-medium"
                  >
                    <FolderGit2 className="w-4 h-4" /> Submit Final Project
                  </button>
                ) : (
                  <p className="text-xs text-[var(--fx-mu)]">
                    Complete all required lessons to unlock Final Project Submission.
                  </p>
                )}
              </div>
            </aside>
          </div>
        </div>
      </div>
    );
  }

  // My Learning Dashboard Cards
  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-20 sm:pt-28 pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-8">
        <header className="space-y-4">
          <VaultSubNav active="my-learning" />
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">My Learning</h1>
        </header>

        {enrollments.length === 0 ? (
          <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-10 text-center space-y-4">
            <p className="text-base font-medium">You are not enrolled in any course yet.</p>
            <Link
              to="/vault/courses"
              className="inline-flex items-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-6 py-2.5 text-sm font-medium"
            >
              Browse Courses <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {enrollments.map((enr) => {
              const course = courses.find((c) => c.id === enr.course_id);
              if (!course) return null;
              const cLessons = courseLessonsMap[course.id] || [];
              const comp = cLessons.filter((l) => l.is_compulsory);
              const prog = allCourseProgress[course.id] || [];
              const doneSet = new Set(prog.filter((p) => p.is_completed).map((p) => p.lesson_id));
              const doneCount = comp.filter((l) => doneSet.has(l.id)).length;
              const pct = comp.length > 0 ? Math.round((doneCount / comp.length) * 100) : 100;
              const lastLesson = cLessons.find((l) => l.id === enr.last_accessed_lesson_id) || cLessons[0];

              return (
                <div key={enr.id} className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 space-y-4 flex flex-col justify-between">
                  <div className="space-y-3">
                    {course.thumbnail_url && (
                      <img src={course.thumbnail_url} alt={course.title} className="w-full aspect-[16/9] object-cover rounded-xl" />
                    )}
                    <h2 className="text-lg font-semibold">{course.title}</h2>
                    <div className="space-y-1">
                      <div className="flex justify-between text-xs text-[var(--fx-mu)]">
                        <span>{doneCount} / {comp.length} required lessons</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div className="h-full bg-[#7c6cff]" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                    {lastLesson && (
                      <p className="text-xs text-[var(--fx-mu)] truncate">
                        Last accessed: {lastLesson.title}
                      </p>
                    )}
                  </div>
                  <Link
                    to={`/vault/my-learning/${course.slug}`}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] py-2.5 text-sm font-medium"
                  >
                    <span>Continue Learning</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
