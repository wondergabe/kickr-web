import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const uploadCmsMedia = vi.fn();
vi.mock("./upload", () => ({
  uploadCmsMedia: (...a: unknown[]) => uploadCmsMedia(...a),
  UPLOAD_FAILED: "Upload failed — are you signed in as the operator?",
}));

import { MediaPanel } from "./MediaPanel";

beforeEach(() => {
  vi.clearAllMocks();
});

describe("MediaPanel", () => {
  it("uploads a chosen file and lists its URL", async () => {
    uploadCmsMedia.mockResolvedValue("https://cdn.example.com/a.png");
    const user = userEvent.setup();
    render(<MediaPanel />);
    await user.upload(
      screen.getByLabelText(/upload an image/i),
      new File(["x"], "a.png", { type: "image/png" }),
    );
    expect(await screen.findByText("https://cdn.example.com/a.png")).toBeTruthy();
  });

  // The whole point of the panel: getting the URL into hand-written HTML.
  it("copies a URL to the clipboard", async () => {
    uploadCmsMedia.mockResolvedValue("https://cdn.example.com/a.png");
    const user = userEvent.setup();
    // user-event's setup() installs its own Clipboard stub on `navigator`
    // (overwriting any mock defined beforehand), so the spy has to attach
    // to the post-setup clipboard, not a pre-render replacement.
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue(undefined);
    render(<MediaPanel />);
    await user.upload(
      screen.getByLabelText(/upload an image/i),
      new File(["x"], "a.png", { type: "image/png" }),
    );
    await user.click(await screen.findByRole("button", { name: /copy/i }));
    expect(writeText).toHaveBeenCalledWith("https://cdn.example.com/a.png");
  });

  it("surfaces a failed upload instead of failing silently", async () => {
    uploadCmsMedia.mockRejectedValue(new Error("nope"));
    const user = userEvent.setup();
    render(<MediaPanel />);
    await user.upload(
      screen.getByLabelText(/upload an image/i),
      new File(["x"], "a.png", { type: "image/png" }),
    );
    expect(await screen.findByRole("alert")).toBeTruthy();
  });
});
