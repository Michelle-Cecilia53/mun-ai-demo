import { describe, it, expect } from "vitest";
import { initialState } from "../lib/data";
import { stepSimulation, voteResult } from "../lib/simulation";
describe("educational simulation", () => {
  it("reproduces outcomes with the same seed and configuration", () => {
    let a = initialState(),
      b = initialState();
    for (let i = 0; i < 30; i++) {
      a = stepSimulation(a);
      b = stepSimulation(b);
    }
    expect(a.points).toEqual(b.points);
    expect(a.events).toEqual(b.events);
  });
  it("responds to agent parameter changes", () => {
    let a = initialState(),
      b = initialState();
    b.agents = b.agents.map((x) => ({
      ...x,
      cooperation: 100,
      compromise: 100,
      national: 0,
    }));
    for (let i = 0; i < 10; i++) {
      a = stepSimulation(a);
      b = stepSimulation(b);
    }
    expect(b.points.at(-1)!.cooperation).toBeGreaterThan(
      a.points.at(-1)!.cooperation,
    );
  });
  it("crises affect the next state and agent explanation", () => {
    let a = initialState(),
      b = initialState();
    b.crisis = "Flood emergency";
    a = stepSimulation(a);
    b = stepSimulation(b);
    expect(b.points.at(-1)!.stability).toBeLessThan(a.points.at(-1)!.stability);
    expect(b.events.at(-1)!.text).toContain("crisis");
  });
  it("bounds execution and indicator values", () => {
    let a = initialState();
    for (let i = 0; i < 100; i++) a = stepSimulation(a);
    expect(a.round).toBe(60);
    expect(a.points).toHaveLength(61);
    for (const p of a.points) {
      expect(p.cooperation).toBeGreaterThanOrEqual(8);
      expect(p.cooperation).toBeLessThanOrEqual(96);
    }
  });
  it("requires more than two-thirds of all eligible delegates", () => {
    expect(
      voteResult({ A: "favor", B: "favor", C: "favor", D: "favor" }).passed,
    ).toBe(false);
    expect(
      voteResult({
        A: "favor",
        B: "favor",
        C: "favor",
        D: "favor",
        E: "favor",
        F: "abstain",
      }).passed,
    ).toBe(true);
  });
});
