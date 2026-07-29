import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { BlockRenderer } from "./BlockRenderer";
import { BLOCK_REGISTRY } from "@/lib/cms/blocks/registry";
import { BLOCK_TYPES, type Block } from "@/lib/cms/blocks/types";

describe("BlockRenderer", () => {
  it("renders a hero's eyebrow, heading, sub-line and CTA", () => {
    const { container } = render(
      <BlockRenderer
        blocks={[
          {
            id: "h1",
            type: "hero",
            eyebrow: "kickr",
            heading: "Play tonight",
            subheading: "Games that actually run.",
            ctaLabel: "Find a game",
            ctaHref: "/games",
            align: "left",
          },
        ]}
      />,
    );

    expect(screen.getByRole("heading", { level: 2, name: "Play tonight" })).toBeInTheDocument();
    expect(screen.getByText("Games that actually run.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Find a game" })).toHaveAttribute("href", "/games");
    // No CTA fields → no button at all.
    expect(container.querySelector("a[href='']")).toBeNull();
  });

  it("stacks the feature grid on phones and splits it only from sm: up", () => {
    const { container } = render(
      <BlockRenderer
        blocks={[
          {
            id: "f1",
            type: "featureGrid",
            heading: "Why kickr",
            columns: 3,
            items: [
              { icon: "calendar", title: "Games that run", text: "Enough players, every time." },
              { icon: "🏟️", title: "Real pitches", text: "Indoor turf, booked and paid for." },
            ],
          },
        ]}
      />,
    );

    const grid = container.querySelector(".grid");
    expect(grid?.className).toContain("sm:grid-cols-2");
    expect(grid?.className).toContain("lg:grid-cols-3");
    // Mobile-first: no unprefixed multi-column class.
    expect(grid?.className).not.toMatch(/(^|\s)grid-cols-/);
    expect(screen.getByText("Real pitches")).toBeInTheDocument();
    // An unknown icon key falls through as an emoji rather than disappearing.
    expect(screen.getByText("🏟️")).toBeInTheDocument();
  });

  it("puts the image column last on desktop when imagePosition is right", () => {
    const { container } = render(
      <BlockRenderer
        blocks={[
          {
            id: "i1",
            type: "imageText",
            imageUrl: "https://cdn.example.com/turf.jpg",
            imagePosition: "right",
            heading: "Indoor turf",
            html: "<p>Booked and paid for.</p>",
          },
        ]}
      />,
    );

    const img = container.querySelector("img");
    expect(img).toHaveAttribute("src", "https://cdn.example.com/turf.jpg");
    expect(img?.className).toContain("w-full");
    expect(img?.className).toContain("h-auto");
    expect(img?.closest("div")?.className).toContain("lg:order-2");
  });

  it("renders FAQ answers into the DOM so the schema stays honest", () => {
    render(
      <BlockRenderer
        blocks={[
          {
            id: "q1",
            type: "faq",
            heading: "Common questions",
            items: [{ q: "How long is a game?", a: "Sixty minutes." }],
          },
        ]}
      />,
    );

    expect(screen.getByText("How long is a game?")).toBeInTheDocument();
    expect(screen.getByText("Sixty minutes.")).toBeInTheDocument();
  });

  it("renders rich text and a CTA banner", () => {
    render(
      <BlockRenderer
        blocks={[
          { id: "r1", type: "richText", html: "<p>Just some words.</p>" },
          {
            id: "c1",
            type: "ctaBanner",
            heading: "Ready to play?",
            ctaLabel: "Get the app",
            ctaHref: "/download",
          },
        ]}
      />,
    );

    expect(screen.getByText("Just some words.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Get the app" })).toHaveAttribute("href", "/download");
  });

  it("skips an unknown block type instead of crashing", () => {
    const { container } = render(
      <BlockRenderer
        blocks={[
          { id: "x1", type: "carousel" } as unknown as Block,
          { id: "r1", type: "richText", html: "<p>Still here.</p>" },
        ]}
      />,
    );
    expect(screen.getByText("Still here.")).toBeInTheDocument();
    expect(container.textContent).not.toContain("carousel");
  });

  // Only hand-written Custom HTML may carry the page heading; every designed
  // block starts at h2 so composing a page can never break the outline.
  it("never emits an <h1> from a designed block", () => {
    const blocks = BLOCK_TYPES.map((type) => BLOCK_REGISTRY[type].defaults());
    const { container } = render(<BlockRenderer blocks={blocks} />);
    expect(container.querySelectorAll("h1")).toHaveLength(0);
  });

  it("renders every registry default without throwing", () => {
    for (const type of BLOCK_TYPES) {
      const { container } = render(<BlockRenderer blocks={[BLOCK_REGISTRY[type].defaults()]} />);
      expect(container).toBeTruthy();
    }
  });
});

