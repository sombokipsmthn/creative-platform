"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowSquareOut as ExternalLink,
  CheckCircle,
  Eye,
  Copy,
  CaretDown,
  CaretUp,
  Images,
  CircleNotch as Loader2,
  FloppyDisk as Save,
  Link as LinkIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminPageHeader } from "@/components/ui/AdminPageHeader";
import { PortfolioRenderer, type PortfolioData } from "@/components/portfolio-renderer";
import StatusBadge from "@/components/admin/StatusBadge";
import { shareUrl } from "@/lib/share-url";

type PortfolioProject = PortfolioData["projects"][number] & { visibility: string };
type GallerySelection = {
  id: string;
  title: string;
  category: string | null;
  mediaCount: number;
  status: string;
};
type ApiData = Omit<PortfolioData, "projects"> & {
  projects: PortfolioProject[];
  gallerySelections: GallerySelection[];
  galleryPreviewProjects: PortfolioData["projects"];
  hasPublishedContent: boolean;
  usage: {
    published: number;
    publishedGalleryLimit: number | null;
    isPremium: boolean;
    authorizedDevelopmentAccess: boolean;
    commercialAccess: boolean;
    premiumFeaturesAvailable: boolean;
    features: Record<string, boolean>;
  };
};

export default function PortfolioAdminPage() {
  const [data, setData] = useState<ApiData | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [headline, setHeadline] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [layout, setLayout] = useState("editorial");
  const [published, setPublished] = useState(false);
  const [message, setMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState<'all' | 'included' | 'excluded'>('all');
  const [draggingProjectId, setDraggingProjectId] = useState<string | null>(null);
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);

  async function loadPortfolio() {
    setLoadError("");
    try {
      const response = await fetch("/api/portfolio", { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load portfolio settings. Please try again.");
      const value = (await response.json()) as ApiData;
      setData(value);
      setSelected(Array.isArray(value.portfolio?.selectedProjectIds) ? value.portfolio.selectedProjectIds as string[] : []);
      setHeadline(value.portfolio?.headline || "");
      setContactEmail(value.portfolio?.contactEmail || "");
      setLayout(value.portfolio?.layout || "editorial");
      setPublished(Boolean(value.portfolio?.isPublished));
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : "Could not load portfolio settings.");
    }
  }

  useEffect(() => {
    void loadPortfolio();
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("preview") === "true") setPreview(true);
  }, []);

  const eligibleProjects = useMemo(
    () => (data?.projects ?? []).filter((project) => project.visibility === "public" && !project.id.startsWith("gallery-")),
    [data],
  );
  const curatedGalleries = data?.gallerySelections.filter((gallery) => gallery.mediaCount > 0) ?? [];
  const visibleGalleries = useMemo(
    () => (data?.gallerySelections ?? []).filter((gallery) => statusFilter === 'all' || (statusFilter === 'included' ? gallery.mediaCount > 0 : gallery.mediaCount === 0)),
    [data, statusFilter],
  );

  const selectedProjects = useMemo(
    () => selected.map((id) => eligibleProjects.find((project) => project.id === id)).filter((project): project is PortfolioProject => Boolean(project)),
    [eligibleProjects, selected],
  );

  function moveSelectedProjectBefore(draggedId: string, targetId: string) {
    if (draggedId === targetId) return;
    setSelected((current) => {
      const from = current.indexOf(draggedId);
      const to = current.indexOf(targetId);
      if (from < 0 || to < 0) return current;
      const next = [...current];
      next.splice(from, 1);
      next.splice(to, 0, draggedId);
      return next;
    });
  }

  async function save(nextPublished = published) {
    if (saving) return;
    setSaving(true);
    setMessage("Saving portfolio…");
    try {
      const response = await fetch("/api/portfolio", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          headline,
          contactEmail,
          layout,
          selectedProjectIds: selected,
          isPublished: nextPublished,
        }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string; limit?: number; published?: number };
      if (!response.ok) {
        if (body.limit !== undefined && body.published !== undefined) {
          await loadPortfolio();
          throw new Error(body.error || `Publishing limit reached: ${body.published} of ${body.limit} galleries. Unpublish an existing gallery, or explore Portfolio Pro coming soon.`);
        }
        throw new Error(body.error || "Could not save portfolio.");
      }
      setPublished(nextPublished);
      setMessage(nextPublished ? "Portfolio published." : "Portfolio saved as draft.");
      await loadPortfolio();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : "Could not save portfolio.");
    } finally {
      setSaving(false);
    }
  }

  async function copyPublicUrl() {
    if (!data?.user.handle) return;
    const url = `${window.location.origin}/p/${data.user.handle}`;
    const result = await shareUrl({ url, title: `${data.user.name || 'Creative'} portfolio`, text: 'View my public portfolio' });
    setMessage(result === 'shared' ? 'Share sheet opened.' : result === 'copied' ? 'Public portfolio URL copied.' : 'Sharing unavailable. Open the published portfolio link instead.');
  }

  const [previewMode, setPreviewMode] = useState<'full' | 'gallery'>('full');

  function toggleProject(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  function moveSelectedProject(id: string, direction: -1 | 1) {
    setSelected((current) => {
      const index = current.indexOf(id);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= current.length) return current;
      const next = [...current];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    });
  }

  if (!data) {
    return (
      <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
        <div className="mx-auto w-full max-w-7xl">
          {loadError ? (
            <section className="rounded-xl border border-destructive/30 bg-destructive/5 p-5 sm:p-6" role="alert">
              <h1 className="text-lg font-semibold">Portfolio settings unavailable</h1>
              <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
              <Button type="button" variant="outline" className="mt-4" onClick={() => void loadPortfolio()}>Retry</Button>
            </section>
          ) : (
            <section className="space-y-4" role="status" aria-live="polite" aria-label="Loading portfolio settings">
              <div className="h-8 w-56 animate-pulse rounded bg-muted" />
              <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
              <div className="h-48 rounded-xl border bg-card" />
            </section>
          )}
        </div>
      </div>
    );
  }

  const previewData: PortfolioData = {
    ...data,
    portfolio: {
      ...data.portfolio,
      headline,
      contactEmail,
      layout,
      selectedProjectIds: selected,
      isPublished: published,
    },
    projects: [...selectedProjects, ...data.galleryPreviewProjects],
  };

  // Build gallery preview data for the gallery-only view
  const galleryPreviewData: PortfolioData = {
    ...data,
    portfolio: {
      ...data.portfolio,
      headline,
      contactEmail,
      layout,
      selectedProjectIds: selected,
      isPublished: published,
    },
    projects: [...data.galleryPreviewProjects],
  };

  if (preview) {
    return (
      <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto w-full max-w-7xl">
          <AdminPageHeader
            title="Portfolio preview"
            description="Preview the selected projects and presentation settings before publishing."
            breadcrumb={{ label: "Portfolio editor", href: "/admin/portfolio" }}
            primaryAction={
              <>
                <Button
                  type="button"
                  variant={previewMode === 'gallery' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setPreviewMode('gallery')}
                >
                  <Images className="h-4 w-4" aria-hidden="true" /> Gallery only
                </Button>
                <Button
                  type="button"
                  variant={previewMode === 'full' ? 'primary' : 'outline'}
                  size="sm"
                  onClick={() => setPreviewMode('full')}
                >
                  <LinkIcon className="h-4 w-4" aria-hidden="true" /> Full portfolio
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setPreview(false)}>
                  Back to editor
                </Button>
              </>
            }
          />
          <div className="mt-6 overflow-hidden rounded-2xl border bg-background">
            {previewMode === 'gallery' ? (
              <PortfolioRenderer data={galleryPreviewData} preview />
            ) : (
              <PortfolioRenderer data={previewData} preview />
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
      <div className="mx-auto w-full max-w-7xl space-y-6">
        <AdminPageHeader
          title="Your portfolio"
          description="Curate public-safe gallery media and published projects, preview privately, then publish or unpublish explicitly."
          breadcrumb={{ label: "Dashboard", href: "/admin" }}
          primaryAction={
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={published ? "published" : "unpublished"} />
              {published ? (
                <Button type="button" variant="outline" disabled={saving} onClick={() => void save(false)}>Unpublish portfolio</Button>
              ) : (
                <Button type="button" variant="primary" disabled={saving || !data.hasPublishedContent} onClick={() => void save(true)}>Publish portfolio</Button>
              )}
            </div>
          }
        />

        {!data.usage.premiumFeaturesAvailable && (
          <div className="rounded-xl border bg-muted/30 p-4 text-sm text-muted-foreground" role="status">
            <span className="font-medium text-foreground">Core portfolio editing is available.</span> Premium presentation capabilities are coming soon; current server-side publishing eligibility and limits still apply.
          </div>
        )}

        <section className="rounded-xl border bg-muted/30 p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-start gap-3">
              <Images className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold">Gallery curation and client delivery are separate</h2>
              <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
                Only explicitly eligible media from published, public-safe galleries can appear here. PIN-protected, expired, hidden, or client-restricted media stays private. Adjust gallery inclusion and photo order in the gallery workspace.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <span className="text-sm font-medium">{curatedGalleries.length} curated {curatedGalleries.length === 1 ? "gallery" : "galleries"}</span>
                <span className="text-muted-foreground">·</span>
                <span className="text-sm font-medium">{data.gallerySelections.reduce((total, gallery) => total + gallery.mediaCount, 0)} selected media items</span>
                <Button type="button" size="sm" variant="outline" onClick={() => { window.location.href = "/admin/galleries"; }}>
                  Manage galleries <ExternalLink className="h-4 w-4" />
                </Button>
              </div>
              </div>
            </div>
            <div className="shrink-0 rounded-lg border bg-background px-3 py-2 text-sm" aria-label="Published portfolio gallery usage">
              <span className="font-semibold">{data.usage.published}</span>
              <span className="text-muted-foreground"> / {data.usage.publishedGalleryLimit ?? "Unlimited"} published galleries</span>
              {!data.usage.isPremium && data.usage.published >= (data.usage.publishedGalleryLimit ?? 0) && (
                <div className="mt-1 max-w-xs text-xs text-muted-foreground">
                  <p>Free publishing limit reached. Unpublish an existing gallery to make room. Portfolio Pro is coming soon.</p>
                  {curatedGalleries.length > 0 && <a className="mt-1 inline-block font-medium text-primary underline underline-offset-4" href={`/admin/galleries/${curatedGalleries[0].id}`}>Manage a published gallery</a>}
                </div>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-xl border bg-card text-card-foreground shadow-sm">
          <div className="border-b px-5 py-4 sm:px-7">
            <h2 className="text-xl font-semibold tracking-tight">Profile and presentation</h2>
            <p className="mt-1 text-sm text-muted-foreground">These details appear on your public creator portfolio.</p>
          </div>
          <div className="grid min-w-0 gap-5 p-5 sm:grid-cols-2 sm:p-7">
            <label className="min-w-0 space-y-1.5">
              <span className="text-sm font-medium leading-none">Portfolio headline</span>
              <Input value={headline} onChange={(event) => setHeadline(event.target.value)} placeholder="A short statement about your practice" />
            </label>
            <label className="min-w-0 space-y-1.5">
              <span className="text-sm font-medium leading-none">Public contact email</span>
              <Input type="email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} placeholder={data.user.email} />
            </label>
            <label className="min-w-0 space-y-1.5 sm:col-span-2">
              <span className="text-sm font-medium leading-none">Portfolio layout</span>
              <Select value={layout} onValueChange={setLayout}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="editorial">Editorial — large images and project stories</SelectItem>
                  <SelectItem value="grid">Grid — compact visual overview</SelectItem>
                  <SelectItem value="mosaic">Mosaic — varied image-led composition</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border bg-card text-card-foreground" aria-labelledby="curated-galleries-title">
          <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="min-w-0">
              <h2 id="curated-galleries-title" className="text-xl font-semibold tracking-tight">Gallery selection</h2>
              <p className="mt-1 text-sm text-muted-foreground">Review which galleries are ready and what is keeping a selection from appearing.</p>
            </div>
            <label className="flex min-w-0 flex-col gap-1 text-xs font-medium text-muted-foreground sm:w-52">
              <span>Filter gallery selection</span>
              <Select value={statusFilter} onValueChange={(value) => setStatusFilter(value as typeof statusFilter)}>
                <SelectTrigger aria-label="Filter gallery selection" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All galleries</SelectItem>
                  <SelectItem value="included">With selected media</SelectItem>
                  <SelectItem value="excluded">No selected media</SelectItem>
                </SelectContent>
              </Select>
            </label>
          </div>
          {data.gallerySelections.length ? (
            <ul className="divide-y">
              {visibleGalleries.map((gallery) => (
                <li key={gallery.id} className="flex min-w-0 items-center gap-3 px-4 py-3 sm:px-6">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary"><Images className="h-5 w-5" aria-hidden="true" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{gallery.title}</span>
                    <span className="mt-1 block text-sm text-muted-foreground">{gallery.category || "Gallery"} · {gallery.mediaCount > 0 ? `${gallery.mediaCount} eligible ${gallery.mediaCount === 1 ? "item" : "items"}` : gallery.status}</span>
                  </span>
                  <Button asChild type="button" variant="outline" size="sm" className="min-h-11 shrink-0"><a href={`/admin/galleries/${gallery.id}#portfolio-curation`}>Manage curation</a></Button>
                </li>
              ))}
              {visibleGalleries.length === 0 && <li className="p-6 text-center text-sm text-muted-foreground">No galleries match this filter.</li>}
            </ul>
          ) : (
            <div className="p-6 sm:p-7">
              <div className="rounded-xl border border-dashed p-6 text-center">
                <Images className="mx-auto h-8 w-8 text-muted-foreground" />
                <h3 className="mt-3 font-semibold">No galleries yet</h3>
                <p className="mx-auto mt-1 max-w-lg text-sm text-muted-foreground">Create a gallery to feature its sets or individual media on your portfolio.</p>
                <Button className="mt-4" type="button" variant="outline" onClick={() => { window.location.href = "/admin/galleries"; }}>Manage galleries <ExternalLink className="h-4 w-4" aria-hidden="true" /></Button>
              </div>
            </div>
          )}
        </section>

        <section className="rounded-xl border bg-card text-card-foreground shadow-sm">
          <div className="flex flex-col gap-2 border-b px-5 py-4 sm:flex-row sm:items-start sm:justify-between sm:px-7">
            <div>
              <h2 className="text-xl font-semibold tracking-tight">Additional projects</h2>
              <p className="mt-1 text-sm text-muted-foreground">Include published projects not already represented by galleries. Drag selected projects to reorder them; keyboard Move up/down buttons are also available.</p>
            </div>
            <span className="ui-badge shrink-0">{selected.length} selected</span>
          </div>
          <div className="grid gap-3 p-5 sm:p-7">
            {eligibleProjects.length ? eligibleProjects.map((project) => {
              const isSelected = selected.includes(project.id);
              const orderIndex = selected.indexOf(project.id);
              return (
                <div
                  key={project.id}
                  draggable={isSelected}
                  onDragStart={(event) => {
                    if (!isSelected) return;
                    setDraggingProjectId(project.id);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", project.id);
                  }}
                  onDragOver={(event) => { if (draggingProjectId && isSelected) event.preventDefault(); }}
                  onDrop={(event) => {
                    event.preventDefault();
                    const draggedId = event.dataTransfer.getData("text/plain") || draggingProjectId;
                    if (draggedId) moveSelectedProjectBefore(draggedId, project.id);
                    setDraggingProjectId(null);
                  }}
                  onDragEnd={() => setDraggingProjectId(null)}
                  className={`flex min-w-0 items-center gap-2 rounded-lg border p-2 ${isSelected ? "border-primary bg-primary/5" : "border-border"} ${draggingProjectId === project.id ? "opacity-50" : ""}`}
                >
                  <button
                    type="button"
                    onClick={() => toggleProject(project.id)}
                    aria-pressed={isSelected}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-md p-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {isSelected ? <CheckCircle className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" /> : <span className="h-5 w-5 shrink-0 rounded-full border" aria-hidden="true" />}
                    <span className="min-w-0 flex-1 truncate font-medium">{project.name}</span>
                    <span className="shrink-0 text-sm text-muted-foreground">{isSelected ? `Selected · ${orderIndex + 1}` : "Add to portfolio"}</span>
                  </button>
                  {isSelected && (
                    <div className="flex shrink-0" role="group" aria-label={`Order ${project.name}`}>
                      <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move ${project.name} up`} disabled={orderIndex === 0} onClick={() => moveSelectedProject(project.id, -1)}><CaretUp className="h-4 w-4" aria-hidden="true" /></Button>
                      <Button type="button" size="icon-sm" variant="ghost" aria-label={`Move ${project.name} down`} disabled={orderIndex === selected.length - 1} onClick={() => moveSelectedProject(project.id, 1)}><CaretDown className="h-4 w-4" aria-hidden="true" /></Button>
                    </div>
                  )}
                </div>
              );
            }) : (
              <p className="text-sm text-muted-foreground">No public projects are available for selection. You can still build your portfolio from curated gallery content.</p>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-3 rounded-xl border bg-card p-5 shadow-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-7" aria-label="Portfolio actions">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="primary" disabled={saving} onClick={() => void save()}>{saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}{saving ? "Saving…" : published ? "Save changes" : "Save draft"}</Button>
            <Button type="button" variant="outline" onClick={() => setPreview(true)}><Eye className="h-4 w-4" aria-hidden="true" />Preview privately</Button>
            {data.user.handle && published && <Button type="button" variant="ghost" onClick={() => void copyPublicUrl()}><Copy className="h-4 w-4" aria-hidden="true" />Share public URL</Button>}
            {data.user.handle && published && <Button asChild type="button" variant="ghost"><a href={`/p/${data.user.handle}`} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" aria-hidden="true" />Open public portfolio</a></Button>}
          </div>
          <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground" role="status" aria-live="polite">
            <span>{message || (published ? 'Public portfolio is live. Unpublish to remove it from public access.' : 'Draft changes stay private until you publish.')}</span>
          </div>
        </section>

        {published && data.user.handle && (
          <a className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline" href={`/p/${data.user.handle}`} target="_blank" rel="noreferrer">
            Open public portfolio <ExternalLink className="h-4 w-4" />
          </a>
        )}
      </div>
    </div>
  );
}