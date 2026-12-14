import { beforeEach, describe, expect, it, vi } from 'vitest'

const { db, getCreator } = vi.hoisted(() => ({
  db: { execute: vi.fn(), select: vi.fn() },
  getCreator: vi.fn(),
}))
vi.mock('@/db', () => ({ db }))
vi.mock('@/lib/auth/get-current-user', () => ({ getCurrentUserFromRequest: getCreator }))
vi.mock('@/db/schema', () => ({ creatorBranding: { userId: 'user_id' } }))
vi.mock('@/lib/entitlements', () => ({ canUseCustomBranding: vi.fn().mockResolvedValue(false) }))
vi.mock('drizzle-orm', () => ({ eq: vi.fn(), sql: Object.assign((strings: TemplateStringsArray, ...values: unknown[]) => ({ strings, values }), { raw: (value: string) => value, join: (items: unknown[]) => items }) }))

import { PATCH } from './route'

const creator = { id: 'creator-1' }
const currentTheme = {
  id: 'theme-1', gallery_id: 'gallery-1', name: 'Monograph', type: 'monograph', layout: 'vertical',
  accent_color: '#222', background_color: '#fff', text_color: '#222', border_radius: 0,
  show_title: true, show_description: true, show_collections: true, show_logo: true,
  masonry_columns: 1, aspect_ratio: 'auto', font_family: 'editorial', cover_style: 'centered',
  cover_composition: 'framed', cover_focal_x: 50, cover_focal_y: 50, cover_overlay_opacity: 0,
  grid_style: 'vertical', thumbnail_size: 'large', grid_spacing: 'wide', navigation_style: 'icons-and-text',
  image_layout: 'monograph', image_orientation: 'portrait', image_sizing: 'large', gallery_width: 'focused',
  cover_image_id: null, companion_cover_image_id: null,
}

function request(body: Record<string, unknown>) {
  return new Request('https://creative.test/api/galleries/gallery-1/theme', { method: 'PATCH', body: JSON.stringify(body) })
}

describe('gallery theme identity and companion cover', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getCreator.mockResolvedValue(creator)
    db.execute
      .mockResolvedValueOnce({ rows: [{ id: 'gallery-1', title: 'Gallery', slug: 'gallery' }] })
      .mockResolvedValueOnce({ rows: [currentTheme] })
      .mockResolvedValueOnce({ rows: [{ id: '11111111-1111-4111-8111-111111111111' }, { id: '22222222-2222-4222-8222-222222222222' }] })
      .mockResolvedValueOnce({ rows: [{ ...currentTheme, companion_cover_image_id: '22222222-2222-4222-8222-222222222222' }] })
    const query = { from: vi.fn(() => query), where: vi.fn(() => query), limit: vi.fn().mockResolvedValue([{ userId: creator.id }]) }
    db.select.mockReturnValue(query)
    db.execute.mockImplementation(async (query: { strings?: TemplateStringsArray }) => {
      const text = query.strings?.join(' ') ?? ''
      if (text.includes('SELECT id FROM gallery_photos')) return { rows: [{ id: '11111111-1111-4111-8111-111111111111' }, { id: '22222222-2222-4222-8222-222222222222' }] }
      if (text.includes('UPDATE gallery_themes')) return { rows: [{ ...currentTheme, type: 'diptych', companion_cover_image_id: '22222222-2222-4222-8222-222222222222' }] }
      return { rows: [] }
    })
  })

  it('keeps stable theme identity and persists both eligible Diptych stills', async () => {
    const response = await PATCH(request({ type: 'diptych', coverImageId: '11111111-1111-4111-8111-111111111111', companionCoverImageId: '22222222-2222-4222-8222-222222222222' }), { params: Promise.resolve({ id: 'gallery-1' }) })
    expect(response.status).toBe(200)
    const update = db.execute.mock.calls.at(-1)?.[0]
    expect(JSON.stringify(update)).toContain('diptych')
    expect(JSON.stringify(update)).toContain('22222222-2222-4222-8222-222222222222')
  })
})
