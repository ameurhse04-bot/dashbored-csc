import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const source = readFileSync("src/lib/scada-source.html", "utf8");
type Range = { start: number; end: number };
type Event = { extra: string; ts: number; kind: string; texte?: string };
type Item = { key: string; id: string; isPump: boolean };
type Metrics = { act: number; down: number; rate: number | null };
const calculations = source.slice(source.indexOf('let kpiPeriod="annee"'), source.indexOf("function computeKpi()"));
const metrics = source.slice(source.indexOf('const JOCKEY_IDS='), source.indexOf("function cycleOf(p)"));
const openSince = source.slice(source.indexOf("function openSince(key)"), source.indexOf("function downNow(x)"));
const day = 86400000;
function engine(events: Event[] = []) {
  return new Function("journal", `const pompes=[],equipements=[];
    ${calculations}\n${metrics}\n${openSince}
    return {kpiRange,customKpiRange,itemMetrics,kpiItem,
      select:(from,to)=>{kpiPeriod="custom";kpiDateStart=from;kpiDateEnd=to;}};
  `)(events) as {
    kpiRange: (now: number) => Range;
    customKpiRange: (from: string, to: string, now: number) => Range | null;
    itemMetrics: (item: Item, range: Range) => Metrics;
    kpiItem: (item: Item, range: Range) => { fails: number };
    select: (from: string, to: string) => void;
  };
}
describe("Equipment availability periods", () => {
  it("defaults to exactly 365 days rather than a fixed calendar year", () => {
    const now = new Date(2026, 11, 15, 16).getTime();
    expect(engine().kpiRange(now)).toEqual({ start: now - 365 * day, end: now });
  });
  it("includes the entire selected final date", () => {
    const e = engine();
    const now = new Date(2026, 11, 15).getTime();
    e.select("2026-02-01", "2026-02-10");
    expect(e.kpiRange(now)).toEqual({ start: new Date(2026, 1, 1).getTime(), end: new Date(2026, 1, 11).getTime() });
  });
  it("rejects reversed, impossible and future dates", () => {
    const e = engine(), now = new Date(2026, 11, 15).getTime();
    expect(e.customKpiRange("2026-02-10", "2026-02-01", now)).toBeNull();
    expect(e.customKpiRange("2026-02-30", "2026-03-01", now)).toBeNull();
    expect(e.customKpiRange("2026-12-01", "2026-12-16", now)).toBeNull();
  });
  it("does not count unelapsed hours when the final date is today", () => {
    const now = new Date(2026, 11, 15, 16).getTime();
    expect(engine().customKpiRange("2026-12-15", "2026-12-15", now)?.end).toBe(now);
  });
  it.each(["m1", "f1"])("calculates individual %s availability and clips a prior outage to the chosen period", (id) => {
    const start = new Date(2026, 1, 1).getTime(), end = start + 10 * day;
    const e = engine([
      { extra: id, ts: start - day, kind: "panne" },
      { extra: id, ts: start + day, kind: "reparation" },
      { extra: "other", ts: start, kind: "panne" },
    ]);
    expect(e.itemMetrics({ key: id, id, isPump: false }, { start, end })).toMatchObject({ act: 10 * day, down: day, rate: 90 });
  });
  it("counts only the selected part of an ongoing outage", () => {
    const start = new Date(2026, 1, 1).getTime(), end = start + 10 * day;
    const e = engine([{ extra: "Camion", ts: start + 8 * day, kind: "corrective" }]);
    expect(e.itemMetrics({ key: "Camion", id: "m1", isPump: false }, { start, end }).rate).toBe(80);
  });
  it("records state changes to maintenance and readiness as outage boundaries", () => {
    const start = new Date(2026, 1, 1).getTime(), end = start + 10 * day;
    const e = engine([
      { extra: "Déluge", ts: start + day, kind: "etat", texte: "Déluge : Prêt → En maintenance" },
      { extra: "Déluge", ts: start + 3 * day, kind: "etat", texte: "Déluge : En maintenance → Prêt" },
    ]);
    expect(e.itemMetrics({ key: "Déluge", id: "f4", isPump: false }, { start, end }).rate).toBe(80);
  });
  it("excludes a failure at the exclusive range end", () => {
    const start = new Date(2026, 1, 1).getTime(), end = start + day;
    const e = engine([{ extra: "Camion", ts: end, kind: "panne" }]);
    expect(e.kpiItem({ key: "Camion", id: "m1", isPump: false }, { start, end }).fails).toBe(0);
  });
});