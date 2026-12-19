import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X, ArrowRight } from "lucide-react";
import { BrandLogo } from "./Brand";
import { CurrencySelect } from "@/components/CurrencySelect";
import { ThemeSelector, ThemeToggle } from "@/components/ThemeToggle";

const LINKS = [
  { label: "Home", href: "/" },
  { label: "Services", href: "/#services" },
  { label: "How it works", href: "/how-it-works" },
  { label: "About", href: "/about" },
  { label: "Help centre", href: "/faq" },
];

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header
      className={`sticky inset-x-0 top-0 z-50 bg-card ${
        scrolled ? "border-b border-border" : "border-b border-transparent"
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <BrandLogo onNavigate={() => setOpen(false)} />

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="rounded-lg px-3 py-2 text-[15px] font-medium text-secondary-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <ThemeToggle />
          <CurrencySelect />
          <Link
            to="/auth"
            className="rounded-lg px-4 py-2.5 text-[15px] font-medium text-charcoal transition-colors hover:bg-secondary"
          >
            Sign in
          </Link>
          <Link to="/auth" className="btn-primary">
            Get started
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="flex items-center gap-1.5 lg:hidden">
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="grid h-10 w-10 place-items-center rounded-lg text-foreground transition-colors hover:bg-secondary"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div className="border-t border-border bg-card lg:hidden">
          <nav className="mx-auto flex max-w-6xl flex-col gap-1 px-4 py-4" aria-label="Mobile">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3 text-[15px] font-medium text-secondary-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                {link.label}
              </a>
            ))}
            <div className="mt-3 rounded-xl border border-border bg-secondary/60 p-3">
              <div className="mb-2 text-xs font-semibold text-muted-foreground">Appearance</div>
              <ThemeSelector />
            </div>
            <div className="mt-3 flex flex-col gap-2">
              <CurrencySelect className="w-full justify-between" />
              <Link
                to="/auth"
                onClick={() => setOpen(false)}
                className="btn-secondary w-full py-3.5"
              >
                Sign in
              </Link>
              <Link to="/auth" onClick={() => setOpen(false)} className="btn-primary w-full py-3.5">
                Get started
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
