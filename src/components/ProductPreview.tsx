"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { ArrowRight, CheckCircle as CheckCircle2, FileText, FolderSimple as FolderKanban, Image as ImageIcon, Play, Users } from "@phosphor-icons/react";

const workflow = [
  { title: "Quote", label: "Quote accepted", icon: FileText, project: "North Coast Brand Story", detail: "Production estimate · Sample only", status: "Accepted" },
  { title: "Project", label: "Production in progress", icon: FolderKanban, project: "North Coast Brand Story", detail: "Client brief, timeline, and delivery in one place", status: "In production" },
  { title: "Client gallery", label: "Gallery delivered", icon: ImageIcon, project: "North Coast Brand Story", detail: "Private client delivery · Sample gallery", status: "Published" },
] as const;

const projects = [
  { id: "sample-01", name: "North Coast Brand Story", client: "Sample Studio Client", status: "In production", due: "12 Dec", cover: "/sample-landscape-1-thumb.svg" },
  { id: "sample-02", name: "Portrait Collection", client: "Sample Studio Client", status: "In review", due: "18 Dec", cover: "/sample-portrait-1-thumb.svg" },
  { id: "sample-03", name: "Field Notes · Documentary", client: "Sample Studio Client", status: "Delivered", due: "28 Nov", cover: "/sample-landscape-2-thumb.svg" },
];

