import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { SiteFrame } from "./site-frame";

vi.mock("./app-header", () => ({ AppHeader: () => <header>top</header> }));
vi.mock("./app-footer", () => ({ AppFooter: () => <footer>bottom</footer> }));

describe("SiteFrame", () => {
  it("fills the screen so the footer sits at the bottom of short pages", () => {
    render(
      <SiteFrame>
        <main>short page</main>
      </SiteFrame>
    );
    const header = screen.getByRole("banner");
    const footer = screen.getByRole("contentinfo");
    const body = screen.getByRole("main").parentElement;
    const frame = header.parentElement;
    expect(frame).toHaveClass("flex", "min-h-dvh", "flex-col");
    expect(body).toHaveClass("flex-1");
    expect(body?.parentElement).toBe(frame);
    expect(footer.parentElement).toBe(frame);
    expect(frame?.lastElementChild).toBe(footer);
    expect(frame?.firstElementChild).toBe(header);
  });
});
