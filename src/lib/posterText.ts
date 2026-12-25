import type { ParsedGame, PosterMeta, TextMode } from "@/lib/chessArt";

/** The poster lines the user can edit. An empty string removes the line. */
export type PosterText = { title: string; white: string; black: string; caption: string };

function humanReadableResult(result: string, white: string, black: string): string {
  switch (result.trim()) {
    case "1-0":
      return `${white} won`;
    case "0-1":
      return `${black} won`;
    case "1/2-1/2":
      return "Draw";
    case "½-½":
      return "Draw";
    default:
      return "";
  }
}

function formatDateForPoster(raw: string) {
  const t = raw?.trim();
  if (!t || t === "????.??.??") return "";
  const m = t.match(/^(\d{4})\.(\d{2})\.(\d{2})$/);
  if (!m) return t;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo, d));
  return dt.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
}

function buildAllMoves(game: ParsedGame) {
  const out: string[] = [];
  for (let i = 0; i < game.moves.length; i++) {
    const moveNumber = Math.floor(i / 2) + 1;
    const isWhite = i % 2 === 0;
    if (isWhite) out.push(`${moveNumber}.`);
    out.push(game.moves[i].san);
  }
  return out.join(" ");
}

function deriveTitle(game: ParsedGame) {
  const event = game.tags.Event?.trim();
  // Lichess puts the game URL in the Site tag, which is too long for a poster title.
  const site = game.tags.Site?.trim().replace(/^https?:\/\/lichess\.org\/.*$/i, "Lichess");
  if (event && site) return `${event} • ${site}`;
  return event || site || "Chess Poster";
}

function deriveOpeningName(game: ParsedGame) {
  const opening = game.tags.Opening?.trim();
  if (opening) return opening;
  const ecoUrl = game.tags.ECOUrl?.trim();
  if (!ecoUrl) return "";
  try {
    const url = new URL(ecoUrl);
    const parts = url.pathname.split("/").filter(Boolean);
    const last = parts[parts.length - 1] || "";
    const decoded = decodeURIComponent(last);
    const cleaned = decoded.split(/-\d+\./)[0] ?? decoded;
    return cleaned.replaceAll("-", " ").trim();
  } catch {
    return "";
  }
}

/** What the poster says when nothing is customized. */
export function defaultPosterText(game: ParsedGame): PosterText {
  const { tags } = game;
  return {
    title: deriveTitle(game),
    white: tags.White?.trim() || "White",
    black: tags.Black?.trim() || "Black",
    caption: [
      deriveOpeningName(game) || tags.ECO?.trim(),
      tags.TimeControl?.trim() ? `${tags.TimeControl}s` : "",
      formatDateForPoster(tags.Date || tags.UTCDate || ""),
    ]
      .filter(Boolean)
      .join(" • "),
  };
}

// Chess.com's Termination tag starts with the winner's nickname ("erik won on time").
function renamePlayer(termination: string, from: string | undefined, to: string) {
  const name = from?.trim();
  return name && termination.startsWith(`${name} `) ? to + termination.slice(name.length) : termination;
}

export function buildPosterMeta(game: ParsedGame, text: PosterText, mode: TextMode): PosterMeta {
  const { title, white, black, caption } = text;
  const meta = { title, white, black, subtitle: caption };
  if (mode !== "full") return { ...meta, result: "" };

  const { tags } = game;
  const whiteName = white || "White";
  const blackName = black || "Black";
  const termination = tags.Termination?.trim() ?? "";
  const renamed = renamePlayer(termination, tags.White, whiteName);
  return {
    ...meta,
    result: humanReadableResult(tags.Result ?? "", whiteName, blackName),
    termination: renamed !== termination ? renamed : renamePlayer(termination, tags.Black, blackName),
    movesText: buildAllMoves(game),
  };
}
