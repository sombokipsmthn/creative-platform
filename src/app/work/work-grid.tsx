"use client";

import { useState } from "react";
import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

type Work = {
  id: string;
  name: string;
  slug: string;
  category: string | null;
  shortDescription: string | null;
  cover: string | null;
  coverAltText: string | null;
};

export default function WorkGrid({ projects }: { projects: Work[] }) {
  const [category, setCategory] = useState<string | null>(null);
  const categories = [...new Set(projects.flatMap((project) => project.category ? [project.category] : []))];

  return (
    <main aria-label="Published projects" className="mx-auto max-w-7xl px-6 pb-24">
      {categories.length > 0 && <div className="mb-10 flex flex-wrap justify-center gap-2" aria-label="Filter projects">
        {[null, ...categories].map((value) => (
          <Button key={value ?? ""} type="button" variant={category === value ? "primary" : "outline"} aria-pressed={category === value} onClick={() => setCategory(value)}>
            {value ?? "All"}
          </Button>
        ))}
      </div>}
      {projects.length === 0 && <p className="text-center text-muted-foreground">No projects have been published yet.</p>}
      <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-3">
        {projects.filter((project) => !category || project.category === category).map((project, index) => (
          <Link key={project.id} href={`/work/${encodeURIComponent(project.slug)}`} className="group block">
            <div className="relative grid aspect-[4/3] place-items-center overflow-hidden rounded-xl bg-muted text-muted-foreground">
              <ImageIcon aria-hidden="true" className="size-8" />
              {project.cover && (
                // Creator storage hosts vary. The tile underneath supplies a stable fallback.
                <img src={project.cover} alt={project.coverAltText ?? ""} loading={index === 0 ? "eager" : "lazy"}
                  onError={(event) => { event.currentTarget.hidden = true; }}
                  className="absolute inset-0 size-full object-cover" />
              )}
            </div>
            <div className="mt-4">
              {project.category && <p className="text-sm text-muted-foreground">{project.category}</p>}
              <h2 className="text-lg font-semibold group-hover:underline">{project.name}</h2>
              {project.shortDescription && <p className="text-sm text-muted-foreground">{project.shortDescription}</p>}
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
