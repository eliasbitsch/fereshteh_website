import type { Metadata } from "next";
import { Analytics } from "~/components/analytics";
import { SiteFooter } from "~/components/site-footer";
import { SiteHeader } from "~/components/site-header";
import { siteConfig } from "~/config/site";
import { getContent } from "~/server/content";

export function generateMetadata(): Metadata {
  const { site } = getContent();
  const title = site.name || siteConfig.name;
  return {
    description: site.description,
    alternates: { canonical: "/" },
    openGraph: {
      type: "website",
      url: "/",
      siteName: title,
      title,
      description: site.description,
    },
  };
}

export default function SiteLayout({ children }: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      {children}
      <SiteFooter />
      <Analytics />
    </>
  );
}
