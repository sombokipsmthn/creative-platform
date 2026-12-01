"use client";

import {
  useCallback,
  useEffect,
  useState,
} from "react";
import Image from "next/image";
import VideoPlayer from "@/components/ui/VideoPlayer";
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { CaretLeft as ChevronLeft, CaretRight as ChevronRight, Download, Heart, Lock, X } from "@phosphor-icons/react";

type Photo = {
  original_url: string | undefined;
  id: string;
  filename: string;
  display_url: string;
  thumbnail_url: string;
  mime_type?: string | null;
  is_hidden: boolean;
  is_favorite: boolean;
  is_selected: boolean;
  sort_order: number;
  collection_id?: string | null;
};

type Collection = {
  id: string;
  title: string;
  sort_order: number;
};

type Gallery = {
  id: string;
  title: string;
  slug: string;
  status: string;

  cover_photo_id?: string | null;
  allow_downloads: boolean;
  allow_favorites: boolean;
  allow_selections: boolean;
  theme?: string | null;
};

export default function ClientGalleryPage({
  params,
}: {
  params: Promise<{
    slug: string;
  }>;
}) {
  const [slug, setSlug] =
    useState<string | null>(null);

  const [gallery, setGallery] =
    useState<Gallery | null>(null);

  const [collections, setCollections] =
    useState<Collection[]>([]);

  const [photos, setPhotos] =
    useState<Photo[]>([]);

  const [requiresPin, setRequiresPin] = useState(false);
  const [nextPage, setNextPage] = useState<number | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [galleryError, setGalleryError] = useState("");
  const [pinError, setPinError] = useState("");
  const [unlocking, setUnlocking] = useState(false);

  const [pin, setPin] =
    useState("");

  const [activeCollection, setActiveCollection] =
    useState<string>("all");

  const [viewerIndex, setViewerIndex] =
    useState<number | null>(null);

  const [loading, setLoading] =
    useState(true);

  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);

  useEffect(() => {
    params.then((value) =>
      setSlug(value.slug)
    );
  }, [params]);

  const load = useCallback(async (page: number, signal?: AbortSignal) => {
    if (!slug) return;
    setGalleryError("");
    if (page === 0) setLoading(true);
    else setLoadingMore(true);
    try {
      const response = await fetch(`/api/public/galleries/${encodeURIComponent(slug)}?page=${page}`, { cache: "no-store", signal });
      const data = await response.json();
      if (signal?.aborted) return;
      if (!response.ok && !(response.status === 401 && data.requiresPin)) throw new Error(data.error || "Could not load the gallery.");
      if (page === 0 || data.requiresPin) {
        setGallery({
          ...data.gallery,
          cover_photo_id: data.gallery.coverPhotoId ?? data.gallery.cover_photo_id,
          allow_downloads: data.gallery.allowDownloads ?? data.gallery.allow_downloads ?? false,
          allow_favorites: data.gallery.allowFavorites ?? data.gallery.allow_favorites ?? false,
          allow_selections: data.gallery.allowSelections ?? data.gallery.allow_selections ?? false,
        });
        setCollections(data.collections ?? []);
        setRequiresPin(Boolean(data.requiresPin));
      }
      const batch: Photo[] = (data.photos ?? []).map((photo: Record<string, unknown>) => ({
        ...photo,
        display_url: photo.displayUrl ?? photo.display_url,
        thumbnail_url: photo.thumbnailUrl ?? photo.thumbnail_url,
        original_url: photo.originalUrl ?? photo.original_url,
        mime_type: photo.mimeType ?? photo.mime_type,
        is_hidden: photo.isHidden ?? photo.is_hidden,
        is_favorite: photo.isFavorite ?? photo.is_favorite,
        is_selected: photo.isSelected ?? photo.is_selected,
        sort_order: photo.sortOrder ?? photo.sort_order,
        collection_id: photo.collectionId ?? photo.collection_id,
      }));
      setPhotos((current) => {
        if (page === 0 || data.requiresPin) return batch;
        const ids = new Set(current.map(({ id }) => id));
        return [...current, ...batch.filter(({ id }) => !ids.has(id))];
      });
      setNextPage(data.nextPage ?? null);
    } catch (error) {
      if (!signal?.aborted) setGalleryError(error instanceof Error ? error.message : "Could not load the gallery.");
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [slug]);

  useEffect(() => {
    const controller = new AbortController();
    void load(0, controller.signal);
    return () => controller.abort();
  }, [load]);

  async function unlock() {
    if (!slug || !pin || unlocking) return;
    setUnlocking(true);
    setPinError("");
    try {
      const response = await fetch(`/api/public/galleries/${encodeURIComponent(slug)}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || "Could not unlock the gallery.");
      }
      setPin("");
      await load(0);
    } catch (error) {
      setPinError(error instanceof Error ? error.message : "Could not unlock the gallery.");
    } finally {
      setUnlocking(false);
    }
  }

  const visiblePhotos =
    photos
      .filter(
        (photo) =>
          !photo.is_hidden
      )
      .filter(
        (photo) =>
          activeCollection ===
            "all" ||
          photo.collection_id ===
            activeCollection
      )
      .sort(
        (a, b) =>
          a.sort_order -
          b.sort_order
      );

  async function toggleFavorite(
    photo: Photo
  ) {
    if (!slug) {
      return;
    }

    const next =
      !photo.is_favorite;

    setPhotos((current) =>
      current.map((item) =>
        item.id === photo.id
          ? {
              ...item,
              is_favorite: next,
            }
          : item
      )
    );

    await fetch(
      `/api/public/galleries/${slug}/photos`,
      {
        method: "PATCH",

        headers: {
          "Content-Type":
            "application/json",
        },

        body: JSON.stringify({
          photoId: photo.id,
          isFavorite: next,
        }),
      }
    );
  }

  async function toggleSelection(
    photo: Photo
  ) {
    if (!slug) {
      return;
    }

    const next =
      !photo.is_selected;

    setPhotos((current) =>
      current.map((item) =>
        item.id === photo.id
          ? {
              ...item,
              is_selected: next,
            }
          : item
      )
    );

    await fetch(
      `/api/public/galleries/${slug}/photos`,
      {
        method: "PATCH",

        headers: {
          "Content-Type":
            "application/json",
        },

        body: JSON.stringify({
          photoId: photo.id,
          isSelected: next,
        }),
      }
    );
  }


  async function downloadPhoto(photo: Photo, resolution: "original" | "high" | "web") {
    if (!slug || !gallery?.allow_downloads || isDownloading) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const response = await fetch(`/api/public/galleries/${slug}/download`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ photoIds: [photo.id], type: "single", resolution }),
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || "Unable to download this image.");
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      const filenameDot = photo.filename.lastIndexOf(".");
      const baseFilename = filenameDot > 0 ? photo.filename.slice(0, filenameDot) : photo.filename;
      link.download = resolution === "original" ? photo.filename : baseFilename + (resolution === "high" ? "-high-res.jpg" : "-web.jpg");
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      setDownloadError(error instanceof Error ? error.message : "Download failed.");
    } finally {
      setIsDownloading(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-xs font-sans uppercase tracking-[0.3em] text-zinc-500">
          Loading gallery
        </div>
      </div>
    );
  }

  if (!gallery) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="space-y-4 text-center">
          <p role="alert">{galleryError || "Gallery not found."}</p>
          <Button variant="outline" onClick={() => void load(0)}>Retry</Button>
        </div>
      </div>
    );
  }

  if (requiresPin) {
    return (
      <main className="min-h-screen bg-[#090909] text-white flex items-center justify-center px-6">
        <div className="w-full max-w-sm text-center">
          <div className="mx-auto w-14 h-14 rounded-full bg-white/5 flex items-center justify-center">
            <Lock className="w-5 h-5 text-zinc-400" />
          </div>

          <h1 className="mt-6 text-2xl font-light">
            {gallery.title}
          </h1>

          <p className="mt-2 text-sm text-zinc-500">
            Enter the gallery PIN to
            continue.
          </p>

          <Input value={pin} onChange={(event) => setPin(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter") unlock() }} type="password" inputMode="numeric" maxLength={8} placeholder="PIN" className="mt-8 w-full text-center tracking-[0.4em]" />

          {pinError && <p role="alert" className="mt-3 text-sm text-destructive">{pinError}</p>}
          <Button disabled={unlocking} onClick={unlock} variant="secondary" className="mt-3 w-full py-3.5">{unlocking ? "Unlocking…" : "Enter Gallery"}</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#080808] text-white" data-gallery-theme={gallery.theme || 'reference-pending'}>
      <header className="sticky top-0 z-30 bg-black/80 backdrop-blur-xl border-b border-white/10">
        <div className="max-w-[1800px] mx-auto px-4 md:px-8 py-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-xl md:text-2xl font-light">
                {gallery.title}
              </h1>

              <p className="text-xs text-zinc-500 mt-1">
                {visiblePhotos.length}{" "}
                photos
              </p>
            </div>

            <Button type="button" variant="outline" size="sm">Share</Button>
          </div>

          {collections.length >
            0 && (
            <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
              <Button type="button"
                onClick={() =>
                  setActiveCollection(
                    "all"
                  )
                }
                className={`shrink-0 px-4 py-2 rounded-full text-xs ${
                  activeCollection ===
                  "all"
                    ? "bg-white text-black"
                    : "bg-white/5 text-zinc-400"
                }`}
              >
                All Photos
              </Button>

              {collections.map(
                (collection) => (
                  <Button
                    key={
                      collection.id
                    }
                    onClick={() =>
                      setActiveCollection(
                        collection.id
                      )
                    }
                    className={`shrink-0 px-4 py-2 rounded-full text-xs ${
                      activeCollection ===
                      collection.id
                        ? "bg-white text-black"
                        : "bg-white/5 text-zinc-400"
                    }`}
                  >
                    {
                      collection.title
                    }
                  </Button>
                )
              )}
            </div>
          )}
        </div>
      </header>

      <section className="max-w-[1800px] mx-auto p-3 md:p-8">
        <div className="columns-2 md:columns-3 lg:columns-4 gap-3 md:gap-5">
          {visiblePhotos.map(
            (photo, index) => (
              <div
                key={photo.id}
                className="relative mb-3 md:mb-5 break-inside-avoid group"
              >
                <div className="block w-full text-left">
                  {photo.mime_type?.startsWith("video/") ? (
                    <div className="relative cursor-pointer" onClick={() => setViewerIndex(index)}>
                      <Image src={photo.thumbnail_url} alt={photo.filename} width={700} height={700} unoptimized className="w-full h-auto transition-transform duration-500 group-hover:scale-[1.01]" />
                      <span className="absolute inset-0 grid place-items-center bg-black/25 text-white" aria-label="Play video">▶</span>
                    </div>
                  ) : (
                    <Button onClick={() => setViewerIndex(index)} className="block w-full text-left">
                      <Image src={photo.thumbnail_url || photo.display_url} alt={photo.filename} width={700} height={700} unoptimized className="w-full h-auto transition-transform duration-500 group-hover:scale-[1.01]" />
                    </Button>
                  )}
                </div>

                <div className="absolute top-3 right-3 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                  {gallery.allow_favorites && (
                    <Button
                      onClick={() =>
                        toggleFavorite(
                          photo
                        )
                      }
                      className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center ${
                        photo.is_favorite
                          ? "bg-white text-black"
                          : "bg-black/50 text-white"
                      }`}
                    >
                      <Heart
                        className="w-4 h-4"
                        fill={
                          photo.is_favorite
                            ? "currentColor"
                            : "none"
                        }
                      />
                    </Button>
                  )}

                  {gallery.allow_selections && (
                    <Button
                      onClick={() =>
                        toggleSelection(
                          photo
                        )
                      }
                      className={`w-9 h-9 rounded-full backdrop-blur-md flex items-center justify-center text-xs font-medium ${
                        photo.is_selected
                          ? "bg-white text-black"
                          : "bg-black/50 text-white"
                      }`}
                    >
                      ✓
                    </Button>
                  )}
                </div>
              </div>
            )
          )}
        </div>
        {nextPage !== null && (
          <div className="mt-8 flex flex-col items-center gap-3">
            {galleryError && <p role="alert" className="text-sm text-destructive">{galleryError}</p>}
            <Button type="button" variant="outline" disabled={loadingMore} onClick={() => void load(nextPage)}>
              {loadingMore ? "Loading photos…" : galleryError ? "Retry" : "Load more photos"}
            </Button>
          </div>
        )}
      </section>

      {viewerIndex !==
        null &&
        visiblePhotos[
          viewerIndex
        ] && (
          <div className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center">
            <Button type="button"
              onClick={() =>
                setViewerIndex(
                  null
                )
              }
              className="absolute top-5 right-5 z-10 w-10 h-10 rounded-full bg-white/10 flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </Button>

            <Button type="button"
              onClick={() =>
                setViewerIndex(
                  Math.max(
                    0,
                    viewerIndex - 1
                  )
                )
              }
              className="absolute left-4 md:left-8 w-12 h-12 rounded-full bg-white/10 flex items-center justify-center"
            >
              <ChevronLeft />
            </Button>

            <div className="relative flex w-[90vw] h-[90vh] items-center justify-center">
              {visiblePhotos[viewerIndex].mime_type?.startsWith("video/") ? (
                <VideoPlayer src={visiblePhotos[viewerIndex].display_url} poster={visiblePhotos[viewerIndex].thumbnail_url} className="max-h-full max-w-full" />
              ) : (
                <Image src={visiblePhotos[viewerIndex].display_url} alt={visiblePhotos[viewerIndex].filename} fill sizes="90vw" unoptimized className="object-contain" />
              )}
            </div>

            <Button type="button"
              onClick={() =>
                setViewerIndex(
                  Math.min(
                    visiblePhotos.length -
                      1,
                    viewerIndex + 1
                  )
                )
              }
              className="absolute right-4 md:right-8 w-12 h-12 rounded-full bg-white/10 flex items-center justify-center"
            >
              <ChevronRight />
            </Button>

            {gallery.allow_downloads && (
              <div className="absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
                {downloadError && <p role="alert" className="rounded-lg bg-red-950/90 px-3 py-2 text-xs text-red-200">{downloadError}</p>}
                <div className="flex items-center gap-2 rounded-full border border-white/15 bg-black/80 p-1.5 backdrop-blur-xl">
                  <Button type="button" disabled={isDownloading} onClick={() => downloadPhoto(visiblePhotos[viewerIndex], "web")} className="rounded-full bg-white/10 px-3 py-2 text-xs text-white disabled:opacity-50">Web</Button>
                  <Button type="button" disabled={isDownloading || visiblePhotos[viewerIndex].mime_type?.startsWith("video/")} onClick={() => downloadPhoto(visiblePhotos[viewerIndex], "high")} className="rounded-full bg-white/10 px-3 py-2 text-xs text-white disabled:opacity-50">High-res</Button>
                  <Button type="button" disabled={isDownloading} onClick={() => downloadPhoto(visiblePhotos[viewerIndex], "original")} className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-xs text-black disabled:opacity-50">
                    <Download className="h-3.5 w-3.5" />
                    {isDownloading ? "Preparing…" : "Original"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
    </main>
  );
}