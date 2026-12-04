import { describe, it, expect } from "vitest";
import { initialState } from "../lib/data";
import { activateConference } from "../lib/conferences";
describe("local conference isolation", () => {
  it("opens another conference without mixing statements and votes", () => {
    const s = initialState();
    s.votes = { FRA: "favor" };
    const next = activateConference(s, "digital-02");
    expect(next.messages).toEqual([]);
    expect(next.votes).toEqual({});
    expect(next.document).toContain("Responsible AI");
    expect(next.phase).toBe("Opening");
  });
  it("restores the previous session’s document and debate", () => {
    const s = initialState();
    s.document = "Climate resolution revision";
    const next = activateConference(
      activateConference(s, "digital-02"),
      "climate-01",
    );
    expect(next.document).toBe(s.document);
    expect(next.messages).toEqual(s.messages);
  });
  it("ignores unknown session IDs", () => {
    const s = initialState();
    expect(activateConference(s, "not-a-session")).toBe(s);
  });
});
