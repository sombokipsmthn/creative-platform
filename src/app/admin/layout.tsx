'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { SquaresFour as LayoutDashboard, Users, FolderSimple as FolderKanban, Images as GalleryHorizontalEnd, FileText, Receipt, Wallet as WalletCards, Calendar, Signature as FileSignature, SlidersHorizontal as Settings2, Sparkle as Sparkles, ArrowSquareOut as ExternalLink, List as Menu, DotsThree as More } from "@phosphor-icons/react";
import type { Icon } from '@phosphor-icons/react';

import { authClient } from '@/lib/auth-client';
import ProfileMenu from '@/components/ProfileMenu';
import ThemeToggle from '@/components/ThemeToggle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sheet, SheetContent, SheetTrigger, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { CommandPalette } from '@/components/ui/command-palette';
import { KeyboardShortcuts } from '@/components/ui/keyboard-shortcuts';
import {
  SplitViewProvider,
  useSplitView,
} from '@/context/SplitViewContext';
import './admin.css';

async function fetchBadgeCounts(): Promise<Record<string, number>> {
  try {
    const res = await fetch("/api/badge-counts", { cache: "no-store" });
    if (!res.ok) return {};
    return await res.json();
  } catch {
    return {};
  }
}

interface NavItem {
  name: string;
  href: string;
  icon: Icon;
}

interface NavSection {
  label: string;
  items: NavItem[];
}

