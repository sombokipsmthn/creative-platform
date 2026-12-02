'use client'

import { GALLERY_THEMES, type GalleryThemeId } from '@/lib/gallery/themes'
import { cn } from '@/lib/utils'

interface GalleryThemeSelectorProps {
  galleryId?: string
  onThemeChange: (themeId: GalleryThemeId | null, customThemeName: string) => void
  currentThemeId: GalleryThemeId | null
  isSaving: boolean
  previewPhotos?: unknown[]
  previewCollections?: unknown[]
}

export default function GalleryThemeSelector({ onThemeChange, currentThemeId, isSaving }: GalleryThemeSelectorProps) {
  return (
    <section aria-labelledby="gallery-theme-label" className="space-y-3">
      <div>
        <h3 id="gallery-theme-label" className="text-sm font-semibold text-foreground">Theme</h3>
        <p className="mt-1 text-xs text-muted-foreground">Choose a starting point, then adjust the design below.</p>
      </div>
      <div role="group" aria-label="Gallery theme" className="divide-y divide-border/50">
        {GALLERY_THEMES.map((theme) => {
          const selected = currentThemeId === theme.id
          return (
            <button
              key={theme.id}
              type="button"
              disabled={isSaving}
              onClick={() => onThemeChange(theme.id, '')}
              aria-pressed={selected}
              className={cn(
                'flex min-h-10 w-full items-center justify-between gap-3 py-2 text-left text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50',
                selected ? 'font-medium text-foreground' : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <span>{theme.label}</span>
              <span className="flex min-w-0 items-center gap-3">
                <span className="hidden truncate text-xs font-normal text-muted-foreground sm:inline">{theme.description}</span>
                {selected && <span className="shrink-0 text-xs text-primary">Selected</span>}
              </span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
