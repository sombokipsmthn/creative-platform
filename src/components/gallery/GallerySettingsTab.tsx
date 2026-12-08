'use client'

import { useState, useEffect } from 'react'
import { CircleNotch as Loader2, WarningCircle as AlertCircle } from "@phosphor-icons/react"
import { Button } from '@/components/ui/button'
import { Input, Textarea } from '@/components/ui/input'

interface GallerySettingsTabProps {
  galleryId: string
  gallery: Record<string, unknown>
  onRefresh: () => Promise<void>
}

export default function GallerySettingsTab({ galleryId, gallery, onRefresh }: GallerySettingsTabProps) {
  // General settings (from Details)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [slug, setSlug] = useState('')
  const [collections, setCollections] = useState<Array<{ id: string; title: string; clientVisibility?: string }>>([])
  const [accessPin, setAccessPin] = useState('')
  const [hasPin, setHasPin] = useState(Boolean(gallery.hasAccessPin ?? gallery.accessPin))
  const [removePin, setRemovePin] = useState(false)
  const [expiresAt, setExpiresAt] = useState('')

  // Permissions
  const [allowDownloads, setAllowDownloads] = useState(true)
  const [allowFavorites, setAllowFavorites] = useState(true)
  const [allowSelections, setAllowSelections] = useState(true)

  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true)
        const response = await fetch(`/api/galleries/${galleryId}`)
        if (!response.ok) throw new Error('Failed to load settings')
        const data = await response.json() as { gallery?: Record<string, unknown> }
        const g = data.gallery || {}
        setTitle(String(g.title || ''))
        setDescription(String(g.description || ''))
        setCategory(String(g.category || ''))
        setSlug(String(g.slug || ''))
        setCollections(((data as { collections?: Array<Record<string, unknown>> }).collections || []).map((item) => ({ id: String(item.id), title: String(item.title), clientVisibility: String(item.clientVisibility ?? item.client_visibility ?? 'all') })))
        setAccessPin('')
        setHasPin(Boolean(g.hasAccessPin ?? g.accessPin ?? g.access_pin))
        const expiry = typeof g.expiresAt === 'string' ? new Date(g.expiresAt) : null
        const localTime = expiry && Number.isFinite(expiry.getTime())
          ? new Date(expiry.getTime() - expiry.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
          : ''
        setExpiresAt(localTime)
        setAllowDownloads(Boolean(g.allowDownloads ?? g.allow_downloads ?? true))
        setAllowFavorites(Boolean(g.allowFavorites ?? g.allow_favorites ?? true))
        setAllowSelections(Boolean(g.allowSelections ?? g.allow_selections ?? true))
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load settings')
      } finally {
        setLoading(false)
      }
    }
    fetchSettings()
  }, [galleryId])

  const handleSave = async () => {
    if (accessPin && !/^\d{4,8}$/.test(accessPin)) {
      setError('Enter a PIN with 4 to 8 digits.')
      return
    }
    setSaving(true)
    setError(null)
    setSuccess(false)
    try {
      const response = await fetch(`/api/galleries/${galleryId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title,
          description,
          category,
          slug,
          allowDownloads,
          allowFavorites,
          allowSelections,
          ...(accessPin ? { accessPin } : removePin ? { accessPin: '' } : {}),
          expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        }),
      })
      if (!response.ok) {
        const body = await response.json().catch(() => null) as { error?: string } | null
        throw new Error(body?.error || 'Failed to save')
      }
      setSuccess(true)
      if (accessPin || removePin) setHasPin(Boolean(accessPin))
      setRemovePin(false)
      setAccessPin('')
      await onRefresh()
      setTimeout(() => setSuccess(false), 2000)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save settings')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border bg-card text-card-foreground shadow-sm p-6">
        <div className="flex items-center gap-2 text-[var(--color-text-muted)]">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span>Loading...</span>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="p-4 border border-destructive/50 rounded-lg flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-destructive flex-shrink-0 mt-0.5" />
          <p className="text-sm text-destructive">{error}</p>
        </div>
      )}

      {success && (
        <div className="p-4 border bg-muted rounded-lg">
          <p className="text-sm text-foreground font-medium">Saved successfully</p>
        </div>
      )}

      <p className="text-sm text-muted-foreground">Gallery details, PIN, expiry, and client actions save together. Set access changes save immediately.</p>
      {/* GENERAL SECTION */}
      <section aria-labelledby="gallery-general-heading" className="space-y-4 border-b border-border/60 pb-5">
        <h2 id="gallery-general-heading" className="text-base font-semibold">General</h2>
        <div>
          <label htmlFor="gallery-settings-title" className="block text-sm font-medium mb-2">Gallery Name</label>
          <Input id="gallery-settings-title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Gallery title" />
        </div>

        <div>
          <label htmlFor="gallery-settings-description" className="block text-sm font-medium mb-2">Description</label>
          <Textarea id="gallery-settings-description" value={description} onChange={(e) => setDescription(e.target.value)} className="min-h-24" placeholder="Gallery description" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="gallery-settings-category" className="block text-sm font-medium mb-2">Category</label>
            <Input id="gallery-settings-category" type="text" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Wedding, Portrait" />
          </div>

          <div>
            <label htmlFor="gallery-settings-slug" className="block text-sm font-medium mb-2">Share URL slug</label>
            <Input id="gallery-settings-slug" type="text" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} placeholder="gallery-slug" />
            <p className="text-xs text-[var(--color-text-muted)] mt-1">Used in the gallery URL</p>
          </div>
        </div>
      </section>

      <section aria-labelledby="gallery-access-heading" className="space-y-4 border-b border-border/60 pb-5">
        <h2 id="gallery-access-heading" className="text-base font-semibold">Client access</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="block space-y-2 text-sm">Gallery PIN
              <Input type="password" inputMode="numeric" maxLength={8} aria-label="Gallery PIN" value={accessPin} onChange={(event) => {
                setAccessPin(event.target.value)
                setRemovePin(false)
              }} placeholder={hasPin && !removePin ? 'PIN set · leave blank to keep' : 'No PIN'} />
            </label>
            {hasPin && <Button type="button" variant="ghost" size="sm" onClick={() => { setAccessPin(''); setRemovePin(!removePin) }}>
              {removePin ? 'Keep existing PIN' : 'Remove PIN'}
            </Button>}
          </div>
          <label className="space-y-2 text-sm">Expires at <Input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} /></label>
        </div>
        <p className="text-xs text-muted-foreground">A blank PIN keeps the existing PIN. Expiry takes effect when the details form is saved.</p>
      </section>

      {collections.length > 0 && (
        <section aria-labelledby="gallery-set-visibility-heading" className="space-y-3 border-b border-border/60 pb-5">
          <h2 id="gallery-set-visibility-heading" className="text-base font-semibold">Client access by set</h2>
          {collections.map((collection) => (
            <label key={collection.id} className="grid gap-2 rounded-md border p-3 text-sm sm:grid-cols-2 sm:items-center">
              <span className="font-medium">{collection.title}</span>
              <select
                value={collection.clientVisibility || 'all'}
                onChange={async (event) => {
                  const clientVisibility = event.target.value
                  setError(null)
                  try {
                    const response = await fetch(`/api/galleries/${galleryId}/collections`, {
                      method: 'PATCH',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ collectionId: collection.id, clientVisibility }),
                    })
                    if (!response.ok) throw new Error('Unable to update client set visibility')
                    setCollections((current) => current.map((item) => item.id === collection.id ? { ...item, clientVisibility } : item))
                    await onRefresh()
                  } catch (err) {
                    setError(err instanceof Error ? err.message : 'Unable to update client set visibility')
                  }
                }}
                className="ui-select min-h-11"
              >
                <option value="all">All visitors</option>
                <option value="authorized">Authorized clients</option>
                <option value="guest">Guests only</option>
                <option value="none">Hidden from clients</option>
              </select>
            </label>
          ))}
        </section>
      )}

      {/* CLIENT PERMISSIONS SECTION */}
      <section aria-labelledby="gallery-permissions-heading" className="space-y-4">
        <h2 id="gallery-permissions-heading" className="text-base font-semibold">Client actions</h2>
        <div className="space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={allowDownloads}
              onChange={(e) => setAllowDownloads(e.target.checked)}
              className="w-5 h-5 rounded border-[var(--color-border-subtle)] accent-[var(--color-accent)] mt-0.5"
            />
            <div>
              <p className="font-medium">Allow Downloads</p>
              <p className="text-sm text-[var(--color-text-muted)]">
                Clients can download photos from the gallery
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={allowFavorites}
              onChange={(e) => setAllowFavorites(e.target.checked)}
              className="w-5 h-5 rounded border-[var(--color-border-subtle)] accent-[var(--color-accent)] mt-0.5"
            />
            <div>
              <p className="font-medium">Allow Favorites</p>
              <p className="text-sm text-[var(--color-text-muted)]">
                Clients can mark photos as favorites
              </p>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={allowSelections}
              onChange={(e) => setAllowSelections(e.target.checked)}
              className="w-5 h-5 rounded border-[var(--color-border-subtle)] accent-[var(--color-accent)] mt-0.5"
            />
            <div>
              <p className="font-medium">Allow Selections</p>
              <p className="text-sm text-[var(--color-text-muted)]">
                Clients can select multiple photos
              </p>
            </div>
          </label>
        </div>
      </section>

      {/* SAVE BUTTON */}
      <Button onClick={() => void handleSave()} disabled={saving} variant="primary">
        {saving ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Saving...
          </>
        ) : (
          'Save Settings'
        )}
      </Button>
    </div>
  )
}
