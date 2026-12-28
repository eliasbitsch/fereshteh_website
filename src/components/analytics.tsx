import Script from "next/script";
import { siteConfig } from "~/config/site";

/**
 * Umami. The website id is read when the server runs, so it is not part of the
 * build; without an id (local test version) nothing is loaded.
 */
export function Analytics() {
  const { env } = process;
  const id = env.UMAMI_WEBSITE_ID ?? env["NEXT_PUBLIC_UMAMI_WEBSITE_ID"];
  return id ? (
    <Script
      data-website-id={id}
      src={`${siteConfig.analytics}/script.js`}
      strategy="afterInteractive"
    />
  ) : null;
}
