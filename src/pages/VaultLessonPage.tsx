import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  ExternalLink,
  FileText,
  PlayCircle,
} from 'lucide-react';
import {
  isValidHttpUrl,
  VaultLesson,
  VaultResource,
  vaultService,
} from '../services/vaultService';

export default function VaultLessonPage() {
  const { slug } = useParams<{ slug: string }>();
  const [lesson, setLesson] = useState<VaultLesson | null>(null);
  const [attachedPdf, setAttachedPdf] = useState<VaultResource | null>(null);
  const [siblings, setSiblings] = useState<VaultLesson[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setAttachedPdf(null);

    Promise.all([
      vaultService.getPublicLessonBySlug(slug),
      vaultService.getPublicLessons(),
      vaultService.getPublicResources(),
    ])
      .then(([item, allLessons, allResources]) => {
        if (!active) return;
        setLesson(item);
        if (item) {
          vaultService.trackEvent('lesson_view', { lessonId: item.id });
          if (item.pdf_resource_id) {
            setAttachedPdf(allResources.find((r) => r.id === item.pdf_resource_id) || null);
          }
          if (item.learning_path_id) {
            setSiblings(allLessons.filter((l) => l.learning_path_id === item.learning_path_id));
          } else {
            setSiblings([]);
          }
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-28 pb-24 flex items-center justify-center">
        <div className="h-7 w-7 rounded-full border-2 border-[#7c6cff] border-t-transparent animate-spin" />
      </div>
    );
  }

  if (!lesson) {
    return (
      <div className="min-h-screen bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-32 pb-24 px-5">
        <div className="mx-auto max-w-xl rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-8 text-center space-y-4">
          <h1 className="text-2xl font-semibold">Lesson Not Available</h1>
          <p className="text-sm text-[var(--fx-mu)]">
            This lesson may still be a draft or no longer exists.
          </p>
          <Link
            to="/vault/learn"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-5 py-2.5 text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Learning Hub
          </Link>
        </div>
      </div>
    );
  }

  const currentIdx = siblings.findIndex((s) => s.id === lesson.id);
  const prevLesson = currentIdx > 0 ? siblings[currentIdx - 1] : null;
  const nextLesson =
    currentIdx >= 0 && currentIdx < siblings.length - 1 ? siblings[currentIdx + 1] : null;

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-24 sm:pt-28 pb-16 sm:pb-24">
      <div className="mx-auto max-w-4xl px-4 sm:px-8 space-y-6 sm:space-y-8">
        <Link
          to="/vault/learn"
          className="inline-flex items-center gap-2 text-sm text-[var(--fx-mu)] hover:text-[var(--fx-tx)]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Learning Hub
        </Link>

        <header className="space-y-3 border-b border-[var(--fx-line)] pb-6">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--fx-mu)]">
            <span className="uppercase tracking-wider text-[#7c6cff] font-semibold">
              {lesson.lesson_type}
            </span>
            <span>· {lesson.difficulty}</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-3.5 h-3.5" /> {lesson.estimated_minutes} min
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight break-words">{lesson.title}</h1>
          {lesson.description && (
            <p className="text-base text-[var(--fx-mu)]">{lesson.description}</p>
          )}
        </header>

        {lesson.video_url && isValidHttpUrl(lesson.video_url) && (
          <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <PlayCircle className="w-6 h-6 text-[#7c6cff]" />
              <div>
                <p className="text-sm font-medium">External Video Lesson</p>
                <p className="text-xs text-[var(--fx-mu)]">Opens the video tutorial in a new tab.</p>
              </div>
            </div>
            <a
              href={lesson.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full bg-[#7c6cff] text-white px-5 py-2 text-sm font-medium"
            >
              Watch Video <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        )}

        {attachedPdf && (
          <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <FileText className="w-6 h-6 text-[#7c6cff]" />
              <div>
                <p className="text-sm font-medium">Attached Resource: {attachedPdf.title}</p>
                <p className="text-xs text-[var(--fx-mu)]">View PDF preview or download materials.</p>
              </div>
            </div>
            <Link
              to={`/vault/resource/${attachedPdf.slug}`}
              className="inline-flex items-center gap-2 rounded-full border border-[var(--fx-line)] px-4 py-2 text-sm font-medium hover:bg-white/5"
            >
              Open Resource <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}

        <article className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 sm:p-8">
          {lesson.content ? (
            <div className="whitespace-pre-wrap break-words text-sm sm:text-base leading-relaxed text-[var(--fx-tx)]">
              {lesson.content}
            </div>
          ) : (
            <p className="text-sm text-[var(--fx-mu)]">
              Use the attached video or PDF resource above to complete this lesson.
            </p>
          )}
        </article>

        {(prevLesson || nextLesson) && (
          <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
            {prevLesson ? (
              <Link
                to={`/vault/learn/${prevLesson.slug}`}
                className="inline-flex items-center gap-2 rounded-full border border-[var(--fx-line)] px-5 py-2.5 text-sm hover:bg-white/5"
              >
                <ArrowLeft className="w-4 h-4" /> {prevLesson.title}
              </Link>
            ) : (
              <span />
            )}
            {nextLesson && (
              <Link
                to={`/vault/learn/${nextLesson.slug}`}
                className="inline-flex items-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-5 py-2.5 text-sm font-medium"
              >
                {nextLesson.title} <ArrowRight className="w-4 h-4" />
              </Link>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
