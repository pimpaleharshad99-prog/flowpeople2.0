import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, Clock, FileText, PlayCircle } from 'lucide-react';
import VaultSubNav from '../components/VaultSubNav';
import {
  VaultDifficulty,
  VaultLearningPath,
  VaultLesson,
  vaultService,
} from '../services/vaultService';

const DIFFICULTIES: ('All' | VaultDifficulty)[] = [
  'All',
  'Beginner',
  'Intermediate',
  'Advanced',
];

export default function VaultLearnPage() {
  const [paths, setPaths] = useState<VaultLearningPath[]>([]);
  const [lessons, setLessons] = useState<VaultLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [difficulty, setDifficulty] = useState<'All' | VaultDifficulty>('All');

  useEffect(() => {
    let active = true;
    Promise.all([vaultService.getPublicLearningPaths(), vaultService.getPublicLessons()])
      .then(([pths, lsns]) => {
        if (!active) return;
        setPaths(pths);
        setLessons(lsns);
      })
      .catch(() => {
        if (!active) return;
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredLessons = useMemo(
    () =>
      lessons.filter((l) => difficulty === 'All' || l.difficulty === difficulty),
    [lessons, difficulty]
  );

  const filteredPaths = useMemo(
    () => paths.filter((p) => difficulty === 'All' || p.difficulty === difficulty),
    [paths, difficulty]
  );

  const lessonsByPath = useMemo(() => {
    const map = new Map<string, VaultLesson[]>();
    for (const l of filteredLessons) {
      if (!l.learning_path_id) continue;
      const arr = map.get(l.learning_path_id) || [];
      arr.push(l);
      map.set(l.learning_path_id, arr);
    }
    return map;
  }, [filteredLessons]);

  const standaloneLessons = useMemo(
    () => filteredLessons.filter((l) => !l.learning_path_id),
    [filteredLessons]
  );

  const lessonIcon = (type: VaultLesson['lesson_type']) => {
    if (type === 'video') return PlayCircle;
    if (type === 'pdf') return FileText;
    return BookOpen;
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-24 sm:pt-28 pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-10 sm:space-y-12">
        <header className="space-y-5 sm:space-y-6">
          <VaultSubNav active="learn" />
          <div className="max-w-3xl space-y-3">
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight">
              Fluxora Learning Hub.
            </h1>
            <p className="text-base sm:text-lg text-[var(--fx-mu)]">
              Structured learning paths, tutorials, video lessons, and step-by-step guides.
            </p>
          </div>

          <div className="flex overflow-x-auto sm:flex-wrap gap-2 pb-1">
            {DIFFICULTIES.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setDifficulty(lvl)}
                className={`shrink-0 rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium border transition ${
                  difficulty === lvl
                    ? 'bg-[#7c6cff] border-[#7c6cff] text-white'
                    : 'border-[var(--fx-line)] bg-[var(--fx-s1)] text-[var(--fx-mu)] hover:text-[var(--fx-tx)]'
                }`}
              >
                {lvl}
              </button>
            ))}
          </div>
        </header>

        {loading ? (
          <div className="grid sm:grid-cols-2 gap-6">
            {[1, 2].map((n) => (
              <div
                key={n}
                className="h-48 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] animate-pulse"
              />
            ))}
          </div>
        ) : filteredPaths.length === 0 && standaloneLessons.length === 0 ? (
          <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-10 text-center space-y-2">
            <p className="text-base font-medium">No published learning content yet.</p>
            <p className="text-sm text-[var(--fx-mu)]">
              Learning paths and lessons published from Vault Studio will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-12">
            {/* Learning Paths */}
            {filteredPaths.length > 0 && (
              <section className="space-y-5">
                <h2 className="text-xl font-semibold">Learning Paths</h2>
                <div className="grid md:grid-cols-2 gap-6">
                  {filteredPaths.map((path) => {
                    const pathLessons = lessonsByPath.get(path.id) || [];
                    const totalMinutes = pathLessons.reduce(
                      (sum, l) => sum + (l.estimated_minutes || 0),
                      0
                    );
                    return (
                      <div
                        key={path.id}
                        className="min-w-0 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 sm:p-6 space-y-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="text-[#7c6cff] font-semibold uppercase tracking-wider">
                            {path.difficulty}
                          </span>
                          <span className="text-[var(--fx-mu)] inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> {totalMinutes} min · {pathLessons.length}{' '}
                            lessons
                          </span>
                        </div>
                        <div>
                          <h3 className="text-lg font-semibold">{path.title}</h3>
                          {path.description && (
                            <p className="text-sm text-[var(--fx-mu)] mt-1">{path.description}</p>
                          )}
                        </div>
                        {pathLessons.length > 0 && (
                          <div className="divide-y divide-[var(--fx-line)] border-t border-[var(--fx-line)] pt-2">
                            {pathLessons.map((lesson, idx) => {
                              const Icon = lessonIcon(lesson.lesson_type);
                              return (
                                <Link
                                  key={lesson.id}
                                  to={`/vault/learn/${lesson.slug}`}
                                  className="py-2.5 flex items-center justify-between gap-3 text-sm hover:text-[#7c6cff] transition"
                                >
                                  <span className="inline-flex items-center gap-2.5 min-w-0">
                                    <Icon className="w-4 h-4 shrink-0 text-[#7c6cff]" />
                                    <span className="truncate">
                                      {idx + 1}. {lesson.title}
                                    </span>
                                  </span>
                                  <span className="text-xs text-[var(--fx-mu)] shrink-0">
                                    {lesson.estimated_minutes}m
                                  </span>
                                </Link>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Standalone Lessons */}
            {standaloneLessons.length > 0 && (
              <section className="space-y-5">
                <h2 className="text-xl font-semibold">Tutorials & Guides</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {standaloneLessons.map((lesson) => {
                    const Icon = lessonIcon(lesson.lesson_type);
                    return (
                      <Link
                        key={lesson.id}
                        to={`/vault/learn/${lesson.slug}`}
                        className="group rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 flex flex-col justify-between gap-4 hover:border-[#7c6cff]/60 transition"
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-xs text-[var(--fx-mu)]">
                            <span className="inline-flex items-center gap-1.5 text-[#7c6cff] font-semibold uppercase tracking-wider">
                              <Icon className="w-3.5 h-3.5" /> {lesson.lesson_type}
                            </span>
                            <span>{lesson.difficulty}</span>
                          </div>
                          <h3 className="text-base font-semibold group-hover:text-[#7c6cff] transition">
                            {lesson.title}
                          </h3>
                          {lesson.description && (
                            <p className="text-sm text-[var(--fx-mu)] line-clamp-2">
                              {lesson.description}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs text-[var(--fx-mu)]">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> {lesson.estimated_minutes} min
                          </span>
                          <span className="inline-flex items-center gap-1 text-[var(--fx-tx)] font-medium">
                            Start <ArrowRight className="w-3.5 h-3.5" />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
