import { supabase } from '../lib/supabase';

export type VaultResourceType =
  | 'pdf_guide'
  | 'ebook'
  | 'workflow'
  | 'ai_prompt'
  | 'sop'
  | 'template'
  | 'checklist';

export type VaultSourceType = 'external_drive' | 'external_url' | 'supabase_storage';
export type VaultStatus = 'draft' | 'published';
export type VaultVisibility = 'public' | 'private';
export type VaultDifficulty = 'Beginner' | 'Intermediate' | 'Advanced';
export type VaultLessonType = 'article' | 'video' | 'pdf' | 'tutorial';

export interface VaultCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  sort_order: number;
  created_at: string;
}

export interface VaultResource {
  id: string;
  title: string;
  slug: string;
  description: string;
  category_id: string | null;
  resource_type: VaultResourceType;
  source_type: VaultSourceType;
  source_url: string;
  preview_url: string;
  thumbnail_url: string;
  storage_path: string;
  status: VaultStatus;
  visibility: VaultVisibility;
  is_featured: boolean;
  featured_order: number;
  views_count: number;
  downloads_count: number;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
  category?: VaultCategory | null;
}

export interface VaultLearningPath {
  id: string;
  title: string;
  slug: string;
  description: string;
  category_id: string | null;
  difficulty: VaultDifficulty;
  thumbnail_url: string;
  status: VaultStatus;
  visibility: VaultVisibility;
  sort_order: number;
  created_at: string;
  updated_at: string;
  category?: VaultCategory | null;
}

export interface VaultLesson {
  id: string;
  title: string;
  slug: string;
  description: string;
  content: string;
  learning_path_id: string;
  lesson_type: VaultLessonType;
  video_url: string;
  pdf_resource_id: string | null;
  difficulty: VaultDifficulty;
  estimated_minutes: number;
  status: VaultStatus;
  visibility: VaultVisibility;
  sort_order: number;
  views_count: number;
  created_at: string;
  updated_at: string;
  learning_path?: VaultLearningPath | null;
}

export const RESOURCE_TYPE_LABELS: Record<VaultResourceType, string> = {
  pdf_guide: 'PDF Guide',
  ebook: 'Ebook',
  workflow: 'Workflow',
  ai_prompt: 'AI Prompt',
  sop: 'SOP',
  template: 'Template',
  checklist: 'Checklist',
};

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function isValidHttpUrl(value: string): boolean {
  if (!value) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function extractGoogleDriveFileId(url: string): string | null {
  if (!url) return null;
  const matchPath = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (matchPath) return matchPath[1];
  const matchOpen = url.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/);
  if (matchOpen) return matchOpen[1];
  return null;
}

export function deriveDrivePreviewUrl(url: string): string {
  const id = extractGoogleDriveFileId(url);
  return id ? `https://drive.google.com/file/d/${id}/preview` : url;
}

export function deriveDriveDownloadUrl(url: string): string {
  const id = extractGoogleDriveFileId(url);
  return id ? `https://drive.google.com/uc?export=download&id=${id}` : url;
}

export function isEmbeddablePreviewUrl(url: string): boolean {
  if (!isValidHttpUrl(url)) return false;
  const lower = url.toLowerCase();
  return (
    lower.includes('drive.google.com/file/d/') ||
    lower.endsWith('.pdf') ||
    lower.includes('.pdf?') ||
    lower.includes('/storage/v1/object/')
  );
}

