import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

const document = readFileSync(
  "src/lib/scada-source.html",
  "utf8",
);

describe("SCADA logout bridge", () => {
  it("sends logout to the trusted parent even when srcdoc location has a null origin", () => {
    const body = document.match(/function logout\(\)\{([\s\S]*?)\n\}/)?.[1];
    if (!body) throw new Error("SCADA logout function is missing");

    const postMessage = vi.fn();
    const closeItem = vi.fn();
    const parentOrigin = "https://scada.example.com";
    const runLogout = new Function("window", "closeItem", body);

    runLogout(
      {
        location: { origin: "null" },
        parent: { location: { origin: parentOrigin }, postMessage },
      },
      closeItem,
    );

    expect(postMessage).toHaveBeenCalledExactlyOnceWith(
      { type: "scada-logout" },
      parentOrigin,
    );
    expect(closeItem).toHaveBeenCalledOnce();
  });
});