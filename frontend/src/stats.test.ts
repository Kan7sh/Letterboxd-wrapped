import { describe, expect, it } from "vitest";
import { calculateStats, normalizeEntries, parseDiaryCsv } from "./stats";

describe("wrapped statistics", () => {
  it("handles empty years and filters other years", () => {
    expect(calculateStats([], 2024).films).toBe(0);
    expect(calculateStats([{ title: "Other", date: "2023-01-01" }], 2024).films).toBe(0);
  });
  it("deduplicates, validates leap dates, ignores missing ratings and invalid runtimes", () => {
    const entries = normalizeEntries([
      { title: "Leap", date: "2024-02-29", id: "1", runtime: 120, rating: 4.5 },
      { title: "Duplicate", date: "2024-03-01", id: "1" },
      { title: "Bad day", date: "2024-02-30" },
      { title: "No rating", date: "2024-03-01", runtime: 0 },
    ]);
    const stats = calculateStats(entries, 2024);
    expect(stats.films).toBe(2);
    expect(stats.minutes).toBe(120);
    expect(stats.runtimeKnown).toBe(1);
    expect(stats.ratings).toEqual({ "4.5": 1 });
  });
  it("drops invalid metadata and limits CSV size and field lengths", () => {
    const [entry] = normalizeEntries([
      { title: "x".repeat(201), date: "2024-01-01" },
      { title: "Good", date: "2024-01-01", rating: 7, runtime: 1200, releaseYear: 1700 },
    ]);
    expect(entry).toMatchObject({ title: "Good", date: "2024-01-01" });
    expect(entry.rating).toBeUndefined();
    expect(entry.runtime).toBeUndefined();
    expect(entry.releaseYear).toBeUndefined();
    expect(() => parseDiaryCsv("x".repeat(5 * 1024 * 1024 + 1))).toThrow(/5 MB/);
  });
  it("counts unique-day streaks across leap day and resolves ties deterministically", () => {
    const stats = calculateStats([
      { title: "A", date: "2024-02-28", releaseYear: 1999 }, { title: "B", date: "2024-02-29", releaseYear: 2000 },
      { title: "C", date: "2024-03-01", releaseYear: 2011 }, { title: "D", date: "2024-01-01" },
    ], 2024);
    expect(stats.longestStreak).toBe(3);
    expect(stats.busiestMonth).toBe("February");
    expect(stats.activeWeekday).toBe("Monday");
    expect(stats.decades).toEqual([{ decade: "1990s", count: 1 }, { decade: "2000s", count: 1 }, { decade: "2010s", count: 1 }]);
  });
  it("parses Letterboxd diary columns and rejects malformed CSV", () => {
    expect(parseDiaryCsv('Date,Name,Year,Letterboxd URI,Rating,Rewatch,Diary Date\n2024-05-01,"Film, One",2020,x,4,,2024-05-02')[0])
      .toMatchObject({ title: "Film, One", date: "2024-05-02", rating: 4, releaseYear: 2020 });
    expect(() => parseDiaryCsv('"unfinished')).toThrow();
    expect(() => parseDiaryCsv("wat,columns\na,b")).toThrow();
  });
});