export default function ProductPreview({ className = "" }: { className?: string }) {
  const [activeStep, setActiveStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const prefersReducedMotion = useReducedMotion();

  useEffect(() => {
    if (!playing || prefersReducedMotion) return;
    const timer = window.setInterval(() => setActiveStep((step) => (step + 1) % workflow.length), 3200);
    return () => window.clearInterval(timer);
  }, [playing, prefersReducedMotion]);

  function selectStep(index: number) {
    setActiveStep(index);
    setPlaying(false);
  }

  const step = workflow[activeStep];
  const StepIcon = step.icon;

  return (
    <section className={`overflow-hidden rounded-2xl border border-border bg-card text-card-foreground shadow-xl ${className}`} aria-label="KIPSMTHN product preview">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/40 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-sm font-semibold text-primary-foreground" aria-hidden="true">K</span>
          <div><p className="text-sm font-semibold">KIPSMTHN</p><p className="text-xs text-muted-foreground">Creator workspace · sample data</p></div>
        </div>
        <span className="rounded-full border border-border bg-background px-3 py-1 text-xs text-muted-foreground">Illustrative product capture</span>
      </div>

      <div className="grid min-h-[330px] grid-cols-1 sm:min-h-[390px] sm:grid-cols-[190px_minmax(0,1fr)] lg:min-h-[440px]">
        <aside className="hidden border-r border-border bg-muted/20 p-3 sm:block" aria-label="Workspace sections">
          <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Workspace</p>
          <ul className="space-y-1 text-sm">
            {[
              { label: "Command Center", icon: Users }, { label: "Projects", icon: FolderKanban }, { label: "Clients", icon: Users }, { label: "Quotes", icon: FileText }, { label: "Galleries", icon: ImageIcon },
            ].map((item, index) => {
              const ItemIcon = item.icon;
              return <li key={item.label} className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${index === (activeStep === 2 ? 4 : activeStep === 0 ? 3 : 1) ? "bg-primary/10 font-medium text-primary" : "text-muted-foreground"}`}><ItemIcon className="h-4 w-4" aria-hidden="true" />{item.label}</li>;
            })}
          </ul>
          <p className="mt-5 border-t border-border px-3 pt-4 text-xs leading-5 text-muted-foreground">Fictional client and project records for demonstration.</p>
        </aside>

        <div className="flex min-w-0 flex-col">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-5">
            <div className="min-w-0"><h2 className="truncate text-lg font-semibold">{activeStep === 2 ? "Client gallery" : activeStep === 0 ? "Quotes" : "Projects"}</h2><p className="text-xs text-muted-foreground">{step.detail}</p></div>
            <span className="inline-flex items-center gap-2 rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground"><StepIcon className="h-4 w-4 text-primary" aria-hidden="true" />{step.label}</span>
          </header>

          {activeStep < 2 ? (
            <div className="flex-1 overflow-x-auto p-3 sm:p-5">
              {activeStep === 0 && <div className="mb-4 grid gap-3 sm:grid-cols-3"><div className="rounded-xl border border-border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Quote</p><p className="mt-1 text-sm font-medium">{step.project}</p></div><div className="rounded-xl border border-border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Client</p><p className="mt-1 text-sm font-medium">Sample Studio Client</p></div><div className="rounded-xl border border-border bg-muted/20 p-3"><p className="text-xs text-muted-foreground">Status</p><p className="mt-1 text-sm font-medium">{step.status}</p></div></div>}
              <div className="overflow-hidden rounded-xl border border-border">
                <table className="w-full min-w-[520px] text-sm">
                  <thead className="bg-muted/40 text-left text-xs text-muted-foreground"><tr><th className="px-3 py-3 font-medium sm:px-4">Project</th><th className="px-3 py-3 font-medium sm:px-4">Client</th><th className="px-3 py-3 font-medium sm:px-4">Status</th><th className="px-3 py-3 font-medium sm:px-4">Due</th></tr></thead>
                  <tbody className="divide-y divide-border">{projects.map((project, index) => <tr key={project.id} className={`transition-colors ${index === activeStep ? "bg-primary/5" : "hover:bg-muted/30"}`}><td className="px-3 py-3 sm:px-4"><div className="flex items-center gap-3"><Image src={project.cover} alt="" width={44} height={36} sizes="44px" priority={index === 0} className="h-9 w-11 rounded-md border border-border object-cover" /><span className="max-w-56 truncate font-medium">{project.name}</span></div></td><td className="px-3 py-3 text-muted-foreground sm:px-4">{project.client}</td><td className="px-3 py-3 sm:px-4"><span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-muted px-2.5 py-1 text-xs"><CheckCircle2 className="h-3.5 w-3.5 text-primary" />{project.status}</span></td><td className="px-3 py-3 text-muted-foreground sm:px-4">{project.due}</td></tr>)}</tbody>
                </table>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">Sample workspace records · No controls here change real account data.</p>
            </div>
          ) : (
            <div className="grid flex-1 gap-4 p-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(180px,0.8fr)] sm:p-5">
              <div className="relative min-h-52 overflow-hidden rounded-xl border border-border bg-muted sm:min-h-72"><Image src="/sample-landscape-1.svg" alt="Safe fictional sample image in a client gallery" fill priority sizes="(max-width: 640px) 100vw, 60vw" className="object-cover" /><span className="absolute bottom-3 left-3 rounded-full bg-background/90 px-3 py-1 text-xs text-foreground">Private client gallery · sample</span></div>
              <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-muted/20 p-4"><div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Delivered work</p><h3 className="mt-2 text-base font-semibold">{step.project}</h3><p className="mt-2 text-sm text-muted-foreground">A private review space for Sample Studio Client.</p></div><div className="space-y-2 border-t border-border pt-3 text-sm"><p className="flex items-center justify-between"><span className="text-muted-foreground">Gallery status</span><span className="font-medium">{step.status}</span></p><p className="flex items-center justify-between"><span className="text-muted-foreground">Access</span><span className="font-medium">Permission-controlled</span></p></div></div>
            </div>
          )}
        </div>
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/20 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2" aria-label="Optional quote to project to gallery walkthrough">
          {workflow.map((item, index) => <span key={item.title} className="flex items-center gap-2">
            <button type="button" onClick={() => selectStep(index)} aria-pressed={activeStep === index} className={`inline-flex min-h-10 items-center gap-2 rounded-full px-3 text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${activeStep === index ? "bg-primary text-primary-foreground" : "bg-card text-muted-foreground hover:bg-muted"}`}>{item.title}</button>
            {index < workflow.length - 1 && <ArrowRight className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />}
          </span>)}
        </div>
        <div className="flex items-center gap-2"><button type="button" onClick={() => setPlaying((value) => !value)} disabled={Boolean(prefersReducedMotion)} aria-pressed={playing} aria-label={prefersReducedMotion ? "Walkthrough disabled by reduced motion preference" : playing ? "Pause walkthrough" : "Play walkthrough"} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-border bg-background px-3 text-xs text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-60"><Play className="h-3.5 w-3.5" aria-hidden="true" />{prefersReducedMotion ? "Walkthrough paused" : playing ? "Pause walkthrough" : "Play walkthrough"}</button><span className="hidden text-xs text-muted-foreground md:inline">Fictional sample data</span></div>
      </footer>
    </section>
  );
}