it("renders quickAnswer as a single real paragraph", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "qa1",
          type: "quickAnswer",
          text: "Indoor pickup soccer in Denver runs year-round, most nights from 6pm.",
        },
      ]}
    />,
  );
  const paras = container.querySelectorAll("p");
  expect(paras).toHaveLength(1);
  expect(paras[0].textContent).toContain("year-round");
  expect(container.querySelectorAll("h1")).toHaveLength(0);
});

it("renders dataTable as a real table, not a card grid", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "dt1",
          type: "dataTable",
          caption: "Denver indoor fields",
          columns: ["Venue", "Nights", "Price"],
          rows: [
            ["Wide World of Sports", "Mon–Thu", "$12"],
            ["Ascent Indoor", "Tue, Fri", "$15"],
          ],
        },
      ]}
    />,
  );
  expect(container.querySelector("table")).toBeTruthy();
  expect(container.querySelectorAll("thead th")).toHaveLength(3);
  expect(container.querySelectorAll("tbody tr")).toHaveLength(2);
  expect(container.querySelector("caption")?.textContent).toBe("Denver indoor fields");
  // The row relationship must survive on mobile: scroll, never restack.
  expect(container.querySelector(".overflow-x-auto")).toBeTruthy();
});

it("renders steps as a real ordered list", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "s1",
          type: "steps",
          heading: "How to join a game",
          items: [
            { title: "Download kickr", text: "It's free on iPhone." },
            { title: "Pick a game", text: "Every listed game already has enough players." },
          ],
        },
      ]}
    />,
  );
  expect(container.querySelector("ol")).toBeTruthy();
  expect(container.querySelectorAll("ol > li")).toHaveLength(2);
  expect(container.querySelectorAll("h1")).toHaveLength(0);
});

it("renders statCallout as a figure with its citation", () => {
  const { container, getByText } = render(
    <BlockRenderer
      blocks={[
        {
          id: "st1",
          type: "statCallout",
          value: "68%",
          label: "of Denver pickup games are cancelled for low turnout",
          sourceName: "kickr survey, 2026",
          sourceUrl: "https://getkickr.com/research",
        },
      ]}
    />,
  );
  expect(container.querySelector("figure")).toBeTruthy();
  expect(container.querySelector("figcaption")).toBeTruthy();
  expect(getByText("68%")).toBeTruthy();
  expect(container.querySelector('a[href="https://getkickr.com/research"]')).toBeTruthy();
});

it("renders relatedLinks as a labelled nav of real anchors", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "rl1",
          type: "relatedLinks",
          heading: "More guides",
          links: [
            { label: "Best indoor soccer in Denver", href: "/best-indoor-soccer-denver" },
            { label: "What indoor soccer costs", href: "/indoor-soccer-cost" },
          ],
        },
      ]}
    />,
  );
  const nav = container.querySelector("nav");
  expect(nav).toBeTruthy();
  expect(nav?.getAttribute("aria-label")).toBeTruthy();
  expect(container.querySelectorAll("nav a")).toHaveLength(2);
});

it("renders prosCons as two real lists", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "pc1",
          type: "prosCons",
          prosHeading: "Indoor",
          pros: ["Runs year-round", "Never rained off"],
          consHeading: "Outdoor",
          cons: ["Free", "Bigger pitch"],
        },
      ]}
    />,
  );
  expect(container.querySelectorAll("ul")).toHaveLength(2);
  expect(container.querySelectorAll("li")).toHaveLength(4);
  expect(container.querySelectorAll("h1")).toHaveLength(0);
});

it("renders customHtml inside its scoping wrapper", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "ch1",
          type: "customHtml",
          html: '<section class="x"><h2>Custom</h2></section>',
          css: "h2 { color: red }",
        },
      ]}
    />,
  );
  const wrapper = container.querySelector('[data-cms-html="ch1"]');
  expect(wrapper).toBeTruthy();
  expect(wrapper?.innerHTML).toContain("Custom");
  expect(container.querySelector("style")?.textContent).toContain('@scope ([data-cms-html="ch1"])');
  expect(container.querySelectorAll("h1")).toHaveLength(0);
  // Default width: still on the page's rail.
  expect(container.querySelector(".max-w-6xl")).toBeTruthy();
});

it("drops the container for a full-width customHtml block", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        {
          id: "ch2",
          type: "customHtml",
          html: '<aside class="band">Find a game</aside>',
          css: "",
          width: "full",
        },
      ]}
    />,
  );
  expect(container.querySelector('[data-cms-html="ch2"]')).toBeTruthy();
  // No Container between the section and the markup — that is what lets the
  // band reach both screen edges.
  expect(container.querySelector(".max-w-6xl")).toBeNull();
});

it("renders an operator's h1 — the page header stands down for it", () => {
  const { container } = render(
    <BlockRenderer
      blocks={[
        { id: "ch3", type: "customHtml", html: "<h1>Your first game</h1>", css: "" },
      ]}
    />,
  );
  expect(container.querySelector("h1")?.textContent).toBe("Your first game");
});
