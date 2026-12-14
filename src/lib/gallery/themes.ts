export type GalleryThemeId =
  | 'minimal'
  | 'editorial'
  | 'cinematic'
  | 'mosaic'
  | 'story'
  | 'monograph'
  | 'contact'
  | 'diptych'
  | 'screening';

export function isComposedGalleryTheme(id: GalleryThemeId) {
  return id === 'monograph' || id === 'contact' || id === 'diptych' || id === 'screening';
}

export type GalleryThemeCategory =
  | 'modern'
  | 'editorial'
  | 'cinematic'
  | 'playful'
  | 'narrative';

export type GalleryFontFamily = 'sans' | 'serif' | 'modern' | 'editorial' | 'system-rounded';
export type GalleryCoverStyle = 'image' | 'split' | 'centered' | 'minimal' | 'immersive' | 'none' | 'offset';
export type GalleryCoverComposition =
  | 'full_image'
  | 'framed'
  | 'split'
  | 'offset'
  | 'centered'
  | 'minimal'
  | 'label'
  | 'editorial';
export type GalleryImageLayout = 'small_columns' | 'small_rows' | 'large_rows' | 'monograph' | 'contact' | 'diptych' | 'screening';
export type GalleryImageOrientation = 'portrait' | 'landscape' | 'balanced';
export type GalleryImageSizing = 'small' | 'medium' | 'large';
export type GalleryGalleryWidth = 'focused' | 'wide' | 'full';
export type GalleryGridStyle = 'masonry' | 'vertical' | 'horizontal' | 'uniform';
export type GalleryThumbnailSize = 'small' | 'regular' | 'large';
export type GalleryGridSpacing = 'tight' | 'regular' | 'wide';
export type GalleryNavigationStyle = 'icons-only' | 'icons-and-text';

export interface GalleryThemePreset {
  themeLayout?: GalleryThemeId;
  coverImageId?: string | null;
  companionCoverImageId?: string | null;
  layout: 'single' | 'magazine' | 'fullscreen' | 'masonry' | 'vertical';
  aspectRatio: 'auto' | '1:1' | '16:9' | '4:3' | '3:2';
  masonryColumns: number;
  showTitle: boolean;
  showDescription: boolean;
  showCollections: boolean;
  showLogo: boolean;
  accentColor: string;
  backgroundColor: string;
  textColor: string;
  borderRadius: number;
  fontFamily: GalleryFontFamily;
  coverStyle: GalleryCoverStyle;
  coverComposition: GalleryCoverComposition;
  coverFocalX: number;
  coverFocalY: number;
  coverOverlayOpacity: number;
  gridStyle: GalleryGridStyle;
  thumbnailSize: GalleryThumbnailSize;
  gridSpacing: GalleryGridSpacing;
  navigationStyle: GalleryNavigationStyle;
  imageLayout: GalleryImageLayout;
  imageOrientation: GalleryImageOrientation;
  imageSizing: GalleryImageSizing;
  galleryWidth: GalleryGalleryWidth;
  // Branding fields (from creator_branding table)
  studioName?: string | null;
  logoUrl?: string | null;
  logoLightUrl?: string | null;
  logoDarkUrl?: string | null;
  logoTransparentUrl?: string | null;
  logoSvgUrl?: string | null;
  logoSize?: string | null;
  brandColor?: string | null;
  coverBrandingVisible?: boolean;
  navBrandingVisible?: boolean;
}

export interface GalleryThemeDefinition {
  id: GalleryThemeId;
  label: string;
  description: string;
  category: GalleryThemeCategory;
  icon: string;
  preset: GalleryThemePreset;
  customizable: {
    colors: boolean;
    cover: boolean;
    grid: boolean;
    typography: boolean;
  };
}

