import SectionHead from "@/components/ui/SectionHead";
import { projects } from "@/content/site";

import WorkMosaic from "./WorkMosaic";

export default function Work() {
  return (
    <section id="work" className="group/section relative py-20 sm:py-28 lg:py-36">
      <div className="shell">
        <SectionHead
          index="3"
          label="Selected work"
          heading={"Things I built\nand finished."}
          aside={`${projects.length} projects`}
          className="max-w-6xl"
        />

        <div className="mt-14 sm:mt-20">
          <WorkMosaic projects={projects} />
        </div>
      </div>
    </section>
  );
}
