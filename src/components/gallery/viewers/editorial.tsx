'use client';

import React, { useState } from 'react';
import { GalleryMedia } from './media';
import { Download, Heart } from "@phosphor-icons/react";
import type { GalleryViewerProps } from './wrapper';
import { getGalleryFontStack, type GalleryThemeDefinition } from '@/lib/gallery/themes';
import { Button } from '@/components/ui/button';

interface EditorialViewerProps extends Omit<GalleryViewerProps, 'themeId'> {
  theme: GalleryThemeDefinition;
}

/**
 * Editorial Theme Viewer
 * 
 * Magazine-style layout with mixed image sizes.
 * Featured images with supporting photos.
 * Editorial typography and story-driven presentation.
 */
export function GalleryViewerEditorial({
  title,
  description,
  theme,
  photos,
  allowDownloads,
  allowFavorites,
  onPhotoDownload,
  onPhotoFavorite,
}: EditorialViewerProps) {
  const [favorites, setFavorites] = useState<Set<string>>(new Set());

  if (photos.length === 0) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white p-6">
        <div className="text-center">
          <p className="text-lg font-light text-gray-400">No photos in gallery</p>
        </div>
      </div>
    );
  }

  const handleFavorite = (photoId: string) => {
    const newFavorites = new Set(favorites);
    if (newFavorites.has(photoId)) {
      newFavorites.delete(photoId);
    } else {
      newFavorites.add(photoId);
    }
    setFavorites(newFavorites);
    onPhotoFavorite?.(photoId, newFavorites.has(photoId));
  };

  // Use first photo as featured image, rest as grid
  const [featured, ...remaining] = photos;

  return (
    <div
      className="min-h-screen"
      style={{
        backgroundColor: theme.preset.backgroundColor,
        color: theme.preset.textColor,
        fontFamily: getGalleryFontStack(theme.preset.fontFamily),
      }}
    >
      {/* Header */}
      <div className="border-b border-gray-200 px-6 py-8 sm:px-10 lg:px-16">
        <h1 className="text-3xl tracking-tight sm:text-4xl md:text-5xl">{title}</h1>
        {description && (
          <p className="mt-3 max-w-2xl text-base leading-relaxed opacity-75">{description}</p>
        )}
      </div>

      {/* Featured Image */}
      <div className="px-6 py-8 sm:px-10 lg:px-16">
        <div className="mx-auto max-w-5xl">
          <div className="relative aspect-video overflow-hidden bg-gray-100">
            <GalleryMedia
              src={featured.displayUrl}
              poster={featured.thumbnailUrl}
              mimeType={featured.mimeType}
              alt={featured.filename}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 90vw, 70vw"
              priority
            />
          </div>
          {/* Featured Caption */}
          <div className="mt-4 flex items-center justify-between gap-4">
            <div className="flex-1">
              <p className="text-sm font-light text-gray-500">{featured.filename}</p>
            </div>
            <div className="flex gap-2">
              {allowFavorites && (
                <Button
                  onClick={() => handleFavorite(featured.id)}
                  className="p-2 transition hover:bg-gray-100 rounded"
                >
                  <Heart
                    className={`h-4 w-4 ${
                      favorites.has(featured.id) || featured.isFavorite
                        ? 'fill-red-500 text-red-500'
                        : 'text-gray-400'
                    }`}
                  />
                </Button>
              )}
              {allowDownloads && (
                <Button
                  onClick={() => onPhotoDownload?.(featured.id)}
                  className="p-2 transition hover:bg-gray-100 rounded"
                >
                  <Download className="h-4 w-4 text-gray-400" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Supporting Grid */}
      {remaining.length > 0 && (
        <div className="border-t border-gray-200 px-6 py-8 sm:px-10 lg:px-16">
          <div className="mx-auto max-w-5xl">
            <p className="mb-6 text-xs font-semibold uppercase tracking-widest text-gray-500">
              Gallery
            </p>

            <div className="grid" style={{ gridTemplateColumns: `repeat(${Math.max(1, Math.min(6, theme.preset.gridStyle === "vertical" ? 1 : theme.preset.masonryColumns + (theme.preset.thumbnailSize === "small" ? 1 : theme.preset.thumbnailSize === "large" ? -1 : 0)))}, minmax(0, 1fr))`, gap: theme.preset.gridSpacing === "tight" ? 8 : theme.preset.gridSpacing === "wide" ? 24 : 16 }}>
              {remaining.map((photo) => {
                const isFavorite = favorites.has(photo.id) || photo.isFavorite;

                return (
                  <div key={photo.id} className="group relative overflow-hidden bg-gray-100" style={{ borderRadius: theme.preset.borderRadius }}>
                    {/* Image */}
                    <div className="relative" style={{ aspectRatio: theme.preset.aspectRatio === "auto" ? "1 / 1" : theme.preset.aspectRatio.replace(":", " / ") }}>
                      <GalleryMedia
                        src={photo.displayUrl}
                        poster={photo.thumbnailUrl}
                        mimeType={photo.mimeType}
                        alt={photo.filename}
                        fill
                        className="object-cover transition group-hover:scale-105"
                        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                      />
                    </div>

                    {/* Overlay on Hover */}
                    <div className="gallery-photo-actions absolute inset-0 flex items-end justify-between bg-gradient-to-t from-black/50 to-transparent p-3 transition" data-video={photo.mimeType?.startsWith('video/') || undefined}>
                      <p className="text-xs font-light text-white">{photo.filename}</p>
                      <div className="flex gap-2">
                        {allowFavorites && (
                          <Button
                            aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
                            aria-pressed={isFavorite}
                            onClick={() => handleFavorite(photo.id)}
                            className="rounded-full bg-white/20 p-1.5 backdrop-blur transition hover:bg-white/30"
                          >
                            <Heart
                              className={`h-4 w-4 ${
                                isFavorite ? 'fill-red-500 text-red-500' : 'text-white'
                              }`}
                            />
                          </Button>
                        )}
                        {allowDownloads && (
                          <Button
                            aria-label="Download media"
                            onClick={() => onPhotoDownload?.(photo.id)}
                            className="rounded-full bg-white/20 p-1.5 backdrop-blur transition hover:bg-white/30"
                          >
                            <Download className="h-4 w-4 text-white" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
