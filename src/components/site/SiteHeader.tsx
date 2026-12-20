import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X, ArrowRight } from "lucide-react";
import { BrandLogo } from "./Brand";
import { CurrencySelect } from "@/components/CurrencySelect";
import { ThemeToggle } from "@/components/ThemeToggle";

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
  const menuRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Escape closes the menu, Tab stays inside it, and the page behind cannot scroll.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    function focusables(): HTMLElement[] {
      const node = menuRef.current;
      if (!node) return [];
      return Array.from(node.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), select:not([disabled])')).filter(
        (el) => el.offsetParent !== null,
      );
    }
    const timer = window.setTimeout(() => focusables()[0]?.focus(), 30);
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        window.setTimeout(() => buttonRef.current?.focus(), 0);
        return;
      }
      if (event.key !== "Tab") return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  function closeMenu() {
    setOpen(false);
    window.setTimeout(() => buttonRef.current?.focus(), 0);
  }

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
              className="inline-flex min-h-11 items-center rounded-lg px-3 text-[15px] font-medium text-secondary-foreground transition-colors hover:bg-secondary hover:text-foreground"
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
            className="inline-flex min-h-11 items-center rounded-lg px-4 text-[15px] font-medium text-charcoal transition-colors hover:bg-secondary"
          >
            Sign in
          </Link>
          <Link to="/auth" className="btn-primary">
            Get started
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex items-center gap-1.5 lg:hidden">
          <ThemeToggle />
          <button
            ref={buttonRef}
            type="button"
            onClick={() => (open ? closeMenu() : setOpen(true))}
            className="grid h-11 w-11 place-items-center rounded-lg text-foreground transition-colors hover:bg-secondary"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" ref={menuRef} className="border-t border-border bg-card lg:hidden">
          <nav className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-3" aria-label="Mobile">
            <div className="grid grid-cols-2 gap-1">
              {LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-secondary-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  {link.label}
                </a>
              ))}
            </div>
            <div className="mt-1 flex flex-col gap-2">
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
