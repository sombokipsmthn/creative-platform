'use client';

import { AdminResourceToolbar, type AdminFilterConfig } from '@/components/admin/AdminResourceToolbar';

export type AdminListFilter = { id: string; label: string; value: string; options: Array<{ label: string; value: string }> };

interface AdminListToolbarProps {
  search?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  filters?: AdminListFilter[];
  onFilterChange?: (id: string, value: string) => void;
  onClear?: () => void;
  primaryAction?: React.ReactNode;
  secondaryActions?: React.ReactNode;
  className?: string;
}

/** Compatibility adapter; AdminResourceToolbar is the canonical toolbar. */
export function AdminListToolbar({ search = '', onSearchChange, searchPlaceholder = 'Search…', filters = [], onFilterChange, onClear, primaryAction, secondaryActions, className }: AdminListToolbarProps) {
  const normalizedFilters: AdminFilterConfig[] = filters.map((filter) => ({
    ...filter,
    value: filter.value || 'all',
  }));

  return (
    <AdminResourceToolbar
      search={search}
      onSearchChange={(value) => onSearchChange?.(value)}
      searchPlaceholder={searchPlaceholder}
      filters={normalizedFilters}
      onFilterChange={(id, value) => onFilterChange?.(id, value ?? 'all')}
      onClearAll={onClear}
      secondaryActions={[]}
      className={className}
      showFilterToggle={false}
      primaryAction={primaryAction}
      trailingActions={secondaryActions}
    />
  );
}

export default AdminListToolbar;
