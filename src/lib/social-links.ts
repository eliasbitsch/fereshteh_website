import { type IconComponent, Icons } from "~/components/icons";
import type { ContentData } from "./content";

interface SocialLink {
  label: string;
  href: string;
  icon: IconComponent;
}

/** Contact links from the admin area; empty ones are left out. */
export function getSocialLinks({
  email,
  linkedIn,
}: ContentData["site"]): SocialLink[] {
  const links: SocialLink[] = [];
  if (email) {
    const label = /@gmail\.com$/i.test(email) ? "Gmail" : "Email";
    links.push({ label, href: `mailto:${email}`, icon: Icons.Mail });
  }
  if (linkedIn) {
    links.push({ label: "LinkedIn", href: linkedIn, icon: Icons.LinkedIn });
  }
  return links;
}
