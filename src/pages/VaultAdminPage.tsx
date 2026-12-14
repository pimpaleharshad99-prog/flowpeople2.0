import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Link2,
  LogOut,
  Award,
  CreditCard,
  FolderCheck,
  GraduationCap,
  HardDrive,
  Menu,
  Pencil,
  Plus,
  Search,
  Settings,
  Star,
  Tag,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import AcademyAdminPanel, { AcademyAdminTab } from '../components/academy/AcademyAdminPanel';
import { Lead } from '../lib/database';
import { leadService } from '../services/leadService';
import { vaultAuth, VaultAdminUser } from '../lib/vaultAuth';
import {
  deriveDriveDownloadUrl,
  deriveDrivePreviewUrl,
  isValidHttpUrl,
  RESOURCE_TYPE_LABELS,
  slugify,
  VaultCategory,
  VaultDifficulty,
  VaultLearningPath,
  VaultLesson,
  VaultLessonType,
  VaultResource,
  VaultResourceType,
  vaultService,
  VaultStatus,
  VaultVisibility,
} from '../services/vaultService';

type TabId =
  | 'overview'
  | 'leads'
  | 'resources'
  | 'add'
  | 'featured'
  | 'learning'
  | 'categories'
  | 'settings'
  | AcademyAdminTab;

