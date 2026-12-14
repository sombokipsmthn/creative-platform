'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import Image from 'next/image';
import Header from '@/components/header';
import { Button } from '@/components/ui/button';

type PublicProject = {
  id: string;
  name: string;
  shortDescription: string | null;
  slug: string;
  category: string | null;
  coverDisplayUrl: string | null;
  coverThumbnailUrl: string | null;
  coverAltText: string | null;
};

async function getPublishedProjects(signal: AbortSignal): Promise<PublicProject[]> {
  const response = await fetch('/api/public/projects', { signal });
  if (!response.ok) throw new Error('Projects could not be loaded.');
  const data: { projects: PublicProject[] } = await response.json();
  return data.projects.filter((project) => Boolean(project.slug));
}

export default function WorkPage() {
  const [selectedPillar, setSelectedPillar] = useState('All');

  const { data: projects = [], isPending, isError, refetch } = useQuery({
    queryKey: ['published-work-archive'],
    queryFn: ({ signal }) => getPublishedProjects(signal),
  });
  const categories = Array.from(new Set(projects.flatMap(({ category }) => category ? [category] : [])));
  const filteredProjects = categories.includes(selectedPillar)
    ? projects.filter((project) => project.category === selectedPillar)
    : projects;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#09090b] text-slate-900 dark:text-zinc-100 font-sans selection:bg-primary selection:text-white transition-colors duration-300">
      <Header />

      {/* 1. HERO SECTION */}
      <section className="relative pt-36 pb-12 px-6 max-w-7xl mx-auto text-center space-y-6">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-150 h-100 bg-primary/10 blur-3xl pointer-events-none rounded-full" />

        <p className="text-xs font-sans uppercase tracking-widest text-primary dark:text-primary font-bold">
          KIPSMTHN PORTFOLIO ARCHIVE
        </p>

        <h1 className="text-4xl font-light tracking-tight text-slate-900 dark:text-white max-w-4xl mx-auto">
          Selected Works Across <span className="font-normal text-primary dark:text-primary">Four Creative Pillars</span>
        </h1>

        <p className="text-sm text-slate-500 dark:text-zinc-400 max-w-2xl mx-auto">
          A curated collection of commercial production, brand films, and creative systems from KIPSMTHN Studio.
        </p>
      </section>

      {/* 2. FILTER TABS */}
      <section className="max-w-7xl mx-auto px-6 mb-12">
        <div className="flex flex-wrap gap-3 justify-center">
          {['All', ...categories].map((pillar) => (
            <button
              key={pillar}
              type="button"
              aria-pressed={selectedPillar === pillar}
              onClick={() => setSelectedPillar(pillar)}
              className={`min-h-11 px-4 py-2 rounded-full text-xs font-medium uppercase tracking-wider transition-colors ${selectedPillar === pillar ? 'bg-primary text-white' : 'bg-slate-200 dark:bg-zinc-800 text-slate-600 dark:text-zinc-400 hover:bg-slate-300 dark:hover:bg-zinc-700'}`}
            >
              {pillar}
            </button>
          ))}
        </div>
      </section>

      {/* 3. PROJECT GRID */}
      <section className="max-w-7xl mx-auto px-6 pb-24">
        {isPending && <p role="status" className="text-center text-muted-foreground">Loading published work…</p>}
        {isError && (
          <div role="alert" className="space-y-3 text-center">
            <p>Published work could not be loaded.</p>
            <Button variant="outline" onClick={() => void refetch()}>Try again</Button>
          </div>
        )}
        {!isPending && !isError && projects.length === 0 && <p className="text-center text-muted-foreground">No published projects yet.</p>}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredProjects.map((project) => (
            <Link href={`/work/${encodeURIComponent(project.slug)}`} key={project.id} className="group block">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-slate-200 dark:bg-zinc-800">
                {(project.coverThumbnailUrl || project.coverDisplayUrl) && (
                  <Image
                    src={project.coverThumbnailUrl || project.coverDisplayUrl || ""}
                    alt={project.coverAltText || ""}
                    fill
                    unoptimized
                    sizes="(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                )}
              </div>
              <div className="mt-4">
                <p className="text-xs font-sans uppercase tracking-widest text-primary dark:text-primary">{project.category}</p>
                <h3 className="text-lg font-semibold text-slate-900 dark:text-white">{project.name}</h3>
                <p className="text-sm text-slate-500 dark:text-zinc-400">{project.shortDescription}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}