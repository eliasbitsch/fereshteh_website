import "~/styles/globals.css";

import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "next-themes";
import { fonts } from "~/config/fonts";
import { siteConfig } from "~/config/site";
import { cx } from "~/lib/cva";

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { template: `%s | ${siteConfig.name}`, default: siteConfig.name },
  keywords: siteConfig.keywords,
  authors: { name: siteConfig.name, url: siteConfig.url },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0c10" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      className={cx(fonts.sans.variable, fonts.mono.variable)}
      data-scroll-behavior="smooth"
      lang="en"
      suppressHydrationWarning
    >
      <body>
        <ThemeProvider
          attribute="class"
          disableTransitionOnChange
          enableSystem
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
