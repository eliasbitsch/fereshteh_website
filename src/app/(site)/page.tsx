import { getContent } from "~/server/content";
import { getProjects } from "~/server/projects";
import { AboutSection } from "./_components/about-me";
import { ExperienceSection } from "./_components/experience-section";
import { HeroSection } from "./_components/hero-section";
import { PortfolioCard } from "./_components/portfolio-card";
import { SectionHeading } from "./_components/section-heading";

/** Always shows what was saved last. */
export const dynamic = "force-dynamic";

export default function Home() {
  const { hero, sections, about, site, location, experiences, skills } =
    getContent();
  const projects = getProjects();
  return (
    <main className="space-y-16 sm:space-y-20 md:space-y-24">
      <HeroSection hero={hero} portraitVersion={site.profilePictureVersion} />
      {projects.length > 0 ? (
        <section
          className="container max-w-6xl scroll-mt-20 sm:scroll-mt-24"
          id="projects"
        >
          <SectionHeading>
            {sections.portfolioTitle || "Projects"}
          </SectionHeading>
          <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2 md:gap-8">
            {projects.map((project, index) => (
              <PortfolioCard
                isEarly={index < 2}
                key={project.key}
                project={project}
              />
            ))}
          </div>
        </section>
      ) : null}
      {experiences.length > 0 ? (
        <ExperienceSection
          experiences={experiences}
          title={sections.experienceTitle || "Experience"}
        />
      ) : null}
      <AboutSection
        about={about}
        location={location}
        site={site}
        skills={skills}
      />
    </main>
  );
}
