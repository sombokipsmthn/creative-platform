"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowSquareOut as ExternalLink,
  CheckCircle,
  Copy,
  Eye,
  Images,
  LinkSimple,
  CircleNotch as Loader2,
  FloppyDisk as Save,
  Link as LinkIcon,
  Monitor as PreviewIcon,
  Palette,
  SquaresFour,
  Globe,
  Sparkle as Sparkles,
  Check,
  Image as ImageIcon,
} from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AdminPageHeader } from "@/components/ui/AdminPageHeader";
import { PortfolioRenderer, type PortfolioData } from "@/components/portfolio-renderer";
import StatusBadge from "@/components/admin/StatusBadge";
import { WorkspaceIllustration } from "@/components/ui/WorkspaceIllustration";

type PortfolioProject = PortfolioData["projects"][number] & { visibility: string };
type GallerySelection = {
  id: string;
  title: string;
  category: string | null;
  mediaCount: number;
};
type ApiData = Omit<PortfolioData, "projects"> & {
  projects: PortfolioProject[];
  gallerySelections: GallerySelection[];
  galleryPreviewProjects: PortfolioData["projects"];
  hasPublishedContent: boolean;
};

const steps = [
  { label: "Content", detail: "Choose the work", icon: Images },
  { label: "Design", detail: "Shape the presentation", icon: Palette },
  { label: "Publish", detail: "Share it with the world", icon: Globe },
];

