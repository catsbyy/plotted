import { parsePgn, parsePgnTags } from "@/lib/chessArt";

export type Site = "lichess" | "chesscom";

export const SITE_NAMES: Record<Site, string> = { lichess: "Lichess", chesscom: "Chess.com" };

export type GameLink =
  | { site: "lichess"; id: string }
  // `username` is only present when the link itself carries a ?username= param.
  | { site: "chesscom"; id: string; kind: "live" | "daily" | null; username: string | null };

export type GameSummary = {
  id: string;
  pgn: string;
  white: string;
  black: string;
  whiteElo: string;
  blackElo: string;
  result: string;
  date: string;
  speed: string;
};

export type GamePage = { games: GameSummary[]; done: boolean };

/** Returns the next page of games, most recent first. */
export type GamePager = (signal: AbortSignal) => Promise<GamePage>;

/** An error whose message is meant to be shown to the user as is. */
export class ImportError extends Error {}

const PAGE_SIZE = 20;

export function parseGameLink(input: string): GameLink | null {
  const text = input.trim();
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");

  if (host === "lichess.org") {
    // Players' own links have a 12-character id: the game id plus a 4-character secret.
    const m = url.pathname.match(/^\/(?:embed\/)?(?:game\/)?(?:export\/)?([A-Za-z0-9]{8})(?:[A-Za-z0-9]{4})?(?:\/|$)/);
    return m ? { site: "lichess", id: m[1] } : null;
  }

  if (host === "chess.com") {
    const m = url.pathname.match(/\/(?:(?:game\/)?(live|daily)(?:\/game)?|game)\/(\d+|[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\/|$)/i);
    if (!m) return null;
    return {
      site: "chesscom",
      id: m[2].toLowerCase(),
      kind: (m[1]?.toLowerCase() as "live" | "daily" | undefined) ?? null,
      username: url.searchParams.get("username"),
    };
  }

  return null;
}

async function request(site: Site, url: string, signal: AbortSignal, notFound: string, accept?: string) {
  let res: Response;
  try {
    res = await fetch(url, { signal, headers: accept ? { Accept: accept } : undefined });
  } catch (e) {
    if (signal.aborted) throw e;
    throw new ImportError(`Couldn't reach ${SITE_NAMES[site]}. Check your connection and try again.`);
  }
  if (res.status === 404 || res.status === 410) throw new ImportError(notFound);
  if (res.status === 429) {
    throw new ImportError(`${SITE_NAMES[site]} is rate limiting requests. Wait a minute and try again.`);
  }
  if (!res.ok) throw new ImportError(`${SITE_NAMES[site]} returned an error (${res.status}).`);
  return res;
}

/** Drops clock/eval annotations, and the "1..." move numbers that only exist because of them. */
function cleanPgn(pgn: string) {
  const text = pgn.trim();
  const split = text.search(/\r?\n\r?\n/);
  if (split < 0) return text;
  const moves = text
    .slice(split)
    .replace(/\s*\{\s*(?:\[%[^\]]*\]\s*)+\}/g, "")
    .replace(/(\S)\s+\d+\.\.\.\s*/g, "$1 ");
  return text.slice(0, split) + moves;
}

function assertDrawable(pgn: string) {
  try {
    parsePgn(pgn);
  } catch {
    throw new ImportError("This game can't be drawn: it has no moves or uses an unsupported variant.");
  }
  return pgn;
}

function summarize(id: string, rawPgn: string, speed: string): GameSummary {
  const pgn = cleanPgn(rawPgn);
  const tags = parsePgnTags(pgn);
  return {
    id,
    pgn,
    white: tags.White || "White",
    black: tags.Black || "Black",
    whiteElo: /^\d+$/.test(tags.WhiteElo ?? "") ? tags.WhiteElo : "",
    blackElo: /^\d+$/.test(tags.BlackElo ?? "") ? tags.BlackElo : "",
    result: tags.Result ?? "*",
    date: (tags.UTCDate ?? tags.Date ?? "").replaceAll(".", "-"),
    speed,
  };
}

// --- Lichess ---------------------------------------------------------------

type LichessGame = {
  id: string;
  variant: string;
  speed: string;
  createdAt: number;
  moves?: string;
  pgn?: string;
};

export async function fetchLichessGame(id: string, signal: AbortSignal) {
  const res = await request(
    "lichess",
    `https://lichess.org/game/export/${id}?clocks=false&evals=false&opening=true`,
    signal,
    "Game not found on Lichess. Check the link.",
  );
  return assertDrawable(cleanPgn(await res.text()));
}

