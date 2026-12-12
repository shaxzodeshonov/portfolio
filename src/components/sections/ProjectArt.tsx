import Image from "next/image";

import type { Project } from "@/content/site";

/** A project's picture: its screenshot, or a drawn stand-in when nothing is deployed. */
export default function ProjectArt({ project, sizes }: { project: Project; sizes: string }) {
  const p = project.preview;
  if ("image" in p) {
    return <Image src={p.image} alt={p.alt} fill sizes={sizes} className="object-cover object-top" />;
  }
  return p.drawn === "removebg" ? <RemoveBgDrawing /> : <MarketNexusDrawing />;
}

/** removebg has no hosted demo by design; draw the before/after instead. */
function RemoveBgDrawing() {
  return (
    <div className="absolute inset-0 grid grid-cols-2">
      <div className="relative bg-[radial-gradient(120%_90%_at_30%_20%,#9fb7d9,#3d5a80_55%,#1d2d44)]">
        <Subject />
      </div>
      <div className="relative bg-[repeating-conic-gradient(#e7e2d8_0_25%,#fbfaf7_0_50%)] bg-[length:28px_28px]">
        <Subject />
      </div>
      <span className="absolute inset-y-0 left-1/2 w-[3px] -translate-x-1/2 bg-[#f7f5f0] shadow-[0_0_0_1px_rgba(0,0,0,0.3)]" />
      <span className="absolute bottom-4 left-4 rounded-full bg-black/70 px-3 py-1 font-mono text-[0.7rem] text-white">photo.jpg</span>
      <span className="absolute bottom-4 right-4 rounded-full bg-black/70 px-3 py-1 font-mono text-[0.7rem] text-white">photo.png · transparent</span>
    </div>
  );
}

function Subject() {
  return (
    <span className="absolute bottom-0 left-1/2 h-[78%] w-[52%] -translate-x-1/2">
      <span className="absolute left-1/2 top-0 h-[34%] w-[42%] -translate-x-1/2 rounded-full bg-[radial-gradient(circle_at_40%_35%,#f5c9a5,#c98a62)]" />
      <span className="absolute bottom-0 left-0 h-[62%] w-full rounded-t-[45%] bg-[linear-gradient(160deg,#ff7a3d,#c2410c)]" />
    </span>
  );
}

/** MarketNexus is a desktop Qt app; draw its main window. */
function MarketNexusDrawing() {
  return (
    <div className="absolute inset-0 bg-[linear-gradient(150deg,#2a2724,#141311)] p-[6%]">
      <div className="flex h-full flex-col overflow-hidden rounded-lg bg-[#f7f5f0] shadow-[0_20px_50px_rgba(17,17,17,0.25)]">
        <div className="flex items-center gap-1.5 bg-[#2b2b2b] px-3 py-2">
          <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
          <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
          <span className="ml-3 font-mono text-[0.65rem] text-white/70">MarketNexus — Customer</span>
        </div>
        <div className="grid flex-1 grid-cols-[26%_1fr]">
          <div className="space-y-2 bg-[#ece8df] p-3">
            {["Browse", "Cart · 3", "Orders", "Account"].map((t, i) => (
              <div key={t} className={`rounded px-2 py-1.5 font-mono text-[0.62rem] ${i === 0 ? "bg-[#111] text-white" : "text-[#555]"}`}>
                {t}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 content-start gap-2.5 p-3">
            {["#ff5a1f", "#2448c8", "#3f8f5a", "#c9a227", "#8e3fd1", "#111111"].map((c) => (
              <div key={c} className="rounded-md bg-white p-1.5 shadow-sm">
                <div className="aspect-[4/3] rounded" style={{ background: `linear-gradient(140deg, ${c}, ${c}88)` }} />
                <div className="mt-1.5 h-1.5 w-3/4 rounded bg-black/20" />
                <div className="mt-1 h-1.5 w-1/3 rounded bg-accent/70" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
