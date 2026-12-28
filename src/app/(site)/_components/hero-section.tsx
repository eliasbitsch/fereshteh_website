import Image from "next/image";
import { Icons } from "~/components/icons";
import { BadgeAnimated } from "~/components/ui/badge-animated";
import { LinkButton } from "~/components/ui/button";
import type { ContentData } from "~/lib/content";

interface HeroSectionProps extends Pick<ContentData, "hero"> {
  portraitVersion?: number;
}

export function HeroSection({ hero, portraitVersion = 1 }: HeroSectionProps) {
  return (
    <section
      className="relative isolate flex scroll-mt-16 items-center justify-center overflow-hidden pt-12 pb-28 sm:pt-16 sm:pb-36 md:pt-20 md:pb-44"
      id="home"
    >
      <GridPattern />
      <SoftLight />
      <div className="container grid max-w-6xl justify-items-center gap-4 text-center">
        <div className="appear bg-muted aspect-[294/359] w-45 overflow-hidden rounded-full sm:w-55 md:w-62.5">
          <Image
            alt={`Portrait of ${hero.name}`}
            className="size-full object-cover"
            height={359}
            preload
            quality={85}
            sizes="(min-width: 768px) 250px, (min-width: 640px) 220px, 180px"
            src={`/profile-picture/fereshteh_portrait.avif?v=${portraitVersion}`}
            width={294}
          />
        </div>
        {hero.availableForWork ? (
          <div className="appear mt-1">
            <BadgeAnimated className="flex items-center gap-2 text-xs sm:text-sm">
              <span
                aria-hidden="true"
                className="bg-success size-2 rounded-full"
              />
              Available for work
            </BadgeAnimated>
          </div>
        ) : null}
        <h1 className="appear text-4xl leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl lg:text-7xl">
          {hero.name}
        </h1>
        <p className="appear text-muted-fg max-w-lg text-base leading-relaxed text-balance whitespace-pre-line">
          {hero.bio}
        </p>
        {hero.showResumeButton ? (
          <LinkButton
            className="appear group mt-2 h-11 rounded-full px-6"
            data-umami-event="resume-download"
            href="/documents/cv_Fereshteh_Hosseini.pdf"
            rel="noopener noreferrer"
            target="_blank"
          >
            <Icons.Download className="size-4" />
            Get resume
          </LinkButton>
        ) : null}
      </div>
      <ScrollHint />
    </section>
  );
}

/** Fades out by itself while scrolling (CSS scroll timeline). */
function ScrollHint() {
  return (
    <div
      aria-hidden="true"
      className="scroll-hint absolute bottom-6 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2"
    >
      <span className="text-muted-fg text-sm font-light">Scroll</span>
      <span className="border-fg/20 flex h-8 w-5 justify-center rounded-full border-2 p-1">
        <span className="animate-scroll-down bg-fg/40 size-1.5 rounded-full motion-reduce:animate-none" />
      </span>
    </div>
  );
}

function GridPattern() {
  return (
    <svg
      aria-hidden="true"
      className="absolute inset-0 -z-10 size-full mask-[radial-gradient(100%_100%_at_top_right,white,transparent)] stroke-white/10"
    >
      <defs>
        <pattern
          height={200}
          id="hero-grid"
          patternUnits="userSpaceOnUse"
          width={200}
          x="50%"
          y={-1}
        >
          <path d="M.5 200V.5H200" fill="none" />
        </pattern>
      </defs>
      <svg className="fill-fg/5 overflow-visible" x="50%" y={-1}>
        <path d="M-200 0H1v201h-201zm800 0h201v201H600zM-400 600h201v201h-201zm600 200h201v201H200z" />
      </svg>
      <rect fill="url(#hero-grid)" height="100%" width="100%" />
    </svg>
  );
}

function SoftLight() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute top-10 left-[calc(50%-4rem)] -z-10 transform-gpu blur-3xl sm:left-[calc(50%-18rem)] lg:top-[calc(50%-30rem)] lg:left-48 xl:left-[calc(50%-24rem)]"
    >
      <div className="hero-light aspect-1108/632 w-277 bg-linear-to-r from-[#80caff] to-[#4f46e5] opacity-20" />
    </div>
  );
}
