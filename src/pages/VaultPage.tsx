import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Download,
  Eye,
  FileText,
  Search,
  Sparkles,
} from 'lucide-react';
import VaultSubNav from '../components/VaultSubNav';
import {
  RESOURCE_TYPE_LABELS,
  VaultCategory,
  VaultLesson,
  VaultResource,
  vaultService,
} from '../services/vaultService';

export default function VaultPage() {
  const location = useLocation();
  const categoriesRef = useRef<HTMLDivElement>(null);
  const [categories, setCategories] = useState<VaultCategory[]>([]);
  const [resources, setResources] = useState<VaultResource[]>([]);
  const [lessons, setLessons] = useState<VaultLesson[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');

  useEffect(() => {
    let active = true;
    Promise.all([
      vaultService.getCategories(),
      vaultService.getPublicResources(),
      vaultService.getPublicLessons(),
    ])
      .then(([cats, res, lsns]) => {
        if (!active) return;
        setCategories(cats);
        setResources(res);
        setLessons(lsns);
      })
      .catch((err) => {
        if (!active) return;
        setError(err?.message || 'Unable to load Vault resources.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (location.hash === '#categories') {
      categoriesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const filteredResources = useMemo(() => {
    const q = search.trim().toLowerCase();
    return resources.filter((r) => {
      if (activeCategory !== 'all' && r.category_id !== activeCategory) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        (r.description || '').toLowerCase().includes(q) ||
        RESOURCE_TYPE_LABELS[r.resource_type].toLowerCase().includes(q)
      );
    });
  }, [resources, search, activeCategory]);

  const featured = useMemo(
    () =>
      resources
        .filter((r) => r.is_featured)
        .sort((a, b) => a.featured_order - b.featured_order)
        .slice(0, 3),
    [resources]
  );

  const popular = useMemo(
    () => [...resources].sort((a, b) => b.views_count + b.downloads_count - (a.views_count + a.downloads_count)).slice(0, 3),
    [resources]
  );

  const recent = useMemo(() => resources.slice(0, 6), [resources]);

  const scrollToCategories = () => {
    categoriesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const ResourceCard = ({ item }: { item: VaultResource }) => {
    const cat = item.category_id ? categoryMap.get(item.category_id) : undefined;
    return (
      <Link
        to={`/vault/resource/${item.slug}`}
        className="group min-w-0 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] overflow-hidden flex flex-col justify-between transition hover:border-[#7c6cff]/60"
      >
        <div>
          <div className="aspect-[16/9] bg-[var(--fx-s2)] border-b border-[var(--fx-line)] overflow-hidden flex items-center justify-center">
            {item.thumbnail_url ? (
              <img
                src={item.thumbnail_url}
                alt={item.title}
                className="w-full h-full object-cover group-hover:scale-[1.02] transition duration-300"
                loading="lazy"
              />
            ) : (
              <FileText className="w-10 h-10 text-[var(--fx-mu)] opacity-60" />
            )}
          </div>
          <div className="p-5">
            <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wider text-[var(--fx-mu)] mb-2">
              <span className="text-[#7c6cff] font-semibold">
                {RESOURCE_TYPE_LABELS[item.resource_type]}
              </span>
              {cat && <span>· {cat.name}</span>}
            </div>
            <h3 className="text-base font-semibold text-[var(--fx-tx)] group-hover:text-[#7c6cff] transition break-words">
              {item.title}
            </h3>
            {item.description && (
              <p className="mt-2 text-sm text-[var(--fx-mu)] line-clamp-2">{item.description}</p>
            )}
          </div>
        </div>
        <div className="px-5 pb-4 pt-2 flex items-center justify-between text-xs text-[var(--fx-mu)]">
          <span className="inline-flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Eye className="w-3.5 h-3.5" /> {item.views_count}
            </span>
            <span className="inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> {item.downloads_count}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 text-[var(--fx-tx)] font-medium">
            Open <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition" />
          </span>
        </div>
      </Link>
    );
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[var(--fx-bg)] text-[var(--fx-tx)] pt-24 sm:pt-28 pb-16 sm:pb-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-8 space-y-10 sm:space-y-14">
        {/* Hero */}
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <VaultSubNav active="resources" onSelectCategories={scrollToCategories} />
          </div>

          <div className="max-w-3xl space-y-3 sm:space-y-4">
            <h1 className="text-3xl sm:text-5xl lg:text-6xl font-semibold tracking-tight">
              The Fluxora Vault.
            </h1>
            <p className="text-base sm:text-lg text-[var(--fx-mu)] leading-relaxed">
              Explore resources, workflows and practical knowledge designed to help you work smarter.
            </p>
          </div>

          {/* Search */}
          <div className="relative max-w-xl">
            <Search className="w-4 h-4 text-[var(--fx-mu)] absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search guides, workflows, SOPs, templates..."
              className="w-full rounded-full border border-[var(--fx-line)] bg-[var(--fx-s1)] pl-11 pr-4 py-3 text-sm text-[var(--fx-tx)] placeholder:text-[var(--fx-mu)] focus:outline-none focus:border-[#7c6cff]"
            />
          </div>
        </section>

        {/* Categories Filter */}
        <section ref={categoriesRef} id="categories" className="space-y-4 scroll-mt-28">
          <h2 className="text-xs uppercase tracking-[0.18em] text-[var(--fx-mu)] font-semibold">
            Browse Categories
          </h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium border transition ${
                activeCategory === 'all'
                  ? 'bg-[#7c6cff] border-[#7c6cff] text-white'
                  : 'border-[var(--fx-line)] bg-[var(--fx-s1)] text-[var(--fx-mu)] hover:text-[var(--fx-tx)]'
              }`}
            >
              All Resources
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`rounded-full px-4 py-1.5 text-xs sm:text-sm font-medium border transition ${
                  activeCategory === cat.id
                    ? 'bg-[#7c6cff] border-[#7c6cff] text-white'
                    : 'border-[var(--fx-line)] bg-[var(--fx-s1)] text-[var(--fx-mu)] hover:text-[var(--fx-tx)]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-64 rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] animate-pulse"
              />
            ))}
          </div>
        ) : (
          <>
            {/* Filtered / Search Results */}
            {(search.trim() || activeCategory !== 'all') && (
              <section className="space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-semibold">
                    Matching Resources ({filteredResources.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setSearch('');
                      setActiveCategory('all');
                    }}
                    className="text-xs text-[#7c6cff] hover:underline"
                  >
                    Clear filters
                  </button>
                </div>
                {filteredResources.length === 0 ? (
                  <p className="text-sm text-[var(--fx-mu)] rounded-xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-8 text-center">
                    No published resources match your current search or category filter.
                  </p>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {filteredResources.map((r) => (
                      <ResourceCard key={r.id} item={r} />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Featured */}
            {!search.trim() && activeCategory === 'all' && featured.length > 0 && (
              <section className="space-y-5">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#7c6cff]" />
                  <h2 className="text-xl font-semibold">Featured Resources</h2>
                </div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {featured.map((r) => (
                    <ResourceCard key={r.id} item={r} />
                  ))}
                </div>
              </section>
            )}

            {/* Recently Added */}
            {!search.trim() && activeCategory === 'all' && (
              <section className="space-y-5">
                <h2 className="text-xl font-semibold">Recently Added</h2>
                {recent.length === 0 ? (
                  <div className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-8 text-center space-y-2">
                    <p className="text-base font-medium">No published resources yet.</p>
                    <p className="text-sm text-[var(--fx-mu)]">
                      Administrators can publish PDF guides, Drive links, and SOPs from Vault Studio.
                    </p>
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {recent.map((r) => (
                      <ResourceCard key={r.id} item={r} />
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Popular */}
            {!search.trim() && activeCategory === 'all' && popular.length > 0 && (
              <section className="space-y-5">
                <h2 className="text-xl font-semibold">Popular Resources</h2>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {popular.map((r) => (
                    <ResourceCard key={r.id} item={r} />
                  ))}
                </div>
              </section>
            )}

            {/* Separate Learning Hub Teaser */}
            <section className="rounded-2xl border border-[var(--fx-line)] bg-[var(--fx-s1)] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.18em] text-[#7c6cff] font-semibold">
                  <BookOpen className="w-3.5 h-3.5" /> Structured Learning
                </span>
                <h2 className="text-2xl font-semibold">Fluxora Learning Hub</h2>
                <p className="text-sm text-[var(--fx-mu)]">
                  Step-by-step tutorials, learning paths, video lessons, and practical implementation guides
                  {lessons.length > 0 ? ` (${lessons.length} published lessons).` : '.'}
                </p>
              </div>
              <Link
                to="/vault/learn"
                className="inline-flex items-center justify-center gap-2 rounded-full bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)] px-6 py-3 text-sm font-medium shrink-0 hover:opacity-90 transition"
              >
                Explore Learning Hub <ArrowRight className="w-4 h-4" />
              </Link>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
