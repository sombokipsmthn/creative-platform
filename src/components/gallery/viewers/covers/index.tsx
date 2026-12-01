'use client';

import React from 'react';
import dynamic from 'next/dynamic';
const FullImageCover = dynamic(() => import('./full-image').then((module) => module.FullImageCover));
const FramedCover = dynamic(() => import('./framed').then((module) => module.FramedCover));
const SplitCover = dynamic(() => import('./split').then((module) => module.SplitCover));
const OffsetCover = dynamic(() => import('./offset').then((module) => module.OffsetCover));
const CenteredCover = dynamic(() => import('./centered').then((module) => module.CenteredCover));
const MinimalCover = dynamic(() => import('./minimal').then((module) => module.MinimalCover));
const LabelCover = dynamic(() => import('./label').then((module) => module.LabelCover));
const EditorialCover = dynamic(() => import('./editorial').then((module) => module.EditorialCover));
import type { GalleryThemeDefinition } from '@/lib/gallery/themes';

export type CoverComposition =
  | 'full_image'
  | 'framed'
  | 'split'
  | 'offset'
  | 'centered'
  | 'minimal'
  | 'label'
  | 'editorial';

export interface CoverPhoto {
  id: string;
  filename: string;
  displayUrl: string;
  thumbnailUrl: string;
  mimeType?: string | null;
  width?: number;
  height?: number;
}

export interface CoverRendererProps {
  theme: GalleryThemeDefinition;
  composition?: CoverComposition;
  coverPhoto?: CoverPhoto | null;
  title?: string;
  description?: string;
  focalX?: number;
  focalY?: number;
  overlayOpacity?: number;
  showTitle?: boolean;
  showDescription?: boolean;
  showBranding?: boolean;
  studioName?: string | null;
  logoUrl?: string | null;
  logoLightUrl?: string | null;
  logoDarkUrl?: string | null;
  logoTransparentUrl?: string | null;
  logoSize?: string | null;
  brandColor?: string | null;
  className?: string;
}

const compositionMap: Record<CoverComposition, React.ComponentType<CoverRendererProps>> = {
  full_image: FullImageCover,
  framed: FramedCover,
  split: SplitCover,
  offset: OffsetCover,
  centered: CenteredCover,
  minimal: MinimalCover,
  label: LabelCover,
  editorial: EditorialCover,
};

const compositionLabels: Record<CoverComposition, string> = {
  full_image: 'Full Image',
  framed: 'Framed',
  split: 'Split',
  offset: 'Offset',
  centered: 'Centered',
  minimal: 'Minimal',
  label: 'Label',
  editorial: 'Editorial',
};

/**
 * GalleryCoverRenderer — shared cover renderer.
 *
 * Driven by a `composition` configuration value. Changing the cover
 * composition does not affect the image grid, and changing the grid
 * does not affect the cover.
 */
export function GalleryCoverRenderer({
  composition = 'full_image',
  ...props
}: CoverRendererProps) {
  const CoverComponent = compositionMap[composition] ?? FullImageCover;
  return <CoverComponent {...props} />;
}

export function getCoverCompositionLabel(composition: CoverComposition): string {
  return compositionLabels[composition] ?? composition;
}

export function isValidCoverComposition(
  value: string | null | undefined,
): value is CoverComposition {
  return Boolean(value && Object.prototype.hasOwnProperty.call(compositionMap, value));
}

export const COVER_COMPOSITIONS: CoverComposition[] = [
  'full_image',
  'framed',
  'split',
  'offset',
  'centered',
  'minimal',
  'label',
  'editorial',
];

export default GalleryCoverRenderer;