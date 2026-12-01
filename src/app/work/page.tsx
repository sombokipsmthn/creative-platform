import { Suspense } from "react";
import Header from "@/components/header";
import { Skeleton } from "@/components/ui/skeleton";
import { getStudioHandle, listPublicWork } from "@/lib/portfolio/work-list";
import WorkGrid from "./work-grid";

export const dynamic = "force-dynamic";

async function PublishedWork() {
  const records = await listPublicWork(getStudioHandle()).catch((error: unknown) => {
    console.error("Unable to load published work:", error);
    return null;
  });
  if (!records) {
    return <p role="status" className="pb-24 text-center text-muted-foreground">Published work is temporarily unavailable.</p>;
  }
  const projects = records.flatMap(({ id, name, slug, category, shortDescription, coverThumbnailUrl, coverDisplayUrl, coverAltText }) =>
    slug ? [{ id, name, slug, category, shortDescription, cover: coverThumbnailUrl || coverDisplayUrl, coverAltText }] : [],
  );
  return <WorkGrid projects={projects} />;
}

export default function WorkPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <section className="relative pt-36 pb-12 px-6 max-w-7xl mx-auto text-center space-y-6">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-150 h-100 bg-primary/10 blur-3xl pointer-events-none rounded-full" />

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

      <Suspense fallback={
        <div role="status" className="mx-auto grid max-w-7xl gap-8 px-6 pb-24 md:grid-cols-3">
          <span className="sr-only">Loading published work</span>
          {[1, 2, 3].map((item) => <Skeleton key={item} className="aspect-[4/3] rounded-xl" />)}
        </div>
      }>
        <PublishedWork />
      </Suspense>
    </div>
  );
}
