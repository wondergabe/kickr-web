"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/brand/Wordmark";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { cn } from "@/lib/cn";

const navLinks = [
  { href: "/", label: "For players" },
  { href: "/host", label: "Host a game" },
  { href: "/facilities", label: "For facilities" },
  // The hub lives at /resources; individual CMS guides are published under
  // /guides/…, so the tab has to light up for both or it goes dark on the very
  // pages it leads to.
  { href: "/resources", label: "Guides", alsoActiveOn: ["/guides"] },
];

function isActive(pathname: string, link: { href: string; alsoActiveOn?: string[] }) {
  if (link.href === "/") return pathname === "/";
  return [link.href, ...(link.alsoActiveOn ?? [])].some((prefix) => pathname.startsWith(prefix));
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/60 bg-background/70 backdrop-blur-xl backdrop-saturate-150 supports-[backdrop-filter]:bg-background/60">
      <Container>
        <div className="flex h-16 items-center justify-between">
          <Wordmark />

          {/* Desktop nav */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-full px-4 py-2 text-sm font-medium transition-colors",
                  isActive(pathname, link)
                    ? "text-brand"
                    : "text-muted hover:text-foreground",
                )}
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="hidden items-center gap-1 md:flex">
            <Button href="/login" variant="ghost" size="sm">
              Log in
            </Button>
            <Button href="/facilities" size="sm">
              List your facility
            </Button>
          </div>

          {/* Mobile toggle */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-foreground hover:bg-foreground/5 md:hidden"
          >
            <MenuIcon open={open} />
          </button>
        </div>
      </Container>

      {/* Mobile nav sheet */}
      {open && (
        <div id="mobile-nav" className="border-t border-border/70 bg-background md:hidden">
          <Container className="flex flex-col gap-1 py-4">
            {navLinks.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className={cn(
                  "rounded-xl px-4 py-3 text-base font-medium transition-colors",
                  isActive(pathname, link)
                    ? "bg-brand/10 text-brand"
                    : "text-foreground hover:bg-foreground/5",
                )}
              >
                {link.label}
              </Link>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-border/70 pt-3">
              <Button
                href="/login"
                variant="secondary"
                size="lg"
                className="w-full"
                onClick={() => setOpen(false)}
              >
                Log in
              </Button>
              <Button
                href="/facilities"
                size="lg"
                className="w-full"
                onClick={() => setOpen(false)}
              >
                List your facility
              </Button>
            </div>
          </Container>
        </div>
      )}
    </header>
  );
}

function MenuIcon({ open }: { open: boolean }) {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {open ? (
        <path
          d="M6 6l12 12M18 6L6 18"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      ) : (
        <path
          d="M4 7h16M4 12h16M4 17h16"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}
