import { describe, it, expect } from "vitest";
import { LocalWorkspaceRepository, STORAGE_KEY } from "../lib/repository";
import { initialState } from "../lib/data";
describe("local workspace persistence", () => {
  it("restores saved documents, conference state and experiment data", () => {
    const repo = new LocalWorkspaceRepository(),
      s = initialState();
    s.document = "A revised resolution";
    s.phase = "Voting";
    s.round = 8;
    repo.save(s);
    expect(repo.load()).toEqual(s);
  });
  it("falls back safely on malformed data", () => {
    localStorage.setItem(STORAGE_KEY, "{invalid");
    expect(new LocalWorkspaceRepository().load()).toBeNull();
    localStorage.setItem(STORAGE_KEY, "{}");
    expect(new LocalWorkspaceRepository().load()).toBeNull();
  });
  it("resets the workspace storage", () => {
    const repo = new LocalWorkspaceRepository();
    repo.save(initialState());
    repo.reset();
    expect(repo.load()).toBeNull();
  });
});
