import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Download, ExternalLink, Eye, FileText } from 'lucide-react';
import {
  deriveDriveDownloadUrl,
  deriveDrivePreviewUrl,
  isEmbeddablePreviewUrl,
  isValidHttpUrl,
  RESOURCE_TYPE_LABELS,
  VaultCategory,
  VaultResource,
  vaultService,
} from '../services/vaultService';

export default function VaultResourcePage() {
  const { slug } = useParams<{ slug: string }>();
  const [resource, setResource] = useState<VaultResource | null>(null);
  const [category, setCategory] = useState<VaultCategory | null>(null);
  const [related, setRelated] = useState<VaultResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [previewFailed, setPreviewFailed] = useState(false);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);
    setPreviewFailed(false);

    Promise.all([
      vaultService.getPublicResourceBySlug(slug),
      vaultService.getCategories(),
      vaultService.getPublicResources(),
    ])
      .then(([item, cats, allPublic]) => {
        if (!active) return;
        setResource(item);
        if (item) {
          setCategory(cats.find((c) => c.id === item.category_id) || null);
          setRelated(
            allPublic
              .filter(
                (r) =>
                  r.id !== item.id &&
                  (r.category_id === item.category_id || r.resource_type === item.resource_type)
              )
              .slice(0, 3)
          );
          vaultService.trackEvent('view', { resourceId: item.id });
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

  if (!resource) {
    return (
      <div className="min-h-screen bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-32 pb-24 px-5">
        <div className="mx-auto max-w-xl rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-8 text-center space-y-4">
          <h1 className="text-2xl font-semibold">Resource Not Available</h1>
          <p className="text-sm text-[var(--fx-mu)]">
            This resource may have been unpublished, set to private, or moved.
          </p>
          <Link
            to="/vault"
            className="inline-flex items-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-5 py-2.5 text-sm font-medium"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Fluxora Vault
          </Link>
        </div>
      </div>
    );
  }

  const rawSourceUrl = resource.source_url || '';
  const resolvedPreviewUrl =
    resource.preview_url ||
    (resource.source_type === 'external_drive' ? deriveDrivePreviewUrl(rawSourceUrl) : rawSourceUrl);
  const resolvedDownloadUrl =
    resource.source_type === 'external_drive'
      ? deriveDriveDownloadUrl(rawSourceUrl) || rawSourceUrl
      : rawSourceUrl;

  const canEmbed = !previewFailed && isEmbeddablePreviewUrl(resolvedPreviewUrl);
  const hasValidOpenUrl = isValidHttpUrl(resolvedDownloadUrl);

  const handleOpenAction = (type: 'download' | 'preview') => {
    vaultService.trackEvent(type, { resourceId: resource.id });
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-24 sm:pt-28 pb-16 sm:pb-24">
      <div className="mx-auto max-w-5xl px-4 sm:px-8 space-y-8 sm:space-y-10">
        <Link
          to="/vault"
          className="inline-flex items-center gap-2 text-sm text-[var(--fx-mu)] hover:text-[var(--fx-tx)]"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Vault Resources
        </Link>

        <header className="grid md:grid-cols-[1fr_280px] gap-6 items-start">
          <div className="space-y-4 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs uppercase tracking-wider text-[var(--fx-mu)]">
              <span className="text-[#7c6cff] font-semibold">
                {RESOURCE_TYPE_LABELS[resource.resource_type]}
              </span>
              {category && <span>· {category.name}</span>}
              <span className="inline-flex items-center gap-1 ml-2">
                <Eye className="w-3.5 h-3.5" /> {resource.views_count}
              </span>
              <span className="inline-flex items-center gap-1">
                <Download className="w-3.5 h-3.5" /> {resource.downloads_count}
              </span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-semibold tracking-tight break-words">{resource.title}</h1>
            {resource.description && (
              <p className="text-base text-[var(--fx-mu)] leading-relaxed">
                {resource.description}
              </p>
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              {hasValidOpenUrl && (
                <a
                  href={resolvedDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleOpenAction('download')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-6 py-2.5 text-sm font-medium hover:opacity-90 transition"
                >
                  <Download className="w-4 h-4" />
                  {resource.source_type === 'external_url' ? 'Open Resource' : 'Download / Access'}
                </a>
              )}
              {isValidHttpUrl(resolvedPreviewUrl) && (
                <a
                  href={resolvedPreviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleOpenAction('preview')}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-full border border-[var(--fx-line)] px-5 py-2.5 text-sm font-medium hover:bg-white/5 transition"
                >
                  <ExternalLink className="w-4 h-4" /> Open in New Tab
                </a>
              )}
            </div>
          </div>

          {resource.thumbnail_url && (
            <div className="rounded-2xl border border-[var(--fx-line)] overflow-hidden bg-[var(--fx-s1)] aspect-[16/10]">
              <img
                src={resource.thumbnail_url}
                alt={resource.title}
                className="w-full h-full object-cover"
              />
            </div>
          )}
        </header>

        {/* PDF / Document Preview */}
        <section className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--fx-line)] flex items-center justify-between text-xs text-[var(--fx-mu)]">
            <span className="inline-flex items-center gap-2 font-medium text-[var(--fx-tx)]">
              <FileText className="w-4 h-4 text-[#7c6cff]" /> Document Preview
            </span>
            <span>
              {resource.source_type === 'external_drive'
                ? 'Google Drive Preview'
                : resource.source_type === 'supabase_storage'
                ? 'Vault Storage PDF'
                : 'External Resource'}
            </span>
          </div>

          {canEmbed ? (
            <iframe
              src={resolvedPreviewUrl}
              title={resource.title}
              className="w-full h-[420px] sm:h-[560px] lg:h-[640px] bg-black/20"
              onError={() => setPreviewFailed(true)}
              allow="autoplay"
            />
          ) : (
            <div className="p-10 text-center space-y-4">
              <p className="text-sm text-[var(--fx-mu)] max-w-md mx-auto">
                Inline preview is unavailable for this link or blocked by the external host&apos;s sharing
                settings.
              </p>
              {hasValidOpenUrl && (
                <a
                  href={resolvedDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => handleOpenAction('download')}
                  className="inline-flex items-center gap-2 rounded-full bg-[#7c6cff] text-white px-5 py-2.5 text-sm font-medium"
                >
                  Open Resource <ExternalLink className="w-4 h-4" />
                </a>
              )}
            </div>
          )}
        </section>

        {/* Related Resources */}
        {related.length > 0 && (
          <section className="space-y-4 pt-4">
            <h2 className="text-lg font-semibold">Related Resources</h2>
            <div className="grid sm:grid-cols-3 gap-4">
              {related.map((item) => (
                <Link
                  key={item.id}
                  to={`/vault/resource/${item.slug}`}
                  className="rounded-xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-4 hover:border-[#7c6cff]/60 transition"
                >
                  <p className="text-[11px] uppercase tracking-wider text-[#7c6cff] font-semibold">
                    {RESOURCE_TYPE_LABELS[item.resource_type]}
                  </p>
                  <p className="text-sm font-semibold mt-1">{item.title}</p>
                  {item.description && (
                    <p className="text-xs text-[var(--fx-mu)] mt-1 line-clamp-2">
                      {item.description}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
