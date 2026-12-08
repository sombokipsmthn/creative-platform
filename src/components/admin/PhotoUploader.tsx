'use client';

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Upload, X, Check, CircleNotch as Loader2, Trash as Trash2, ArrowsClockwise as RefreshCw, CaretDown } from "@phosphor-icons/react";
import { Button } from '@/components/ui/button';


async function createOptimizedPreview(file: File): Promise<File | null> {
  if (!file.type.startsWith("image/") || file.type === "image/heic" || file.type === "image/heif") return null;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) { bitmap.close(); return null; }
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.84));
    if (!blob) return null;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + "-preview.jpg", { type: "image/jpeg", lastModified: file.lastModified });
  } catch { return null; }
}

function uploadFormData(
  url: string,
  form: FormData,
  onProgress: (loaded: number, total: number) => void,
  onTransferComplete: () => void,
) {
  return new Promise<Record<string, any>>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("POST", url);
    request.upload.onload = onTransferComplete;
    request.upload.onprogress = (event) => { if (event.lengthComputable) onProgress(event.loaded, event.total); };
    request.onload = () => {
      let response: Record<string, any> = {};
      try { response = JSON.parse(request.responseText); } catch { /* handled below */ }
      if (request.status >= 200 && request.status < 300) resolve(response);
      else reject(new Error(response.error || "Upload failed."));
    };
    request.onerror = () => reject(new Error("Network error while uploading."));
    request.onabort = () => reject(new Error("Upload interrupted."));
    request.send(form);
  });
}

interface UploadItem {
  id: string;
  file: File;
  previewUrl: string;
  status: 'queued' | 'uploading' | 'processing' | 'uploaded' | 'failed';
  progress: number;
  error: string | null;
  photoId?: string;
  collectionId: string | null;
}

export type PhotoUploaderHandle = { addFiles: (files: FileList | File[]) => void };

interface PhotoUploaderProps {
  ref?: Ref<PhotoUploaderHandle>;
  galleryId: string;
  onUploadComplete: () => void;
  triggerUpload?: number;
  compact?: boolean;
  collectionId?: string | null;
  collections?: Array<{ id: string; title: string }>;
  className?: string;
}

