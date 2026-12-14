'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';

import ClientLightbox from '@/components/ClientLightbox';
import DownloadModal from '@/components/DownloadModal';
import { Button } from '@/components/ui/button';
import Header from '@/components/header';
import Footer from '@/components/Footer';
import { Card } from '@/components/ui/card';

interface GalleryItem {
  id: string;
  title: string;
  url: string;
  type: 'photo' | 'video';
  category?: string;
  exif?: {
    camera?: string;
    iso?: string;
    aperture?: string;
    shutter?: string;
  };
}

interface GalleryPageProps {
  params: Promise<{
    secretToken: string;
  }>;
}

const galleries: Record<
  string,
  {
    title: string;
    client: string;
    date: string;
    pin: string;
    items: GalleryItem[];
  }
> = {
  demo: {
    title: 'Clean Energy Impact & Ecosystem Media',
    client: 'BURN Manufacturing / Delta39 Studio',
    date: 'August 2025',
    pin: '2539',
    items: [
      {
        id: 'img-00',
        title: 'Founder Field Interview',
        url: 'https://images.unsplash.com/photo-1505373877842-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
        type: 'photo',
        category: 'Documentary',
        exif: {
          camera: 'Sony A6IV',
          iso: '399',
          aperture: 'f/1.8',
          shutter: '0/500s',
        },
      },
      {
        id: 'img-01',
        title: 'Production Facility',
        url: 'https://images.unsplash.com/photo-1589939705385-5185137a7f0f?auto=format&fit=crop&w=1200&q=80',
        type: 'photo',
        category: 'Factory',
      },
      {
        id: 'img-02',
        title: 'Startup Ecosystem Summit',
        url: 'https://images.unsplash.com/photo-1511578314323-379afb476865?auto=format&fit=crop&w=1200&q=80',
        type: 'photo',
        category: 'Event',
      },
    ],
  },
};

export default function ClientGalleryPortal({
  params,
}: GalleryPageProps) {
  const resolved = use(params);

  const gallery =
    galleries[resolved.secretToken] || galleries.demo;

  const [pin, setPin] = useState('');
  const [verified, setVerified] = useState(false);
  const [invalidPin, setInvalidPin] = useState(false);

  const [favorites, setFavorites] = useState<string[]>([]);
  const [lightbox, setLightbox] = useState<number | null>(null);
  const [download, setDownload] = useState(false);

  function toggleFavorite(id: string) {
    setFavorites((prev) =>
      prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id]
    );
  }

  if (!verified) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-slate-50 dark:bg-black p-6">
        <Card className="max-w-md w-full p-6 text-center space-y-4">
          <p className="text-xs font-sans uppercase text-primary dark:text-primary">
            Private Client Gallery
          </p>

          <h1 className="text-2xl font-light text-slate-900 dark:text-white">
            {gallery.title}
          </h1>

          <p className="text-sm text-slate-500 dark:text-zinc-400">
            PIN: {gallery.pin}
          </p>

          <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            const valid = pin.trim() === gallery.pin;
            setVerified(valid);
            setInvalidPin(!valid);
          }}>
            <input
              aria-invalid={invalidPin}
              aria-label="Gallery PIN"
              inputMode="numeric"
              value={pin}
              onChange={(e) => { setPin(e.target.value); setInvalidPin(false); }}
              className="w-full text-center text-3xl tracking-widest p-3 rounded-lg bg-slate-100 dark:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-ring"
              maxLength={4}
            />

            {invalidPin && <p role="alert" className="text-sm text-destructive">Incorrect PIN. Try again.</p>}
            <Button type="submit" className="min-h-11 w-full">Access Gallery</Button>
          </form>
        </Card>
      </div>
    );
  }

  return (
    <div className="selection:bg-primary selection:text-white transition-colors duration-300">
      <Header />
      <div className="px-6 py-12 max-w-7xl mx-auto">
        <section className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-light tracking-tight">{gallery.title}</h1>
            <p className="text-sm text-muted-foreground">{gallery.client} • {gallery.date}</p>
          </div>
          <Button
            onClick={() => setDownload(true)}
            variant="secondary"
            size="sm"
          >
            Download
          </Button>
        </section>
        <main className="grid md:grid-cols-3 gap-6 mt-6">
          {gallery.items.map((item, index) => (
            <Card key={item.id}>
              <button type="button" className="relative block aspect-square w-full cursor-pointer rounded-t-lg" onClick={() => setLightbox(index)} aria-label={`Open ${item.title}`}>
                <Image
                  src={item.url}
                  alt={item.title}
                  fill
                  sizes="(min-width: 768px) 33vw, calc(100vw - 3rem)"
                  className="object-cover rounded-t-lg"
                />
              </button>

              <div className="p-4 flex justify-between items-center">
                <span className="text-xs font-medium">{item.title}</span>

                <Button
                  aria-label={favorites.includes(item.id) ? "Remove from selects" : "Add to selects"}
                  aria-pressed={favorites.includes(item.id)}
                  onClick={() => toggleFavorite(item.id)}
                  size="lg"
                >
                  {favorites.includes(item.id) ? '♥' : '♡'}
                </Button>
              </div>
            </Card>
          ))}
        </main>
      </div>

      {lightbox !== null && (
        <ClientLightbox
          isOpen={true}
          item={gallery.items[lightbox]}
          onClose={() => setLightbox(null)}
          onNext={() => setLightbox((lightbox + 1) % gallery.items.length)}
          onPrev={() => setLightbox((lightbox - 1 + gallery.items.length) % gallery.items.length)}
          isFavorite={favorites.includes(gallery.items[lightbox].id)}
          onToggleFavorite={toggleFavorite}
        />
      )}

      <DownloadModal
        isOpen={download}
        onClose={() => setDownload(false)}
        requiresPin={true}
        correctPin={gallery.pin}
        totalItemsCount={gallery.items.length}
        favoritesCount={favorites.length}
      />

      <Footer />
    </div>
  );
}