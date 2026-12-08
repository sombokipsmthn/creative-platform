'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, ChevronLeft, ChevronRight, Play } from 'lucide-react'
import { GalleryMedia } from '@/components/gallery/viewers/media'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

type Media = {
  id: string
  filename: string
  displayUrl: string
  thumbnailUrl: string
  mimeType: string | null
}

type Props = {
  handle: string
  title: string
  description?: string
  media: Media[]
}

export default function GalleryDetail({ handle, title, description, media }: Props) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null)
  const active = activeIndex === null ? null : media[activeIndex]
  return <main className="min-h-screen bg-background text-foreground">
    <header className="mx-auto max-w-7xl px-5 pb-5 pt-8 sm:px-8 sm:py-12">
      <Link href={`/p/${encodeURIComponent(handle)}`} className="mb-5 inline-flex min-h-10 items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft aria-hidden="true" className="size-4" />Back to portfolio
      </Link>
      <h1 className="text-3xl font-medium tracking-tight sm:text-5xl">{title}</h1>
      {description && <p className="mt-3 max-w-prose text-muted-foreground">{description}</p>}
      <p className="mt-2 text-sm text-muted-foreground">{media.length} {media.length === 1 ? 'item' : 'items'}</p>
    </header>
    <section className="mx-auto grid max-w-7xl grid-cols-2 gap-2 px-5 pb-12 sm:grid-cols-3 sm:gap-4 sm:px-8 lg:grid-cols-4" aria-label="Gallery media">
      {media.map((item, index) => {
        const video = item.mimeType?.startsWith('video/')
        return <button key={item.id} type="button" onClick={() => setActiveIndex(index)} aria-label={`Open ${item.filename}`}
          className="relative aspect-[4/3] overflow-hidden rounded-lg bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
          <GalleryMedia src={item.thumbnailUrl || (video ? '' : item.displayUrl)} alt="" fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover" />
          {video && <span className="absolute inset-0 grid place-items-center bg-black/20 text-white"><Play aria-hidden="true" className="size-6" /></span>}
        </button>
      })}
    </section>
    <Dialog open={Boolean(active)} onOpenChange={(open) => { if (!open) setActiveIndex(null) }}>
      {active && activeIndex !== null && <DialogContent className="max-h-[95svh] overflow-y-auto sm:max-w-[min(92vw,72rem)]"
        onKeyDown={(event) => {
          if (event.target instanceof HTMLVideoElement) return
          if (event.key === 'ArrowLeft' && activeIndex > 0) setActiveIndex(activeIndex - 1)
          if (event.key === 'ArrowRight' && activeIndex < media.length - 1) setActiveIndex(activeIndex + 1)
        }}>
        <DialogTitle className="pr-8">{active.filename}</DialogTitle>
        <DialogDescription>{activeIndex + 1} of {media.length}</DialogDescription>
        <div className="relative h-[min(64svh,48rem)] overflow-hidden rounded-md bg-black">
          <GalleryMedia key={active.id} src={active.displayUrl || active.thumbnailUrl} poster={active.thumbnailUrl} mimeType={active.mimeType}
            alt={active.filename} fill sizes="90vw" className="object-contain" />
        </div>
        {media.length > 1 && <div className="flex justify-between gap-2">
          <Button type="button" variant="outline" disabled={activeIndex === 0} onClick={() => setActiveIndex(activeIndex - 1)}>
            <ChevronLeft aria-hidden="true" />Previous
          </Button>
          <Button type="button" variant="outline" disabled={activeIndex === media.length - 1} onClick={() => setActiveIndex(activeIndex + 1)}>
            Next<ChevronRight aria-hidden="true" />
          </Button>
        </div>}
      </DialogContent>}
    </Dialog>
  </main>
}
