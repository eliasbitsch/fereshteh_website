import type { NextConfig } from "next";
import { siteConfig } from "./src/config/site";

/** Folders that are mounted into the container and change while it runs. */
const UPLOADS = [
  "projects-jpg",
  "projects-thumbnails",
  "thumbnails",
  "profile-picture",
  "documents",
];

/** Inline scripts are needed: Next.js starts the page with them. */
const policy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${siteConfig.analytics}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  `connect-src 'self' ${siteConfig.analytics}`,
  `frame-src ${siteConfig.analytics}`,
  "frame-ancestors 'self'",
  "form-action 'self'",
  "base-uri 'self'",
  "object-src 'none'",
].join("; ");

const securityHeaders = [
  // The development server needs more rights (eval, web sockets).
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Content-Security-Policy", value: policy }]
    : []),
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
];

const config: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: import.meta.dirname,
  // Content is mounted at runtime and must never end up in the image.
  outputFileTracingExcludes: {
    "/*": ["public/**", "src/content/**", "tests/**", ".git/**"],
  },
  poweredByHeader: false,
  devIndicators: false,
  images: {
    formats: ["image/avif", "image/webp"],
    qualities: [75, 85],
    localPatterns: [
      { pathname: "/projects-thumbnails/**" },
      { pathname: "/thumbnails/**" },
      { pathname: "/profile-picture/**" },
    ],
  },
  rewrites: async () => [
    // Only files (with an extension): /projects/<title> is a page.
    {
      source: "/projects/:file(.*\\.[pP][dD][fF])",
      destination: "/uploads/projects/:file",
    },
    {
      source: "/icons/:file(skill-.*)",
      destination: "/uploads/documents/icons/:file",
    },
    ...UPLOADS.map((folder) => ({
      source: `/${folder}/:path*`,
      destination: `/uploads/${folder}/:path*`,
    })),
  ],
  headers: async () => [{ source: "/:path*", headers: securityHeaders }],
};

export default config;
