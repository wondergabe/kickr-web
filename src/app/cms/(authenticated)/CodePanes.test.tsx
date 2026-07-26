import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CodePanes, CodePreview } from "./CodePanes";

function field(label: string) {
  return screen.getByRole("textbox", { name: new RegExp(label, "i") });
}

describe("CodePanes", () => {
  it("shows a pane for each of the four fields", () => {
    render(<CodePanes html="" css="" js="" jsonLd="" onChange={vi.fn()} />);
    for (const label of ["HTML", "CSS", "JavaScript", "JSON-LD"]) {
      expect(field(label)).toBeTruthy();
    }
  });

  it("reports edits by field name", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<CodePanes html="" css="" js="" jsonLd="" onChange={onChange} />);
    await user.type(field("CSS"), "h");
    expect(onChange).toHaveBeenCalledWith("css", "h");
  });

  // The operator sees this before saving, not after a rejected round-trip.
  it("shows the JSON error inline while typing", () => {
    render(<CodePanes html="" css="" js="" jsonLd="{nope}" onChange={vi.fn()} />);
    expect(screen.getByRole("alert").textContent).toBeTruthy();
  });

  it("shows no error for valid or empty JSON-LD", () => {
    const { rerender } = render(
      <CodePanes html="" css="" js="" jsonLd="" onChange={vi.fn()} />,
    );
    expect(screen.queryByRole("alert")).toBeNull();
    rerender(<CodePanes html="" css="" js="" jsonLd='{"@type":"HowTo"}' onChange={vi.fn()} />);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  // CSS that fails cssProblem is scoped to "" at render — the live page gets no
  // styles at all — but it still saves and still looks fine in CodePreview,
  // which interpolates it raw. Without this, the operator has no way to find
  // out why the published page came out unstyled.
  it("shows the CSS problem inline instead of silently dropping the styles", () => {
    render(
      <CodePanes
        html=""
        css='@import url("https://fonts.example/font.css");'
        js=""
        jsonLd=""
        onChange={vi.fn()}
      />,
    );
    expect(screen.getByRole("alert").textContent).toMatch(/@import/i);
  });

  it("shows no CSS error for ordinary css", () => {
    render(
      <CodePanes html="" css=".hero { padding: 2rem }" js="" jsonLd="" onChange={vi.fn()} />,
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("CodePreview", () => {
  it("runs in a sandboxed iframe that allows scripts and nothing else", () => {
    const { container } = render(
      <CodePreview slug="g" html="<h2>Hi</h2>" css="" js="" />,
    );
    const frame = container.querySelector("iframe")!;
    expect(frame.getAttribute("sandbox")).toBe("allow-scripts");
  });

  // allow-same-origin alongside allow-scripts would let the previewed page
  // reach back into the CMS document and defeat the sandbox entirely.
  it("never grants same-origin access", () => {
    const { container } = render(<CodePreview slug="g" html="" css="" js="" />);
    expect(container.querySelector("iframe")!.getAttribute("sandbox")).not.toContain(
      "allow-same-origin",
    );
  });

  it("includes the author's html, css and js in the document it renders", () => {
    const { container } = render(
      <CodePreview slug="g" html="<h2>Hi</h2>" css="h2{color:red}" js="window.x=1" />,
    );
    const doc = container.querySelector("iframe")!.getAttribute("srcdoc")!;
    expect(doc).toContain("<h2>Hi</h2>");
    expect(doc).toContain("h2{color:red}");
    expect(doc).toContain("window.x=1");
  });
});
