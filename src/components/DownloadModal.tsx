// src/components/DownloadModal.tsx
'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

interface DownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  requiresPin: boolean;
  correctPin: string;
  totalItemsCount: number;
  favoritesCount: number;
}

export default function DownloadModal({
  isOpen,
  onClose,
  requiresPin,
  correctPin,
  totalItemsCount,
  favoritesCount,
}: DownloadModalProps) {
  const [pin, setPin] = useState('');
  const [downloadType, setDownloadType] = useState<'all' | 'favorites'>('favorites');
  const [resolution, setResolution] = useState<'high' | 'web'>('high');
  const [isProcessing, setIsProcessing] = useState(false);

  if (!isOpen) return null;

  const handleDownload = (e: React.FormEvent) => {
    e.preventDefault();

    if (requiresPin && pin !== correctPin) {
      alert('Invalid Download PIN. Please check your gallery invitation email.');
      return;
    }

    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      alert(`ZIP Download Started: ${downloadType === 'favorites' ? favoritesCount : totalItemsCount} files (${resolution === 'high' ? 'High-Res Originals' : 'Web-Ready JPEGs'})`);
      onClose();
    }, 1500);
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent aria-describedby={undefined} scrollable className="gap-4 p-4 sm:max-w-md sm:gap-6 sm:p-8">

        <div className="space-y-1 pr-12">
          <DialogTitle className="text-xl font-medium">Download Photos &amp; Video</DialogTitle>
        </div>

        <form onSubmit={handleDownload} className="space-y-6">
          {/* PIN Input if required */}
          {requiresPin && (
            <div className="space-y-2">
              <label htmlFor="download-pin" className="text-xs font-medium">4-Digit Download PIN</label>
              <input
                id="download-pin"
                inputMode="numeric"
                type="password"
                maxLength={4}
                placeholder="••••"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="w-full text-center text-2xl font-sans tracking-[0.5em] py-2 bg-zinc-900 border border-zinc-700 text-white rounded-lg focus:border-primary focus:outline-none"
              />
            </div>
          )}

          {/* Selection Choice */}
          <div className="space-y-2">
            <label className="text-xs text-zinc-400 font-sans">Download Scope</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDownloadType('favorites')}
                className={`p-3 text-xs font-sans rounded-lg border text-left space-y-1 transition-all ${
                  downloadType === 'favorites' ? 'border-primary bg-primary/15 text-white' : 'border-zinc-800 bg-zinc-900/50 text-zinc-400'
                }`}
              >
                <p className="font-bold">My Selects ({favoritesCount})</p>
                <p className="text-[10px] text-zinc-500">Only favorited items</p>
              </button>

              <button
                type="button"
                onClick={() => setDownloadType('all')}
                className={`p-3 text-xs font-sans rounded-lg border text-left space-y-1 transition-all ${
                  downloadType === 'all' ? 'border-primary bg-primary/15 text-white' : 'border-zinc-800 bg-zinc-900/50 text-zinc-400'
                }`}
              >
                <p className="font-bold">Full Gallery ({totalItemsCount})</p>
                <p className="text-[10px] text-zinc-500">All photos & video</p>
              </button>
            </div>
          </div>

          {/* Resolution Choice */}
          <div className="space-y-2">
            <label className="text-xs text-zinc-400 font-sans">Resolution & Format</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setResolution('high')}
                className={`p-3 text-xs font-sans rounded-lg border text-left space-y-1 transition-all ${
                  resolution === 'high' ? 'border-primary bg-primary/15 text-white' : 'border-zinc-800 bg-zinc-900/50 text-zinc-400'
                }`}
              >
                <p className="font-bold">High-Res Original</p>
                <p className="text-[10px] text-zinc-500">For print & commercial use</p>
              </button>

              <button
                type="button"
                onClick={() => setResolution('web')}
                className={`p-3 text-xs font-sans rounded-lg border text-left space-y-1 transition-all ${
                  resolution === 'web' ? 'border-primary bg-primary/15 text-white' : 'border-zinc-800 bg-zinc-900/50 text-zinc-400'
                }`}
              >
                <p className="font-bold">Web-Optimized</p>
                <p className="text-[10px] text-zinc-500">Fast social & web upload</p>
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={isProcessing}
            className="w-full py-3 bg-primary hover:bg-primary text-white text-xs font-sans uppercase tracking-widest rounded-lg transition-colors shadow-[0_0_20px_rgba(17, 24, 39, 0.1)] disabled:opacity-50"
          >
            {isProcessing ? 'Generating ZIP Archive...' : 'Download ZIP Archive'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}