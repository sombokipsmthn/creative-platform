"use client";

type WorkspaceIllustrationProps = {
  variant?: "portfolio" | "editorial" | "grid" | "empty";
  className?: string;
  label?: string;
};

export function WorkspaceIllustration({
  variant = "portfolio",
  className = "",
  label,
}: WorkspaceIllustrationProps) {
  const isGrid = variant === "grid";
  const isEmpty = variant === "empty";

  return (
    <div
      aria-label={label}
      role={label ? "img" : undefined}
      className={`relative isolate overflow-hidden rounded-2xl border border-border/70 bg-[linear-gradient(135deg,hsl(var(--muted))_0%,hsl(var(--background))_70%)] ${className}`}
    >
      <div className="absolute -right-12 -top-16 h-44 w-44 rounded-full bg-primary/10 blur-2xl" />
      <div className="absolute -bottom-20 -left-12 h-48 w-48 rounded-full bg-primary/10 blur-2xl" />
      <div className="relative grid min-h-[190px] grid-cols-[1fr_0.72fr] gap-3 p-4 sm:min-h-[220px] sm:p-5">
        <div className="flex min-w-0 flex-col justify-between">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-primary" />
            <span className="text-[9px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
              {isEmpty ? "Your next chapter" : "Creative workspace"}
            </span>
          </div>
          <div className="space-y-2">
            <div className="h-2 w-3/4 rounded-full bg-foreground/15" />
            <div className="h-2 w-1/2 rounded-full bg-foreground/10" />
            <div className="mt-4 flex items-center gap-2">
              <span className="h-7 w-7 rounded-lg bg-primary/15" />
              <span className="h-1.5 w-16 rounded-full bg-foreground/10" />
            </div>
          </div>
        </div>
        <div className="relative min-h-[150px]">
          <div className="absolute right-1 top-2 h-[72%] w-[78%] rotate-6 rounded-xl border border-border/70 bg-card/80 shadow-lg" />
          <div className="absolute right-4 top-0 h-[78%] w-[78%] -rotate-3 overflow-hidden rounded-xl border border-border/70 bg-card shadow-xl">
            {isEmpty ? (
              <div className="flex h-full items-center justify-center">
                <div className="grid h-16 w-16 place-items-center rounded-2xl border border-dashed border-primary/40 bg-primary/5">
                  <span className="text-3xl font-light text-primary">+</span>
                </div>
              </div>
            ) : (
              <div className={`grid h-full gap-1.5 p-2 ${isGrid ? "grid-cols-2 grid-rows-2" : "grid-cols-[1.25fr_0.75fr]"}`}>
                <div className="rounded-md bg-gradient-to-br from-primary/30 via-primary/10 to-muted" />
                <div className="rounded-md bg-gradient-to-br from-foreground/15 to-muted" />
                {!isGrid && <div className="row-span-1 rounded-md bg-gradient-to-br from-muted to-primary/20" />}
                <div className="rounded-md bg-gradient-to-br from-primary/15 to-foreground/10" />
              </div>
            )}
          </div>
          <div className="absolute bottom-1 left-0 h-10 w-10 rounded-xl border border-border/70 bg-card/90 shadow-md" />
        </div>
      </div>
    </div>
  );
}
