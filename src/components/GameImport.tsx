"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { PgnInput } from "@/components/PgnInput";
import { inputCls } from "@/components/ui";
import {
  createGamePager,
  fetchLichessGame,
  findChesscomGame,
  ImportError,
  parseGameLink,
  SITE_NAMES,
  type GamePager,
  type GameSummary,
  type Site,
} from "@/lib/gameImport";

const buttonCls =
  "h-9 shrink-0 rounded-lg bg-zinc-900 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100";

const segmentCls = (active: boolean) =>
  `rounded-md px-2.5 py-1 text-xs font-medium transition ${
    active
      ? "bg-white text-zinc-900 shadow-sm dark:bg-white/15 dark:text-zinc-100"
      : "text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
  }`;

const segmentGroupCls = "flex w-fit rounded-lg bg-black/5 p-0.5 dark:bg-white/5";

type Mode = "link" | "player" | "pgn";

const MODES: { value: Mode; label: string }[] = [
  { value: "link", label: "Link" },
  { value: "player", label: "Username" },
  { value: "pgn", label: "PGN" },
];

const RESULT_LABELS: Record<string, string> = { "1-0": "1–0", "0-1": "0–1", "1/2-1/2": "½–½" };

type Results = { site: Site; username: string; games: GameSummary[]; done: boolean };

