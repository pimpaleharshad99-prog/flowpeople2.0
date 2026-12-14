import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  FileText,
  FolderGit2,
  FolderKanban,
  GraduationCap,
  PlaySquare,
  User,
} from 'lucide-react';

export type VaultTabKey =
  | 'resources'
  | 'learn'
  | 'categories'
  | 'courses'
  | 'my-learning'
  | 'my-projects'
  | 'my-certificates'
  | 'profile';

interface Props {
  active: VaultTabKey;
  onSelectCategories?: () => void;
}

const ITEMS: { key: VaultTabKey; label: string; to: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { key: 'resources', label: 'Resources', to: '/vault', icon: FileText },
  { key: 'learn', label: 'Learn', to: '/vault/learn', icon: BookOpen },
  { key: 'courses', label: 'Courses', to: '/vault/courses', icon: GraduationCap },
  { key: 'my-learning', label: 'My Learning', to: '/vault/my-learning', icon: PlaySquare },
  { key: 'my-projects', label: 'My Projects', to: '/vault/my-projects', icon: FolderGit2 },
  { key: 'my-certificates', label: 'My Certificates', to: '/vault/my-certificates', icon: Award },
  { key: 'profile', label: 'Profile', to: '/vault/profile', icon: User },
];

export default function VaultSubNav({ active, onSelectCategories }: Props) {
  const activeRef = useRef<HTMLAnchorElement | HTMLButtonElement | null>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'auto', inline: 'center', block: 'nearest' });
  }, [active]);

  const itemClass = (isActive: boolean) =>
    `shrink-0 inline-flex items-center justify-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs sm:text-sm font-medium transition ${
      isActive
        ? 'bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)]'
        : 'text-[var(--fx-mu)] hover:text-[var(--fx-tx)] hover:bg-white/5'
    }`;

  return (
    <div className="flex overflow-x-auto max-w-full items-center gap-1 rounded-full border border-[var(--fx-line)] bg-[var(--fx-s1)] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {ITEMS.map(({ key, label, to, icon: Icon }) => {
        const isAct = active === key;
        return (
          <Link
            key={key}
            ref={isAct ? (activeRef as React.RefObject<HTMLAnchorElement>) : undefined}
            to={to}
            className={itemClass(isAct)}
          >
            <Icon className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">{label}</span>
          </Link>
        );
      })}
      {onSelectCategories ? (
        <button
          type="button"
          onClick={onSelectCategories}
          className={itemClass(active === 'categories')}
        >
          <FolderKanban className="w-3.5 h-3.5 shrink-0" />
          <span className="whitespace-nowrap">Categories</span>
        </button>
      ) : (
        <Link to="/vault#categories" className={itemClass(active === 'categories')}>
          <FolderKanban className="w-3.5 h-3.5 shrink-0" />
          <span className="whitespace-nowrap">Categories</span>
        </Link>
      )}
    </div>
  );
}
