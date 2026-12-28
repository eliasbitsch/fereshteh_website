import { type IconComponent, Icons } from "~/components/icons";
import type { ContentData } from "~/lib/content";
import { getSocialLinks } from "~/lib/social-links";
import { LocationCard } from "./location-card";
import { SectionHeading } from "./section-heading";
import { SkillsCard } from "./skills-card";

type AboutSectionProps = Pick<
  ContentData,
  "about" | "location" | "skills" | "site"
>;

export function AboutSection({
  about,
  location,
  skills,
  site,
}: AboutSectionProps) {
  const links = getSocialLinks(site);
  return (
    <section
      className="container max-w-6xl scroll-mt-20 sm:scroll-mt-24"
      id="about"
    >
      <SectionHeading>{about.title}</SectionHeading>
      <p className="mb-8 max-w-3xl whitespace-pre-line text-pretty text-base text-muted-fg leading-relaxed">
        {about.description}
      </p>
      <div className="reveal grid gap-4 md:grid-cols-2">
        <div className="grid min-w-0 gap-4">
          {links.length > 0 ? (
            <div className="flex flex-col gap-4 rounded-xl border p-5 lg:p-6">
              <CardTitle Icon={Icons.Link}>Connect</CardTitle>
              <ul className="flex flex-col">
                {links.map((link) => (
                  <li key={link.href}>
                    <a
                      className="-mx-2 flex items-center gap-3 rounded-md px-2 py-2 text-muted-fg outline-hidden transition-colors hover:text-fg focus-visible:ring-2 focus-visible:ring-primary"
                      data-umami-event="social-click"
                      data-umami-event-label={link.label}
                      href={link.href}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      <link.icon className="size-4" />
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {skills.length > 0 ? (
            <SkillsCard
              skills={skills}
              title={<CardTitle Icon={Icons.Zap}>Skills</CardTitle>}
            />
          ) : null}
        </div>
        <LocationCard
          title={
            <CardTitle Icon={Icons.MapPin}>
              {[location.city, location.country].filter(Boolean).join(", ")}
            </CardTitle>
          }
        />
      </div>
    </section>
  );
}

function CardTitle({
  Icon,
  children,
}: {
  Icon: IconComponent;
  children: React.ReactNode;
}) {
  return (
    <h3 className="flex items-center gap-2 text-sm">
      <Icon className="size-4" />
      {children}
    </h3>
  );
}