export const GALLERY_THEMES: GalleryThemeDefinition[] = [
  {
    id: 'minimal',
    label: 'Minimal',
    description: 'Quiet, spacious presentation that keeps the photography first.',
    category: 'modern',
    icon: 'minimal',
    preset: {
      layout: 'single',
      aspectRatio: 'auto',
      masonryColumns: 3,
      showTitle: true,
      showDescription: true,
      showCollections: true,
      showLogo: true,
      accentColor: '#111111',
      backgroundColor: '#FFFFFF',
      textColor: '#111111',
      borderRadius: 0,
      fontFamily: 'sans',
      coverStyle: 'minimal',
      coverComposition: 'minimal',
      coverFocalX: 50,
      coverFocalY: 50,
      coverOverlayOpacity: 15,
      gridStyle: 'vertical',
      thumbnailSize: 'large',
      gridSpacing: 'wide',
      navigationStyle: 'icons-and-text',
      imageLayout: 'small_columns',
      imageOrientation: 'balanced',
      imageSizing: 'medium',
      galleryWidth: 'focused',
    },
    customizable: { colors: true, cover: true, grid: true, typography: true },
  },
  {
    id: 'editorial',
    label: 'Editorial',
    description: 'Magazine-inspired typography and image rhythm for story-led work.',
    category: 'editorial',
    icon: 'editorial',
    preset: {
      layout: 'magazine',
      aspectRatio: 'auto',
      masonryColumns: 3,
      showTitle: true,
      showDescription: true,
      showCollections: true,
      showLogo: true,
      accentColor: '#181818',
      backgroundColor: '#F7F5F1',
      textColor: '#181818',
      borderRadius: 0,
      fontFamily: 'serif',
      coverStyle: 'split',
      coverFocalX: 50,
      coverFocalY: 50,
      coverOverlayOpacity: 10,
      gridStyle: 'horizontal',
      thumbnailSize: 'regular',
      gridSpacing: 'regular',
      navigationStyle: 'icons-and-text',
      coverComposition: "minimal",
      imageLayout: "small_columns",
      imageOrientation: "portrait",
      imageSizing: "small",
      galleryWidth: "focused"
    },
    customizable: { colors: true, cover: true, grid: true, typography: true },
  },
  {
    id: 'cinematic',
    label: 'Cinematic',
    description: 'Immersive, full-bleed presentation with restrained interface chrome.',
    category: 'cinematic',
    icon: 'cinematic',
    preset: {
      layout: 'fullscreen',
      aspectRatio: '16:9',
      masonryColumns: 1,
      showTitle: true,
      showDescription: false,
      showCollections: false,
      showLogo: true,
      accentColor: '#FFFFFF',
      backgroundColor: '#080808',
      textColor: '#FFFFFF',
      borderRadius: 0,
      fontFamily: 'modern',
      coverStyle: 'immersive',
      coverFocalX: 50,
      coverFocalY: 50,
      coverOverlayOpacity: 40,
      gridStyle: 'uniform',
      thumbnailSize: 'large',
      gridSpacing: 'tight',
      navigationStyle: 'icons-only',
      coverComposition: "minimal",
      imageLayout: "small_columns",
      imageOrientation: "portrait",
      imageSizing: "small",
      galleryWidth: "focused"
    },
    customizable: { colors: true, cover: true, grid: false, typography: true },
  },
  {
    id: 'mosaic',
    label: 'Mosaic',
    description: 'Flexible image grid designed for fast browsing across larger galleries.',
    category: 'playful',
    icon: 'mosaic',
    preset: {
      layout: 'masonry',
      aspectRatio: 'auto',
      masonryColumns: 4,
      showTitle: true,
      showDescription: true,
      showCollections: true,
      showLogo: true,
      accentColor: '#111827',
      backgroundColor: '#FFFFFF',
      textColor: '#171717',
      borderRadius: 6,
      fontFamily: 'sans',
      coverStyle: 'image',
      coverFocalX: 50,
      coverFocalY: 50,
      coverOverlayOpacity: 25,
      gridStyle: 'masonry',
      thumbnailSize: 'regular',
      gridSpacing: 'regular',
      navigationStyle: 'icons-and-text',
      coverComposition: "minimal",
      imageLayout: "small_columns",
      imageOrientation: "portrait",
      imageSizing: "small",
      galleryWidth: "focused"
    },
    customizable: { colors: true, cover: true, grid: true, typography: true },
  },
  {
    id: 'monograph',
    label: 'Monograph',
    description: 'A book-like title page, mounted cover print, and tall sequence of large photographs.',
    category: 'editorial',
    icon: 'book-open',
    preset: {
      layout: 'vertical', aspectRatio: 'auto', masonryColumns: 1, showTitle: true, showDescription: true,
      showCollections: true, showLogo: true, accentColor: '#8b5e3c', backgroundColor: '#ffffff', textColor: '#241f1a',
      borderRadius: 0, fontFamily: 'editorial', coverStyle: 'centered', coverComposition: 'framed', coverFocalX: 50,
      coverFocalY: 50, coverOverlayOpacity: 0, gridStyle: 'vertical', thumbnailSize: 'large', gridSpacing: 'wide',
      navigationStyle: 'icons-and-text', imageLayout: 'monograph', imageOrientation: 'portrait', imageSizing: 'large', galleryWidth: 'focused',
    },
    customizable: { colors: true, cover: true, grid: true, typography: true },
  },
  {
    id: 'contact',
    label: 'Contact Sheet',
    description: 'A compact masthead, set rail, and dense proofing grid with filenames.',
    category: 'modern',
    icon: 'grid',
    preset: {
      layout: 'magazine', aspectRatio: '3:2', masonryColumns: 4, showTitle: true, showDescription: true,
      showCollections: true, showLogo: true, accentColor: '#176661', backgroundColor: '#f4f4f1', textColor: '#202724',
      borderRadius: 0, fontFamily: 'sans', coverStyle: 'minimal', coverComposition: 'minimal', coverFocalX: 50,
      coverFocalY: 50, coverOverlayOpacity: 0, gridStyle: 'uniform', thumbnailSize: 'small', gridSpacing: 'tight',
      navigationStyle: 'icons-and-text', imageLayout: 'contact', imageOrientation: 'balanced', imageSizing: 'small', galleryWidth: 'full',
    },
    customizable: { colors: true, cover: true, grid: true, typography: true },
  },
  {
    id: 'diptych',
    label: 'Diptych',
    description: 'Oversized display typography, an asymmetric image spread, and paired media.',
    category: 'editorial',
    icon: 'columns',
    preset: {
      layout: 'magazine', aspectRatio: 'auto', masonryColumns: 2, showTitle: true, showDescription: true,
      showCollections: true, showLogo: true, accentColor: '#965133', backgroundColor: '#ebdfcd', textColor: '#30211b',
      borderRadius: 0, fontFamily: 'modern', coverStyle: 'offset', coverComposition: 'offset', coverFocalX: 50,
      coverFocalY: 50, coverOverlayOpacity: 0, gridStyle: 'horizontal', thumbnailSize: 'regular', gridSpacing: 'wide',
      navigationStyle: 'icons-and-text', imageLayout: 'diptych', imageOrientation: 'balanced', imageSizing: 'large', galleryWidth: 'full',
    },
    customizable: { colors: true, cover: true, grid: true, typography: true },
  },
  {
    id: 'screening',
    label: 'Screening Room',
    description: 'A dark, film-led opening with user-initiated playback and image-backed set navigation.',
    category: 'cinematic',
    icon: 'film',
    preset: {
      layout: 'fullscreen', aspectRatio: '16:9', masonryColumns: 3, showTitle: true, showDescription: true,
      showCollections: true, showLogo: true, accentColor: '#efa968', backgroundColor: '#121212', textColor: '#f7f2eb',
      borderRadius: 0, fontFamily: 'modern', coverStyle: 'immersive', coverComposition: 'editorial', coverFocalX: 50,
      coverFocalY: 50, coverOverlayOpacity: 30, gridStyle: 'uniform', thumbnailSize: 'regular', gridSpacing: 'regular',
      navigationStyle: 'icons-and-text', imageLayout: 'screening', imageOrientation: 'landscape', imageSizing: 'large', galleryWidth: 'full',
    },
    customizable: { colors: true, cover: true, grid: true, typography: true },
  },
  {
    id: 'story',
    label: 'Story',
    description: 'Tall, sequential presentation for documentary and narrative galleries.',
    category: 'narrative',
    icon: 'story',
    preset: {
      layout: 'vertical',
      aspectRatio: 'auto',
      masonryColumns: 1,
      showTitle: true,
      showDescription: true,
      showCollections: true,
      showLogo: true,
      accentColor: '#111111',
      backgroundColor: '#FAFAFA',
      textColor: '#171717',
      borderRadius: 4,
      fontFamily: 'editorial',
      coverStyle: 'centered',
      coverFocalX: 50,
      coverFocalY: 50,
      coverOverlayOpacity: 20,
      gridStyle: 'vertical',
      thumbnailSize: 'large',
      gridSpacing: 'wide',
      navigationStyle: 'icons-and-text',
      coverComposition: "minimal",
      imageLayout: "small_columns",
      imageOrientation: "portrait",
      imageSizing: "small",
      galleryWidth: "focused"
    },
    customizable: { colors: true, cover: true, grid: true, typography: true },
  },
];

