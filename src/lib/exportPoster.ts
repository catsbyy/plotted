import {
  drawChessArt,
  formatDimensions,
  type ArtStyle,
  type CustomColors,
  type Format,
  type ParsedGame,
  type TextMode,
} from "@/lib/chessArt";
import { buildPosterMeta, type PosterText } from "@/lib/posterText";

export type Poster = {
  game: ParsedGame;
  format: Format;
  style: ArtStyle;
  colors: CustomColors;
  text: PosterText;
  textMode: TextMode;
  flipped: boolean;
};

/** Renders the full game off screen, so the visible canvas and its playback position stay untouched. */
export function renderPosterPng(poster: Poster, scale = 1): Promise<Blob> {
  const { game, format, style, colors, text, textMode, flipped } = poster;
  const { width, height } = formatDimensions(format);
  const canvas = document.createElement("canvas");
  drawChessArt(canvas, game.moves, {
    width: width * scale,
    height: height * scale,
    format,
    flipped,
    style,
    colors,
    poster: buildPosterMeta(game, text, textMode),
    textMode,
  });
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      canvas.width = canvas.height = 0; // frees the pixels right away, which matters on phones
      if (blob) resolve(blob);
      else reject(new Error("The browser couldn't encode the poster."));
    }, "image/png");
  });
}

export function posterFileName({ game, format, style, text }: Poster, scale = 1) {
  const slug = (name: string) => name.trim().toLowerCase().replace(/[\s\\/:*?"<>|]+/g, "-");
  const year = (game.tags.Date ?? game.tags.UTCDate ?? "").slice(0, 4).replace("????", "");
  const players = `${slug(text.white) || "white"}-vs-${slug(text.black) || "black"}`;
  return `${["plotted", players, year, format, style, scale > 1 && `${scale}x`].filter(Boolean).join("-")}.png`;
}

export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
