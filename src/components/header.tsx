"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { List, SignIn as LogIn, SignOut as LogOut } from "@phosphor-icons/react";
import ThemeToggle from "@/components/ThemeToggle";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const publicLinks = [
  { label: "Platform", href: "/#platform" },
  { label: "Workflow", href: "/#workflow" },
  { label: "Work", href: "/#work" },
  { label: "Get started", href: "/#pricing" },
];

export default function Header() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const isSignedIn = Boolean(session?.user);

  async function handleSignOut() {
    await authClient.signOut();
    router.push("/");
  }

  return (
    <header className="ui-header">
      <div className="ui-shell">
        <nav aria-label="Main navigation" className="flex min-w-0 items-center justify-between gap-1 rounded-2xl border border-slate-200/70 bg-white/80 px-3 py-3 shadow-sm backdrop-blur-xl dark:border-white/10 dark:bg-zinc-950/70 sm:px-6">
          <Link href="/" className="ui-logo min-w-0 truncate text-base font-semibold tracking-[0.2em] text-slate-900 dark:text-white sm:text-lg sm:tracking-[0.35em]">
            KIPSMTHN
          </Link>
          <div className="hidden items-center gap-8 text-sm font-medium text-slate-500 dark:text-zinc-400 md:flex">
            {publicLinks.map(({ href, label }) => <Link key={href} href={href} className="ui-nav-link transition hover:text-primary">{label}</Link>)}
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-3">
            {!isPending && (isSignedIn ? (
              <>
                <Link href="/admin" className="hidden rounded-full border border-slate-200 px-4 py-2 text-sm font-medium sm:inline-flex">Dashboard</Link>
                <button type="button" onClick={handleSignOut} className="hidden items-center gap-2 rounded-full border border-slate-200 px-4 py-2 text-sm font-medium md:inline-flex">
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" /> Sign out
                </button>
              </>
            ) : (
              <>
                <Link href="/sign-in" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium md:min-h-0">
                  <LogIn className="hidden h-3.5 w-3.5 sm:block md:hidden" aria-hidden="true" /> Sign in
                </Link>
                <Button asChild variant="primary" size="sm" className="hidden md:inline-flex"><Link href="/sign-up">Get started</Link></Button>
              </>
            ))}
            <div className="hidden md:block"><ThemeToggle /></div>
            <div className="md:hidden [&_button]:size-11"><ThemeToggle compact /></div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="size-11 md:hidden" aria-label="Open site menu">
                  <List className="size-5" aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                {publicLinks.map(({ href, label }) => (
                  <DropdownMenuItem key={href} asChild className="min-h-11">
                    <Link href={href}>{label}</Link>
                  </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                {isSignedIn ? (
                  <>
                    <DropdownMenuItem asChild className="min-h-11"><Link href="/admin">Dashboard</Link></DropdownMenuItem>
                    <DropdownMenuItem className="min-h-11" onSelect={() => void handleSignOut()}>Sign out</DropdownMenuItem>
                  </>
                ) : !isPending && (
                  <DropdownMenuItem asChild className="min-h-11"><Link href="/sign-up">Create an account</Link></DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </nav>
      </div>
    </header>
  );
}
