import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PortfolioCard } from "~/app/(site)/_components/portfolio-card";

const project = {
  key: "test-project",
  title: "Test Project",
  subtitle: "A test project subtitle",
  pdfPath: "/projects/test-project.pdf",
  coverPath: null,
};

describe("PortfolioCard", () => {
  it("shows title and subtitle", () => {
    render(<PortfolioCard project={project} />);
    expect(screen.getByText("Test Project")).toBeInTheDocument();
    expect(screen.getByText("A test project subtitle")).toBeInTheDocument();
  });

  it("links to the project page", () => {
    render(<PortfolioCard project={project} />);
    expect(screen.getByRole("link")).toHaveAttribute(
      "href",
      "/projects/Test%20Project"
    );
  });
});
