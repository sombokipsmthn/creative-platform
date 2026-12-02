'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

interface CommentItem {
  id: string;
  name: string;
  text: string;
  time: string;
}

interface CommentResponse {
  id: string;
  author_name?: string | null;
  body: string;
  created_at: string;
}

interface LightboxProps {
  isOpen: boolean;
  item: {
    id: string;
    title: string;
    url: string;
    type: string;
    exif?: { camera?: string; iso?: string; aperture?: string; shutter?: string };
  } | null;
  onClose: () => void;
  onNext: () => void;
  onPrev: () => void;
  isFavorite: boolean;
  onToggleFavorite: (id: string) => void;
}

function getGalleryToken() {
  if (typeof window === 'undefined') return null;
  const parts = window.location.pathname.split('/').filter(Boolean);
  const portalIndex = parts.findIndex((part) => part === 'g');
  return portalIndex >= 0 ? parts[portalIndex + 1] || null : null;
}

export default function ClientLightbox({
  isOpen,
  item,
  onClose,
  onNext,
  onPrev,
  isFavorite,
  onToggleFavorite,
}: LightboxProps) {
  const [showComments, setShowComments] = useState(false);
  const [showExif, setShowExif] = useState(false);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [newComment, setNewComment] = useState('');
  const [commentLoading, setCommentLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !item) return;

    const token = getGalleryToken();
    if (!token) return;

    let cancelled = false;

    async function loadComments() {
      try {
        const response = await fetch(
          `/api/public/galleries/${encodeURIComponent(token!)}/comments?photoId=${encodeURIComponent(item!.id)}`,
          { cache: 'no-store' },
        );
        if (!response.ok) return;
        const data = await response.json() as { comments?: CommentResponse[] };
        if (cancelled) return;
        setComments(
          (data.comments || []).map((comment) => ({
            id: comment.id,
            name: comment.author_name || 'Client',
            text: comment.body,
            time: new Date(comment.created_at).toLocaleString(),
          })),
        );
      } catch (error) {
        console.warn('Failed to load gallery comments', error);
      }
    }

    void loadComments();
    return () => {
      cancelled = true;
    };
  }, [isOpen, item]);

  if (!isOpen || !item) return null;

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = newComment.trim();
    const token = getGalleryToken();
    if (!text || !token) return;

    setCommentLoading(true);
    try {
      const response = await fetch(
        `/api/public/galleries/${encodeURIComponent(token)}/comments`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ photoId: item.id, body: text }),
        },
      );

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error || 'Unable to add comment.');
      }

      const data = await response.json();
      setComments((prev) => [
        ...prev,
        {
          id: data.comment.id,
          name: data.comment.author_name || 'Client',
          text: data.comment.body,
          time: new Date(data.comment.created_at).toLocaleString(),
        },
      ]);
      setNewComment('');
    } catch (error) {
      console.warn(error);
    } finally {
      setCommentLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogContent aria-describedby={undefined} showCloseButton={false} className="fixed inset-0 top-0 left-0 h-dvh w-screen max-w-none sm:max-w-none translate-x-0 translate-y-0 rounded-none border-0 p-0 bg-black/95 backdrop-blur-xl flex flex-col justify-between gap-0 text-white" onKeyDown={(event) => { if (event.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return; if (event.key === 'ArrowLeft') onPrev(); if (event.key === 'ArrowRight') onNext(); }}>
      <DialogTitle className="sr-only">{item.title}</DialogTitle>
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-3 border-b border-zinc-800/80 bg-zinc-950/80 px-2 sm:min-h-16 sm:px-6">
        <div className="flex min-w-0 items-center gap-2 sm:gap-4">
          <button onClick={onClose} className="min-h-11 shrink-0 px-2 text-zinc-400 hover:text-white transition-colors">
            ✕ Close
          </button>
          <span className="hidden truncate border-l border-zinc-800 pl-4 text-xs text-zinc-400 sm:block">{item.title}</span>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-1 py-1 sm:gap-3">
          <button
            aria-pressed={isFavorite}
            onClick={() => onToggleFavorite(item.id)}
            className={`min-h-11 px-2 text-xs sm:min-h-0 pointer-coarse:min-h-11 sm:px-4 sm:py-1.5 font-sans uppercase rounded-full transition-all ${
              isFavorite ? 'bg-primary text-white' : 'border border-zinc-700 text-zinc-300 hover:border-primary'
            }`}
          >
            <span className="sm:hidden">{isFavorite ? '♥ Selected' : '♡ Select'}</span>
            <span className="hidden sm:inline">{isFavorite ? '♥ Selected' : '♡ Add to Selects'}</span>
          </button>

          <button
            aria-expanded={showExif}
            onClick={() => { setShowExif(!showExif); setShowComments(false); }}
            className={`min-h-11 px-2 text-xs sm:min-h-0 pointer-coarse:min-h-11 sm:px-3 sm:py-1.5 font-sans rounded-full border transition-all ${
              showExif ? 'border-primary text-primary' : 'border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            EXIF
          </button>

          <button
            aria-expanded={showComments}
            onClick={() => { setShowComments(!showComments); setShowExif(false); }}
            className={`min-h-11 px-2 text-xs sm:min-h-0 pointer-coarse:min-h-11 sm:px-3 sm:py-1.5 font-sans rounded-full border transition-all ${
              showComments ? 'border-primary text-primary' : 'border-zinc-800 text-zinc-400 hover:text-white'
            }`}
          >
            Comments ({comments.length})
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-1 sm:p-6">
        <button
          onClick={onPrev} aria-label="Previous image"
          className="absolute left-1 z-10 h-11 w-11 sm:left-6 sm:h-12 sm:w-12 rounded-full bg-zinc-900/80 border border-zinc-800 flex items-center justify-center text-xl text-zinc-300 hover:text-white hover:bg-primary transition-all"
        >
          ‹
        </button>

        <div className="relative w-full h-full max-w-6xl max-h-[80vh]">
          <Image src={item.url} alt={item.title} fill className="object-contain" unoptimized />
        </div>

        <button
          onClick={onNext} aria-label="Next image"
          className="absolute right-1 z-10 h-11 w-11 sm:right-6 sm:h-12 sm:w-12 rounded-full bg-zinc-900/80 border border-zinc-800 flex items-center justify-center text-xl text-zinc-300 hover:text-white hover:bg-primary transition-all"
        >
          ›
        </button>

        {showExif && (
          <div className="absolute top-2 right-2 z-20 max-w-[calc(100%-1rem)] bg-zinc-900/90 sm:top-8 sm:right-8 border border-zinc-800 p-4 rounded-xl text-xs font-sans space-y-2 max-w-xs shadow-2xl backdrop-blur-md">
            <p className="text-primary font-bold border-b border-zinc-800 pb-1">Camera Details</p>
            <p><span className="text-zinc-500">Camera:</span> {item.exif?.camera || 'Unknown'}</p>
            <p><span className="text-zinc-500">Aperture:</span> {item.exif?.aperture || '—'}</p>
            <p><span className="text-zinc-500">Shutter:</span> {item.exif?.shutter || '—'}</p>
            <p><span className="text-zinc-500">ISO:</span> {item.exif?.iso || '—'}</p>
          </div>
        )}

        {showComments && (
          <div className="absolute inset-y-0 right-0 z-20 flex w-full flex-col overflow-y-auto overscroll-contain border-l border-zinc-800 bg-zinc-900/95 p-4 shadow-2xl backdrop-blur-md sm:w-80 sm:p-6">
            <div className="flex min-h-28 flex-1 flex-col gap-4">
              <div className="flex justify-between items-center border-b border-zinc-800 pb-3">
                <h4 className="text-sm font-medium">Comments & Notes</h4>
                <button onClick={() => setShowComments(false)} aria-label="Close comments" className="h-11 w-11 text-xs text-zinc-400 hover:text-white">✕</button>
              </div>

              <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-2">
                {comments.length === 0 ? (
                  <p className="text-xs text-zinc-500 font-sans">No comments yet.</p>
                ) : (
                  comments.map((comment) => (
                    <div key={comment.id} className="p-3 bg-zinc-950 border border-zinc-800/80 rounded-lg space-y-1">
                      <div className="flex justify-between items-center text-[10px] text-zinc-500 gap-3">
                        <span className="font-semibold text-primary">{comment.name}</span>
                        <span>{comment.time}</span>
                      </div>
                      <p className="text-xs text-zinc-300 font-light">{comment.text}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <form onSubmit={handleAddComment} className="mt-3 shrink-0 space-y-2 border-t border-zinc-800 pt-3">
              <input
                type="text"
                aria-label="Feedback for retoucher"
                placeholder="Leave feedback for retoucher..."
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                maxLength={2000}
                className="w-full px-3 py-2 text-base sm:text-sm pointer-coarse:text-base bg-zinc-950 border border-zinc-800 rounded-md text-white focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={commentLoading || !newComment.trim()}
                className="min-h-11 w-full py-2 bg-primary hover:bg-primary disabled:opacity-50 text-xs font-sans uppercase tracking-widest rounded-md transition-colors"
              >
                {commentLoading ? 'Sending...' : 'Send Comment'}
              </button>
            </form>
          </div>
        )}
      </div>
    </DialogContent>
    </Dialog>
  );
}