const NAV_GROUPS: {
  heading: string;
  items: { id: TabId; label: string; icon: React.ComponentType<{ className?: string }> }[];
}[] = [
  {
    heading: 'Workspace',
    items: [
      { id: 'overview', label: 'Overview', icon: LayoutDashboard },
      { id: 'leads', label: 'Leads Pipeline', icon: Users },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
  {
    heading: 'Academy LMS',
    items: [
      { id: 'academy_overview', label: 'Academy Overview', icon: GraduationCap },
      { id: 'academy_courses', label: 'Courses & Modules', icon: BookOpen },
      { id: 'academy_students', label: 'Students & Access', icon: Users },
      { id: 'academy_coupons', label: 'Coupon Codes', icon: Tag },
      { id: 'academy_payments', label: 'Razorpay Payments', icon: CreditCard },
      { id: 'academy_reviews', label: 'Project Reviews', icon: FolderCheck },
      { id: 'academy_certificates', label: 'Certificates', icon: Award },
      { id: 'academy_drive', label: 'Drive & Webhooks', icon: HardDrive },
    ],
  },
  {
    heading: 'Vault Library',
    items: [
      { id: 'resources', label: 'Manage Resources', icon: FileText },
      { id: 'add', label: 'Upload & Add Links', icon: Upload },
      { id: 'featured', label: 'Featured Content', icon: Star },
      { id: 'learning', label: 'Manage Learning', icon: BookOpen },
      { id: 'categories', label: 'Categories', icon: FolderKanban },
    ],
  },
];

const EMPTY_RESOURCE_FORM = {
  id: '',
  title: '',
  slug: '',
  description: '',
  category_id: '',
  resource_type: 'pdf_guide' as VaultResourceType,
  source_type: 'external_drive' as 'external_drive' | 'external_url' | 'supabase_storage',
  source_url: '',
  preview_url: '',
  thumbnail_url: '',
  storage_path: '',
  status: 'draft' as VaultStatus,
  visibility: 'public' as VaultVisibility,
  is_featured: false,
  featured_order: 0,
};

const EMPTY_PATH_FORM = {
  id: '',
  title: '',
  slug: '',
  description: '',
  category_id: '',
  difficulty: 'Beginner' as VaultDifficulty,
  status: 'draft' as VaultStatus,
  sort_order: 0,
};

const EMPTY_LESSON_FORM = {
  id: '',
  title: '',
  slug: '',
  description: '',
  content: '',
  learning_path_id: '',
  lesson_type: 'article' as VaultLessonType,
  video_url: '',
  pdf_resource_id: '',
  difficulty: 'Beginner' as VaultDifficulty,
  estimated_minutes: 10,
  status: 'draft' as VaultStatus,
  sort_order: 0,
};

export default function VaultAdminPage() {
  const navigate = useNavigate();
  const [admin, setAdmin] = useState<VaultAdminUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [categories, setCategories] = useState<VaultCategory[]>([]);
  const [resources, setResources] = useState<VaultResource[]>([]);
  const [paths, setPaths] = useState<VaultLearningPath[]>([]);
  const [lessons, setLessons] = useState<VaultLesson[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadSearch, setLeadSearch] = useState('');
  const [leadStatusFilter, setLeadStatusFilter] = useState<'all' | Lead['status']>('all');
  const [leadNotesDraft, setLeadNotesDraft] = useState<Record<string, string>>({});
  const [loadingData, setLoadingData] = useState(false);

  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Resource Filters & Form
  const [resSearch, setResSearch] = useState('');
  const [resStatusFilter, setResStatusFilter] = useState<'all' | VaultStatus>('all');
  const [addMethod, setAddMethod] = useState<'link' | 'upload'>('link');
  const [resForm, setResForm] = useState(EMPTY_RESOURCE_FORM);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [savingRes, setSavingRes] = useState(false);

  // Categories Form
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [catOrder, setCatOrder] = useState(0);

  // Learning Forms
  const [pathForm, setPathForm] = useState(EMPTY_PATH_FORM);
  const [lessonForm, setLessonForm] = useState(EMPTY_LESSON_FORM);
  const [savingLearning, setSavingLearning] = useState(false);

  const flash = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice((prev) => (prev?.text === text ? null : prev)), 5000);
  };

  const loadAll = async () => {
    setLoadingData(true);
    try {
      const [cats, res, pths, lsns, leadsRes] = await Promise.all([
        vaultService.getCategories(),
        vaultService.getAllResourcesAdmin(),
        vaultService.getAllLearningPathsAdmin(),
        vaultService.getAllLessonsAdmin(),
        leadService.getLeads(),
      ]);
      setCategories(cats);
      setResources(res);
      setPaths(pths);
      setLessons(lsns);
      setLeads(leadsRes.leads || []);
      if (!leadsRes.isLive && leadsRes.error) {
        flash('err', leadsRes.error);
      }
      const notesMap: Record<string, string> = {};
      for (const l of leadsRes.leads || []) {
        notesMap[l.id] = l.admin_notes || '';
      }
      setLeadNotesDraft(notesMap);
    } catch (err: any) {
      flash('err', err?.message || 'Failed to load Vault data.');
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    let active = true;
    vaultAuth.checkAuth().then((res) => {
      if (!active) return;
      if (!res.authenticated || !res.user) {
        navigate('/vault/admin/login', { replace: true });
        return;
      }
      setAdmin(res.user);
      setAuthLoading(false);
      loadAll();
      const params = new URLSearchParams(window.location.search);
      const driveParam = params.get('drive');
      if (driveParam === 'connected') {
        setActiveTab('academy_drive');
        flash('ok', 'Google Drive connected and Fluxora Academy folder structure initialized.');
      } else if (driveParam === 'error') {
        setActiveTab('academy_drive');
        flash('err', 'Google Drive connection failed. Check OAuth credentials and try again.');
      }
    });
    return () => {
      active = false;
    };
  }, [navigate]);

  const stats = useMemo(() => {
    const published = resources.filter((r) => r.status === 'published').length;
    const drafts = resources.length - published;
    const views = resources.reduce((acc, r) => acc + (r.views_count || 0), 0);
    const downloads = resources.reduce((acc, r) => acc + (r.downloads_count || 0), 0);
    return { total: resources.length, published, drafts, learning: lessons.length, views, downloads };
  }, [resources, lessons]);

  const filteredResources = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return resources.filter((r) => {
      if (resStatusFilter !== 'all' && r.status !== resStatusFilter) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q)
      );
    });
  }, [resources, resSearch, resStatusFilter]);

  const featuredResources = useMemo(
    () =>
      resources
        .filter((r) => r.is_featured)
        .sort((a, b) => a.featured_order - b.featured_order),
    [resources]
  );

  const filteredLeads = useMemo(() => {
    const q = leadSearch.trim().toLowerCase();
    return leads.filter((l) => {
      if (leadStatusFilter !== 'all' && l.status !== leadStatusFilter) return false;
      if (!q) return true;
      return (
        l.full_name.toLowerCase().includes(q) ||
        l.business_email.toLowerCase().includes(q) ||
        (l.company_name || '').toLowerCase().includes(q) ||
        (l.message || '').toLowerCase().includes(q)
      );
    });
  }, [leads, leadSearch, leadStatusFilter]);

  const handleLeadStatusChange = async (leadId: string, status: Lead['status']) => {
    const res = await leadService.updateLeadStatus(leadId, status);
    if (res.success) {
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, status } : l)));
      flash('ok', 'Lead status updated.');
    } else {
      flash('err', res.error || 'Failed to update lead status.');
    }
  };

  const handleLeadNotesSave = async (leadId: string) => {
    const notes = leadNotesDraft[leadId] ?? '';
    const res = await leadService.updateLeadNotes(leadId, notes);
    if (res.success) {
      setLeads((prev) => prev.map((l) => (l.id === leadId ? { ...l, admin_notes: notes } : l)));
      flash('ok', 'Lead notes saved.');
    } else {
      flash('err', res.error || 'Failed to save lead notes.');
    }
  };

  const handleDeleteLead = async (lead: Lead) => {
    if (!window.confirm(`Delete inquiry from "${lead.full_name}" permanently?`)) return;
    const res = await leadService.deleteLead(lead.id);
    if (res.success) {
      setLeads((prev) => prev.filter((l) => l.id !== lead.id));
      flash('ok', 'Lead deleted.');
    } else {
      flash('err', res.error || 'Failed to delete lead.');
    }
  };

  const handleLogout = async () => {
    await vaultAuth.logout();
    navigate('/vault/admin/login', { replace: true });
  };

  const handleAutoDriveUrls = (rawUrl: string) => {
    const preview = deriveDrivePreviewUrl(rawUrl);
    const download = deriveDriveDownloadUrl(rawUrl);
    setResForm((prev) => ({
      ...prev,
      source_url: download || rawUrl,
      preview_url: preview || prev.preview_url,
    }));
  };

  const handleSaveResource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resForm.title.trim()) {
      flash('err', 'Title is required.');
      return;
    }

    setSavingRes(true);
    try {
      let sourceUrl = resForm.source_url.trim();
      let previewUrl = resForm.preview_url.trim();
      let thumbnailUrl = resForm.thumbnail_url.trim();
      let storagePath = resForm.storage_path.trim();
      let sourceType = resForm.source_type;

      if (addMethod === 'upload') {
        if (!resForm.id && !pdfFile) {
          throw new Error('Please choose a PDF file to upload.');
        }
        sourceType = 'supabase_storage';
        if (pdfFile) {
          const uploaded = await vaultService.uploadVaultFile(pdfFile, 'pdfs', resForm.visibility);
          storagePath = uploaded.path;
          sourceUrl = uploaded.publicUrl || '';
          previewUrl = uploaded.publicUrl || '';
        }
      } else {
        if (!sourceUrl || !isValidHttpUrl(sourceUrl)) {
          throw new Error('Please enter a valid http(s) resource URL.');
        }
        if (previewUrl && !isValidHttpUrl(previewUrl)) {
          throw new Error('Preview URL must be a valid http(s) URL.');
        }
      }

      if (coverFile) {
        const uploadedCover = await vaultService.uploadVaultFile(coverFile, 'covers', 'public');
        if (uploadedCover.publicUrl) thumbnailUrl = uploadedCover.publicUrl;
      }

      const finalSlug = slugify(resForm.slug || resForm.title);
      await vaultService.saveResource(
        {
          title: resForm.title.trim(),
          slug: finalSlug,
          description: resForm.description.trim(),
          category_id: resForm.category_id || null,
          resource_type: resForm.resource_type,
          source_type: sourceType,
          source_url: sourceUrl || null,
          preview_url: previewUrl || null,
          thumbnail_url: thumbnailUrl || null,
          storage_path: storagePath || null,
          status: resForm.status,
          visibility: resForm.visibility,
          is_featured: resForm.is_featured,
          featured_order: Number(resForm.featured_order) || 0,
          created_by: admin?.id || null,
        },
        resForm.id || undefined
      );

      setResForm(EMPTY_RESOURCE_FORM);
      setPdfFile(null);
      setCoverFile(null);
      await loadAll();
      flash('ok', resForm.id ? 'Resource updated.' : 'Resource saved.');
      setActiveTab('resources');
    } catch (err: any) {
      flash('err', err?.message || 'Failed to save resource.');
    } finally {
      setSavingRes(false);
    }
  };

  const handleEditResource = (r: VaultResource) => {
    setAddMethod(r.source_type === 'supabase_storage' ? 'upload' : 'link');
    setResForm({
      id: r.id,
      title: r.title,
      slug: r.slug,
      description: r.description || '',
      category_id: r.category_id || '',
      resource_type: r.resource_type,
      source_type: r.source_type,
      source_url: r.source_url || '',
      preview_url: r.preview_url || '',
      thumbnail_url: r.thumbnail_url || '',
      storage_path: r.storage_path || '',
      status: r.status,
      visibility: r.visibility,
      is_featured: r.is_featured,
      featured_order: r.featured_order || 0,
    });
    setPdfFile(null);
    setCoverFile(null);
    setActiveTab('add');
  };

  const handleQuickPatchResource = async (r: VaultResource, patch: Partial<VaultResource>) => {
    try {
      await vaultService.saveResource({ ...patch, title: r.title }, r.id);
      await loadAll();
      flash('ok', 'Resource updated.');
    } catch (err: any) {
      flash('err', err?.message || 'Update failed.');
    }
  };

  const handleDeleteResource = async (r: VaultResource) => {
    if (!window.confirm(`Delete "${r.title}" permanently?`)) return;
    try {
      await vaultService.deleteResource(r.id, r.storage_path);
      await loadAll();
      flash('ok', 'Resource deleted.');
    } catch (err: any) {
      flash('err', err?.message || 'Delete failed.');
    }
  };

  const handleMoveFeatured = async (index: number, dir: -1 | 1) => {
    const targetIdx = index + dir;
    if (targetIdx < 0 || targetIdx >= featuredResources.length) return;
    const list = [...featuredResources];
    const [moved] = list.splice(index, 1);
    list.splice(targetIdx, 0, moved);
    try {
      await Promise.all(
        list.map((item, idx) =>
          vaultService.saveResource({ title: item.title, featured_order: idx + 1 }, item.id)
        )
      );
      await loadAll();
      flash('ok', 'Featured order updated.');
    } catch (err: any) {
      flash('err', err?.message || 'Could not reorder featured items.');
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    try {
      await vaultService.createCategory({
        name: catName.trim(),
        description: catDesc.trim(),
        sort_order: Number(catOrder) || 0,
      });
      setCatName('');
      setCatDesc('');
      setCatOrder(0);
      await loadAll();
      flash('ok', 'Category created.');
    } catch (err: any) {
      flash('err', err?.message || 'Failed to create category.');
    }
  };

  const handleDeleteCategory = async (cat: VaultCategory) => {
    if (!window.confirm(`Delete category "${cat.name}"? Linked resources will become uncategorized.`)) {
      return;
    }
    try {
      await vaultService.deleteCategory(cat.id);
      await loadAll();
      flash('ok', 'Category deleted.');
    } catch (err: any) {
      flash('err', err?.message || 'Failed to delete category.');
    }
  };

  const handleSavePath = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pathForm.title.trim()) {
      flash('err', 'Learning path title is required.');
      return;
    }
    setSavingLearning(true);
    try {
      await vaultService.saveLearningPath(
        {
          title: pathForm.title.trim(),
          slug: slugify(pathForm.slug || pathForm.title),
          description: pathForm.description.trim(),
          category_id: pathForm.category_id || null,
          difficulty: pathForm.difficulty,
          status: pathForm.status,
          sort_order: Number(pathForm.sort_order) || 0,
        },
        pathForm.id || undefined
      );
      setPathForm(EMPTY_PATH_FORM);
      await loadAll();
      flash('ok', pathForm.id ? 'Learning path updated.' : 'Learning path created.');
    } catch (err: any) {
      flash('err', err?.message || 'Failed to save learning path.');
    } finally {
      setSavingLearning(false);
    }
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonForm.title.trim()) {
      flash('err', 'Lesson title is required.');
      return;
    }
    if (lessonForm.video_url.trim() && !isValidHttpUrl(lessonForm.video_url.trim())) {
      flash('err', 'Video URL must be a valid http(s) URL.');
      return;
    }
    setSavingLearning(true);
    try {
      await vaultService.saveLesson(
        {
          title: lessonForm.title.trim(),
          slug: slugify(lessonForm.slug || lessonForm.title),
          description: lessonForm.description.trim(),
          content: lessonForm.content,
          learning_path_id: lessonForm.learning_path_id || '',
          lesson_type: lessonForm.lesson_type,
          video_url: lessonForm.video_url.trim() || null,
          pdf_resource_id: lessonForm.pdf_resource_id || null,
          difficulty: lessonForm.difficulty,
          estimated_minutes: Math.max(1, Number(lessonForm.estimated_minutes) || 10),
          status: lessonForm.status,
          sort_order: Number(lessonForm.sort_order) || 0,
        },
        lessonForm.id || undefined
      );
      setLessonForm(EMPTY_LESSON_FORM);
      await loadAll();
      flash('ok', lessonForm.id ? 'Lesson updated.' : 'Lesson created.');
    } catch (err: any) {
      flash('err', err?.message || 'Failed to save lesson.');
    } finally {
      setSavingLearning(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex items-center justify-center">
        <div className="h-7 w-7 rounded-full border-2 border-[#4F46E5] border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white p-4 sm:p-5 flex flex-col justify-between shadow-sm lg:sticky lg:top-0 lg:h-screen lg:overflow-y-auto">
        <div>
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-[#4F46E5] font-bold">
                Fluxora Studio
              </p>
              <h1 className="text-lg font-bold text-[#0F172A] mt-0.5">Admin Workspace</h1>
            </div>
            <div className="flex items-center gap-1.5">
              <Link
                to="/admin"
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-indigo-50 hover:text-[#4F46E5] hover:border-indigo-200 transition"
                title="Open Leads CRM"
              >
                Leads
              </Link>
              <Link
                to="/vault"
                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-indigo-50 hover:text-[#4F46E5] hover:border-indigo-200 inline-flex items-center gap-1 transition"
                title="Open Public Vault"
              >
                Live <ExternalLink className="w-3 h-3" />
              </Link>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label="Toggle navigation menu"
                className="lg:hidden inline-flex items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <nav className={`${mobileMenuOpen ? 'block mt-4' : 'hidden'} lg:block lg:mt-5 space-y-5`}>
            {NAV_GROUPS.map((group) => (
              <div key={group.heading}>
                <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {group.heading}
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-1 gap-1">
                  {group.items.map(({ id, label, icon: Icon }) => {
                    const active = activeTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => {
                          setActiveTab(id);
                          setMobileMenuOpen(false);
                        }}
                        className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition text-left cursor-pointer ${
                          active
                            ? 'bg-[#4F46E5] text-white shadow-sm'
                            : 'text-slate-600 hover:text-[#0F172A] hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </nav>
        </div>

        <div className={`${mobileMenuOpen ? 'flex' : 'hidden'} lg:flex mt-6 pt-4 border-t border-slate-200 items-center justify-between gap-2`}>
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[#0F172A] truncate">{admin?.fullName}</p>
            <p className="text-[11px] text-slate-500 truncate">{admin?.email}</p>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl">
        {notice && (
          <div
            className={`mb-5 px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between shadow-sm ${
              notice.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            <span>{notice.text}</span>
            <button type="button" onClick={() => setNotice(null)} className="text-xs opacity-70 hover:opacity-100 cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        {/* OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-semibold">Vault Overview</h2>
                <p className="text-sm text-slate-500">Live metrics from Supabase PostgreSQL.</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResForm(EMPTY_RESOURCE_FORM);
                  setActiveTab('add');
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-4 py-2 text-sm font-medium text-white hover:opacity-90"
              >
                <Plus className="w-4 h-4" /> Add Resource
              </button>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { label: 'Total Resources', value: stats.total },
                { label: 'Published Resources', value: stats.published },
                { label: 'Draft Resources', value: stats.drafts },
                { label: 'Learning Lessons', value: stats.learning },
                { label: 'Total Views', value: stats.views },
                { label: 'Total Downloads', value: stats.downloads },
                { label: 'Total Leads', value: leads.length },
                { label: 'New Inquiries', value: leads.filter((l) => l.status === 'new').length },
              ].map((m) => (
                <div key={m.label} className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
                  <p className="text-xs text-slate-500">{m.label}</p>
                  <p className="text-2xl font-semibold mt-1">{loadingData ? '—' : m.value}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
              <h3 className="text-sm font-semibold mb-3">Recently Added Resources</h3>
              {resources.length === 0 ? (
                <p className="text-sm text-slate-500">No resources created yet.</p>
              ) : (
                <div className="divide-y divide-slate-200">
                  {resources.slice(0, 6).map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{r.title}</p>
                        <p className="text-xs text-slate-500">
                          {RESOURCE_TYPE_LABELS[r.resource_type]} · {r.status} · {r.visibility}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleEditResource(r)}
                        className="text-xs text-[#4F46E5] hover:underline shrink-0"
                      >
                        Edit
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* LEADS PIPELINE */}
        {activeTab === 'leads' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-semibold">Leads Pipeline</h2>
                <p className="text-sm text-slate-500">
                  Contact &amp; demo inquiries synced live with your Supabase leads table.
                </p>
              </div>
              <button
                type="button"
                onClick={loadAll}
                className="rounded-lg border border-slate-200 bg-white shadow-sm px-3.5 py-2 text-xs font-medium hover:bg-slate-100"
              >
                Refresh Leads
              </button>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={leadSearch}
                  onChange={(e) => setLeadSearch(e.target.value)}
                  placeholder="Search by name, email, company, or message..."
                  className="w-full rounded-lg border border-slate-200 bg-white shadow-sm pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
              <select
                value={leadStatusFilter}
                onChange={(e) => setLeadStatusFilter(e.target.value as 'all' | Lead['status'])}
                className="rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-sm"
              >
                <option value="all">All Statuses ({leads.length})</option>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="qualified">Qualified</option>
                <option value="closed">Closed</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <div className="space-y-3">
              {filteredLeads.map((lead) => (
                <div
                  key={lead.id}
                  className="rounded-xl border border-slate-200 bg-white shadow-sm p-5 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-base">{lead.full_name}</p>
                        {lead.company_name && (
                          <span className="text-xs text-slate-500">· {lead.company_name}</span>
                        )}
                        {(lead.interested_plan || lead.inquiry_type) && (
                          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-indigo-50 text-[#4F46E5] border border-indigo-200">
                            {lead.interested_plan || lead.inquiry_type}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500">
                        {lead.business_email}
                        {lead.phone_number || lead.phone
                          ? ` · ${lead.phone_number || lead.phone}`
                          : ''}
                        {lead.source ? ` · ${lead.source}` : ''} ·{' '}
                        {new Date(lead.created_at).toLocaleString()}
                      </p>
                      {lead.message && (
                        <p className="text-sm text-[#e5e7eb] pt-1 whitespace-pre-wrap">
                          {lead.message}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <select
                        value={lead.status}
                        onChange={(e) =>
                          handleLeadStatusChange(lead.id, e.target.value as Lead['status'])
                        }
                        className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium"
                      >
                        <option value="new">New</option>
                        <option value="contacted">Contacted</option>
                        <option value="qualified">Qualified</option>
                        <option value="closed">Closed</option>
                        <option value="archived">Archived</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => handleDeleteLead(lead)}
                        className="p-1.5 text-rose-600 hover:text-rose-700"
                        title="Delete lead"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-200">
                    <input
                      value={leadNotesDraft[lead.id] ?? ''}
                      onChange={(e) =>
                        setLeadNotesDraft((prev) => ({ ...prev, [lead.id]: e.target.value }))
                      }
                      placeholder="Add internal admin notes..."
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => handleLeadNotesSave(lead.id)}
                      className="rounded-lg bg-white/10 hover:bg-white/15 px-3 py-1.5 text-xs font-medium"
                    >
                      Save Note
                    </button>
                  </div>
                </div>
              ))}

              {filteredLeads.length === 0 && (
                <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-8 text-center text-sm text-slate-500">
                  No inquiries match your current filter.
                </div>
              )}
            </div>
          </div>
        )}

        {/* MANAGE RESOURCES */}
        {activeTab === 'resources' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-2xl font-semibold">Manage Resources</h2>
              <button
                type="button"
                onClick={() => {
                  setResForm(EMPTY_RESOURCE_FORM);
                  setActiveTab('add');
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-3.5 py-2 text-sm font-medium text-white"
              >
                <Plus className="w-4 h-4" /> New Resource
              </button>
            </div>

            <div className="flex flex-wrap gap-3">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={resSearch}
                  onChange={(e) => setResSearch(e.target.value)}
                  placeholder="Search resources by title or slug..."
                  className="w-full rounded-lg border border-slate-200 bg-white shadow-sm pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
              <select
                value={resStatusFilter}
                onChange={(e) => setResStatusFilter(e.target.value as 'all' | VaultStatus)}
                className="rounded-lg border border-slate-200 bg-white shadow-sm px-3 py-2 text-sm"
              >
                <option value="all">All Statuses</option>
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-x-auto">
              <table className="w-full min-w-[680px] text-sm text-left">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Title</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Visibility</th>
                    <th className="px-4 py-3">Featured</th>
                    <th className="px-4 py-3">Views / DL</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredResources.map((r) => (
                    <tr key={r.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <p className="font-medium">{r.title}</p>
                        <p className="text-xs text-slate-500">/{r.slug}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {RESOURCE_TYPE_LABELS[r.resource_type]}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickPatchResource(r, {
                              status: r.status === 'published' ? 'draft' : 'published',
                            })
                          }
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            r.status === 'published'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border border-amber-200'
                          }`}
                        >
                          {r.status}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickPatchResource(r, {
                              visibility: r.visibility === 'public' ? 'private' : 'public',
                            })
                          }
                          className="text-xs px-2 py-0.5 rounded border border-slate-300 hover:border-white/30"
                        >
                          {r.visibility}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() =>
                            handleQuickPatchResource(r, { is_featured: !r.is_featured })
                          }
                          className={`p-1 rounded ${
                            r.is_featured ? 'text-amber-500' : 'text-slate-400 hover:text-[#0F172A]'
                          }`}
                          title="Toggle Featured"
                        >
                          <Star className="w-4 h-4 fill-current" />
                        </button>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">
                        {r.views_count} / {r.downloads_count}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {r.status === 'published' && r.visibility === 'public' && (
                          <Link
                            to={`/vault/resource/${r.slug}`}
                            className="inline-flex p-1.5 text-slate-500 hover:text-[#0F172A]"
                            title="View public page"
                          >
                            <Eye className="w-4 h-4" />
                          </Link>
                        )}
                        <button
                          type="button"
                          onClick={() => handleEditResource(r)}
                          className="inline-flex p-1.5 text-slate-500 hover:text-[#0F172A]"
                          title="Edit"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteResource(r)}
                          className="inline-flex p-1.5 text-rose-600 hover:text-rose-700"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredResources.length === 0 && (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                        No resources match your filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* UPLOAD & ADD LINKS */}
        {activeTab === 'add' && (
          <div className="space-y-6 max-w-3xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-2xl font-semibold">
                  {resForm.id ? 'Edit Resource' : 'Upload & Add Links'}
                </h2>
                <p className="text-sm text-slate-500">
                  Keep external Google Drive links separate from Supabase Storage PDF uploads.
                </p>
              </div>
              {resForm.id && (
                <button
                  type="button"
                  onClick={() => setResForm(EMPTY_RESOURCE_FORM)}
                  className="text-xs text-slate-500 hover:text-[#0F172A] underline"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddMethod('link');
                  setResForm((p) => ({
                    ...p,
                    source_type: p.source_type === 'supabase_storage' ? 'external_drive' : p.source_type,
                  }));
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border ${
                  addMethod === 'link'
                    ? 'bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer border-[#4F46E5] text-white'
                    : 'border-slate-200 bg-white shadow-sm text-slate-500'
                }`}
              >
                <Link2 className="w-4 h-4" /> Method A: External / Google Drive Link
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddMethod('upload');
                  setResForm((p) => ({ ...p, source_type: 'supabase_storage' }));
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border ${
                  addMethod === 'upload'
                    ? 'bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer border-[#4F46E5] text-white'
                    : 'border-slate-200 bg-white shadow-sm text-slate-500'
                }`}
              >
                <Upload className="w-4 h-4" /> Method B: Upload PDF to Storage
              </button>
            </div>

            <form
              onSubmit={handleSaveResource}
              className="rounded-xl border border-slate-200 bg-white shadow-sm p-6 space-y-4"
            >
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Title *</label>
                  <input
                    required
                    value={resForm.title}
                    onChange={(e) => setResForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    placeholder="Enterprise Onboarding SOP"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Slug (auto if blank)</label>
                  <input
                    value={resForm.slug}
                    onChange={(e) => setResForm((p) => ({ ...p, slug: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    placeholder="enterprise-onboarding-sop"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-500 mb-1">Description</label>
                <textarea
                  rows={3}
                  value={resForm.description}
                  onChange={(e) => setResForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  placeholder="Concise summary of what visitors gain from this resource..."
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Category</label>
                  <select
                    value={resForm.category_id}
                    onChange={(e) => setResForm((p) => ({ ...p, category_id: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    <option value="">Uncategorized</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Resource Type</label>
                  <select
                    value={resForm.resource_type}
                    onChange={(e) =>
                      setResForm((p) => ({ ...p, resource_type: e.target.value as VaultResourceType }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    {Object.entries(RESOURCE_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {addMethod === 'link' ? (
                <div className="space-y-4 pt-2 border-t border-slate-200">
                  <div className="grid sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs text-slate-500 mb-1">Link Source Type</label>
                      <select
                        value={resForm.source_type === 'supabase_storage' ? 'external_drive' : resForm.source_type}
                        onChange={(e) =>
                          setResForm((p) => ({
                            ...p,
                            source_type: e.target.value as 'external_drive' | 'external_url',
                          }))
                        }
                        className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                      >
                        <option value="external_drive">Google Drive</option>
                        <option value="external_url">External PDF / URL</option>
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-slate-500 mb-1">
                        Resource / Google Drive URL *
                      </label>
                      <div className="flex flex-wrap gap-2">
                        <input
                          required
                          value={resForm.source_url}
                          onChange={(e) => setResForm((p) => ({ ...p, source_url: e.target.value }))}
                          className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                          placeholder="https://drive.google.com/file/d/.../view"
                        />
                        <button
                          type="button"
                          onClick={() => handleAutoDriveUrls(resForm.source_url)}
                          className="rounded-lg border border-slate-300 px-3 py-2 text-xs hover:bg-slate-100 shrink-0"
                        >
                          Auto-Drive
                        </button>
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1">
                      Preview URL (optional, auto-derived for Google Drive)
                    </label>
                    <input
                      value={resForm.preview_url}
                      onChange={(e) => setResForm((p) => ({ ...p, preview_url: e.target.value }))}
                      className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                      placeholder="https://drive.google.com/file/d/.../preview"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-2 border-t border-slate-200">
                  <label className="block text-xs text-slate-500">
                    PDF File (max 25 MB) {resForm.storage_path ? `— Current: ${resForm.storage_path}` : '*'}
                  </label>
                  <input
                    type="file"
                    accept="application/pdf"
                    onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-[#4F46E5] hover:file:bg-indigo-100 cursor-pointer"
                  />
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Cover Image URL (optional)</label>
                  <input
                    value={resForm.thumbnail_url}
                    onChange={(e) => setResForm((p) => ({ ...p, thumbnail_url: e.target.value }))}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                    placeholder="https://..."
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Or Upload Cover Image</label>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-200 file:px-3 file:py-2 file:text-xs file:font-medium file:text-[#0F172A] hover:file:bg-slate-300 cursor-pointer"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Status</label>
                  <select
                    value={resForm.status}
                    onChange={(e) =>
                      setResForm((p) => ({ ...p, status: e.target.value as VaultStatus }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Visibility</label>
                  <select
                    value={resForm.visibility}
                    onChange={(e) =>
                      setResForm((p) => ({ ...p, visibility: e.target.value as VaultVisibility }))
                    }
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                  >
                    <option value="public">Public</option>
                    <option value="private">Private (Admin Only)</option>
                  </select>
                </div>
                <label className="flex items-center gap-2 pt-6 text-sm cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resForm.is_featured}
                    onChange={(e) => setResForm((p) => ({ ...p, is_featured: e.target.checked }))}
                    className="accent-[#7c6cff]"
                  />
                  Mark as Featured
                </label>
              </div>

              <button
                type="submit"
                disabled={savingRes}
                className="inline-flex items-center gap-2 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                {savingRes ? 'Saving...' : resForm.id ? 'Update Resource' : 'Save Resource'}
              </button>
            </form>
          </div>
        )}

        {/* FEATURED CONTENT */}
        {activeTab === 'featured' && (
          <div className="space-y-5 max-w-3xl">
            <div>
              <h2 className="text-2xl font-semibold">Featured Content</h2>
              <p className="text-sm text-slate-500">
                Reorder resources pinned to the top of the public Vault.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-200">
              {featuredResources.length === 0 ? (
                <p className="p-6 text-sm text-slate-500">
                  No resources are marked as featured yet. Toggle the star icon in Manage Resources.
                </p>
              ) : (
                featuredResources.map((r, idx) => (
                  <div key={r.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-medium text-sm">
                        #{idx + 1} · {r.title}
                      </p>
                      <p className="text-xs text-slate-500">
                        {r.status} · {r.visibility}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveFeatured(idx, -1)}
                        className="p-1.5 rounded border border-slate-200 disabled:opacity-30 hover:bg-slate-100"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === featuredResources.length - 1}
                        onClick={() => handleMoveFeatured(idx, 1)}
                        className="p-1.5 rounded border border-slate-200 disabled:opacity-30 hover:bg-slate-100"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* MANAGE LEARNING */}
        {activeTab === 'learning' && (
          <div className="space-y-8">
            <h2 className="text-2xl font-semibold">Manage Learning</h2>

            <div className="grid lg:grid-cols-2 gap-6">
              {/* Path Form */}
              <form
                onSubmit={handleSavePath}
                className="rounded-xl border border-slate-200 bg-white shadow-sm p-5 space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-semibold">
                    {pathForm.id ? 'Edit Learning Path' : 'New Learning Path'}
                  </h3>
                  {pathForm.id && (
                    <button
                      type="button"
                      onClick={() => setPathForm(EMPTY_PATH_FORM)}
                      className="text-xs text-slate-500 underline"
                    >
                      Cancel
                    </button>
                  )}
                </div>
                <input
                  required
                  value={pathForm.title}
                  onChange={(e) => setPathForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Path Title (e.g., AI Workflow Foundations)"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <textarea
                  rows={2}
                  value={pathForm.description}
                  onChange={(e) => setPathForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Path description..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={pathForm.difficulty}
                    onChange={(e) =>
                      setPathForm((p) => ({ ...p, difficulty: e.target.value as VaultDifficulty }))
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                  >
                    <option value="Beginner">Beginner</option>
                    <option value="Intermediate">Intermediate</option>
                    <option value="Advanced">Advanced</option>
                  </select>
                  <select
                    value={pathForm.status}
                    onChange={(e) =>
                      setPathForm((p) => ({ ...p, status: e.target.value as VaultStatus }))
                    }
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                  </select>
                  <input
                    type="number"
                    value={pathForm.sort_order}
                    onChange={(e) =>
                      setPathForm((p) => ({ ...p, sort_order: Number(e.target.value) }))
                    }
                    placeholder="Order"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2 text-xs"
                  />
                </div>
                <button
                  type="submit"
                  disabled={savingLearning}
                  className="rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-4 py-2 text-sm font-medium text-white"
                >
                  {pathForm.id ? 'Update Path' : 'Create Path'}
                </button>
              </form>

              {/* Existing Paths */}
              <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-5 space-y-3">
                <h3 className="text-base font-semibold">Learning Paths ({paths.length})</h3>
                <div className="divide-y divide-slate-200 max-h-64 overflow-y-auto">
                  {paths.map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{p.title}</p>
                        <p className="text-xs text-slate-500">
                          {p.difficulty} · {p.status}
                        </p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            setPathForm({
                              id: p.id,
                              title: p.title,
                              slug: p.slug,
                              description: p.description || '',
                              category_id: p.category_id || '',
                              difficulty: p.difficulty,
                              status: p.status,
                              sort_order: p.sort_order,
                            })
                          }
                          className="text-xs text-[#4F46E5]"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (!window.confirm(`Delete learning path "${p.title}"?`)) return;
                            await vaultService.deleteLearningPath(p.id);
                            await loadAll();
                            flash('ok', 'Learning path deleted.');
                          }}
                          className="text-xs text-rose-600"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                  {paths.length === 0 && <p className="text-xs text-slate-500">No paths yet.</p>}
                </div>
              </div>
            </div>

            {/* Lesson Form */}
            <form
              onSubmit={handleSaveLesson}
              className="rounded-xl border border-slate-200 bg-white shadow-sm p-6 space-y-4"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">
                  {lessonForm.id ? 'Edit Lesson' : 'Add Lesson'}
                </h3>
                {lessonForm.id && (
                  <button
                    type="button"
                    onClick={() => setLessonForm(EMPTY_LESSON_FORM)}
                    className="text-xs text-slate-500 underline"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  required
                  value={lessonForm.title}
                  onChange={(e) => setLessonForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder="Lesson Title *"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <select
                  value={lessonForm.learning_path_id}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, learning_path_id: e.target.value }))
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="">Standalone Lesson (No Path)</option>
                  {paths.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <select
                  value={lessonForm.lesson_type}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, lesson_type: e.target.value as VaultLessonType }))
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="article">Article</option>
                  <option value="video">Video</option>
                  <option value="pdf">PDF Lesson</option>
                  <option value="tutorial">Step-by-Step Guide</option>
                </select>
                <select
                  value={lessonForm.difficulty}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, difficulty: e.target.value as VaultDifficulty }))
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={lessonForm.estimated_minutes}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, estimated_minutes: Number(e.target.value) }))
                  }
                  placeholder="Minutes"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <select
                  value={lessonForm.status}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, status: e.target.value as VaultStatus }))
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="draft">Draft</option>
                  <option value="published">Published</option>
                </select>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <input
                  value={lessonForm.video_url}
                  onChange={(e) => setLessonForm((p) => ({ ...p, video_url: e.target.value }))}
                  placeholder="External Video URL (optional)"
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                />
                <select
                  value={lessonForm.pdf_resource_id}
                  onChange={(e) =>
                    setLessonForm((p) => ({ ...p, pdf_resource_id: e.target.value }))
                  }
                  className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
                >
                  <option value="">Attach PDF Resource (optional)</option>
                  {resources.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </div>

              <input
                value={lessonForm.description}
                onChange={(e) => setLessonForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Short summary..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <textarea
                rows={5}
                value={lessonForm.content}
                onChange={(e) => setLessonForm((p) => ({ ...p, content: e.target.value }))}
                placeholder="Lesson article content / step-by-step instructions..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-mono"
              />
              <button
                type="submit"
                disabled={savingLearning}
                className="rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-5 py-2.5 text-sm font-medium text-white"
              >
                {lessonForm.id ? 'Update Lesson' : 'Save Lesson'}
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-5">
              <h3 className="text-base font-semibold mb-3">All Lessons ({lessons.length})</h3>
              <div className="divide-y divide-slate-200">
                {lessons.map((l) => (
                  <div key={l.id} className="py-3 flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium">{l.title}</p>
                      <p className="text-xs text-slate-500">
                        {l.lesson_type} · {l.difficulty} · {l.estimated_minutes} min · {l.status}
                      </p>
                    </div>
                    <div className="flex gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          setLessonForm({
                            id: l.id,
                            title: l.title,
                            slug: l.slug,
                            description: l.description || '',
                            content: l.content || '',
                            learning_path_id: l.learning_path_id || '',
                            lesson_type: l.lesson_type,
                            video_url: l.video_url || '',
                            pdf_resource_id: l.pdf_resource_id || '',
                            difficulty: l.difficulty,
                            estimated_minutes: l.estimated_minutes,
                            status: l.status,
                            sort_order: l.sort_order,
                          })
                        }
                        className="text-xs text-[#4F46E5]"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!window.confirm(`Delete lesson "${l.title}"?`)) return;
                          await vaultService.deleteLesson(l.id);
                          await loadAll();
                          flash('ok', 'Lesson deleted.');
                        }}
                        className="text-xs text-rose-600"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
                {lessons.length === 0 && (
                  <p className="text-sm text-slate-500">No lessons created yet.</p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* CATEGORIES */}
        {activeTab === 'categories' && (
          <div className="space-y-6 max-w-3xl">
            <h2 className="text-2xl font-semibold">Categories</h2>
            <form
              onSubmit={handleCreateCategory}
              className="rounded-xl border border-slate-200 bg-white shadow-sm p-5 grid sm:grid-cols-3 gap-3"
            >
              <input
                required
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="Category name"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <input
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
                placeholder="Short description"
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] cursor-pointer px-4 py-2 text-sm font-medium text-white"
              >
                Add Category
              </button>
            </form>

            <div className="rounded-xl border border-slate-200 bg-white shadow-sm divide-y divide-slate-200">
              {categories.map((c) => (
                <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-medium">{c.name}</p>
                    <p className="text-xs text-slate-500">
                      /{c.slug} {c.description ? `· ${c.description}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteCategory(c)}
                    className="text-xs text-rose-600 hover:text-rose-700"
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SETTINGS */}
        {activeTab === 'settings' && (
          <div className="space-y-5 max-w-2xl">
            <h2 className="text-2xl font-semibold">Vault Settings</h2>
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm p-6 space-y-3 text-sm">
              <div className="flex justify-between py-2 border-b border-slate-200">
                <span className="text-slate-500">Signed-in Vault Admin</span>
                <span>{admin?.email}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-200">
                <span className="text-slate-500">Role</span>
                <span className="uppercase text-xs tracking-wider text-[#4F46E5] font-semibold">
                  {admin?.role}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-200">
                <span className="text-slate-500">Storage Bucket</span>
                <span>vault-files (25 MB limit, public/ vs private/)</span>
              </div>
              <div className="flex justify-between py-2">
                <span className="text-slate-500">Public Registration</span>
                <span>Disabled (admin accounts provisioned in Supabase)</span>
              </div>
            </div>
          </div>
        )}

        {/* FLUXORA ACADEMY ADMIN MODULES */}
        {activeTab.startsWith('academy_') && admin && (
          <AcademyAdminPanel
            activeTab={activeTab as AcademyAdminTab}
            onFlash={flash}
            adminId={admin.id}
          />
        )}
      </main>
    </div>
  );
}
