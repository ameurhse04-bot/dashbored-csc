import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const source = readFileSync("src/lib/scada-source.html", "utf8");
const changes = source.slice(source.indexOf("function cylinderChange("), source.indexOf("function updateSkidProjection("));
const change = new Function(`${changes};return cylinderChange;`)() as (c: { total: number; dispo: number; deco: number }, type: string, q: number) => { dispo: number; deco: number } | null;
const bucketsSource = source.slice(source.indexOf("function trendBuckets("), source.indexOf("function trendData("));
const buckets = new Function(`${bucketsSource};return trendBuckets;`)() as (r: { start: number; end: number }) => { start: number; end: number; label: string }[];
const computation = source.slice(source.indexOf('let kpiPeriod="annee"'), source.indexOf("function setKpi("));
function engine(journal: object[] = []) {
  return new Function("journal", `const pompes=[],equipements=[],TEST_IDS=[],WEEK0=0,WK=604800000;
    const itemMetrics=()=>({act:86400000,down:0});${computation};return computeKpi;`)(journal) as (r: { start: number; end: number }, hours: number) => { arrets: number; jours: number; tf: number | null; tg: number | null; conf: number | null };
}
describe("Skid cylinder operations", () => {
  it("adds a cylinder within installed capacity and resolves disconnected inventory", () => {
    expect(change({ total: 9, dispo: 7, deco: 1 }, "entree", 1)).toEqual({ dispo: 8, deco: 0 });
  });
  it("removes only available cylinders without altering installed capacity", () => {
    const c = { total: 9, dispo: 7, deco: 1 };
    expect(change(c, "sortie", 2)).toEqual({ dispo: 5, deco: 1 });
    expect(c).toEqual({ total: 9, dispo: 7, deco: 1 });
  });
  it.each([0, -1, 1.5, NaN, 3])("rejects invalid addition quantity %s", q => {
    expect(change({ total: 9, dispo: 7, deco: 0 }, "entree", q)).toBeNull();
  });
  it("rejects removal beyond available inventory and leaves other activity untouched", () => {
    expect(change({ total: 9, dispo: 1, deco: 0 }, "sortie", 2)).toBeNull();
    expect(change({ total: 9, dispo: 1, deco: 0 }, "autre", 1)).toBeNull();
  });
});
describe("HSE trend intervals", () => {
  it("keeps different years separate and clips first and last intervals", () => {
    const r = { start: new Date(2025, 11, 15).getTime(), end: new Date(2027, 0, 5).getTime() };
    const data = buckets(r);
    expect(data).toHaveLength(14);
    expect(data[0]?.start).toBe(r.start);
    expect(data.at(-1)?.end).toBe(r.end);
    expect(data.reduce((n, b) => n + b.end - b.start, 0)).toBe(r.end - r.start);
    expect(new Set(data.map(b => b.label)).size).toBe(14);
  });
  it("uses daily intervals for short selected ranges", () => {
    expect(buckets({ start: new Date(2026, 1, 1).getTime(), end: new Date(2026, 1, 4).getTime() })).toHaveLength(3);
  });
  it("counts work accidents in the selected interval, not other months", () => {
    const r = { start: 1000, end: 2000 };
    const K = engine([
      { kind: "accident_travail", extra: "Site", ts: 1500, arret: "oui", jours: 3 },
      { kind: "accident_travail", extra: "Site", ts: 2500, arret: "oui", jours: 7 },
    ])(r, 1000);
    expect(K).toMatchObject({ arrets: 1, jours: 3, tf: 1000, tg: 3 });
  });
  it("does not invent frequency or severity without worked hours", () => {
    expect(engine()({ start: 1000, end: 2000 }, 0)).toMatchObject({ tf: null, tg: null });
  });
});
