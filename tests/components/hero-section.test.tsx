import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HeroSection } from "~/app/(site)/_components/hero-section";

const hero = {
  name: "Fereshteh Hosseini",
  bio: "Architect and Designer",
  availableForWork: true,
  showResumeButton: true,
};

describe("HeroSection", () => {
  it("shows the name as the main heading", () => {
    render(<HeroSection hero={hero} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Fereshteh Hosseini"
    );
    expect(screen.getByText("Architect and Designer")).toBeInTheDocument();
  });

  it("shows badge and resume only when they are switched on", () => {
    const { rerender } = render(<HeroSection hero={hero} />);
    expect(screen.getByText("Available for work")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get resume" })).toHaveAttribute(
      "href",
      "/documents/cv_Fereshteh_Hosseini.pdf"
    );
    rerender(
      <HeroSection
        hero={{ ...hero, availableForWork: false, showResumeButton: false }}
      />
    );
    expect(screen.queryByText("Available for work")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
