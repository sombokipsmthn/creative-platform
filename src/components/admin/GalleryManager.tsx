'use client';

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Activity, CheckCircle2, Clock, Download, ExternalLink, Eye, Heart, ImageIcon, LayoutGrid, List, MessageSquare, Plus, RefreshCw, Sparkles } from 'lucide-react';

import AdminDataTable from '@/components/admin/AdminDataTable';
import { AdminPageHeader } from '@/components/ui/AdminPageHeader';
import { StandardCreationDialog } from '@/components/admin/StandardCreationDialog';
import { SelectCompat } from '@/components/ui/select-compat';
import { Button } from '@/components/ui/button';
import { AdminResourceToolbar, type AdminFilterConfig, type AdminToolbarAction } from '@/components/admin/AdminResourceToolbar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';

interface GalleryItem {
  id: string;
  title: string;
  client_name: string | null;
  category: string | null;
  status: 'draft' | 'published';
  cover_url: string | null;
  photo_count: number;
}

interface ActivityItem {
  id: string;
  gallery_id: string;
  gallery_title: string;
  client_name: string | null;
  activity_type: 'favorite' | 'selection' | 'selection_and_favorite' | 'comment' | 'download' | 'view' | 'update';
  photo_url: string | null;
  created_at: string;
}

interface ClientOption {
  id: string;
  name: string;
  company: string | null;
}

const CATEGORY_OPTIONS = [
  'Ecosystem Storytelling',
  'Brand Films & Media',
  'Commercial Photography',
  'Corporate Portraiture',
  'Event Coverage',
  'Documentary & Fieldwork',
  'Motion Graphics',
];

const galleryGridClass = 'grid grid-cols-1 gap-x-3 gap-y-5 min-[361px]:grid-cols-2 sm:gap-x-5 sm:gap-y-6 lg:grid-cols-3 lg:gap-x-6';
const galleryCoverClass = 'relative block aspect-[4/3] overflow-hidden rounded-lg bg-muted';

function GalleryIndexCover({ src, className, eager = false }: { src: string | null; className?: string; eager?: boolean }) {
  const [failedSource, setFailedSource] = useState<string | null>(null);

  return (
    <span className={cn(galleryCoverClass, className)}>
      {src && failedSource !== src && (
        <Image
          src={src}
          alt=""
          fill
          unoptimized
          loading={eager ? 'eager' : 'lazy'}
          className="object-cover"
          onError={() => setFailedSource(src)}
        />
      )}
    </span>
  );
}

function GalleryPublicationStatus({ status }: { status: GalleryItem['status'] }) {
  return (
    <span className={status === 'published' ? 'font-medium text-foreground' : 'text-muted-foreground'}>
      {status === 'published' ? 'Published' : 'Draft'}
    </span>
  );
}

