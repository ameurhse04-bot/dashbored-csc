import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

type Component = { k: string; cat: string; rampe: number; total: number; dispo: number };
type Skid = { id: string; comps: Component[] };
const source = readFileSync("src/lib/scada-source.html", "utf8");
const inventory = source.slice(source.indexOf("const C="), source.indexOf("const skids="));
const skids = new Function(`${inventory}; return SKID_DEF;`)() as Skid[];

describe("Restored Skids inventory", () => {
  it("has eight control-room cylinders, four on each ramp", () => {
    const control = skids.find((sk) => sk.id === "sc");
    if (!control) throw new Error("Missing control-room skid");
    expect(control.comps.reduce((sum, c) => sum + c.total, 0)).toBe(8);
    for (const ramp of [0, 1]) {
      expect(control.comps.filter((c) => c.rampe === ramp).reduce((sum, c) => sum + c.total, 0)).toBe(4);
    }
  });

  it("keeps principal and reserve inventories separate for every skid system", () => {
    expect(skids.map((sk) => sk.id)).toEqual(["ta", "tb", "kA", "kB", "se", "sc", "tr"]);
    for (const skid of skids) {
      for (const category of new Set(skid.comps.map((c) => c.cat))) {
        const components = skid.comps.filter((c) => c.cat === category);
        expect([...new Set(components.map((c) => c.rampe))].sort()).toEqual([0, 1]);
      }
    }
  });
});