const mobilePrimaryItems: NavItem[] = [
  { name: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { name: "Projects", href: "/admin/projects", icon: FolderKanban },
  { name: "Clients", href: "/admin/clients", icon: Users },
  { name: "Galleries", href: "/admin/galleries", icon: GalleryHorizontalEnd },
];

const workspaceHeaderClassName =
  "flex min-h-[calc(4rem+env(safe-area-inset-top))] shrink-0 items-center border-b border-border/70 pt-[env(safe-area-inset-top)]";

const navSections: NavSection[] = [
  {
    label: "Overview",
    items: [
      { name: "Command Center", href: "/admin", icon: LayoutDashboard },
    ],
  },
  {
    label: "Operations",
    items: [
      { name: "Clients", href: "/admin/clients", icon: Users },
      { name: "Projects", href: "/admin/projects", icon: FolderKanban },
      { name: "Calendar", href: "/admin/calendar", icon: Calendar },
      { name: "Galleries", href: "/admin/galleries", icon: GalleryHorizontalEnd },
      { name: "Quotes", href: "/admin/quotes", icon: FileText },
      { name: "Invoices", href: "/admin/invoices", icon: Receipt },
      { name: "Payments", href: "/admin/payments", icon: WalletCards },
      { name: "Contracts", href: "/admin/contracts", icon: FileSignature },
    ],
  },
  {
    label: "Publishing",
    items: [
      { name: "Public portfolio", href: "/admin/portfolio", icon: Sparkles },
    ],
  },
  {
    label: "Settings",
    items: [
      { name: "Settings", href: "/admin/settings", icon: Settings2 },
    ],
  },
];

function NavLink({
  item,
  isActive,
  badgeCount = 0,
  onClick,
  disabled = false,
}: {
  item: NavItem;
  isActive: boolean;
  badgeCount?: number;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const Icon = item.icon;
  const className = `group flex min-h-10 items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring ${
    disabled
      ? "cursor-not-allowed text-sidebar-foreground/35"
      : isActive
        ? "text-sidebar-foreground/75 outline -outline-offset-1 outline-sidebar-primary/90 hover:text-sidebar-foreground dark:outline-sidebar-primary/65"
        : "text-sidebar-foreground/75 hover:bg-sidebar-foreground/5 hover:text-sidebar-foreground"
  }`;
  const content = (
    <>
      <div className="flex items-center gap-3">
        <Icon className={`h-4 w-4 shrink-0 transition-colors ${disabled ? "text-sidebar-foreground/30" : "text-sidebar-foreground/60 group-hover:text-sidebar-foreground"}`} />
        <span>{item.name}</span>
      </div>
      {badgeCount > 0 && (
        <Badge
          variant="outline"
          className="ml-auto h-5 min-w-5 rounded-md px-1.5 text-[11px] font-medium tabular-nums"
        >
          {badgeCount}
        </Badge>
      )}
    </>
  );

  if (disabled) {
    return <div className={className} aria-disabled="true">{content}</div>;
  }

  return (
    <Link href={item.href} onClick={onClick} className={className} aria-current={isActive ? "location" : undefined}>
      {content}
    </Link>
  );
}

function SidebarContent({
  pathname,
  badgeCounts,
  onNavigate,
}: {
  pathname: string;
  badgeCounts: Record<string, number>;
  onNavigate?: () => void;
}) {
  return (
    <div className="flex h-full flex-col bg-sidebar text-sidebar-foreground">
      {/* Brand */}
      <div className={`${workspaceHeaderClassName} px-4`}>
        <Link
          href="/admin"
          onClick={onNavigate}
          className="flex min-w-0 flex-1 items-center gap-3 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground shadow-sm">
            K
          </span>
          <div className="flex flex-col">
            <span className="text-sm font-semibold leading-none tracking-tight">KIPSMTHN</span>
            <span className="text-[10px] font-normal text-muted-foreground mt-0.5">Creative OS</span>
          </div>
          <Badge variant="secondary" className="ml-auto shrink-0 rounded-md border border-sidebar-border bg-background/60 px-1.5 py-0 text-[10px] font-medium text-muted-foreground">
            v2.0
          </Badge>
        </Link>
      </div>

      {/* Nav List */}
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-6 flex flex-col gap-6">
        {navSections.map((section) => (
          <div key={section.label} className="space-y-2">
            <p className="px-3 text-[10px] font-semibold tracking-[0.12em] uppercase text-sidebar-foreground/60">
              {section.label}
            </p>
            <div className="space-y-1">
              {section.items.map((item) => {
                const isActive = pathname === item.href ||
                  (item.href !== "/admin" && pathname.startsWith(`${item.href}/`));
                const count = badgeCounts[item.href] ?? 0;

                return (
                  <NavLink
                    key={item.href}
                    item={item}
                    isActive={isActive}
                    badgeCount={count}
                    onClick={onNavigate}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Footer Info */}
      <div className="space-y-2 border-t border-sidebar-border p-3">
        <div className="flex items-center rounded-lg px-2 py-2">
          <Link
            href="/"
            className="flex min-h-9 items-center gap-2 rounded-md px-2 text-xs font-medium text-sidebar-foreground/65 transition-colors hover:bg-sidebar-foreground/5 hover:text-sidebar-foreground"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Public Website</span>
          </Link>
        </div>
      </div>

    </div>
  );
}

function AdminLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { content: splitViewContent } = useSplitView();
  const { data: session, isPending: authPending } = authClient.useSession();
  const [badgeCounts, setBadgeCounts] = useState<Record<string, number>>({});
  const bootstrapStarted = useRef(false);

  // Keep local development bypass support
  const localAuthBypass =
    (typeof window !== "undefined" &&
      process.env.NODE_ENV === "development" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1" ||
        window.location.hostname.endsWith(".run.app") ||
        window.location.hostname.includes("aistudio")) &&
      document.cookie.includes("local-auth-bypass=1")) ||
    (typeof window === "undefined" &&
      process.env.NODE_ENV === "development" &&
      pathname.startsWith("/admin"));

  const isAuthenticated = localAuthBypass || Boolean(session?.user);

  useEffect(() => {
    if (
      authPending ||
      !localAuthBypass ||
      session?.user ||
      bootstrapStarted.current
    ) {
      return;
    }

    bootstrapStarted.current = true;
    void fetch("/api/dev-auth/bootstrap", {
      method: "POST",
      credentials: "include",
    })
      .then((response) => {
        if (response.ok) {
          window.location.reload();
        } else {
          console.error("Local auth bootstrap failed with status:", response.status);
        }
      })
      .catch((error) => console.error("Local auth bootstrap request failed:", error));
  }, [authPending, localAuthBypass, session?.user]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setMobileOpen(false);
    }

    window.addEventListener("keydown", handleEscape);
    return () => window.removeEventListener("keydown", handleEscape);
  }, [mobileOpen]);

  useEffect(() => {
    if (!isAuthenticated) {
      setBadgeCounts({});
      return;
    }

    let cancelled = false;

    const refreshBadgeCounts = () => {
      fetchBadgeCounts().then((counts) => {
        if (!cancelled) setBadgeCounts(counts);
      });
    };

    refreshBadgeCounts();
    window.addEventListener('focus', refreshBadgeCounts);
    window.addEventListener('pageshow', refreshBadgeCounts);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', refreshBadgeCounts);
      window.removeEventListener('pageshow', refreshBadgeCounts);
    };
  }, [isAuthenticated, session?.user?.id]);

  const activeMobileItem = mobilePrimaryItems.find((item) => pathname === item.href || (item.href !== "/admin" && pathname.startsWith(`${item.href}/`)));
  const showMobileNavigation = !["/admin/login", "/admin/onboarding"].includes(pathname);

  return (
    <div className="admin-app-shell flex min-h-dvh bg-background text-foreground selection:bg-primary/20">
      {/* Desktop Fixed Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-sidebar-border bg-sidebar lg:flex border-sidebar-border/80">
        <SidebarContent pathname={pathname} badgeCounts={badgeCounts} />
      </aside>

      {/* Command Palette */}
      <CommandPalette />

      {/* Main Workspace Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-[260px]">
        {/* Top Header */}
        <header className={`${workspaceHeaderClassName} sticky top-0 z-20 justify-between bg-background/90 px-4 backdrop-blur-xl sm:px-6`}>
          <div className="flex items-center gap-3">
            {/* Mobile Nav Trigger */}
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden h-9 w-9"
                  aria-label="Toggle navigation menu"
                  aria-expanded={mobileOpen}
                >
                  <Menu className="h-5 w-5" aria-hidden="true" />
                  <span className="sr-only">Toggle navigation menu</span>
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[280px] border-r border-sidebar-border bg-sidebar p-0 text-sidebar-foreground">
                <SheetHeader className="sr-only">
                  <SheetTitle>Navigation Menu</SheetTitle>
                </SheetHeader>
                <SidebarContent
                  pathname={pathname}
                  badgeCounts={badgeCounts}
                  onNavigate={() => setMobileOpen(false)}
                />
              </SheetContent>
            </Sheet>

            {/* Breadcrumb Section Indicator */}
            <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Creative Platform</span>
              <span>/</span>
              <span className="capitalize">
                {pathname === "/admin"
                  ? "Command Center"
                  : pathname.replace("/admin/", "").split("/")[0]}
              </span>
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-2">
            <KeyboardShortcuts />
            <ThemeToggle compact />
            <Separator orientation="vertical" className="h-5 mx-1" />
            <ProfileMenu showLabel />
          </div>
        </header>

        {/* Content Body with optional SplitView */}
        <div className="flex-1 flex">
          <main
            data-admin-content
            className={`min-w-0 flex-1 ${showMobileNavigation ? "pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0" : ""} ${
              splitViewContent ? "lg:w-[65%]" : "w-full"
            }`}
          >
            {children}
          </main>

          {splitViewContent && (
            <aside className="hidden lg:block lg:w-[35%] border-l bg-card p-6 overflow-y-auto">
              {splitViewContent}
            </aside>
          )}
        </div>
      </div>

      {showMobileNavigation && <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label="Primary workspace navigation">
        <div className="grid h-14 grid-cols-5">
          {mobilePrimaryItems.map((item) => {
            const Icon = item.icon;
            const active = activeMobileItem?.href === item.href;
            return (
              <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className={`flex min-w-0 flex-col items-center justify-center gap-1 px-1 text-[10px] font-medium ${active ? "text-primary" : "text-muted-foreground"}`}>
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span className="max-w-full truncate">{item.name}</span>
              </Link>
            );
          })}
          <Button type="button" variant="ghost" aria-label="More workspace navigation" aria-haspopup="dialog" onClick={() => setMobileOpen(true)} className="flex h-full min-w-0 flex-col items-center justify-center gap-1 rounded-none px-1 text-[10px] font-medium text-muted-foreground">
            <More className="h-5 w-5" aria-hidden="true" />
            <span>More</span>
          </Button>
        </div>
      </nav>}
    </div>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SplitViewProvider>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </SplitViewProvider>
  );
}