function lichessPager(username: string): GamePager {
  let until: number | null = null;
  return async (signal) => {
    const params = new URLSearchParams({
      max: String(PAGE_SIZE),
      pgnInJson: "true",
      opening: "true",
      clocks: "false",
      evals: "false",
    });
    if (until !== null) params.set("until", String(until));
    const res = await request(
      "lichess",
      `https://lichess.org/api/games/user/${encodeURIComponent(username)}?${params}`,
      signal,
      `No Lichess player called "${username}".`,
      "application/x-ndjson",
    );
    const raw = (await res.text())
      .split("\n")
      .filter((line) => line.trim())
      .map((line) => JSON.parse(line) as LichessGame);
    if (raw.length > 0) until = raw[raw.length - 1].createdAt - 1;
    return {
      games: raw
        .filter((g) => (g.variant === "standard" || g.variant === "fromPosition") && g.moves && g.pgn)
        .map((g) => summarize(g.id, g.pgn!, g.speed)),
      done: raw.length < PAGE_SIZE,
    };
  };
}

// --- Chess.com -------------------------------------------------------------

type ChesscomGame = { url: string; uuid?: string; pgn?: string; rules: string; time_class: string };

/** URLs of the player's monthly archives, oldest first. */
async function chesscomArchives(username: string, signal: AbortSignal) {
  const res = await request(
    "chesscom",
    `https://api.chess.com/pub/player/${encodeURIComponent(username.toLowerCase())}/games/archives`,
    signal,
    `No Chess.com player called "${username}".`,
  );
  return ((await res.json()) as { archives: string[] }).archives;
}

/** Games of one month, oldest first. */
async function chesscomMonth(url: string, signal: AbortSignal) {
  const res = await request("chesscom", url, signal, "Chess.com couldn't find this month's games.");
  return ((await res.json()) as { games: ChesscomGame[] }).games;
}

function chesscomPager(username: string): GamePager {
  let months: string[] | null = null;
  let buffer: ChesscomGame[] = [];
  return async (signal) => {
    months ??= await chesscomArchives(username, signal);
    while (buffer.length < PAGE_SIZE && months.length > 0) {
      const games = await chesscomMonth(months[months.length - 1], signal);
      months.pop();
      buffer.push(...games.filter((g) => g.rules === "chess" && g.pgn).reverse());
    }
    const page = buffer.slice(0, PAGE_SIZE);
    buffer = buffer.slice(PAGE_SIZE);
    return {
      games: page.map((g) => summarize(g.url, g.pgn!, g.time_class)),
      done: buffer.length === 0 && months.length === 0,
    };
  };
}

/**
 * Chess.com's public API can't look a game up by id, so we search the archives of one of its players.
 * Live game ids grow over time, which lets us bisect the months; otherwise we scan from the newest.
 */
export async function findChesscomGame(
  link: Extract<GameLink, { site: "chesscom" }>,
  username: string,
  signal: AbortSignal,
  onProgress: (month: string) => void,
) {
  const months = await chesscomArchives(username, signal);
  const visited = new Set<number>();
  const visit = async (i: number) => {
    visited.add(i);
    onProgress(months[i].split("/").slice(-2).join("-"));
    const games = await chesscomMonth(months[i], signal);
    const hit = games.find(
      (g) => (g.url.endsWith(`/${link.id}`) && (!link.kind || g.url.includes(`/${link.kind}/`))) || g.uuid === link.id,
    );
    return { games, hit };
  };
  const finish = (game: ChesscomGame) => assertDrawable(cleanPgn(game.pgn ?? ""));

  let lo = 0;
  let hi = months.length - 1;
  if (link.kind === "live" && /^\d+$/.test(link.id)) {
    const id = Number(link.id);
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const { games, hit } = await visit(mid);
      if (hit) return finish(hit);
      const ids = games.filter((g) => g.url.includes("/live/")).map((g) => Number(g.url.split("/").pop()));
      if (ids.length === 0) break;
      if (id < Math.min(...ids)) hi = mid - 1;
      else if (id > Math.max(...ids)) lo = mid + 1;
      else {
        // Only a game played across a month boundary can still be next door.
        lo = Math.max(lo, mid - 1);
        hi = Math.min(hi, mid + 1);
        break;
      }
    }
  }
  for (let i = hi; i >= lo; i--) {
    if (visited.has(i)) continue;
    const { hit } = await visit(i);
    if (hit) return finish(hit);
  }
  throw new ImportError(`This game isn't in ${username}'s Chess.com archive. Check the link and the username.`);
}

export function createGamePager(site: Site, username: string): GamePager {
  return site === "lichess" ? lichessPager(username) : chesscomPager(username);
}
