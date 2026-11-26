import type { FilmEntry, WrappedStats } from "./types";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

function validDate(value: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return undefined;
  return date;
}

export function normalizeEntries(input: unknown[]): FilmEntry[] {
  const valid: FilmEntry[] = [];
  const seen = new Set<string>();
  for (const raw of input.slice(0, 10000)) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const title = typeof row.title === "string" ? row.title.trim() : "";
    const date = typeof row.date === "string" ? row.date.trim() : "";
    if (!title || title.length > 200 || !validDate(date)) continue;
    const id = typeof row.id === "string" && row.id.trim() ? row.id.trim().slice(0, 200) : undefined;
    const key = id ? `id:${id}` : `${date.toLowerCase()}|${title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rating = typeof row.rating === "number" && Number.isFinite(row.rating) && row.rating >= 0.5 && row.rating <= 5
      ? Math.round(row.rating * 2) / 2 : undefined;
    const runtime = typeof row.runtime === "number" && Number.isFinite(row.runtime) && row.runtime > 0 && row.runtime <= 1000
      ? Math.round(row.runtime) : undefined;
    const rawReleaseYear = row.releaseYear;
    const parsedReleaseYear = typeof rawReleaseYear === "number" ? rawReleaseYear
      : typeof rawReleaseYear === "string" && /^\d{4}$/.test(rawReleaseYear) ? Number(rawReleaseYear) : undefined;
    const releaseYear = parsedReleaseYear !== undefined && Number.isInteger(parsedReleaseYear)
      && parsedReleaseYear >= 1888 && parsedReleaseYear <= new Date().getUTCFullYear() + 2
      ? parsedReleaseYear : undefined;
    valid.push({ title, date, rating, runtime, releaseYear, id });
  }
  return valid;
}

export function calculateStats(entries: FilmEntry[], year: number): WrappedStats {
  const films = normalizeEntries(entries).filter((entry) => Number(entry.date.slice(0, 4)) === year)
    .sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
  const months = Array(12).fill(0) as number[];
  const weekdays = Array(7).fill(0) as number[];
  const ratings: Record<string, number> = {};
  const decades = new Map<string, number>();
  const uniqueDates = new Set<string>();
  let minutes = 0;
  let runtimeKnown = 0;

  for (const film of films) {
    const date = validDate(film.date)!;
    months[date.getUTCMonth()] += 1;
    weekdays[date.getUTCDay()] += 1;
    uniqueDates.add(film.date);
    if (film.releaseYear !== undefined) {
      const decade = `${Math.floor(film.releaseYear / 10) * 10}s`;
      decades.set(decade, (decades.get(decade) ?? 0) + 1);
    }
    if (film.rating !== undefined) ratings[String(film.rating)] = (ratings[String(film.rating)] ?? 0) + 1;
    if (film.runtime !== undefined) {
      minutes += film.runtime;
      runtimeKnown += 1;
    }
  }

  const count = (values: number[], labels: string[]) => {
    if (!values.some(Boolean)) return "—";
    const max = Math.max(...values);
    return labels[values.indexOf(max)];
  };
  const days = [...uniqueDates].sort();
  let longestStreak = 0;
  let current = 0;
  let previous: Date | undefined;
  for (const value of days) {
    const date = validDate(value)!;
    const consecutive = previous && date.getTime() - previous.getTime() === 86400000;
    current = consecutive ? current + 1 : 1;
    longestStreak = Math.max(longestStreak, current);
    previous = date;
  }
  const topFilms = films.filter((film) => film.rating !== undefined)
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || a.title.localeCompare(b.title)).slice(0, 5);

  return {
    year, films: films.length, minutes, runtimeKnown,
    busiestMonth: count(months, MONTHS), activeWeekday: count(weekdays, WEEKDAYS),
    ratings: Object.fromEntries(Object.entries(ratings).sort(([a], [b]) => Number(a) - Number(b))),
    topFilms, decades: [...decades.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([decade, n]) => ({ decade, count: n })),
    longestStreak, first: films[0], last: films[films.length - 1],
  };
}

export function parseDiaryCsv(csv: string): FilmEntry[] {
  if (csv.length > 5 * 1024 * 1024) throw new Error("That file is over the 5 MB limit.");
  csv = csv.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const char = csv[i];
    if (quoted && char === '"' && csv[i + 1] === '"') { cell += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === "," && !quoted) { row.push(cell); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && csv[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
      if (rows.length > 10001) throw new Error("This diary has too many rows (limit 10,000).");
    } else cell += char;
  }
  if (quoted) throw new Error("The CSV has an unfinished quoted field.");
  if (cell || row.length) { row.push(cell); rows.push(row); }
  if (!rows.length) return [];
  const headers = rows[0].map((h) => h.trim().toLowerCase());
  const col = (name: string) => headers.indexOf(name);
  const titleCol = col("name") >= 0 ? col("name") : col("title");
  const dateCol = col("diary date") >= 0 ? col("diary date") : col("date");
  if (titleCol < 0 || dateCol < 0) throw new Error("Couldn’t find the expected Name and Diary Date columns.");
  const ratingCol = col("rating");
  const releaseYearCol = col("year");
  return normalizeEntries(rows.slice(1).map((cells) => {
    const rating = ratingCol >= 0 && cells[ratingCol]?.trim() ? Number(cells[ratingCol]) : undefined;
    const releaseYear = releaseYearCol >= 0 && cells[releaseYearCol]?.trim() ? cells[releaseYearCol] : undefined;
    return { title: cells[titleCol], date: cells[dateCol], rating, releaseYear };
  }));
}