export function GameImport({
  pgn,
  onImport,
  onPgnEdit,
}: {
  pgn: string;
  onImport: (pgn: string, username?: string) => void; // username = whose games were searched
  onPgnEdit: (pgn: string) => void;
}) {
  const [mode, setMode] = useState<Mode>("link");
  const [link, setLink] = useState("");
  const [linkUsername, setLinkUsername] = useState("");
  const [site, setSite] = useState<Site>("chesscom");
  const [username, setUsername] = useState("");
  const [results, setResults] = useState<Results | null>(null);
  const [status, setStatus] = useState<string | null>(null); // non-null while a request is running
  const [error, setError] = useState<string | null>(null);
  const pagerRef = useRef<GamePager | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  const parsedLink = parseGameLink(link);
  const needsUsername = parsedLink?.site === "chesscom" && !parsedLink.username;

  const cancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStatus(null);
    setError(null);
  };

  // Runs one request at a time; anything that arrives after a cancel is ignored.
  const run = async <T,>(message: string, task: (signal: AbortSignal) => Promise<T>, onDone: (value: T) => void) => {
    cancel();
    const controller = new AbortController();
    abortRef.current = controller;
    setStatus(message);
    try {
      const value = await task(controller.signal);
      if (!controller.signal.aborted) onDone(value);
    } catch (e) {
      if (controller.signal.aborted) return;
      setError(e instanceof ImportError ? e.message : "Something went wrong while loading the game.");
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
        setStatus(null);
      }
    }
  };

  const submitLink = (e: FormEvent) => {
    e.preventDefault();
    if (!parsedLink) {
      cancel();
      setError("Paste a link to a Chess.com or Lichess game.");
      return;
    }
    if (parsedLink.site === "lichess") {
      run("Loading game…", (signal) => fetchLichessGame(parsedLink.id, signal), (pgn) => onImport(pgn));
      return;
    }
    const player = parsedLink.username || linkUsername.trim().replace(/^@/, "");
    if (!player) return;
    run(
      "Searching archive…",
      (signal) =>
        findChesscomGame(parsedLink, player, signal, (month) => {
          if (!signal.aborted) setStatus(`Searching ${month}…`);
        }),
      (pgn) => onImport(pgn),
    );
  };

  const submitPlayer = (e: FormEvent) => {
    e.preventDefault();
    const player = username.trim().replace(/^@/, "");
    if (!player) return;
    const pager = createGamePager(site, player);
    pagerRef.current = pager;
    setResults(null);
    run("Loading games…", pager, (page) => setResults({ site, username: player, ...page }));
  };

  const loadMore = () => {
    if (!pagerRef.current) return;
    run("Loading games…", pagerRef.current, (page) =>
      setResults((prev) => prev && { ...prev, games: [...prev.games, ...page.games], done: page.done }),
    );
  };

  const switchMode = (next: Mode) => {
    if (next === mode) return;
    cancel();
    setMode(next);
  };

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-semibold tracking-tight">Game</h2>
        <div className={segmentGroupCls} role="group" aria-label="Import method">
          {MODES.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={mode === value}
              onClick={() => switchMode(value)}
              className={segmentCls(mode === value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mode === "link" && (
        <form onSubmit={submitLink} className="mt-3 flex flex-col gap-2">
          <div className="flex gap-2">
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              aria-label="Game link"
              placeholder="Chess.com or Lichess game link"
              autoComplete="off"
              spellCheck={false}
              className={inputCls}
            />
            <button
              type="submit"
              disabled={!!status || !link.trim() || (needsUsername && !linkUsername.trim())}
              className={buttonCls}
            >
              Load
            </button>
          </div>
          {needsUsername && (
            <>
              <input
                value={linkUsername}
                onChange={(e) => setLinkUsername(e.target.value)}
                aria-label="Username of either player"
                aria-describedby="link-username-hint"
                placeholder="Username of either player"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                className={inputCls}
              />
              <p id="link-username-hint" className="text-xs leading-5 text-zinc-500 dark:text-zinc-400">
                Chess.com only shares games through a player&apos;s archive, so we need to know who played.
              </p>
            </>
          )}
        </form>
      )}

      {mode === "player" && (
        <form onSubmit={submitPlayer} className="mt-3 flex flex-col gap-2">
          <div className={segmentGroupCls} role="group" aria-label="Site">
            {(["chesscom", "lichess"] as const).map((s) => (
              <button
                key={s}
                type="button"
                aria-pressed={site === s}
                onClick={() => {
                  if (s === site) return;
                  cancel();
                  setSite(s);
                  setResults(null);
                }}
                className={segmentCls(site === s)}
              >
                {SITE_NAMES[s]}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              aria-label={`${SITE_NAMES[site]} username`}
              placeholder={`${SITE_NAMES[site]} username`}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              className={inputCls}
            />
            <button type="submit" disabled={!!status || !username.trim()} className={buttonCls}>
              Find games
            </button>
          </div>
        </form>
      )}

      {mode === "pgn" && <PgnInput pgn={pgn} onChange={onPgnEdit} />}

      {mode === "player" && results && (
        <div className="mt-3 max-h-64 overflow-y-auto rounded-xl border border-zinc-200 dark:border-white/10">
          {results.games.length === 0 && (
            <p className="px-3 py-3 text-xs text-zinc-500 dark:text-zinc-400">
              {results.done
                ? `${results.username} has no standard chess games on ${SITE_NAMES[results.site]}.`
                : "No standard chess games among the latest ones."}
            </p>
          )}
          <ul className="divide-y divide-zinc-200 dark:divide-white/10">
            {results.games.map((game) => {
              const selected = game.pgn === pgn;
              return (
                <li key={game.id}>
                  <button
                    type="button"
                    aria-pressed={selected}
                    onClick={() => onImport(game.pgn, results.username)}
                    className={`flex w-full items-center gap-3 px-3 py-2 text-left text-xs outline-none transition focus-visible:bg-indigo-500/10 ${
                      selected ? "bg-indigo-500/10 dark:bg-indigo-500/20" : "hover:bg-black/5 dark:hover:bg-white/5"
                    }`}
                  >
                    <span className="min-w-0 flex-1">
                      {[
                        [game.white, game.whiteElo],
                        [game.black, game.blackElo],
                      ].map(([name, elo], i) => (
                        <span key={i} className="flex items-baseline gap-1.5">
                          <span className="truncate font-medium text-zinc-800 dark:text-zinc-100">{name}</span>
                          <span className="shrink-0 tabular-nums text-zinc-500 dark:text-zinc-400">{elo}</span>
                        </span>
                      ))}
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">
                      {RESULT_LABELS[game.result] ?? game.result}
                    </span>
                    <span className="w-20 shrink-0 text-right text-zinc-500 dark:text-zinc-400">
                      <span className="block tabular-nums">{game.date}</span>
                      <span className="block capitalize">{game.speed}</span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!results.done && (
            <button
              type="button"
              onClick={loadMore}
              disabled={!!status}
              className="w-full border-t border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-600 transition hover:bg-black/5 disabled:opacity-50 dark:border-white/10 dark:text-zinc-300 dark:hover:bg-white/5"
            >
              Load more
            </button>
          )}
        </div>
      )}

      <div aria-live="polite">
        {status && (
          <p className="mt-2 flex items-center justify-between text-xs text-zinc-500 dark:text-zinc-400">
            {status}
            <button type="button" onClick={cancel} className="font-medium underline underline-offset-2 hover:text-zinc-700 dark:hover:text-zinc-200">
              Cancel
            </button>
          </p>
        )}
        {error && (
          <p className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
