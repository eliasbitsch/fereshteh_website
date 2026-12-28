"use client";

import { Icons } from "~/components/icons";
import { buttonStyles } from "~/components/ui/button";
import { siteConfig } from "~/config/site";
import { Panel } from "./panel";

export function StatisticsView() {
  return (
    <Panel
      action={
        <a
          className={buttonStyles({ variant: "outline" })}
          href={siteConfig.analyticsShare}
          rel="noopener"
          target="_blank"
        >
          Open in a new tab
          <Icons.ExternalLink className="size-4" />
        </a>
      }
      description="Visitors, pages and downloads. Collected without cookies."
      title="Statistics"
    >
      <iframe
        className="h-[70dvh] min-h-96 w-full rounded-lg border bg-white"
        loading="lazy"
        sandbox="allow-scripts allow-same-origin allow-popups"
        src={siteConfig.analyticsShare}
        title="Visitor statistics"
      />
    </Panel>
  );
}