export const vaultService = {
  // -------------------------------------------------------------------
  // PUBLIC & ADMIN CATEGORIES
  // -------------------------------------------------------------------
  async getCategories(): Promise<VaultCategory[]> {
    const { data, error } = await supabase
      .from('vault_categories')
      .select('*')
      .order('sort_order', { ascending: true });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async createCategory(payload: { name: string; description?: string; sort_order?: number }): Promise<VaultCategory> {
    const cleanName = payload.name.trim();
    const { data, error } = await supabase
      .from('vault_categories')
      .insert([
        {
          name: cleanName,
          slug: slugify(cleanName),
          description: (payload.description || '').trim(),
          sort_order: payload.sort_order ?? 0,
        },
      ])
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async deleteCategory(id: string): Promise<void> {
    const { error } = await supabase.from('vault_categories').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  // -------------------------------------------------------------------
  // RESOURCES (PUBLIC + ADMIN)
  // -------------------------------------------------------------------
  async getPublicResources(): Promise<VaultResource[]> {
    const { data, error } = await supabase
      .from('vault_resources')
      .select('*, category:vault_categories(*)')
      .eq('status', 'published')
      .eq('visibility', 'public')
      .order('is_featured', { ascending: false })
      .order('featured_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async getPublicResourceBySlug(slug: string): Promise<VaultResource | null> {
    const { data, error } = await supabase
      .from('vault_resources')
      .select('*, category:vault_categories(*)')
      .eq('slug', slug)
      .eq('status', 'published')
      .eq('visibility', 'public')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },

  async getAllResourcesAdmin(): Promise<VaultResource[]> {
    const { data, error } = await supabase
      .from('vault_resources')
      .select('*, category:vault_categories(*)')
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async saveResource(
    payload: Partial<VaultResource> & { title: string },
    existingId?: string
  ): Promise<VaultResource> {
    const cleanTitle = payload.title.trim();
    const baseSlug = slugify(payload.slug || cleanTitle) || `resource-${Date.now()}`;

    const record = {
      title: cleanTitle,
      slug: existingId ? payload.slug || baseSlug : `${baseSlug}-${Date.now().toString(36).slice(-4)}`,
      description: (payload.description || '').trim(),
      category_id: payload.category_id || null,
      resource_type: payload.resource_type || 'pdf_guide',
      source_type: payload.source_type || 'external_drive',
      source_url: (payload.source_url || '').trim(),
      preview_url: (payload.preview_url || '').trim(),
      thumbnail_url: (payload.thumbnail_url || '').trim(),
      storage_path: (payload.storage_path || '').trim(),
      status: payload.status || 'draft',
      visibility: payload.visibility || 'public',
      is_featured: Boolean(payload.is_featured),
      featured_order: Number(payload.featured_order || 0),
      updated_at: new Date().toISOString(),
    };

    if (existingId) {
      const { data, error } = await supabase
        .from('vault_resources')
        .update(record)
        .eq('id', existingId)
        .select('*, category:vault_categories(*)')
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const { data, error } = await supabase
      .from('vault_resources')
      .insert([{ ...record, created_by: sessionData?.session?.user?.id || null }])
      .select('*, category:vault_categories(*)')
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async deleteResource(id: string, storagePath?: string): Promise<void> {
    if (storagePath) {
      await supabase.storage.from('vault-files').remove([storagePath]).catch(() => {});
    }
    const { error } = await supabase.from('vault_resources').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  // -------------------------------------------------------------------
  // SUPABASE STORAGE UPLOAD (PDF & COVER)
  // -------------------------------------------------------------------
  async uploadVaultFile(
    file: File,
    folder: 'pdfs' | 'covers',
    visibility: VaultVisibility = 'public'
  ): Promise<{ path: string; publicUrl: string }> {
    const allowedPdf = ['application/pdf'];
    const allowedImg = ['image/png', 'image/jpeg', 'image/webp'];
    const allowed = folder === 'pdfs' ? allowedPdf : allowedImg;

    if (!allowed.includes(file.type)) {
      throw new Error(
        folder === 'pdfs'
          ? 'Only PDF files are allowed.'
          : 'Cover image must be PNG, JPEG, or WebP.'
      );
    }

    if (file.size > 25 * 1024 * 1024) {
      throw new Error('File exceeds the 25 MB maximum size limit.');
    }

    const ext = file.name.split('.').pop()?.toLowerCase() || (folder === 'pdfs' ? 'pdf' : 'png');
    const cleanBase = slugify(file.name.replace(/\.[^.]+$/, '')) || 'file';
    const prefix = visibility === 'public' ? 'public' : 'private';
    const storagePath = `${prefix}/${folder}/${Date.now()}-${cleanBase}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('vault-files')
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type,
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    if (visibility === 'public') {
      const { data } = supabase.storage.from('vault-files').getPublicUrl(storagePath);
      return { path: storagePath, publicUrl: data.publicUrl };
    }

    const { data: signed, error: signErr } = await supabase.storage
      .from('vault-files')
      .createSignedUrl(storagePath, 3600);
    if (signErr) throw new Error(signErr.message);

    return { path: storagePath, publicUrl: signed.signedUrl };
  },

  // -------------------------------------------------------------------
  // LEARNING PATHS & LESSONS (PUBLIC + ADMIN)
  // -------------------------------------------------------------------
  async getPublicLearningPaths(): Promise<VaultLearningPath[]> {
    const { data, error } = await supabase
      .from('vault_learning_paths')
      .select('*, category:vault_categories(*)')
      .eq('status', 'published')
      .eq('visibility', 'public')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async getPublicLessons(): Promise<VaultLesson[]> {
    const { data, error } = await supabase
      .from('vault_lessons')
      .select('*, learning_path:vault_learning_paths(*)')
      .eq('status', 'published')
      .eq('visibility', 'public')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async getPublicLessonBySlug(slug: string): Promise<VaultLesson | null> {
    const { data, error } = await supabase
      .from('vault_lessons')
      .select('*, learning_path:vault_learning_paths(*)')
      .eq('slug', slug)
      .eq('status', 'published')
      .eq('visibility', 'public')
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },

  async getAllLearningPathsAdmin(): Promise<VaultLearningPath[]> {
    const { data, error } = await supabase
      .from('vault_learning_paths')
      .select('*, category:vault_categories(*)')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async saveLearningPath(
    payload: Partial<VaultLearningPath> & { title: string },
    existingId?: string
  ): Promise<VaultLearningPath> {
    const cleanTitle = payload.title.trim();
    const baseSlug = slugify(payload.slug || cleanTitle) || `path-${Date.now()}`;
    const record = {
      title: cleanTitle,
      slug: existingId ? payload.slug || baseSlug : `${baseSlug}-${Date.now().toString(36).slice(-4)}`,
      description: (payload.description || '').trim(),
      category_id: payload.category_id || null,
      difficulty: payload.difficulty || 'Beginner',
      thumbnail_url: (payload.thumbnail_url || '').trim(),
      status: payload.status || 'draft',
      visibility: payload.visibility || 'public',
      sort_order: Number(payload.sort_order || 0),
      updated_at: new Date().toISOString(),
    };

    if (existingId) {
      const { data, error } = await supabase
        .from('vault_learning_paths')
        .update(record)
        .eq('id', existingId)
        .select('*, category:vault_categories(*)')
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    const { data, error } = await supabase
      .from('vault_learning_paths')
      .insert([record])
      .select('*, category:vault_categories(*)')
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async deleteLearningPath(id: string): Promise<void> {
    const { error } = await supabase.from('vault_learning_paths').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  async getAllLessonsAdmin(): Promise<VaultLesson[]> {
    const { data, error } = await supabase
      .from('vault_lessons')
      .select('*, learning_path:vault_learning_paths(*)')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  },

  async saveLesson(
    payload: Partial<VaultLesson> & { title: string; learning_path_id: string },
    existingId?: string
  ): Promise<VaultLesson> {
    const cleanTitle = payload.title.trim();
    const baseSlug = slugify(payload.slug || cleanTitle) || `lesson-${Date.now()}`;
    const record = {
      title: cleanTitle,
      slug: existingId ? payload.slug || baseSlug : `${baseSlug}-${Date.now().toString(36).slice(-4)}`,
      description: (payload.description || '').trim(),
      content: payload.content || '',
      learning_path_id: payload.learning_path_id,
      lesson_type: payload.lesson_type || 'article',
      video_url: (payload.video_url || '').trim(),
      pdf_resource_id: payload.pdf_resource_id || null,
      difficulty: payload.difficulty || 'Beginner',
      estimated_minutes: Math.max(1, Number(payload.estimated_minutes || 10)),
      status: payload.status || 'draft',
      visibility: payload.visibility || 'public',
      sort_order: Number(payload.sort_order || 0),
      updated_at: new Date().toISOString(),
    };

    if (existingId) {
      const { data, error } = await supabase
        .from('vault_lessons')
        .update(record)
        .eq('id', existingId)
        .select('*, learning_path:vault_learning_paths(*)')
        .single();
      if (error) throw new Error(error.message);
      return data;
    }

    const { data, error } = await supabase
      .from('vault_lessons')
      .insert([record])
      .select('*, learning_path:vault_learning_paths(*)')
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async deleteLesson(id: string): Promise<void> {
    const { error } = await supabase.from('vault_lessons').delete().eq('id', id);
    if (error) throw new Error(error.message);
  },

  // -------------------------------------------------------------------
  // ANALYTICS TRACKING
  // -------------------------------------------------------------------
  async trackEvent(
    eventType: 'view' | 'download' | 'preview' | 'lesson_view',
    ids: { resourceId?: string; lessonId?: string }
  ): Promise<void> {
    try {
      await supabase.rpc('track_vault_event', {
        p_event_type: eventType,
        p_resource_id: ids.resourceId || null,
        p_lesson_id: ids.lessonId || null,
      });
    } catch {}
  },
};