export function getGalleryTheme(id?: string | null): GalleryThemeDefinition {
  if (!id) return GALLERY_THEMES[0];
  return GALLERY_THEMES.find((theme) => theme.id === id) || GALLERY_THEMES[0];
}

export function getAllThemeIds(): GalleryThemeId[] {
  return GALLERY_THEMES.map((theme) => theme.id);
}

export function isValidThemeId(id: string | null | undefined): id is GalleryThemeId {
  return Boolean(id && GALLERY_THEMES.some((theme) => theme.id === id));
}


/** Curated font choices used by the visual gallery designer. */
export const GALLERY_FONT_OPTIONS = [
  { value: 'sans', label: 'Modern Sans', detail: 'Clean, neutral and versatile' },
  { value: 'serif', label: 'Editorial Serif', detail: 'Elegant, classic and expressive' },
  { value: 'modern', label: 'Geometric Sans', detail: 'Contemporary with a little character' },
  { value: 'editorial', label: 'Literary Serif', detail: 'Warm, thoughtful and narrative' },
  { value: 'system-rounded', label: 'Soft Rounded', detail: 'Friendly and understated' },
] as const;

export function getGalleryFontStack(family?: string): string {
  switch (family) {
    case 'serif': return 'Georgia, "Times New Roman", serif';
    case 'editorial': return '"Palatino Linotype", "Book Antiqua", Palatino, serif';
    case 'modern': return '"Trebuchet MS", Arial, sans-serif';
    case 'system-rounded': return 'ui-rounded, "Arial Rounded MT Bold", Arial, sans-serif';
    default: return 'Arial, Helvetica, sans-serif';
  }
}
