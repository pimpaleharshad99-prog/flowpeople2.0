import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, FileText, FolderKanban } from 'lucide-react';

interface Props {
  active: 'resources' | 'learn' | 'categories';
  onSelectCategories?: () => void;
}

export default function VaultSubNav({ active, onSelectCategories }: Props) {
  const itemClass = (isActive: boolean) =>
    `inline-flex items-center justify-center gap-1.5 rounded-full px-3 sm:px-4 py-2 sm:py-1.5 text-xs sm:text-sm font-medium transition ${
      isActive
        ? 'bg-[var(--fx-btn-bg)] text-[var(--fx-btn-tx)]'
        : 'text-[var(--fx-mu)] hover:text-[var(--fx-tx)] hover:bg-white/5'
    }`;

  return (
    <div className="grid grid-cols-3 w-full sm:w-auto sm:inline-flex items-center gap-1 rounded-full border border-[var(--fx-line)] bg-[var(--fx-s1)] p-1">
      <Link to="/vault" className={itemClass(active === 'resources')}>
        <FileText className="w-3.5 h-3.5" />
        Resources
      </Link>
      <Link to="/vault/learn" className={itemClass(active === 'learn')}>
        <BookOpen className="w-3.5 h-3.5" />
        Learn
      </Link>
      {onSelectCategories ? (
        <button type="button" onClick={onSelectCategories} className={itemClass(active === 'categories')}>
          <FolderKanban className="w-3.5 h-3.5" />
          Categories
        </button>
      ) : (
        <Link to="/vault#categories" className={itemClass(active === 'categories')}>
          <FolderKanban className="w-3.5 h-3.5" />
          Categories
        </Link>
      )}
    </div>
  );
}
