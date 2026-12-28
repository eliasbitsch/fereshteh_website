export function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="mb-6 text-2xl font-semibold tracking-tight text-balance sm:mb-8 md:mb-10 md:text-3xl">
      {children}
    </h2>
  );
}