export default function PhotoUploader({
  ref,
  galleryId,
  onUploadComplete,
  triggerUpload = 0,
  compact = false,
  collectionId = null,
  collections = [],
  className,
}: PhotoUploaderProps) {
  const [uploadItems, setUploadItems] = useState<UploadItem[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const pending = useRef<UploadItem[]>([]);
  const processingQueue = useRef(false);
  const uploadCollectionId = collectionId ?? '';
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewUrlsRef = useRef(new Set<string>());

  useEffect(() => {
    if (triggerUpload > 0) fileInputRef.current?.click();
  }, [triggerUpload]);

  const processUploadQueue = async () => {
    if (processingQueue.current) return;
    processingQueue.current = true;
    setIsUploading(true);

    // New files can join the queue while a transfer is in progress.
    for (let item = pending.current.shift(); item; item = pending.current.shift()) {
      const current = item;
      setUploadItems((prev) =>
        prev.map((i) =>
          i.id === current.id
            ? { ...i, status: 'uploading', progress: current.photoId ? 70 : 0 }
            : i
        )
      );

      const upload = (url: string, form: FormData, start: number, end: number) => uploadFormData(
        url, form,
        (loaded, total) => setUploadItems((previous) => previous.map((entry) => entry.id === current.id
          ? { ...entry, progress: start + Math.round((loaded / total) * (end - start)) } : entry)),
        () => setUploadItems((previous) => previous.map((entry) => entry.id === current.id
          ? { ...entry, status: 'processing' } : entry)),
      );

      try {
        const optimizedPreview = current.photoId ? null : await createOptimizedPreview(current.file);
        let photoId = current.photoId || "";
        if (optimizedPreview) {
          const previewForm = new FormData();
          previewForm.append("galleryId", galleryId);
          if (current.collectionId) previewForm.append("collectionId", current.collectionId);
          previewForm.append("file", optimizedPreview);
          const previewResponse = await upload("/api/galleries/upload", previewForm, 0, 70);
          photoId = typeof previewResponse.photo?.id === "string" ? previewResponse.photo.id : "";
          if (!photoId) throw new Error("Preview uploaded, but the media record was not returned.");
          setUploadItems((prev) => prev.map((i) => i.id === current.id ? { ...i, photoId, status: 'uploading', progress: 70 } : i));
          onUploadComplete();
        }
        if (photoId) {
          const originalForm = new FormData();
          originalForm.append("galleryId", galleryId);
          originalForm.append("photoId", photoId);
          originalForm.append("file", current.file);
          await upload("/api/galleries/upload/original", originalForm, 70, 100);
        } else {
          const form = new FormData();
          form.append("galleryId", galleryId);
          if (current.collectionId) form.append("collectionId", current.collectionId);
          form.append("file", current.file);
          await upload("/api/galleries/upload", form, 0, 100);
        }

        setUploadItems((prev) =>
          prev.map((i) =>
            i.id === current.id
              ? { ...i, status: 'uploaded', progress: 100, error: null }
              : i
          )
        );
      } catch (err) {
        const errorMessage =
          err instanceof Error
            ? err.message
            : 'Unknown error occurred';

        setUploadItems((prev) =>
          prev.map((i) =>
            i.id === current.id
              ? { ...i, status: 'failed', error: errorMessage }
              : i
          )
        );
      }
    }

    // Continue uploading while the user works on the rest of the page
    processingQueue.current = false;
    setIsUploading(false);
    onUploadComplete();
  };

  const generateId = () => Math.random().toString(36).substring(2, 9);

  const addFiles = (files: FileList | File[] | null) => {
    if (!files?.length) return;

    const newItems: UploadItem[] = Array.from(files).map((file) => {
      const previewUrl = URL.createObjectURL(file);
      previewUrlsRef.current.add(previewUrl);
      return {
        id: generateId(),
        file,
        previewUrl,
        status: 'queued',
        progress: 0,
        error: null,
        collectionId: uploadCollectionId || null,
      };
    });

    setUploadItems((prev) => [...prev, ...newItems]);

    pending.current.push(...newItems);
    void processUploadQueue();
  };

  useImperativeHandle(ref, () => ({ addFiles }));

  const handleFileInputChange = (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    addFiles(e.target.files);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const removeItem = (id: string) => {
    pending.current = pending.current.filter((item) => item.id !== id);
    setUploadItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
        previewUrlsRef.current.delete(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const retryItem = (id: string) => {
    const item = uploadItems.find((entry) => entry.id === id && entry.status === 'failed');
    if (!item || pending.current.some((entry) => entry.id === id)) return;
    const retried = { ...item, status: 'queued' as const, progress: item.photoId ? 70 : 0, error: null };
    pending.current.push(retried);
    setUploadItems((previous) => previous.map((entry) => entry.id === id ? retried : entry));
    void processUploadQueue();
  };

  const clearCompleted = () => {
    setUploadItems((prev) => {
      const completed = prev.filter(
        (item) =>
          item.status === 'uploaded'
      );
      completed.forEach((item) => {
        URL.revokeObjectURL(item.previewUrl);
        previewUrlsRef.current.delete(item.previewUrl);
      });
      return prev.filter((item) => item.status !== 'uploaded');
    });
  };

  // Keep previews alive while the queue updates; release them when each item clears or this uploader unmounts.
  useEffect(() => () => {
    previewUrlsRef.current.forEach((previewUrl) => URL.revokeObjectURL(previewUrl));
    previewUrlsRef.current.clear();
  }, []);

  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const files = e.dataTransfer.files;
    if (files.length) {
      addFiles(files);
    }
  };

  const uploadedCount = uploadItems.filter(
    (i) => i.status === 'uploaded'
  ).length;
  const failedCount = uploadItems.filter(
    (i) => i.status === 'failed'
  ).length;

  return (
    <div className={className ?? 'space-y-4'}>
      {/* File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif,video/mp4,video/quicktime,video/x-msvideo,video/x-matroska,video/webm,video/x-flv,video/x-ms-wmv"
        className="hidden"
        onChange={handleFileInputChange}
        aria-label="Select gallery photos and videos to upload"
      />

      {/* Drop Zone - Compact */}
      {!compact && <div
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        aria-label="Upload gallery media: drag and drop or press Enter to browse files"
        className={`relative flex min-h-11 cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
          isDragging
            ? 'bg-[var(--color-accent-light)] text-[var(--color-accent)]'
            : 'text-[var(--color-text-muted)] hover:bg-[var(--color-bg-soft)] hover:text-[var(--color-text-primary)]'
        }`}
      >
        <Upload className="h-4 w-4 shrink-0" />
        <p className="text-sm font-medium">
          {isDragging ? 'Drop media to upload' : 'Add media'}
        </p>
        <p className="truncate text-xs text-[var(--color-text-muted)]">
          or browse files · Images and video (max 100MB each)
        </p>
      </div>}
      {!compact && collections.length > 0 && <label className="flex items-center gap-2 text-sm text-muted-foreground">
        Upload destination
        <select aria-label="Upload destination" value={uploadCollectionId} disabled>
          <option value="">Unassigned</option>
          {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.title}</option>)}
        </select>
      </label>}

      {/* Upload Queue */}
      {uploadItems.length > 0 && (
        <section className="space-y-2 rounded-lg border bg-card p-3" aria-label="Upload queue">
          {/* Summary Row */}
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-medium text-[var(--color-text-muted)]" role="status" aria-live="polite">
              {isUploading ? 'Uploading' : failedCount > 0 ? 'Upload finished with errors' : 'Uploads complete'}
              {' · '}
              {uploadedCount} of {uploadItems.length} files
              {failedCount > 0 && (
                <span className="ml-2 text-[var(--color-danger)]">
                  {failedCount} failed
                </span>
              )}
            </span>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="ghost" size="sm" aria-expanded={detailsOpen} onClick={() => setDetailsOpen(!detailsOpen)}>
                <CaretDown aria-hidden="true" className={detailsOpen ? 'rotate-180' : ''} /> {detailsOpen ? 'Hide files' : 'Show files'}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
              >
                <Upload className="h-3.5 w-3.5" />
                Add more
              </Button>
              {uploadedCount > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={clearCompleted}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear completed
                </Button>
              )}
            </div>
          </div>

          {isUploading && <progress aria-label="Overall upload progress" className="block h-1 w-full accent-primary" max={uploadItems.length * 100} value={uploadItems.reduce((sum, item) => sum + item.progress, 0)} />}
          {detailsOpen && <ul className="max-h-52 divide-y overflow-y-auto rounded-md border">
            {uploadItems.map((item) => (
              <li
                key={item.id}
                className="flex min-w-0 items-center gap-3 p-3"
              >
                {/* Thumbnail */}
                <div className="h-12 w-12 flex-shrink-0 overflow-hidden rounded-lg bg-[var(--color-bg-soft)]">
                  {item.file.type.startsWith('video/') ? (
                    <video src={item.previewUrl} aria-label={`Preview of ${item.file.name}`} className="h-full w-full object-cover" />
                  ) : (
                    <img src={item.previewUrl} alt={item.file.name} className="h-full w-full object-cover" />
                  )}
                </div>

                {/* File Info */}
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="truncate text-sm font-medium">
                    {item.file.name}
                  </p>
                  <p className="text-xs text-[var(--color-text-muted)]">
                    {(item.file.size / 1024 / 1024).toFixed(2)} MB · {item.collectionId ? collections.find((collection) => collection.id === item.collectionId)?.title ?? 'Set removed' : 'Unassigned'}
                    {item.error && (
                      <span className="ml-2 text-[var(--color-danger)]">
                        {item.error}
                      </span>
                    )}
                  </p>
                </div>

                {/* Status */}
                <div className="flex shrink-0 items-center justify-end gap-1.5 text-xs sm:w-28">
                  {item.status === 'queued' && (
                    <>
                      <span className="text-[var(--color-text-muted)]">
                        Waiting
                      </span>
                      <button
                        type="button"
                        onClick={() => removeItem(item.id)}
                        aria-label={`Remove ${item.file.name}`}
                        className="rounded-full p-1 text-[var(--color-text-muted)] transition-colors hover:bg-[var(--color-bg-soft)] hover:text-[var(--color-danger)]"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}

                  {(item.status === 'uploading' || item.status === 'processing') && (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--color-accent)]" />
                      <span>{item.status === 'processing' ? 'Processing' : `Uploading ${item.progress}%`}</span>
                    </>
                  )}

                  {item.status === 'uploaded' && (
                    <>
                      <Check className="h-4 w-4 text-[var(--color-success)]" />
                      <span className="text-[var(--color-success)]">
                        Uploaded
                      </span>
                    </>
                  )}

                  {item.status === 'failed' && (
                    <>
                      <X className="h-4 w-4 text-[var(--color-danger)]" />
                      <button
                        type="button"
                        onClick={() => retryItem(item.id)}
                        className="inline-flex items-center gap-1 font-medium text-[var(--color-accent)] hover:underline"
                      >
                        <RefreshCw className="h-3 w-3" />
                        Retry
                      </button>
                      <Button type="button" variant="ghost" size="icon-sm" aria-label={`Dismiss failed upload ${item.file.name}`} onClick={() => removeItem(item.id)}>
                        <X aria-hidden="true" />
                      </Button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>}
        </section>
      )}
    </div>
  );
}
