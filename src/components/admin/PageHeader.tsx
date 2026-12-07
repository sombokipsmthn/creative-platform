'use client';

import { ReactNode } from 'react';
import { AdminPageHeader } from '@/components/ui/AdminPageHeader';

interface PageHeaderProps {
  backLink?: string;
  backLabel?: string;
  title: string;
  description?: string;
  primaryAction?: ReactNode;
  secondaryActions?: ReactNode;
}

/** Compatibility adapter for legacy callers; new pages should use AdminPageHeader. */
export default function PageHeader({
  backLink,
  backLabel = '← Back',
  title,
  description,
  primaryAction,
  secondaryActions,
}: PageHeaderProps) {
  return (
    <AdminPageHeader
      title={title}
      description={description}
      breadcrumb={backLink ? { label: backLabel.replace(/^←\\s*/, ''), href: backLink } : undefined}
      primaryAction={primaryAction}
      secondaryActions={secondaryActions ? [secondaryActions] : undefined}
    />
  );
}
