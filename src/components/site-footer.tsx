import { siteConfig } from "~/config/site";
import { getSocialLinks } from "~/lib/social-links";
import { getContent } from "~/server/content";
import { LinkButton } from "./ui/button";
import { Tooltip } from "./ui/tooltip";

export function SiteFooter() {
  const { site } = getContent();
  return (
    <footer className="container my-12 flex flex-col items-center gap-6">
      <div className="flex flex-wrap items-center justify-center gap-4">
        {getSocialLinks(site).map((link) => (
          <Tooltip key={link.href} label={link.label}>
            <LinkButton
              aria-label={link.label}
              data-umami-event="social-click"
              data-umami-event-label={link.label}
              href={link.href}
              rel="noopener noreferrer"
              size="icon"
              target="_blank"
              variant="outline"
            >
              <link.icon className="size-5" />
            </LinkButton>
          </Tooltip>
        ))}
      </div>
      <p className="text-center text-muted-fg text-sm">
        © {new Date().getFullYear()} by {site.name || siteConfig.name}. All
        rights reserved.
      </p>
    </footer>
  );
}