export default function AdminGalleryManagerPage() {
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<'all' | 'activity'>('all');
  const [creationOpen, setCreationOpen] = useState(false);
  const [galleries, setGalleries] = useState<GalleryItem[]>([]);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Filter states for the gallery grid
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<'all' | 'draft' | 'published'>('all');
  const [filterCategory, setFilterCategory] = useState<string>('all');
  const [galleryView, setGalleryView] = useState<'grid' | 'list'>('grid');
  const [savedViews, setSavedViews] = useState<Array<{ id: string; name: string; search: string; status: 'all' | 'draft' | 'published'; category: string }>>([]);
  const [activeSavedViewId, setActiveSavedViewId] = useState('');

  useEffect(() => {
    const savedView = window.localStorage.getItem('kipsmthn-gallery-view');
    if (savedView === 'grid' || savedView === 'list') setGalleryView(savedView);
    try {
      const storedFilters = window.localStorage.getItem('creative-platform:galleries:saved-filters');
      if (storedFilters) setSavedViews(JSON.parse(storedFilters));
    } catch {
      window.localStorage.removeItem('creative-platform:galleries:saved-filters');
    }

    if (new URLSearchParams(window.location.search).get('new') === 'true') {
      setCreationOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  function changeGalleryView(view: 'grid' | 'list') {
    setGalleryView(view);
    window.localStorage.setItem('kipsmthn-gallery-view', view);
  }

  function saveCurrentFilter() {
    const name = window.prompt('Name this gallery filter');
    if (!name?.trim()) return;
    const view = { id: `gallery-filter-${Date.now()}`, name: name.trim(), search: searchQuery, status: filterStatus, category: filterCategory };
    const next = [...savedViews, view];
    setSavedViews(next);
    setActiveSavedViewId(view.id);
    window.localStorage.setItem('creative-platform:galleries:saved-filters', JSON.stringify(next));
  }

  function applySavedFilter(id: string) {
    setActiveSavedViewId(id);
    const view = savedViews.find((item) => item.id === id);
    setSearchQuery(view?.search ?? '');
    setFilterStatus(view?.status ?? 'all');
    setFilterCategory(view?.category ?? 'all');
  }

  function deleteSavedFilter(id: string) {
    const next = savedViews.filter((item) => item.id !== id);
    setSavedViews(next);
    if (activeSavedViewId === id) setActiveSavedViewId('');
    window.localStorage.setItem('creative-platform:galleries:saved-filters', JSON.stringify(next));
  }

  // Form states for creating new gallery
  const [title, setTitle] = useState('');
  const [clientId, setClientId] = useState('');
  const [category, setCategory] = useState(CATEGORY_OPTIONS[0]);
  const [pin, setPin] = useState('');
  const [allowDownloads, setAllowDownloads] = useState(true);
  const [allowFavorites, setAllowFavorites] = useState(true);
  const [allowSelections, setAllowSelections] = useState(true);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3000);
  };

  /* =========================================================
     FETCH DATA (Memoized for polling)
     ========================================================= */

  const fetchData = useCallback(async (isSilent = false) => {
    try {
      if (!isSilent) setIsLoading(true);
      else setIsRefreshing(true);

      const [galRes, clientRes, activityRes] = await Promise.all([
        fetch('/api/galleries', { cache: 'no-store', credentials: 'same-origin' }),
        fetch('/api/clients', { cache: 'no-store', credentials: 'same-origin' }),
        fetch('/api/galleries/activity', { cache: 'no-store', credentials: 'same-origin' }),
      ]);

      if (galRes.ok) {
        const data = await galRes.json();
        const galleryRows = Array.isArray(data.galleries) ? data.galleries : [];
        setGalleries(galleryRows.map((gallery: Record<string, unknown>) => ({
          ...gallery,
          client_name: (gallery.clientName ?? gallery.client_name ?? null) as string | null,
          cover_url: (gallery.coverUrl ?? gallery.cover_url ?? null) as string | null,
          photo_count: Number(gallery.photoCount ?? gallery.photo_count ?? 0),
        })) as GalleryItem[]);
      } else {
        console.error('Failed to fetch galleries:', galRes.status, galRes.statusText);
        const errorData = await galRes.json().catch(() => ({}));
        console.error('Gallery error response:', errorData);
      }
      if (clientRes.ok) {
        const clientData = await clientRes.json();
        const clientList = Array.isArray(clientData)
          ? clientData
          : clientData.clients || [];
        setClients(clientList);
      }
      if (activityRes.ok) {
        const activityData = await activityRes.json();
        // Check if there's new activity to show a silent notification or just update
        const newActivities = activityData.activity || [];
        if (isSilent && newActivities.length > activities.length && activeTab !== 'activity') {
          // Could show a subtle "New Activity" indicator here
        }
        setActivities(newActivities);
      }
    } catch (err) {
      if (!isSilent) {
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to load data.'
        );
      }
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [activities.length, activeTab]);

  /* =========================================================
     INITIAL LOAD & POLLING
     ========================================================= */

  useEffect(() => {
    const initialLoad = window.setTimeout(() => {
      void fetchData();
    }, 0);

    // Poll for new activity every 30 seconds
    const pollInterval = setInterval(() => {
      fetchData(true);
    }, 30000);

    return () => {
      window.clearTimeout(initialLoad);
      clearInterval(pollInterval);
    };
  }, [fetchData]);

  /* =========================================================
     CREATE GALLERY
     ========================================================= */

  const handleCreateGallery = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      alert('Please fill in the Gallery Title.');
      return;
    }

    try {
      setIsCreating(true);
      setErrorMessage(null);

      const res = await fetch('/api/galleries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          clientId: clientId || null,
          category,
          accessPin: pin.trim() || null,
          allowDownloads,
          allowFavorites,
          allowSelections,
        }),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Failed to create gallery.');
      }

      const data = await res.json();
      const createdGal = data.gallery;

      showToast(`✓ Gallery "${createdGal.title}" created.`);

      // Navigate directly into the new Gallery Edit Manager!
      router.push(`/admin/galleries/${createdGal.id}`);
    } catch (err) {
      console.error('handleCreateGallery error:', err);
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to create gallery.'
      );
      setIsCreating(false);
    }
  };

  // Filtered galleries based on search and filters
  const filteredGalleries = galleries.filter((gal) => {
    // Search in title and client name
    const matchesSearch =
      gal.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      gal.client_name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      false;

    // Status filter
    const matchesStatus =
      filterStatus === 'all' || gal.status === filterStatus;

    // Category filter
    const matchesCategory =
      filterCategory === 'all' || gal.category === filterCategory;

    return matchesSearch && matchesStatus && matchesCategory;
  });

  return (
    <div className="ui-page admin-data-page transition-colors duration-300">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-card dark:bg-card text-foreground dark:text-foreground px-5 py-3 rounded-xl shadow-2xl text-[11px] font-sans flex items-center gap-3 animate-fade-in border border-border">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="font-medium">{toastMessage}</span>
        </div>
      )}

      <div className="admin-data-page__content">
        <AdminPageHeader
          title="Galleries"
          compact
          breadcrumb={{ label: 'Back to Studio', href: '/admin' }}
          primaryAction={(
            <Button id="new-gallery" type="button" onClick={() => setCreationOpen(true)}>
              <Plus aria-hidden="true" className="size-4" />
              New gallery
            </Button>
          )}
          tabs={[
            { label: 'All Galleries', active: activeTab === 'all', onClick: () => setActiveTab('all') },
            { label: 'Activity', active: activeTab === 'activity', onClick: () => setActiveTab('activity') },
          ]}
        />

        {errorMessage && (
          <div className="ui-alert ui-alert-error">
            <div className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-destructive animate-pulse" />
              <span>{errorMessage}</span>
            </div>
            <button onClick={() => setErrorMessage(null)} className="ml-auto hover:rotate-90 transition-transform">✕</button>
          </div>
        )}

        {/* TAB 1: ALL GALLERIES GRID */}
        {activeTab === 'all' && (
          <>
            <div className="space-y-4 sm:space-y-6">
              <AdminResourceToolbar
                search={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search galleries"
                filters={[
                  {
                    id: 'status',
                    label: 'Status',
                    value: filterStatus,
                    allLabel: 'All statuses',
                    options: [
                      { label: 'Draft', value: 'draft' },
                      { label: 'Published', value: 'published' },
                    ],
                  },
                  {
                    id: 'category',
                    label: 'Category',
                    value: filterCategory,
                    allLabel: 'All categories',
                    options: [
                      ...CATEGORY_OPTIONS.map((cat) => ({
                        label: cat,
                        value: cat,
                      })),
                    ],
                  },
                ] as AdminFilterConfig[]}
                onFilterChange={(id, value) => {
                  if (id === 'status') setFilterStatus(value === 'published' || value === 'draft' ? value : 'all');
                  if (id === 'category') setFilterCategory(value ?? 'all');
                }}
                onClearAll={() => {
                  setSearchQuery('');
                  setFilterStatus('all');
                  setFilterCategory('all');
                }}
                secondaryActions={[
                  {
                    label: 'Refresh galleries',
                    onClick: () => fetchData(true),
                    variant: 'outline',
                    size: 'sm',
                    icon: <RefreshCw className={isRefreshing ? 'h-3.5 w-3.5 animate-spin' : 'h-3.5 w-3.5'} />,
                    disabled: isRefreshing,
                  } as AdminToolbarAction,
                  {
                    label: galleryView === 'grid' ? 'Switch to list view' : 'Switch to grid view',
                    onClick: () => changeGalleryView(galleryView === 'grid' ? 'list' : 'grid'),
                    variant: 'outline',
                    size: 'icon',
                    icon: galleryView === 'grid'
                      ? <List className="h-4 w-4" />
                      : <LayoutGrid className="h-4 w-4" />,
                  } as AdminToolbarAction,
                ]}
                resultCount={galleries.length}
                filteredCount={filteredGalleries.length}
                resultLabel="Galleries"
                loading={isLoading}
                showFilterToggle={false}
                trailingActions={(
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button type="button" variant="outline" size="sm">Saved filters</Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={saveCurrentFilter}>Save current filters</DropdownMenuItem>
                      {savedViews.length > 0 && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => applySavedFilter('')}>Clear saved filter</DropdownMenuItem>
                          {savedViews.map((view) => (
                            <DropdownMenuItem key={view.id} onSelect={() => applySavedFilter(view.id)}>
                              {view.name}{activeSavedViewId === view.id ? ' (active)' : ''}
                            </DropdownMenuItem>
                          ))}
                        </>
                      )}
                      {activeSavedViewId && (
                        <>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem variant="destructive" onSelect={() => deleteSavedFilter(activeSavedViewId)}>
                            Delete active saved filter
                          </DropdownMenuItem>
                        </>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              />

              {isLoading ? (
                <div className={galleryGridClass} role="status" aria-label="Loading galleries">
                  {Array.from({ length: 6 }, (_, index) => (
                    <div key={index} className="space-y-2 motion-safe:animate-pulse" aria-hidden="true">
                      <div className={galleryCoverClass} />
                      <div className="h-4 w-2/3 rounded bg-muted" />
                      <div className="h-3 w-1/3 rounded bg-muted" />
                    </div>
                  ))}
                </div>
              ) : filteredGalleries.length === 0 ? (
                <div className="space-y-1 rounded-lg border border-dashed p-6">
                  <h2 className="text-base font-semibold">{galleries.length ? 'No matching galleries' : 'No galleries yet'}</h2>
                  <p className="text-sm text-muted-foreground">
                    {galleries.length ? 'Try a different search or filter.' : 'Create a gallery to start organizing your work.'}
                  </p>
                </div>
              ) : galleryView === 'list' ? (
                <AdminDataTable
                  rows={filteredGalleries}
                  getRowLabel={(gallery) => gallery.title}
                  columns={[
                    {
                      id: 'gallery',
                      header: 'Gallery',
                      cell: (gallery) => (
                        <Link href={`/admin/galleries/${gallery.id}`} className="flex items-center gap-3 rounded-sm font-medium hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring">
                          <GalleryIndexCover src={gallery.cover_url} className="w-14 shrink-0 rounded-md" />
                          <span className="min-w-0 wrap-anywhere">{gallery.title}</span>
                        </Link>
                      ),
                      accessor: (gallery) => gallery.title,
                      sortable: true,
                    },
                    { id: 'media', header: 'Media', accessor: (gallery) => gallery.photo_count, align: 'right' },
                    { id: 'status', header: 'Status', cell: (gallery) => <GalleryPublicationStatus status={gallery.status} />, accessor: (gallery) => gallery.status },
                  ]}
                />
              ) : (
                <ul className={galleryGridClass} aria-label="Gallery covers">
                  {filteredGalleries.map((gallery, index) => (
                    <li key={gallery.id} className="min-w-0">
                      <Link
                        href={`/admin/galleries/${gallery.id}`}
                        className="group block min-w-0 space-y-2 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"
                      >
                        <GalleryIndexCover src={gallery.cover_url} eager={index < 3} />
                        <div>
                          <h2 className="wrap-anywhere text-sm font-semibold leading-snug group-hover:underline sm:text-base">{gallery.title}</h2>
                          <p className="mt-1 flex flex-wrap items-baseline gap-x-1.5 text-xs text-muted-foreground">
                            <span className="tabular-nums">{gallery.photo_count} media</span>
                            <span aria-hidden="true">·</span>
                            <GalleryPublicationStatus status={gallery.status} />
                          </p>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </>
        )}

        {/* TAB 2: CLIENT ACTIVITY TIMELINE */}
        {activeTab === 'activity' && (
          <div className="max-w-4xl mx-auto space-y-12">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h2 className="ui-section-title text-2xl flex items-center gap-3">
                  <Activity className="w-6 h-6 text-primary" />
                  Live Client Interaction
                </h2>
                <Button onClick={() => fetchData(true)} disabled={isRefreshing} variant="ghost" size="sm"><RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />Refresh</Button>
              </div>
              <p className="ui-body font-sans">
                Recent engagement events from all published portals. (Auto-polls every 30s)
              </p>
            </div>

            {isLoading ? (
               <div className="space-y-4">
                  {[1,2,3,4,5].map(i => (
                    <div key={i} className="h-24 ui-card animate-pulse" />
                  ))}
               </div>
            ) : activities.length === 0 ? (
              <div className="ui-empty-state border border-dashed border-border rounded-3xl p-20 font-sans text-xs text-muted-foreground">
                No client activity recorded yet.
              </div>
            ) : (
              <div className="space-y-4">
                {activities.map((act, idx) => {
                  const typeStyles = {
                    favorite: { icon: Heart, color: 'text-[var(--color-danger)]', bg: 'bg-[var(--color-danger)]/10', label: 'Favorited a photo' },
                    selection: { icon: CheckCircle2, color: 'text-primary', bg: 'bg-primary/10', label: 'Selected for proofing' },
                    selection_and_favorite: { icon: Sparkles, color: 'text-primary', bg: 'bg-primary/10', label: 'Selected & Favorited' },
                    comment: { icon: MessageSquare, color: 'text-[var(--color-info)]', bg: 'bg-[var(--color-info)]/10', label: 'Left a comment' },
                    download: { icon: Download, color: 'text-[var(--color-success)]', bg: 'bg-[var(--color-success)]/10', label: 'Downloaded a photo' },
                    view: { icon: Eye, color: 'text-muted-foreground', bg: 'bg-muted', label: 'Viewed the gallery' },
                    update: { icon: RefreshCw, color: 'text-[var(--color-warning)]', bg: 'bg-[var(--color-warning)]/10', label: 'Updated access' },
                  };

                  const config = typeStyles[act.activity_type] || typeStyles.update;
                  const Icon = config.icon;

                  return (
                    <div
                      key={act.id + idx}
                      className="ui-card p-5 flex items-center gap-6 hover:border-primary/40 transition-all shadow-sm ui-fade-in"
                    >
                      <div className={`w-12 h-12 rounded-2xl ${config.bg} flex items-center justify-center shrink-0`}>
                        <Icon className={`w-6 h-6 ${config.color}`} />
                      </div>

                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center gap-2 ui-meta">
                          <Clock className="w-3 h-3" />
                          <span>{new Date(act.created_at).toLocaleString()}</span>
                          <span className="w-1 h-1 rounded-full bg-border" />
                          <span className="text-primary font-bold">{act.gallery_title}</span>
                        </div>

                        <h4 className="ui-card-title text-sm truncate">
                          <span className="text-primary">{act.client_name || 'A Client'}</span>
                          {' '}{config.label}
                        </h4>
                      </div>

                      {act.photo_url && (
                        <div className="w-16 h-16 rounded-xl overflow-hidden  shrink-0 border border-border shadow-sm">
                          <Image
                            src={act.photo_url}
                            alt="Activity Photo"
                            width={64}
                            height={64}
                            className="object-cover w-full h-full"
                            unoptimized
                          />
                        </div>
                      )}

                      <Button asChild variant="ghost" size="icon-sm" className="shrink-0"><Link href={`/admin/galleries/${act.gallery_id}`} aria-label="Open gallery"><ExternalLink className="w-4 h-4" /></Link></Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <StandardCreationDialog
            open={creationOpen}
            onOpenChange={(open) => {
              setCreationOpen(open);
              if (!open) requestAnimationFrame(() => document.getElementById('new-gallery')?.focus());
            }}
            title="Create a new gallery"
            description="Create a private draft gallery, then continue in the gallery manager to upload and configure delivery."
            className="max-w-3xl"
          >
              <div className="space-y-3 text-center">
                <div className="ui-icon-box ui-icon-box-lg mx-auto">
                  <Plus className="w-6 h-6" />
                </div>
                <h2 className="ui-page-title text-3xl">
                  New Client Gallery
                </h2>
                <p className="ui-body font-sans max-w-sm mx-auto">
                  Set up a private proofing studio for your client.
                </p>
              </div>

              <form onSubmit={handleCreateGallery} className="space-y-8">
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label htmlFor="gallery-title" className="ui-label ui-meta uppercase tracking-widest pl-1">
                      Gallery Title
                    </label>
                    <input
                      id="gallery-title"
                      type="text"
                      required
                      placeholder="e.g. Safaricom Spark Accelerator 2026"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="ui-input h-14 rounded-2xl"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <label className="ui-label ui-meta uppercase tracking-widest pl-1">
                        Client
                      </label>
                      <SelectCompat
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        className="ui-select h-14 rounded-2xl w-full"
                      >
                        <option value="">No Assigned Client</option>
                        {clients.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </SelectCompat>
                    </div>

                    <div className="space-y-2">
                      <label className="ui-label ui-meta uppercase tracking-widest pl-1">
                        Category
                      </label>
                      <SelectCompat
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="ui-select h-14 rounded-2xl w-full"
                      >
                        {CATEGORY_OPTIONS.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </SelectCompat>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="ui-label ui-meta uppercase tracking-widest pl-1">
                      Access PIN (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 4821"
                      maxLength={6}
                      value={pin}
                      onChange={(e) => setPin(e.target.value)}
                      className="ui-input h-14 rounded-2xl"
                    />
                  </div>
                </div>

                <div className="p-6 bg-muted/60 rounded-3xl space-y-4">
                  <div className="flex items-center justify-between group cursor-pointer" onClick={() => setAllowDownloads(!allowDownloads)}>
                    <div className="space-y-0.5">
                      <p className="ui-card-title">Downloads</p>
                      <p className="ui-caption font-sans">Allow full-resolution & ZIP delivery</p>
                    </div>
                    <div className={`w-10 h-6 rounded-full transition-all relative ${allowDownloads ? 'bg-primary' : 'bg-muted'}`}>
                      <div className={`absolute top-1 w-4 h-4 rounded-full bg-background transition-all ${allowDownloads ? 'left-5' : 'left-1'}`} />
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between group cursor-pointer" onClick={() => setAllowFavorites(!allowFavorites)}>
                    <div className="space-y-0.5">
                      <p className="ui-card-title">Favorites</p>
                      <p className="ui-caption font-sans">Allow hearting / liking photos</p>
                    </div>
                    <div className={`w-10 h-6 rounded-full transition-all relative ${allowFavorites ? 'bg-primary' : 'bg-muted'}`}>
                      <div className={`absolute top-1 w-4 h-4 rounded-full bg-background transition-all ${allowFavorites ? 'left-5' : 'left-1'}`} />
                    </div>
                  </div>

                  <div className="flex items-center justify-between group cursor-pointer" onClick={() => setAllowSelections(!allowSelections)}>
                    <div className="space-y-0.5">
                      <p className="ui-card-title">Proofing</p>
                      <p className="ui-caption font-sans">Enable client selection for delivery</p>
                    </div>
                    <div className={`w-10 h-6 rounded-full transition-all relative ${allowSelections ? 'bg-primary' : 'bg-muted'}`}>
                      <div className={`absolute top-1 w-4 h-4 rounded-full bg-background transition-all ${allowSelections ? 'left-5' : 'left-1'}`} />
                    </div>
                  </div>
                </div>

                <Button type="submit" disabled={isCreating} variant="primary" size="lg" className="w-full h-16 rounded-2xl shadow-xl shadow-primary/10">
                  {isCreating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Configuring Studio...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Create & Launch Gallery Manager</span>
                    </>
                  )}
                </Button>
              </form>
        </StandardCreationDialog>
      </div>
    </div>
  );
}