function ProjectCard({
  project,
  selected,
  onToggle,
}: {
  project: PortfolioProject;
  selected: boolean;
  onToggle: () => void;
}) {
  const cover = project.media.find((item) => item.isCover) || project.media[0];
  const image = cover?.displayUrl || cover?.thumbnailUrl || cover?.originalUrl;

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={selected}
      className={`group overflow-hidden rounded-2xl border text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${selected ? "border-primary bg-primary/[0.04] shadow-sm" : "border-border bg-card hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"}`}
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-muted">
        {image ? (
          <img src={image} alt={project.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" loading="lazy" />
        ) : (
          <div className="grid h-full place-items-center bg-[radial-gradient(circle_at_70%_20%,color-mix(in oklab,var(--primary) 16%,transparent),transparent_45%),linear-gradient(135deg,var(--muted),var(--background))]">
            <ImageIcon className="h-8 w-8 text-muted-foreground/50" />
          </div>
        )}
        <span className={`absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-full border shadow-sm backdrop-blur ${selected ? "border-primary bg-primary text-primary-foreground" : "border-white/70 bg-white/90 text-transparent"}`}>
          <Check className="h-4 w-4" weight="bold" />
        </span>
        {project.category && (
          <span className="absolute bottom-3 left-3 rounded-full bg-black/55 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur">
            {project.category}
          </span>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 p-3.5">
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold">{project.name}</span>
          <span className="mt-1 block text-xs text-muted-foreground">{project.media.length} media items{project.year ? ` · ${project.year}` : ""}</span>
        </span>
        <span className={`shrink-0 text-xs font-medium ${selected ? "text-primary" : "text-muted-foreground"}`}>{selected ? "Included" : "Add"}</span>
      </div>
    </button>
  );
}

export default function PortfolioAdminPage() {
  const [data, setData] = useState<ApiData | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [headline, setHeadline] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [layout, setLayout] = useState("editorial");
  const [published, setPublished] = useState(false);
  const [message, setMessage] = useState("");
  const [loadError, setLoadError] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState(false);
  const [previewMode, setPreviewMode] = useState<"full" | "gallery">("full");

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

  const eligibleProjects = useMemo(
    () => (data?.projects ?? []).filter((project) => project.visibility === "public" && !project.id.startsWith("gallery-")),
    [data],
  );
  const selectedProjects = useMemo(
    () => eligibleProjects.filter((project) => selected.includes(project.id)),
    [eligibleProjects, selected],
  );
  const selectedMediaCount = useMemo(
    () => selectedProjects.reduce((total, project) => total + project.media.length, 0),
    [selectedProjects],
  );
  const galleryMediaCount = data?.gallerySelections.reduce((total, gallery) => total + gallery.mediaCount, 0) ?? 0;

  async function save(nextPublished = published) {
    if (saving) return;
    setSaving(true);
    setMessage("Saving portfolio…");
    try {
      const response = await fetch("/api/portfolio", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ headline, contactEmail, layout, selectedProjectIds: selected, isPublished: nextPublished }),
      });
      const body = await response.json().catch(() => ({})) as { error?: string };
      if (!response.ok) throw new Error(body.error || "Could not save portfolio.");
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
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/p/${data.user.handle}`);
      setMessage("Public portfolio URL copied.");
    } catch {
      setMessage("Could not copy the public URL. Open the published portfolio link instead.");
    }
  }

  async function copyPreviewUrl() {
    if (!data?.user.handle) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/admin/portfolio?preview=true`);
      setMessage("Preview URL copied. Share this link for draft portfolio preview.");
    } catch {
      setMessage("Could not copy preview URL.");
    }
  }

  function toggleProject(id: string) {
    setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  if (!data) {
    return (
      <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
        <div className="mx-auto w-full max-w-7xl">
          {loadError ? (
            <section className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 sm:p-6" role="alert">
              <h1 className="text-lg font-semibold">Portfolio settings unavailable</h1>
              <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
              <Button type="button" variant="outline" className="mt-4" onClick={() => void loadPortfolio()}>Retry</Button>
            </section>
          ) : (
            <section className="space-y-4" role="status" aria-live="polite" aria-label="Loading portfolio settings">
              <div className="h-8 w-56 animate-pulse rounded bg-muted" />
              <div className="h-4 w-80 max-w-full animate-pulse rounded bg-muted" />
              <div className="h-56 rounded-2xl border bg-card" />
            </section>
          )}
        </div>
      </div>
    );
  }

  const previewData: PortfolioData = {
    ...data,
    portfolio: { ...data.portfolio, headline, contactEmail, layout, selectedProjectIds: selected, isPublished: published },
    projects: [...data.galleryPreviewProjects, ...selectedProjects],
  };
  const galleryPreviewData: PortfolioData = {
    ...data,
    portfolio: { ...data.portfolio, headline, contactEmail, layout, selectedProjectIds: selected, isPublished: published },
    projects: [...data.galleryPreviewProjects],
  };

  if (preview) {
    return (
      <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-10 lg:py-10">
        <div className="mx-auto w-full max-w-7xl">
          <AdminPageHeader
            title="Portfolio preview"
            description="See how your selected work and presentation settings come together."
            breadcrumb={{ label: "Portfolio editor", href: "/admin/portfolio" }}
            primaryAction={
              <>
                <Button variant={previewMode === "gallery" ? "primary" : "outline"} size="sm" onClick={() => setPreviewMode("gallery")}><Images className="h-4 w-4" />Gallery only</Button>
                <Button variant={previewMode === "full" ? "primary" : "outline"} size="sm" onClick={() => setPreviewMode("full")}><LinkIcon className="h-4 w-4" />Full portfolio</Button>
                <Button variant="outline" size="sm" onClick={() => setPreview(false)}>Back to editor</Button>
              </>
            }
          />
          <div className="mt-6 overflow-hidden rounded-2xl border bg-background">
            {previewMode === "gallery" ? <PortfolioRenderer data={galleryPreviewData} preview /> : <PortfolioRenderer data={previewData} preview />}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen px-4 py-6 sm:px-6 sm:py-8 lg:px-10 lg:py-10">
      <div className="mx-auto w-full max-w-[1500px] space-y-7">
        <AdminPageHeader
          title="Your portfolio"
          description="Turn your strongest client work into a considered public presence."
          breadcrumb={{ label: "Dashboard", href: "/admin" }}
          primaryAction={<StatusBadge status={published ? "published" : "unpublished"} />}
        />

        <section className="grid gap-5 overflow-hidden rounded-3xl border bg-card p-4 shadow-sm sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(300px,0.82fr)] lg:items-center lg:p-8">
          <div className="relative z-10 min-w-0 py-2">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Your work, thoughtfully presented
            </div>
            <h2 className="max-w-2xl text-3xl font-semibold leading-[1.08] tracking-[-0.045em] sm:text-4xl">A portfolio that feels like your creative practice.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground sm:text-base">Bring your best projects together, choose a visual rhythm, then publish a space clients can explore.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button type="button" onClick={() => document.getElementById("portfolio-content")?.scrollIntoView({ behavior: "smooth" })}><Images className="h-4 w-4" />Choose work</Button>
              <Button type="button" variant="outline" onClick={() => setPreview(true)}><Eye className="h-4 w-4" />Preview portfolio</Button>
            </div>
            <div className="mt-7 flex flex-wrap gap-x-6 gap-y-3 border-t pt-5">
              <div><p className="text-2xl font-semibold tabular-nums">{data.gallerySelections.length + selectedProjects.length}</p><p className="mt-0.5 text-xs text-muted-foreground">Curated collections & projects</p></div>
              <div><p className="text-2xl font-semibold tabular-nums">{galleryMediaCount + selectedMediaCount}</p><p className="mt-0.5 text-xs text-muted-foreground">Selected media items</p></div>
              <div><p className="text-2xl font-semibold tabular-nums">{published ? "Live" : "Draft"}</p><p className="mt-0.5 text-xs text-muted-foreground">Publishing status</p></div>
            </div>
          </div>
          <WorkspaceIllustration variant="portfolio" className="min-h-[220px] lg:min-h-[260px]" label="Abstract preview of a visual portfolio layout" />
        </section>

        <nav aria-label="Portfolio workflow" className="grid grid-cols-3 overflow-hidden rounded-2xl border bg-card">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <a key={step.label} href={index === 0 ? "#portfolio-content" : index === 1 ? "#portfolio-design" : "#portfolio-publish"} className="group flex min-w-0 items-center gap-2 border-r last:border-r-0 px-3 py-3 transition hover:bg-muted/50 sm:gap-3 sm:px-5 sm:py-4">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Icon className="h-4.5 w-4.5" /></span>
                <span className="min-w-0"><span className="block text-xs font-semibold sm:text-sm">{step.label}</span><span className="hidden text-xs text-muted-foreground sm:block">{step.detail}</span></span>
              </a>
            );
          })}
        </nav>

        <section id="portfolio-content" className="scroll-mt-6 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">01 · Content</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Build your collection</h2><p className="mt-1 text-sm text-muted-foreground">Your portfolio is curated from published galleries and projects.</p></div>
            <Button type="button" variant="outline" onClick={() => { window.location.href = "/admin/galleries"; }}>Manage galleries <ExternalLink className="h-4 w-4" /></Button>
          </div>

          <section className="rounded-2xl border bg-card p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Images className="h-5 w-5" /></span><div><h3 className="font-semibold">Curated galleries</h3><p className="mt-1 max-w-2xl text-sm text-muted-foreground">Gallery selections are managed in the gallery workspace and flow through to your public portfolio automatically.</p></div></div>
              <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium">{data.gallerySelections.length} included</span>
            </div>
            {data.gallerySelections.length ? (
              <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {data.gallerySelections.map((gallery, index) => (
                  <a key={gallery.id} href={`/admin/galleries/${gallery.id}`} className="group flex min-w-0 items-center gap-3 rounded-xl border p-3 transition hover:border-primary/40 hover:bg-muted/30">
                    <span className={`relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-lg ${index % 3 === 0 ? "bg-primary/15 text-primary" : index % 3 === 1 ? "bg-muted text-foreground/60" : "bg-foreground/5 text-foreground/60"}`}><Images className="h-6 w-6" /><span className="absolute bottom-1 right-1 h-2 w-2 rounded-full bg-primary ring-2 ring-card" /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{gallery.title}</span><span className="mt-1 block text-xs text-muted-foreground">{gallery.category || "Gallery"} · {gallery.mediaCount} selected {gallery.mediaCount === 1 ? "item" : "items"}</span><span className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-primary">Edit curation <LinkSimple className="h-3 w-3" /></span></span>
                    <ExternalLink className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:text-primary" />
                  </a>
                ))}
              </div>
            ) : (
              <div className="mt-5 grid items-center gap-4 rounded-xl border border-dashed p-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)] sm:p-5">
                <WorkspaceIllustration variant="empty" className="min-h-[160px]" label="Illustration of an empty portfolio collection" />
                <div className="py-2"><h3 className="font-semibold">Your portfolio is ready for its first collection</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">Choose a gallery, then include all eligible media or select individual images inside the gallery editor.</p><Button className="mt-4" type="button" variant="outline" onClick={() => { window.location.href = "/admin/galleries"; }}>Explore galleries <ExternalLink className="h-4 w-4" /></Button></div>
              </div>
            )}
          </section>

          <section className="rounded-2xl border bg-card p-4 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-3"><div><h3 className="font-semibold">Additional projects</h3><p className="mt-1 text-sm text-muted-foreground">Select published projects that are not already included through gallery curation.</p></div><span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">{selected.length} selected</span></div>
            {eligibleProjects.length ? (
              <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {eligibleProjects.map((project) => <ProjectCard key={project.id} project={project} selected={selected.includes(project.id)} onToggle={() => toggleProject(project.id)} />)}
              </div>
            ) : (
              <div className="mt-5 flex items-center gap-3 rounded-xl border border-dashed p-4"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-muted"><SquaresFour className="h-5 w-5 text-muted-foreground" /></span><p className="text-sm text-muted-foreground">No additional published projects are available. You can still build your portfolio from curated gallery content.</p></div>
            )}
          </section>
        </section>

        <section id="portfolio-design" className="scroll-mt-6 rounded-2xl border bg-card p-4 sm:p-6">
          <div className="mb-5"><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">02 · Design</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Set the visual direction</h2><p className="mt-1 text-sm text-muted-foreground">Your choices shape the public-facing introduction and project layout.</p></div>
          <div className="grid gap-6 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            <div className="space-y-4">
              <label className="block space-y-1.5"><span className="text-sm font-medium">Portfolio headline</span><Input value={headline} onChange={(event) => setHeadline(event.target.value)} placeholder="A short statement about your practice" /><span className="text-xs text-muted-foreground">A clear introduction works best. Keep it personal and concise.</span></label>
              <label className="block space-y-1.5"><span className="text-sm font-medium">Public contact email</span><Input type="email" value={contactEmail} onChange={(event) => setContactEmail(event.target.value)} placeholder={data.user.email} /></label>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Choose a project rhythm</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <button type="button" onClick={() => setLayout("editorial")} aria-pressed={layout === "editorial"} className={`rounded-xl border p-3 text-left transition ${layout === "editorial" ? "border-primary bg-primary/[0.04] ring-1 ring-primary/20" : "hover:border-primary/40"}`}>
                  <WorkspaceIllustration variant="editorial" className="min-h-[140px]" />
                  <span className="mt-3 flex items-center justify-between gap-2"><span><span className="block text-sm font-semibold">Editorial</span><span className="mt-0.5 block text-xs text-muted-foreground">Large images, project stories</span></span>{layout === "editorial" && <CheckCircle className="h-5 w-5 text-primary" />}</span>
                </button>
                <button type="button" onClick={() => setLayout("grid")} aria-pressed={layout === "grid"} className={`rounded-xl border p-3 text-left transition ${layout === "grid" ? "border-primary bg-primary/[0.04] ring-1 ring-primary/20" : "hover:border-primary/40"}`}>
                  <WorkspaceIllustration variant="grid" className="min-h-[140px]" />
                  <span className="mt-3 flex items-center justify-between gap-2"><span><span className="block text-sm font-semibold">Grid</span><span className="mt-0.5 block text-xs text-muted-foreground">Compact visual overview</span></span>{layout === "grid" && <CheckCircle className="h-5 w-5 text-primary" />}</span>
                </button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">Current selection: <span className="font-medium text-foreground">{layout === "grid" ? "Grid" : "Editorial"}</span></p>
            </div>
          </div>
        </section>

        <section id="portfolio-publish" className="scroll-mt-6 overflow-hidden rounded-2xl border bg-card">
          <div className="grid gap-5 p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.65fr)] lg:items-center">
            <div><p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary">03 · Publish</p><h2 className="mt-1 text-2xl font-semibold tracking-tight">Ready to put your work out there?</h2><p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">Preview the complete experience, save your changes, and publish when the selection and presentation feel right.</p><div className="mt-4 flex flex-wrap gap-2"><span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs"><span className={`h-1.5 w-1.5 rounded-full ${published ? "bg-emerald-500" : "bg-amber-500"}`} />{published ? "Published" : "Draft"}</span><span className="rounded-full bg-muted px-3 py-1.5 text-xs">{data.user.handle ? `/p/${data.user.handle}` : "Public handle not set"}</span></div></div>
            <WorkspaceIllustration variant="portfolio" className="min-h-[170px]" label="Geometric illustration of a published portfolio" />
          </div>
          <div className="flex flex-col gap-3 border-t bg-muted/20 p-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:p-5">
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="primary" disabled={saving} onClick={() => void save()}>{saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}{saving ? "Saving…" : "Save draft"}</Button>
              <Button type="button" variant="outline" onClick={() => setPreview(true)}><Eye className="h-4 w-4" />Preview</Button>
              <Button type="button" variant="outline" onClick={() => void copyPreviewUrl()}><PreviewIcon className="h-4 w-4" />Share preview</Button>
              {published ? <Button type="button" variant="outline" disabled={saving} onClick={() => void save(false)}>Unpublish</Button> : <Button type="button" variant="secondary" disabled={saving} onClick={() => void save(true)}>Publish portfolio</Button>}
              {data.user.handle && published && <Button type="button" variant="ghost" onClick={() => void copyPublicUrl()}><Copy className="h-4 w-4" />Copy public URL</Button>}
              {data.user.handle && <Button type="button" variant="ghost" onClick={() => { window.open(`/p/${data.user.handle}`, "_blank"); }}><ExternalLink className="h-4 w-4" />Open public</Button>}
            </div>
            <div className="flex min-w-0 items-center gap-2 text-sm text-muted-foreground" role="status" aria-live="polite">
              {message && <span>{message}</span>}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
