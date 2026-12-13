import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Upload } from 'lucide-react';
import VaultSubNav from '../components/VaultSubNav';
import StudentAuthModal from '../components/academy/StudentAuthModal';
import { supabase } from '../lib/supabase';
import {
  AcademyCourse,
  AcademyEnrollment,
  academyService,
  AcademySubmission,
  toUserFriendlyError,
  uploadFileToDriveResumable,
} from '../services/academyService';

export default function VaultMyProjectsPage() {
  const [user, setUser] = useState<any>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [enrollments, setEnrollments] = useState<AcademyEnrollment[]>([]);
  const [courses, setCourses] = useState<AcademyCourse[]>([]);
  const [submissions, setSubmissions] = useState<AcademySubmission[]>([]);

  // Active Submission Form
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [projectName, setProjectName] = useState('');
  const [liveUrl, setLiveUrl] = useState('');
  const [githubUrl, setGithubUrl] = useState('');
  const [description, setDescription] = useState('');
  const [technologies, setTechnologies] = useState('');
  const [attachments, setAttachments] = useState<{ name: string; driveFileId: string; mimeType?: string }[]>([]);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const { data: sess } = await supabase.auth.getSession();
      const authUser = sess?.session?.user || null;
      setUser(authUser);
      if (!authUser) {
        setLoading(false);
        return;
      }

      const [myEnr, mySubs] = await Promise.all([
        academyService.getMyEnrollments(),
        academyService.getMySubmissions(),
      ]);
      setEnrollments(myEnr);
      setSubmissions(mySubs);

      if (myEnr.length > 0) {
        const { data: crRows } = await supabase
          .from('academy_courses')
          .select('*')
          .in('id', myEnr.map((e) => e.course_id));
        const crList = (crRows || []) as AcademyCourse[];
        setCourses(crList);
        if (!selectedCourseId && crList.length > 0) setSelectedCourseId(crList[0].id);
      }
    } catch (e: any) {
      if (!/schema cache|PGRST|public\./i.test(e?.message || '')) {
        setMsg({ type: 'err', text: toUserFriendlyError(e, 'Unable to load projects right now. Please try again shortly.') });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleUploadScreenshot = async (file: File) => {
    if (!selectedCourseId) return;
    setMsg(null);
    try {
      setUploadPct(0);
      const uploaded = await uploadFileToDriveResumable({
        file,
        scope: 'student_project',
        courseId: selectedCourseId,
        onProgress: setUploadPct,
      });
      setAttachments((p) => [...p, { name: uploaded.name, driveFileId: uploaded.id, mimeType: uploaded.mimeType }]);
      setMsg({ type: 'ok', text: `Uploaded ${uploaded.name} to Drive.` });
    } catch (err: any) {
      setMsg({ type: 'err', text: toUserFriendlyError(err, 'Could not upload file. Please try again.') });
    } finally {
      setUploadPct(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setSubmitting(true);
    try {
      await academyService.submitProject({
        courseId: selectedCourseId,
        projectName: projectName.trim(),
        liveUrl: liveUrl.trim(),
        githubUrl: githubUrl.trim(),
        description: description.trim(),
        technologies: technologies.split(',').map((s) => s.trim()).filter(Boolean),
        attachments,
      });
      await load();
      setMsg({ type: 'ok', text: 'Project submitted for admin review!' });
    } catch (err: any) {
      setMsg({ type: 'err', text: toUserFriendlyError(err, 'Could not submit project right now. Please try again.') });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--fx-bg)] pt-28 flex items-center justify-center">
        <div className="h-7 w-7 rounded-full border-2 border-[#7c6cff] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-20 sm:pt-28 pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-8">
        <header className="space-y-4">
          <VaultSubNav active="my-projects" />
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight">My Projects</h1>
          <p className="text-sm text-[var(--fx-mu)]">
            Submit your live deployment and GitHub repository after finishing all required lessons.
          </p>
        </header>

        {!user ? (
          <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-10 text-center space-y-4">
            <p className="text-base font-medium">Sign in to view or submit your practical projects.</p>
            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-6 py-2.5 text-sm font-medium"
            >
              Sign In
            </button>
          </div>
        ) : (
          <div className="grid lg:grid-cols-12 gap-8 items-start">
            {/* Existing Submissions */}
            <div className="lg:col-span-6 space-y-4">
              <h2 className="text-lg font-semibold">Submission Status</h2>
              {enrollments.length === 0 ? (
                <p className="text-sm text-[var(--fx-mu)]">
                  Enroll in a course from <Link to="/vault/courses" className="text-[#7c6cff] underline">Courses</Link> first.
                </p>
              ) : (
                enrollments.map((enr) => {
                  const course = courses.find((c) => c.id === enr.course_id);
                  const sub = submissions.find((s) => s.course_id === enr.course_id);
                  return (
                    <div key={enr.id} className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-5 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-base">{sub?.project_name || 'Final Course Project'}</p>
                        <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-[#7c6cff]/15 text-[#7c6cff]">
                          {sub ? sub.status.replace('_', ' ') : 'not submitted'}
                        </span>
                      </div>
                      <p className="text-xs text-[var(--fx-mu)]">Course: {course?.title}</p>
                      {sub && (
                        <>
                          <p className="text-xs text-[var(--fx-mu)]">
                            Submitted: {new Date(sub.submitted_at).toLocaleString()} (Attempt #{sub.submission_number})
                          </p>
                          <div className="flex gap-3 text-xs">
                            <a href={sub.live_url} target="_blank" rel="noopener noreferrer" className="text-[#7c6cff] inline-flex items-center gap-1 hover:underline">
                              Live Demo <ExternalLink className="w-3 h-3" />
                            </a>
                            <a href={sub.github_url} target="_blank" rel="noopener noreferrer" className="text-[#7c6cff] inline-flex items-center gap-1 hover:underline">
                              GitHub <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                          {sub.latest_feedback && (
                            <div className="rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] p-3 text-xs">
                              <strong>Admin Feedback:</strong> {sub.latest_feedback}
                            </div>
                          )}
                          {(sub.status === 'changes_requested' || sub.status === 'rejected') && (
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCourseId(enr.course_id);
                                setProjectName(sub.project_name);
                                setLiveUrl(sub.live_url);
                                setGithubUrl(sub.github_url);
                                setDescription(sub.description);
                                setTechnologies((sub.technologies || []).join(', '));
                                setAttachments(sub.attachments || []);
                              }}
                              className="text-xs font-medium text-[#7c6cff] underline"
                            >
                              Load into Form to Resubmit
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Submit Form */}
            {enrollments.length > 0 && (
              <form onSubmit={handleSubmit} className="lg:col-span-6 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-6 space-y-4">
                <h2 className="text-lg font-semibold">Submit / Resubmit Project</h2>

                {msg && (
                  <p className={`text-xs ${msg.type === 'ok' ? 'text-emerald-400' : 'text-red-400'}`}>
                    {msg.text}
                  </p>
                )}

                <select
                  value={selectedCourseId}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="w-full rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3 py-2 text-sm"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>{c.title}</option>
                  ))}
                </select>

                <input
                  required
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  placeholder="Project Name *"
                  className="w-full rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3 py-2 text-sm"
                />

                <input
                  type="url"
                  required
                  value={liveUrl}
                  onChange={(e) => setLiveUrl(e.target.value)}
                  placeholder="Live Website URL (https://...) *"
                  className="w-full rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3 py-2 text-sm"
                />

                <input
                  type="url"
                  required
                  value={githubUrl}
                  onChange={(e) => setGithubUrl(e.target.value)}
                  placeholder="GitHub Repository URL (https://github.com/...) *"
                  className="w-full rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3 py-2 text-sm"
                />

                <input
                  value={technologies}
                  onChange={(e) => setTechnologies(e.target.value)}
                  placeholder="Technologies used (comma separated)"
                  className="w-full rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3 py-2 text-sm"
                />

                <textarea
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe what you built and key architecture highlights..."
                  className="w-full rounded-lg border border-[var(--fx-line)] bg-[var(--fx-bg)] px-3 py-2 text-sm"
                />

                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2 rounded-lg border border-[var(--fx-line)] px-3 py-2 text-xs cursor-pointer hover:bg-white/5">
                    <Upload className="w-4 h-4 text-[#7c6cff]" />
                    <span>Upload Screenshot / Attachment to Drive</span>
                    <input
                      type="file"
                      className="hidden"
                      onChange={(e) => e.target.files?.[0] && handleUploadScreenshot(e.target.files[0])}
                    />
                  </label>
                  {uploadPct !== null && <p className="text-xs text-[#4cc9f0]">Uploading... {uploadPct}%</p>}
                  {attachments.length > 0 && (
                    <p className="text-xs text-[var(--fx-mu)]">
                      Attached: {attachments.map((a) => a.name).join(', ')}
                    </p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] py-2.5 text-sm font-medium disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Final Project'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>

      <StudentAuthModal open={authOpen} onClose={() => setAuthOpen(false)} onSuccess={load} />
    </div>
  );
}
