export type FilmEntry = {
  title: string;
  date: string;
  rating?: number;
  runtime?: number;
  releaseYear?: number;
  id?: string;
};

export type WrappedStats = {
  year: number;
  films: number;
  minutes: number;
  runtimeKnown: number;
  busiestMonth: string;
  activeWeekday: string;
  ratings: Record<string, number>;
  topFilms: FilmEntry[];
  decades: { decade: string; count: number }[];
  longestStreak: number;
  first?: FilmEntry;
  last?: FilmEntry;
};
