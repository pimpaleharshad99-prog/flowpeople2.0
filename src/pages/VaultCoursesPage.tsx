import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, GraduationCap, Search } from 'lucide-react';
import VaultSubNav from '../components/VaultSubNav';
import StudentAuthModal from '../components/academy/StudentAuthModal';
import { supabase } from '../lib/supabase';
import { AcademyCourse, AcademyEnrollment, academyService } from '../services/academyService';

export default function VaultCoursesPage() {
  const [courses, setCourses] = useState<AcademyCourse[]>([]);
  const [moduleCounts, setModuleCounts] = useState<Record<string, number>>({});
  const [enrollments, setEnrollments] = useState<AcademyEnrollment[]>([]);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('All');
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    try {
      const [{ data: sess }, published, myEnr] = await Promise.all([
        supabase.auth.getSession(),
        academyService.getPublishedCourses().catch(() => [] as AcademyCourse[]),
        academyService.getMyEnrollments().catch(() => []),
      ]);
      setUserEmail(sess?.session?.user?.email || null);
      setCourses(published);
      setEnrollments(myEnr);

      if (published.length > 0) {
        const { data: mods } = await supabase
          .from('academy_modules')
          .select('course_id')
          .in('course_id', published.map((c) => c.id));
        const counts: Record<string, number> = {};
        for (const m of mods || []) counts[m.course_id] = (counts[m.course_id] || 0) + 1;
        setModuleCounts(counts);
      }
    } catch {
      setCourses([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const enrolledSet = useMemo(() => new Set(enrollments.map((e) => e.course_id)), [enrollments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return courses.filter((c) => {
      if (difficulty !== 'All' && c.difficulty !== difficulty) return false;
      if (!q) return true;
      return c.title.toLowerCase().includes(q) || (c.description || '').toLowerCase().includes(q);
    });
  }, [courses, search, difficulty]);

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-20 sm:pt-28 pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-8 sm:space-y-12">
        <header className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <VaultSubNav active="courses" />
            {userEmail ? (
              <div className="flex items-center gap-3 text-xs text-[var(--fx-mu)]">
                <span className="truncate max-w-[180px]">{userEmail}</span>
                <button
                  type="button"
                  onClick={async () => {
                    await supabase.auth.signOut();
                    loadData();
                  }}
                  className="underline hover:text-[var(--fx-tx)]"
                >
                  Sign out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="rounded-full border border-[var(--fx-line)] bg-[var(--fx-s1)] px-4 py-1.5 text-xs font-medium hover:border-[#7c6cff]"
              >
                Learner Sign In
              </button>
            )}
          </div>

          <div className="max-w-3xl space-y-2">
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight">Fluxora Academy.</h1>
            <p className="text-sm sm:text-lg text-[var(--fx-mu)]">
              Cohort-grade courses with practical projects, admin review, and verified certificates.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[var(--fx-mu)] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search courses..."
                className="w-full rounded-full border border-[var(--fx-line)] bg-[var(--fx-s1)] pl-11 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#7c6cff]"
              />
            </div>
            <div className="flex overflow-x-auto gap-2 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {['All', 'Beginner', 'Intermediate', 'Advanced'].map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setDifficulty(lvl)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium border transition ${
                    difficulty === lvl
                      ? 'bg-[#7c6cff] border-[#7c6cff] text-white'
                      : 'border-[var(--fx-line)] bg-[var(--fx-s1)] text-[var(--fx-mu)]'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </header>

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-72 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-10 text-center space-y-2">
            <p className="text-base font-medium">No published courses yet.</p>
            <p className="text-sm text-[var(--fx-mu)]">Courses published from Vault Admin will appear here.</p>
          </div>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filtered.map((course) => {
              const isEnrolled = enrolledSet.has(course.id);
              const mods = moduleCounts[course.id] || 0;
              return (
                <div
                  key={course.id}
                  className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="aspect-[16/9] bg-[var(--fx-s2)] border-b border-[var(--fx-line)] flex items-center justify-center overflow-hidden">
                      {course.thumbnail_url ? (
                        <img src={course.thumbnail_url} alt={course.title} className="w-full h-full object-cover" />
                      ) : (
                        <GraduationCap className="w-10 h-10 text-[var(--fx-mu)] opacity-60" />
                      )}
                    </div>
                    <div className="p-5 space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold uppercase tracking-wider text-[#7c6cff]">
                          {course.difficulty}
                        </span>
                        <span className="font-semibold text-[var(--fx-tx)]">
                          ₹{Number(course.price_inr).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <h2 className="text-lg font-semibold leading-snug">{course.title}</h2>
                      {course.description && (
                        <p className="text-sm text-[var(--fx-mu)] line-clamp-2">{course.description}</p>
                      )}
                      <div className="flex items-center gap-4 text-xs text-[var(--fx-mu)] pt-1">
                        <span className="inline-flex items-center gap-1">
                          <BookOpen className="w-3.5 h-3.5" /> {mods} modules
                        </span>
                        {course.estimated_duration && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> {course.estimated_duration}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="p-5 pt-0">
                    <Link
                      to={isEnrolled ? `/vault/my-learning/${course.slug}` : `/vault/courses/${course.slug}`}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] py-2.5 text-sm font-medium hover:opacity-90 transition"
                    >
                      <span>{isEnrolled ? 'Continue Learning' : 'View & Enroll'}</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <StudentAuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={loadData} />
    </div>
  );
}
