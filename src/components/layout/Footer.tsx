import { identity } from "@/content/site";

import FooterName from "./FooterName";

export default function Footer() {
  const year = new Date().getFullYear();
  const profiles = identity.socials.filter((s) => s.href.startsWith("http"));

  return (
    <footer className="relative overflow-hidden border-t border-line">
      <div className="relative mx-auto max-w-[1600px] px-5 pt-16 sm:px-8 sm:pt-24 lg:px-[3.75rem]">
        <p className="label">Write to me</p>
        <a
          href={`mailto:${identity.email}`}
          className="mt-4 inline-block break-all text-[clamp(1.9rem,5.4vw,5rem)] font-medium leading-[1.05] tracking-[-0.035em] text-ink decoration-accent decoration-2 underline-offset-[0.14em] transition-colors hover:text-accent-ink hover:underline sm:break-normal"
        >
          {identity.email}
        </a>

        <ul className="mt-8 flex flex-wrap gap-x-8 gap-y-2">
          {profiles.map((social) => (
            <li key={social.label}>
              <a
                href={social.href}
                target="_blank"
                rel="noreferrer noopener"
                className="group inline-flex min-h-11 items-center gap-2 border-b border-line text-[1.05rem] font-medium text-ink transition-colors hover:border-accent"
              >
                {social.label}
                <span
                  aria-hidden="true"
                  className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent-ink"
                >
                  ↗
                </span>
              </a>
            </li>
          ))}
        </ul>

        <FooterName />
      </div>

      <div className="relative border-t border-line">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-x-8 gap-y-2 px-5 py-5 font-mono text-[0.75rem] uppercase tracking-[0.12em] text-dim sm:px-8 lg:px-[3.75rem]">
          <p>
            © {year} {identity.name}
          </p>
          <p className="hidden sm:block">{identity.location}</p>
          <a href="#top" className="inline-flex min-h-11 items-center gap-1.5 text-ink transition-colors hover:text-accent-ink">
            Back to top <span aria-hidden="true">↑</span>
          </a>
        </div>
      </div>
    </footer>
  );
}
