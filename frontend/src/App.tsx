import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Button, Card, Field, Input, Select, Textarea, makeStyles, tokens,
} from "@fluentui/react-components";
import {
  ArrowDownloadRegular, ArrowRightRegular, ArrowUploadRegular, CopyRegular,
  EditRegular, PersonRegular, ShieldErrorRegular, SparkleRegular,
} from "@fluentui/react-icons";
import { calculateStats, normalizeEntries, parseDiaryCsv } from "./stats";
import type { FilmEntry } from "./types";

const useStyles = makeStyles({
  shell: { minHeight: "100vh", overflow: "hidden" },
  content: { maxWidth: "1120px", width: "calc(100% - 48px)", margin: "0 auto" },
  card: { backgroundColor: "rgba(27,25,38,.78)", border: "1px solid rgba(255,255,255,.11)", borderRadius: "18px" },
  label: { color: tokens.colorNeutralForeground2 },
});

type Source = "upload" | "manual" | "username";

export default function App() {
  const styles = useStyles();
  const [source, setSource] = useState<Source>("upload");
  const [entries, setEntries] = useState<FilmEntry[]>([]);
  const [year, setYear] = useState("");
  const [notice, setNotice] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [username, setUsername] = useState("");
  const [manual, setManual] = useState({ title: "", date: "", rating: "", runtime: "", releaseYear: "" });
  const inputRef = useRef<HTMLInputElement>(null);
  const years = useMemo(() => [...new Set(entries.map((entry) => Number(entry.date.slice(0, 4))))].sort((a, b) => b - a), [entries]);
  const activeYear = Number(year || years[0] || new Date().getFullYear());
  const stats = useMemo(() => calculateStats(entries, activeYear), [entries, activeYear]);

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    setIsLoading(true);
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("That file is over the 5 MB limit.");
      const parsed = parseDiaryCsv(await file.text());
      if (!parsed.length) throw new Error("No valid diary entries found. Include a title and Diary Date column.");
      setEntries(parsed);
      setYear("");
      setNotice(`Loaded ${parsed.length.toLocaleString()} entries in this browser. Your file was not uploaded.`);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not read that file.");
    } finally {
      setIsLoading(false);
    }
    event.target.value = "";
  }

  function addManual(event: FormEvent) {
    event.preventDefault();
    const rating = manual.rating ? Number(manual.rating) : undefined;
    const runtime = manual.runtime ? Number(manual.runtime) : undefined;
    const added = normalizeEntries([{ title: manual.title, date: manual.date, rating, runtime, releaseYear: manual.releaseYear }]);
    if (!added.length) { setNotice("Enter a title and a valid diary date (YYYY-MM-DD)."); return; }
    setEntries((current) => normalizeEntries([...current, ...added]));
    setManual({ title: "", date: "", rating: "", runtime: "", releaseYear: "" });
    setNotice("Entry added locally.");
  }

  function requestUsernameStatus(event: FormEvent) {
    event.preventDefault();
    setNotice(username.trim()
      ? "Username retrieval is disabled. A username alone cannot prove account ownership; no profile was checked or contacted. Use your own diary export or enter films manually."
      : "Enter your own username to see the verification requirements. This does not start a lookup.");
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(makeSummary(stats));
      setNotice("Your summary was copied to the clipboard.");
    } catch {
      setNotice("Clipboard access is unavailable in this browser. Select and copy the summary below.");
    }
  }

  function downloadSlides() {
    const slides = [
      { file: "01-the-year", heading: "THE YEAR, ON REPEAT", lines: [`${stats.films} films logged`, `${Math.floor(stats.minutes / 60)}h ${stats.minutes % 60}m recorded runtime`, `${stats.runtimeKnown} of ${stats.films} films with known runtime`] },
      { file: "02-your-rhythm", heading: "YOUR FILM RHYTHM", lines: [`Busiest month · ${stats.busiestMonth}`, `Favorite weekday · ${stats.activeWeekday}`, `Longest streak · ${stats.longestStreak} days`, `First frame · ${stats.first?.title ?? "—"}`, `Last frame · ${stats.last?.title ?? "—"}`] },
      { file: "03-the-favorites", heading: "THE ONES THAT STAYED", lines: [...stats.topFilms.slice(0, 4).map((film, index) => `${index + 1}. ${film.title} · ${film.rating} / 5`), ...stats.decades.slice(0, 3).map((item) => `${item.decade} · ${item.count} films`)] },
    ];
    for (const [index, slide] of slides.entries()) {
      const canvas = document.createElement("canvas");
      canvas.width = 1080; canvas.height = 1350;
      const context = canvas.getContext("2d");
      if (!context) { setNotice("Could not create images in this browser."); return; }
      const palettes = [["#ff795f", "#743b92", "#171526"], ["#f3b45e", "#d6655e", "#251b36"], ["#72c2a7", "#496eaa", "#19182b"]][index];
      const gradient = context.createLinearGradient(0, 0, 1080, 1350);
      gradient.addColorStop(0, palettes[0]); gradient.addColorStop(.54, palettes[1]); gradient.addColorStop(1, palettes[2]);
      context.fillStyle = gradient; context.fillRect(0, 0, 1080, 1350);
      context.fillStyle = "rgba(12,10,20,.18)"; context.fillRect(60, 60, 960, 1230);
      context.fillStyle = "#fff7e9"; context.textBaseline = "top";
      context.font = "700 30px Arial"; context.fillText(`${stats.year} · REEL YEAR`, 112, 115);
      context.font = "900 75px Arial"; context.fillText(slide.heading, 105, 235, 860);
      context.fillStyle = "rgba(255,255,255,.55)"; context.fillRect(112, 365, 100, 5);
      context.fillStyle = "#fff7e9";
      slide.lines.forEach((line, lineIndex) => {
        context.font = lineIndex === 0 && index === 0 ? "700 77px Arial" : "600 38px Arial";
        context.fillText(line, 112, 440 + lineIndex * (index === 0 ? 112 : 105), 850);
      });
      context.font = "500 25px Arial"; context.fillText("Made privately on your device · Reel Year", 112, 1190);
      const anchor = document.createElement("a");
      anchor.download = `reel-year-${stats.year}-${slide.file}.png`;
      anchor.href = canvas.toDataURL("image/png"); anchor.click();
    }
    setNotice("Three PNG slides downloaded. They were generated on this device.");
  }

  const hasEntries = stats.films > 0;
  return (
    <div className={styles.shell}>
      <header className="topbar">
        <a className="brand" href="#" aria-label="Reel Year home"><span className="brand-mark">R</span> REEL YEAR</a>
        <span className="privacy-chip"><span aria-hidden="true">●</span> YOUR DATA STAYS YOURS</span>
      </header>
      <main className={styles.content}>
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow"><span className="eyebrow-line" /> THE YEAR IN YOUR FILMS</p>
            <h1>Your year.<br /><span>In pictures.</span></h1>
            <p className="lede">A little look back at the stories you sat with. Built from your own diary, kept right here in your browser.</p>
            <a className="text-link" href="#your-data">MAKE MY REEL YEAR <ArrowRightRegular aria-hidden="true" /></a>
          </div>
          <div className="hero-art" aria-label="Illustrated cinematic ticket decoration" role="img">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" />
            <div className="ticket"><div className="ticket-top">A YEAR AT<br />THE MOVIES</div><div className="ticket-sun" /><div className="ticket-number">24<span>—</span>25</div><div className="ticket-footer">ONE VERY GOOD SEAT</div></div>
            <SparkleRegular className="spark spark-a" aria-hidden="true" /><SparkleRegular className="spark spark-b" aria-hidden="true" /><span className="art-note">NO SPOILERS.<br />JUST YOUR STORY.</span>
          </div>
        </section>

        <section className="data-section" id="your-data" aria-labelledby="data-heading">
          <div className="section-heading">
            <div><p className="eyebrow">FIRST, THE FOOTAGE</p><h2 id="data-heading">Where should we look?</h2></div>
            <span className="step">01 <i /> 03</span>
          </div>
          <div className="source-grid" role="group" aria-label="Choose a private data source">
            {/* <button type="button" className={`source-card ${source === "upload" ? "selected" : ""}`} onClick={() => setSource("upload")} aria-pressed={source === "upload"}>
              <span className="source-icon"><ArrowUploadRegular aria-hidden="true" /></span><strong>Upload your diary</strong><span>Use your Letterboxd diary CSV. It never leaves this device.</span><ArrowRightRegular className="card-arrow" aria-hidden="true" />
            </button>
            <button type="button" className={`source-card ${source === "manual" ? "selected" : ""}`} onClick={() => setSource("manual")} aria-pressed={source === "manual"}>
              <span className="source-icon"><EditRegular aria-hidden="true" /></span><strong>Add films yourself</strong><span>A few favorites, or the whole year. Your call.</span><ArrowRightRegular className="card-arrow" aria-hidden="true" />
            </button> */}
            <button type="button" className={`source-card ${source === "username" ? "selected" : ""}`} onClick={() => setSource("username")} aria-pressed={source === "username"}>
              <span className="source-icon"><PersonRegular aria-hidden="true" /></span><strong>Use my username</strong><span>Self-only verification is explained. Retrieval is currently off.</span><ArrowRightRegular className="card-arrow" aria-hidden="true" />
            </button>
          </div>

          <Card className={`${styles.card} input-panel`}>
            {source === "upload" && <div className="upload-row">
              <div><h3>Your diary, straight from the source</h3><p>Export your data from Letterboxd, then choose its <code>diary.csv</code> file. CSV only · max 5 MB · processed locally.</p></div>
              <input ref={inputRef} className="visually-hidden" type="file" accept=".csv,text/csv" onChange={onFile} aria-label="Select your Letterboxd diary CSV" />
              <Button appearance="primary" disabled={isLoading} onClick={() => inputRef.current?.click()}>{isLoading ? "Reading…" : "Choose a CSV"} <ArrowUploadRegular aria-hidden="true" /></Button>
            </div>}
            {source === "manual" && <form className="manual-form" onSubmit={addManual}>
              <div><h3>Build your own little list</h3><p>Everything is optional except the title and diary date.</p></div>
              <Field label="Film title"><Input value={manual.title} maxLength={200} required onChange={(_, d) => setManual({ ...manual, title: d.value })} /></Field>
              <Field label="Diary date"><Input type="date" value={manual.date} required onChange={(_, d) => setManual({ ...manual, date: d.value })} /></Field>
              <Field label="Rating (½–5 stars)"><Input type="number" min="0.5" max="5" step="0.5" value={manual.rating} onChange={(_, d) => setManual({ ...manual, rating: d.value })} /></Field>
              <Field label="Runtime in minutes"><Input type="number" min="1" max="1000" value={manual.runtime} onChange={(_, d) => setManual({ ...manual, runtime: d.value })} /></Field>
              <Field label="Film release year"><Input type="number" min="1888" max={new Date().getFullYear() + 2} value={manual.releaseYear} onChange={(_, d) => setManual({ ...manual, releaseYear: d.value })} /></Field>
              <Button appearance="primary" type="submit">Add film +</Button>
            </form>}
            {source === "username" && <form className="username-panel" onSubmit={requestUsernameStatus}>
              <div className="verification-icon" aria-hidden="true"><ShieldErrorRegular /></div>
              <div><h3>A username is not a key</h3><p>We only support data you bring yourself right now. An authorized public retrieval method has not been confirmed, so profile checks are disabled. Nothing will be fetched—no login, cookies, or private access.</p>
                <Field label="Your Letterboxd username (optional)"><Input value={username} maxLength={50} autoComplete="off" onChange={(_, d) => setUsername(d.value)} placeholder="your-own-username" /></Field>
                <Button type="submit">Review verification status</Button>
                <p className="fine-print"><strong>Self-only, if enabled in the future:</strong> we would ask you to place a one-time challenge in your public bio, verify exact control, and only then read a bounded set of your own public diary entries. Until a permitted method is verified, use your export or manual entry.</p>
              </div>
            </form>}
            {isLoading && <p className="notice" role="status">Reading and validating your diary locally…</p>}
            {notice && !isLoading && <p className="notice" role="status">{notice}</p>}
          </Card>
          <p className="privacy-note"><span aria-hidden="true">✳</span> No sign-in. No cloud upload. Your diary is analyzed in memory and isn’t saved by this app.</p>
        </section>

        <section className="recap-section" aria-labelledby="recap-heading">
          <div className="section-heading">
            <div><p className="eyebrow">THE GOOD PART</p><h2 id="recap-heading">Roll the year back.</h2></div>
            <label className="year-picker">YOUR YEAR
              <Select value={String(activeYear)} onChange={(_, d) => setYear(d.value)} aria-label="Choose a year">
                {(years.length ? years : [new Date().getFullYear()]).map((value) => <option key={value} value={value}>{value}</option>)}
              </Select>
            </label>
          </div>
          {!hasEntries ? <div className="empty-recap"><span className="empty-icon">✳</span><h3>Your opening credits are waiting.</h3><p>Bring in a diary CSV or add a film to see your personal year in pictures.</p></div> :
            <div className="stats-grid">
              <Card role="article" appearance="filled-alternative" className="stat-card stat-large coral"><span className="stat-kicker">{stats.year} · THE BIG PICTURE</span><strong>{stats.films}</strong><span className="stat-label">films logged</span><SparkleRegular className="stat-decoration" aria-hidden="true" /></Card>
              <Card role="article" appearance="filled-alternative" className="stat-card violet"><span className="stat-kicker">MOST MOVIE-ISH MONTH</span><strong>{stats.busiestMonth}</strong><span className="stat-label">your busiest month</span><SparkleRegular className="stat-decoration" aria-hidden="true" /></Card>
              <Card role="article" appearance="filled-alternative" className="stat-card orange"><span className="stat-kicker">YOUR KIND OF WEEKDAY</span><strong>{stats.activeWeekday}</strong><span className="stat-label">most active day</span><SparkleRegular className="stat-decoration" aria-hidden="true" /></Card>
              <Card role="article" appearance="filled-alternative" className="stat-card teal"><span className="stat-kicker">THE LONG TAKE</span><strong>{stats.longestStreak}<small> days</small></strong><span className="stat-label">longest logging streak</span></Card>
              <Card role="article" appearance="filled-alternative" className="stat-card midnight"><span className="stat-kicker">TIME WELL SPENT</span><strong>{Math.floor(stats.minutes / 60)}<small>h</small> {stats.minutes % 60}<small>m</small></strong><span className="stat-label">{stats.runtimeKnown} of {stats.films} runtime estimates known</span></Card>
              <Card role="article" appearance="filled-alternative" className="stat-card pale"><span className="stat-kicker">FIRST / LAST FRAME</span><strong className="film-title">{stats.first?.title ?? "—"}</strong><span className="stat-label">first · {stats.first?.date ?? "—"}</span><strong className="film-title last-film">{stats.last?.title ?? "—"}</strong><span className="stat-label">last · {stats.last?.date ?? "—"}</span></Card>
              <Card role="article" appearance="filled-alternative" className="stat-card ratings-card"><span className="stat-kicker">STARS IN YOUR EYES</span><div className="rating-bars">{[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, .5].map((rating) => {
                const count = stats.ratings[String(rating)] ?? 0; const max = Math.max(1, ...Object.values(stats.ratings));
                return <div className="rating-row" key={rating}><span>{rating} / 5</span><div><i style={{ width: `${Math.max(count ? 5 : 0, count / max * 100)}%` }} /></div><b>{count}</b></div>;
              })}</div></Card>
              <Card role="article" appearance="filled-alternative" className="stat-card top-card"><span className="stat-kicker">THE ONES THAT STAYED WITH YOU</span>{stats.topFilms.length ? stats.topFilms.map((film, i) => <div className="top-film" key={`${film.title}-${film.date}`}><span className="rank">0{i + 1}</span><strong>{film.title}</strong><span>{film.rating} / 5</span></div>) : <p className="muted">No rated films in this year yet.</p>}</Card>
              <Card role="article" appearance="filled-alternative" className="stat-card decades-card"><span className="stat-kicker">A LITTLE TIME TRAVEL</span>{stats.decades.length ? stats.decades.map(({ decade, count }) => <div className="decade-row" key={decade}><strong>{decade}</strong><span>{count} {count === 1 ? "film" : "films"}</span><i style={{ width: `${Math.max(4, count / Math.max(...stats.decades.map((d) => d.count)) * 100)}%` }} /></div>) : <p className="muted">Add films to see your decades.</p>}</Card>
            </div>}
          {hasEntries && <div className="share-panel">
            <div><p className="eyebrow">KEEP A LITTLE SOMETHING</p><h3>Take your year with you.</h3><p>Make a shareable image on this device, or copy a text-only recap.</p></div>
            <div className="share-actions"><Button appearance="primary" onClick={downloadSlides}>Download 3 slides <ArrowDownloadRegular aria-hidden="true" /></Button><Button appearance="secondary" onClick={copySummary}>Copy summary <CopyRegular aria-hidden="true" /></Button></div>
          </div>}
          {hasEntries && <details className="summary-details"><summary>Preview your copyable summary</summary><Textarea readOnly resize="vertical" value={makeSummary(stats)} /></details>}
        </section>
        <footer><span className="brand"><span className="brand-mark">R</span> REEL YEAR</span><span>A fan-made recap. Not affiliated with Letterboxd.</span><a href="#your-data">Back to the beginning ↑</a></footer>
      </main>
    </div>
  );
}

function makeSummary(stats: ReturnType<typeof calculateStats>) {
  const rated = stats.topFilms.map((film) => `${film.title} (${film.rating}★)`).join(", ");
  return `${stats.year} in films: ${stats.films} films logged; ${stats.runtimeKnown}/${stats.films} runtimes known (${Math.floor(stats.minutes / 60)}h ${stats.minutes % 60}m recorded); busiest month ${stats.busiestMonth}; favorite weekday ${stats.activeWeekday}; longest streak ${stats.longestStreak} days.${rated ? ` Top rated: ${rated}.` : ""} Made privately with Reel Year.`;
}
