import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HeroContent } from "@/components/hero-content/hero-content";

describe("HeroContent", () => {
  it("shows signed out state when no session is active", () => {
    render(
      <HeroContent
        isAuthenticated={false}
        currentUserLabel="No active session"
      />,
    );

    expect(screen.getByText("Signed out")).toBeInTheDocument();
    expect(screen.getByText("No active session")).toBeInTheDocument();
  });

  it("shows authenticated state and current user label", () => {
    render(
      <HeroContent isAuthenticated currentUserLabel="brother@example.com" />,
    );

    expect(screen.getByText("Authenticated")).toBeInTheDocument();
    expect(screen.getByText("brother@example.com")).toBeInTheDocument();
  });
});
