"use client";

import { useEffect, useRef, useState } from "react";

import { identity } from "@/content/site";
import { gsap } from "@/lib/gsap";

export const NAV_LINKS = [
  { href: "#work", label: "Work", index: "3" },
  { href: "#chess", label: "Mate in one", index: "4" },
  { href: "#signal", label: "Signal", index: "5" },
  { href: "#contact", label: "Contact", index: "7" },
];

export default function Nav() {
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const lastY = useRef(0);

  // Hide the bar on downward scroll, bring it back on upward — standard, and
  // it buys back vertical space on short mobile viewports.
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setHidden(y > 240 && y > lastY.current);
      lastY.current = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close on Escape, and lock the page behind the overlay.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    const el = menuRef.current;
    if (!el || !open) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        el.querySelectorAll("[data-menu-item]"),
        { yPercent: 110, opacity: 0 },
        { yPercent: 0, opacity: 1, stagger: 0.06, duration: 0.7, ease: "expo.out", delay: 0.1 }
      );
    }, el);
    return () => ctx.revert();
  }, [open]);

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-[120] transition-transform duration-500 ease-[var(--ease-out-expo)] ${
          hidden && !open ? "-translate-y-full" : "translate-y-0"
        }`}
      >
        <div className="bg-paper/70 backdrop-blur-md">
          <div className="shell flex h-12 items-center justify-end gap-6 sm:h-14 md:justify-center">
            <nav aria-label="Sections" className="relative hidden items-center gap-8 px-8 py-2 md:flex">
              {/* A pill outlined in a sparse line of small round dots. The bar is
                  36px tall (links 20px + py-2), so the radius is half of the
                  34px box inside the 1px inset. */}
              <svg aria-hidden="true" className="pointer-events-none absolute inset-px h-[calc(100%-2px)] w-[calc(100%-2px)] overflow-visible">
                <rect
                  width="100%"
                  height="100%"
                  rx="17"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeDasharray="0 12"
                  className="text-ink/40"
                />
              </svg>
              {NAV_LINKS.map((link) => (
                // Same idea as the section markers: a bullet by default, the
                // number only while you're pointing at it.
                <a
                  key={link.href}
                  href={link.href}
                  className="group/link relative -my-3 inline-flex min-h-11 items-center gap-2 py-3 text-[0.95rem] text-muted transition-colors hover:text-ink"
                >
                  <span
                    aria-hidden="true"
                    className="relative inline-flex h-4 w-4 shrink-0 items-center justify-start"
                  >
                    <span className="absolute left-0 text-dim transition-opacity duration-300 group-hover/link:opacity-0">
                      •
                    </span>
                    <span className="numeric absolute left-0 text-[0.7rem] leading-none text-accent-ink opacity-0 transition-opacity duration-300 group-hover/link:opacity-100">
                      {link.index}
                    </span>
                  </span>
                  {link.label}
                </a>
              ))}
            </nav>

            <div className="flex items-center md:hidden">
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-controls="mobile-menu"
                className="-mr-2 flex h-11 w-11 items-center justify-center md:hidden"
              >
                <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
                <span aria-hidden="true" className="relative block h-3 w-6">
                  <span
                    className={`absolute left-0 block h-px w-6 bg-ink transition-transform duration-300 ${
                      open ? "top-1.5 rotate-45" : "top-0"
                    }`}
                  />
                  <span
                    className={`absolute left-0 block h-px w-6 bg-ink transition-transform duration-300 ${
                      open ? "top-1.5 -rotate-45" : "top-3"
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {open ? (
        <div
          id="mobile-menu"
          ref={menuRef}
          className="fixed inset-0 z-[110] flex flex-col justify-center bg-paper px-6 pb-16 pt-24 md:hidden"
        >
          <div className="blueprint-grid pointer-events-none absolute inset-0" />
          <nav aria-label="Sections" className="relative">
            <ul className="space-y-1">
              {NAV_LINKS.map((link) => (
                <li key={link.href} className="overflow-hidden">
                  <a
                    data-menu-item
                    href={link.href}
                    onClick={() => setOpen(false)}
                    className="display flex items-baseline gap-4 py-2 text-[12vw] text-ink"
                  >
                    {/* No hover on touch, so the number is simply shown. */}
                    <span className="numeric text-xs text-accent-ink">{link.index}</span>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
          <div className="relative mt-12 border-t border-line pt-6">
            <p className="label">{identity.availability.label}</p>
            <a
              href={`mailto:${identity.email}`}
              className="mt-1 inline-flex min-h-11 items-center text-sm text-accent-ink"
            >
              {identity.email}
            </a>
          </div>
        </div>
      ) : null}
    </>
  );
}
