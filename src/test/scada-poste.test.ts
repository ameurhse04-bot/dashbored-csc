import { describe, expect, it } from "vitest";
import { withPoste } from "@/lib/scada-document.server";

const html = "let posteCourant=x;let selectedPoste=posteCourant;";

describe("SCADA shift chosen at login", () => {
  it("files the session under Poste Nuit when the user chose the night shift", () => {
    expect(withPoste(html, "Poste Nuit")).toContain('let selectedPoste="Poste Nuit";');
  });
  it("files the session under Poste Jour when the user chose the day shift", () => {
    expect(withPoste(html, "Poste Jour")).toContain('let selectedPoste="Poste Jour";');
  });
});
