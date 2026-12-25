import { Chess } from "chess.js";

export type PieceType = "Pawn" | "Knight" | "Bishop" | "Rook" | "Queen" | "King";
export type PgnTags = Record<string, string>;

export type Move = {
  moveIndex: number; // 1..N (half-moves)
  color: "w" | "b";
  piece: PieceType;
  from: string;
  to: string;
  capture: boolean;
  check: boolean;
  mate: boolean;
  castle: boolean;
  san: string;
};

export type ParsedGame = {
  tags: PgnTags;
  moves: Move[];
};

function pieceFromLetter(letter: string): PieceType {
  switch (letter) {
    case "p":
      return "Pawn";
    case "n":
      return "Knight";
    case "b":
      return "Bishop";
    case "r":
      return "Rook";
    case "q":
      return "Queen";
    case "k":
      return "King";
    default:
      return "Pawn";
  }
}

export function parsePgnTags(pgn: string): PgnTags {
  const tags: PgnTags = {};
  for (const rawLine of pgn.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line.startsWith("[")) continue;
    const m = line.match(/^\[([A-Za-z0-9_]+)\s+"(.*)"\]$/);
    if (!m) continue;
    tags[m[1]] = m[2];
  }
  return tags;
}

export function parsePgn(pgn: string): ParsedGame {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn, { strict: false });
  } catch {
    throw new Error("Invalid PGN. Make sure it includes legal moves.");
  }

  const history = chess.history({ verbose: true });
  if (history.length === 0) throw new Error("No moves found in PGN.");

  const moves: Move[] = history.map((m, i) => {
    const flags = m.flags ?? "";
    const capture = flags.includes("c") || flags.includes("e");
    const castle = flags.includes("k") || flags.includes("q");
    const san = m.san ?? "";
    const check = san.includes("+") || san.includes("#");
    const mate = san.includes("#");
    return {
      moveIndex: i + 1,
      color: m.color,
      piece: pieceFromLetter(m.piece),
      from: m.from,
      to: m.to,
      capture,
      check,
      mate,
      castle,
      san,
    };
  });

  return { tags: parsePgnTags(pgn), moves };
}

export type PosterMeta = {
  title?: string;
  subtitle?: string;
  white?: string;
  black?: string;
  result?: string;
  termination?: string;
  movesText?: string;
};

// full: header, footer with the moves and legend; noMoves: one column aligned to the board; none: board only
export type TextMode = "full" | "noMoves" | "none";

export type ArtStyle = "neon" | "ink" | "blueprint" | "watercolor" | "mono" | "retro" | "gold" | "custom";

/** Hex colors (#rrggbb) of the "custom" style. */
export type CustomColors = { background: string; white: string; black: string };

export const DEFAULT_CUSTOM_COLORS: CustomColors = {
  background: "#1f3a34",
  white: "#f0e2c4",
  black: "#e08a52",
};

export type Format = "square" | "portrait" | "landscape" | "phone";

export function formatDimensions(format: Format): { width: number; height: number } {
  switch (format) {
    case "portrait":
      return { width: 1587, height: 2245 };
    case "landscape":
      return { width: 2245, height: 1587 };
    case "phone":
      return { width: 1290, height: 2796 };
    case "square":
    default:
      return { width: 2048, height: 2048 };
  }
}

export type DrawOptions = {
  width: number;
  height: number;
  format?: Format; // selects the layout, default "square"
  flipped?: boolean; // show the board from Black's side
  style?: ArtStyle; // default "neon"
  colors?: CustomColors; // only used by the "custom" style
  poster: PosterMeta;
  textMode: TextMode;
  moveLimit?: number; // if set, only draw the first N moves
};

type RGB = { r: number; g: number; b: number };

export type StyleTokens = {
  // Background
  bgBase: string;
  bgGradientInner: string;
  bgGradientOuter: string;
  // Board
  boardLight: string;
  boardDark: string;
  boardGrid: string;
  boardBorder: string;
  boardLabel: string;
  // Move lines
  compositeOperation: GlobalCompositeOperation;
  whiteBase: RGB;
  blackBase: RGB;
  shadowBlurScale: number;
  opacityRange: [number, number];
  // Time gradient
  gradientOpening: string;
  gradientMiddle: string;
  gradientEnd: string;
  // Capture marker
  captureFill: (progress: number) => string;
  captureShadow: (progress: number) => string;
  // Castle marker
  castleColour: string;
  castleShadow: string;
  // Mate marker
  mateColour: string;
  mateShadow: string;
  mateStroke: string;
  // Poster text
  titleColour: string;
  subtitleColour: string;
  chipBg: string;
  chipBorder: string;
  chipText: string;
  footerPrimaryColour: string;
  footerBodyColour: string;
  posterBorderColour: string;
  // Legend
  legendBg: string;
  legendBorder: string;
  legendTitleColour: string;
  legendText: string;
  // Line rendering
  lineWidthMultiplier: number;
  knightBendBase: number;
  boardOverlay: string;
  // Opening and endgame color of White, then of Black
  playerGradient: [string, string, string, string];
  // Set when both players share one color and only opacity shows the game phase
  singleColour?: RGB;
  // Set when each player has one flat color and only opacity shows the game phase
  flatColours?: boolean;
  // Metallic sheen along the lines
  foil?: boolean;
  // Draws capture markers without their halo
  crispMarkers?: boolean;
};

const FONT_STACK = "ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial";

// Width of the thinnest lines: 1px at the regular poster sizes, thicker in enlarged exports to look the same.
function hairline(ctx: CanvasRenderingContext2D): number {
  return Math.max(1, Math.round(Math.min(ctx.canvas.width, ctx.canvas.height) / 2048));
}

function sansFont(size: number, weight?: 600): string {
  return weight ? `${weight} ${size}px ${FONT_STACK}` : `${size}px ${FONT_STACK}`;
}

function hexToRgb(hex: string): RGB {
  const h = hex.replace("#", "").trim();
  const full =
    h.length === 3
      ? h
          .split("")
          .map((c) => c + c)
          .join("")
      : h;
  const n = Number.parseInt(full, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function lerpRgb(a: RGB, b: RGB, t: number): RGB {
  return { r: lerp(a.r, b.r, t), g: lerp(a.g, b.g, t), b: lerp(a.b, b.b, t) };
}

function rgbToCss(rgb: RGB, alpha: number) {
  return `rgba(${Math.round(rgb.r)}, ${Math.round(rgb.g)}, ${Math.round(rgb.b)}, ${alpha})`;
}

function makeGradRgb(openingHex: string, middleHex: string, endHex: string) {
  return (progress: number): RGB => {
    const opening = hexToRgb(openingHex);
    const middle = hexToRgb(middleHex);
    const end = hexToRgb(endHex);
    const t = Math.min(1, Math.max(0, progress));
    return t < 0.5 ? lerpRgb(opening, middle, t / 0.5) : lerpRgb(middle, end, (t - 0.5) / 0.5);
  };
}

function luminance({ r, g, b }: RGB) {
  const [lr, lg, lb] = [r, g, b].map((v) => {
    const c = v / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

/** WCAG contrast ratio of two hex colors, from 1 (identical) to 21 (black on white). */
export function contrastRatio(a: string, b: string) {
  const [hi, lo] = [luminance(hexToRgb(a)), luminance(hexToRgb(b))].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// One flat line color per player. Text and board use black or white, whichever reads better on the background.
function customTokens({ background, white, black }: CustomColors): StyleTokens {
  const onDark = contrastRatio(background, "#ffffff") >= contrastRatio(background, "#000000");
  const neutral = hexToRgb(onDark ? "#ffffff" : "#141414");
  const n = (alpha: number) => rgbToCss(neutral, alpha);
  // With two colors, castling, mate and the legend icons belong to neither player
  const oneColour = white.toLowerCase() === black.toLowerCase();
  const marker = oneColour ? hexToRgb(white) : neutral;
  const none = "rgba(0, 0, 0, 0)";
  return {
    bgBase: background,
    bgGradientInner: none,
    bgGradientOuter: none,
    boardLight: n(onDark ? 0.07 : 0.03),
    boardDark: n(onDark ? 0.025 : 0.07),
    boardGrid: n(0.07),
    boardBorder: n(0.16),
    boardLabel: n(0.45),
    compositeOperation: "source-over",
    whiteBase: hexToRgb(white),
    blackBase: hexToRgb(black),
    shadowBlurScale: 0,
    opacityRange: [0.18, 0.95],
    gradientOpening: white,
    gradientMiddle: white,
    gradientEnd: white,
    captureFill: (p) => rgbToCss(marker, 0.5 + p * 0.4),
    captureShadow: () => none,
    castleColour: rgbToCss(marker, 0.7),
    castleShadow: none,
    mateColour: rgbToCss(marker, 1),
    mateShadow: none,
    mateStroke: none,
    titleColour: n(0.94),
    subtitleColour: n(0.68),
    chipBg: n(0.08),
    chipBorder: n(0.18),
    chipText: n(0.88),
    footerPrimaryColour: n(0.76),
    footerBodyColour: n(0.62),
    posterBorderColour: n(0.14),
    legendBg: n(0.05),
    legendBorder: n(0.12),
    legendTitleColour: n(0.9),
    legendText: n(0.74),
    lineWidthMultiplier: 1.0,
    knightBendBase: 0.7,
    boardOverlay: none,
    playerGradient: [white, white, black, black],
    singleColour: oneColour ? hexToRgb(white) : undefined,
    flatColours: true,
    crispMarkers: true,
  };
}

export function getTokens(style: ArtStyle, colors: CustomColors = DEFAULT_CUSTOM_COLORS): StyleTokens {
  switch (style) {
    case "custom":
      return customTokens(colors);

    case "gold": {
      return {
        bgBase: "#090c15",
        bgGradientInner: "rgba(212, 175, 90, 0.07)",
        bgGradientOuter: "rgba(0, 0, 0, 0)",
        boardLight: "rgba(232, 205, 145, 0.045)",
        boardDark: "rgba(232, 205, 145, 0.012)",
        boardGrid: "rgba(212, 175, 90, 0.10)",
        boardBorder: "rgba(212, 175, 90, 0.38)",
        boardLabel: "rgba(212, 175, 90, 0.50)",
        compositeOperation: "source-over",
        whiteBase: { r: 243, g: 224, b: 170 },
        blackBase: { r: 176, g: 116, b: 48 },
        shadowBlurScale: 0,
        opacityRange: [0.5, 1],
        gradientOpening: "#c9a24a",
        gradientMiddle: "#d9b866",
        gradientEnd: "#f3e0aa",
        captureFill: (p) => `rgba(217, 184, 102, ${(0.6 + p * 0.35).toFixed(3)})`,
        captureShadow: () => "rgba(0, 0, 0, 0)",
        castleColour: "rgba(250, 238, 205, 0.90)",
        castleShadow: "rgba(0, 0, 0, 0)",
        mateColour: "rgba(255, 246, 218, 1)",
        mateShadow: "rgba(0, 0, 0, 0)",
        mateStroke: "rgba(212, 175, 90, 0.60)",
        titleColour: "rgba(240, 218, 162, 0.96)",
        subtitleColour: "rgba(212, 185, 125, 0.72)",
        chipBg: "rgba(212, 175, 90, 0.08)",
        chipBorder: "rgba(212, 175, 90, 0.32)",
        chipText: "rgba(240, 218, 162, 0.90)",
        footerPrimaryColour: "rgba(230, 205, 145, 0.82)",
        footerBodyColour: "rgba(212, 185, 125, 0.62)",
        posterBorderColour: "rgba(212, 175, 90, 0.42)",
        legendBg: "rgba(212, 175, 90, 0.05)",
        legendBorder: "rgba(212, 175, 90, 0.24)",
        legendTitleColour: "rgba(240, 218, 162, 0.92)",
        legendText: "rgba(222, 196, 138, 0.78)",
        lineWidthMultiplier: 0.75,
        knightBendBase: 0.7,
        boardOverlay: "rgba(0, 0, 0, 0)",
        // Champagne for White, bronze for Black
        playerGradient: ["#d8bb74", "#fbeec4", "#8a5a24", "#c4873a"],
        foil: true,
        crispMarkers: true,
      };
    }

    case "ink": {
      return {
        bgBase: "#f5f0e8",
        bgGradientInner: "rgba(180, 160, 120, 0.08)",
        bgGradientOuter: "rgba(0, 0, 0, 0)",
        boardLight: "rgba(0, 0, 0, 0.04)",
        boardDark: "rgba(0, 0, 0, 0.09)",
        boardGrid: "rgba(0, 0, 0, 0.10)",
        boardBorder: "rgba(0, 0, 0, 0.18)",
        boardLabel: "rgba(0, 0, 0, 0.40)",
        compositeOperation: "source-over",
        whiteBase: { r: 30, g: 60, b: 120 },
        blackBase: { r: 10, g: 10, b: 10 },
        shadowBlurScale: 0,
        opacityRange: [0.18, 0.8],
        gradientOpening: "#1e3a8a",
        gradientMiddle: "#6b21a8",
        gradientEnd: "#7f1d1d",
        captureFill: (p) => `rgba(180, 30, 30, ${(0.55 + p * 0.3).toFixed(3)})`,
        captureShadow: (p) => `rgba(180, 30, 30, ${Math.min(1, 0.55 + p * 0.3 + 0.15).toFixed(3)})`,
        castleColour: "rgba(30, 100, 60, 0.65)",
        castleShadow: "rgba(0, 0, 0, 0)",
        mateColour: "rgba(120, 20, 20, 0.85)",
        mateShadow: "rgba(0, 0, 0, 0)",
        mateStroke: "rgba(0, 0, 0, 0)",
        titleColour: "rgba(20, 20, 20, 0.92)",
        subtitleColour: "rgba(60, 50, 40, 0.65)",
        chipBg: "rgba(0, 0, 0, 0.06)",
        chipBorder: "rgba(0, 0, 0, 0.18)",
        chipText: "rgba(20, 20, 20, 0.85)",
        footerPrimaryColour: "rgba(20, 20, 20, 0.70)",
        footerBodyColour: "rgba(60, 50, 40, 0.58)",
        posterBorderColour: "rgba(0, 0, 0, 0.12)",
        legendBg: "rgba(0, 0, 0, 0.05)",
        legendBorder: "rgba(0, 0, 0, 0.12)",
        legendTitleColour: "rgba(20, 20, 20, 0.92)",
        legendText: "rgba(20, 20, 20, 0.80)",
        lineWidthMultiplier: 1.0,
        knightBendBase: 0.7,
        boardOverlay: "rgba(0, 0, 0, 0)",
        playerGradient: ["#1e3a8a", "#6b21a8", "#92400e", "#7f1d1d"],
      };
    }

    case "blueprint": {
      return {
        bgBase: "#0d1b2a",
        bgGradientInner: "rgba(0, 100, 180, 0.18)",
        bgGradientOuter: "rgba(0, 0, 0, 0)",
        boardLight: "rgba(100, 180, 255, 0.07)",
        boardDark: "rgba(0, 50, 120, 0.10)",
        boardGrid: "rgba(100, 200, 255, 0.14)",
        boardBorder: "rgba(100, 200, 255, 0.22)",
        boardLabel: "rgba(150, 210, 255, 0.55)",
        compositeOperation: "source-over",
        whiteBase: { r: 220, g: 240, b: 255 },
        blackBase: { r: 80, g: 180, b: 255 },
        shadowBlurScale: 0.4,
        opacityRange: [0.3, 0.9],
        gradientOpening: "#93c5fd",
        gradientMiddle: "#c4b5fd",
        gradientEnd: "#f9a8d4",
        captureFill: (p) => `rgba(255, 220, 80, ${(0.55 + p * 0.35).toFixed(3)})`,
        captureShadow: (p) => `rgba(255, 220, 80, ${Math.min(1, 0.55 + p * 0.35 + 0.15).toFixed(3)})`,
        castleColour: "rgba(100, 255, 180, 0.72)",
        castleShadow: "rgba(100, 255, 180, 0.40)",
        mateColour: "rgba(255, 240, 100, 0.85)",
        mateShadow: "rgba(255, 240, 100, 0.55)",
        mateStroke: "rgba(255, 240, 100, 0.40)",
        titleColour: "rgba(200, 230, 255, 0.95)",
        subtitleColour: "rgba(150, 200, 240, 0.70)",
        chipBg: "rgba(100, 180, 255, 0.12)",
        chipBorder: "rgba(100, 200, 255, 0.22)",
        chipText: "rgba(200, 235, 255, 0.90)",
        footerPrimaryColour: "rgba(180, 220, 255, 0.75)",
        footerBodyColour: "rgba(140, 190, 230, 0.60)",
        posterBorderColour: "rgba(100, 200, 255, 0.14)",
        legendBg: "rgba(0, 60, 120, 0.40)",
        legendBorder: "rgba(100, 200, 255, 0.18)",
        legendTitleColour: "rgba(200, 230, 255, 0.95)",
        legendText: "rgba(200, 235, 255, 0.85)",
        lineWidthMultiplier: 1.0,
        knightBendBase: 0.7,
        boardOverlay: "rgba(0, 30, 80, 0.04)",
        playerGradient: ["#e0f2fe", "#7dd3fc", "#7dd3fc", "#2563eb"],
      };
    }

    case "watercolor": {
      return {
        bgBase: "#faf8f4",
        bgGradientInner: "rgba(200, 180, 230, 0.12)",
        bgGradientOuter: "rgba(0, 0, 0, 0)",
        boardLight: "rgba(0, 0, 0, 0.025)",
        boardDark: "rgba(0, 0, 0, 0.055)",
        boardGrid: "rgba(0, 0, 0, 0.06)",
        boardBorder: "rgba(0, 0, 0, 0.10)",
        boardLabel: "rgba(80, 60, 50, 0.45)",
        compositeOperation: "multiply",
        whiteBase: { r: 100, g: 160, b: 220 },
        blackBase: { r: 200, g: 100, b: 130 },
        shadowBlurScale: 0,
        opacityRange: [0.12, 0.55],
        gradientOpening: "#bfdbfe",
        gradientMiddle: "#ddd6fe",
        gradientEnd: "#fecaca",
        captureFill: (p) => `rgba(180, 60, 60, ${(0.3 + p * 0.25).toFixed(3)})`,
        captureShadow: (p) => `rgba(180, 60, 60, ${Math.min(1, 0.3 + p * 0.25 + 0.1).toFixed(3)})`,
        castleColour: "rgba(80, 180, 120, 0.38)",
        castleShadow: "rgba(0, 0, 0, 0)",
        mateColour: "rgba(160, 40, 40, 0.55)",
        mateShadow: "rgba(0, 0, 0, 0)",
        mateStroke: "rgba(0, 0, 0, 0)",
        titleColour: "rgba(40, 30, 25, 0.88)",
        subtitleColour: "rgba(80, 65, 55, 0.62)",
        chipBg: "rgba(0, 0, 0, 0.05)",
        chipBorder: "rgba(0, 0, 0, 0.12)",
        chipText: "rgba(40, 30, 25, 0.82)",
        footerPrimaryColour: "rgba(50, 40, 35, 0.72)",
        footerBodyColour: "rgba(90, 75, 65, 0.56)",
        posterBorderColour: "rgba(0, 0, 0, 0.08)",
        legendBg: "rgba(0, 0, 0, 0.04)",
        legendBorder: "rgba(0, 0, 0, 0.10)",
        legendTitleColour: "rgba(40, 30, 25, 0.88)",
        legendText: "rgba(40, 30, 25, 0.78)",
        lineWidthMultiplier: 2.2,
        knightBendBase: 1.1,
        boardOverlay: "rgba(0, 0, 0, 0)",
        // Same gradient for both players: the distinction comes from multiply layering, not hue
        playerGradient: ["#bfdbfe", "#ddd6fe", "#ddd6fe", "#fecaca"],
      };
    }

    case "retro": {
      return {
        bgBase: "#1a1a2e",
        bgGradientInner: "rgba(0, 0, 0, 0)",
        bgGradientOuter: "rgba(0, 0, 0, 0)",
        boardLight: "rgba(255, 255, 255, 0.04)",
        boardDark: "rgba(0, 0, 0, 0.0)",
        boardGrid: "rgba(255, 255, 255, 0.08)",
        boardBorder: "rgba(255, 255, 255, 0.15)",
        boardLabel: "rgba(255, 255, 255, 0.40)",
        compositeOperation: "source-over",
        whiteBase: { r: 0, g: 240, b: 180 },
        blackBase: { r: 240, g: 80, b: 160 },
        shadowBlurScale: 0,
        opacityRange: [0.55, 1.0],
        gradientOpening: "#00f0b4",
        gradientMiddle: "#f050a0",
        gradientEnd: "#f0c000",
        captureFill: (p) => `rgba(240, 200, 0, ${(0.7 + p * 0.3).toFixed(3)})`,
        captureShadow: () => "rgba(0, 0, 0, 0)",
        castleColour: "rgba(0, 240, 180, 0.90)",
        castleShadow: "rgba(0, 0, 0, 0)",
        mateColour: "rgba(240, 200, 0, 1.0)",
        mateShadow: "rgba(0, 0, 0, 0)",
        mateStroke: "rgba(0, 0, 0, 0)",
        titleColour: "rgba(0, 240, 180, 0.95)",
        subtitleColour: "rgba(255, 255, 255, 0.55)",
        chipBg: "rgba(0, 240, 180, 0.10)",
        chipBorder: "rgba(0, 240, 180, 0.30)",
        chipText: "rgba(0, 240, 180, 0.90)",
        footerPrimaryColour: "rgba(255, 255, 255, 0.75)",
        footerBodyColour: "rgba(255, 255, 255, 0.45)",
        posterBorderColour: "rgba(0, 240, 180, 0.20)",
        legendBg: "rgba(255, 255, 255, 0.04)",
        legendBorder: "rgba(0, 240, 180, 0.20)",
        legendTitleColour: "rgba(0, 240, 180, 0.90)",
        legendText: "rgba(255, 255, 255, 0.70)",
        lineWidthMultiplier: 1.4,
        knightBendBase: 0.7,
        boardOverlay: "rgba(0, 0, 0, 0)",
        // Teal → amber (White), magenta → amber (Black): both converge on amber in the endgame
        playerGradient: ["#00f0b4", "#f0c000", "#f050a0", "#f0c000"],
      };
    }

    case "mono": {
      return {
        bgBase: "#f8f8f8",
        bgGradientInner: "rgba(0, 0, 0, 0)",
        bgGradientOuter: "rgba(0, 0, 0, 0)",
        boardLight: "rgba(0, 0, 0, 0.03)",
        boardDark: "rgba(0, 0, 0, 0.07)",
        boardGrid: "rgba(0, 0, 0, 0.08)",
        boardBorder: "rgba(0, 0, 0, 0.15)",
        boardLabel: "rgba(0, 0, 0, 0.35)",
        compositeOperation: "source-over",
        whiteBase: { r: 20, g: 20, b: 20 },
        blackBase: { r: 20, g: 20, b: 20 },
        shadowBlurScale: 0,
        opacityRange: [0.06, 0.88],
        gradientOpening: "#141414",
        gradientMiddle: "#141414",
        gradientEnd: "#141414",
        captureFill: (p) => `rgba(20, 20, 20, ${(0.45 + p * 0.4).toFixed(3)})`,
        captureShadow: () => "rgba(0, 0, 0, 0)",
        castleColour: "rgba(20, 20, 20, 0.60)",
        castleShadow: "rgba(0, 0, 0, 0)",
        mateColour: "rgba(20, 20, 20, 0.90)",
        mateShadow: "rgba(0, 0, 0, 0)",
        mateStroke: "rgba(0, 0, 0, 0)",
        titleColour: "rgba(20, 20, 20, 0.92)",
        subtitleColour: "rgba(20, 20, 20, 0.55)",
        chipBg: "rgba(0, 0, 0, 0.05)",
        chipBorder: "rgba(0, 0, 0, 0.15)",
        chipText: "rgba(20, 20, 20, 0.85)",
        footerPrimaryColour: "rgba(20, 20, 20, 0.70)",
        footerBodyColour: "rgba(20, 20, 20, 0.45)",
        posterBorderColour: "rgba(0, 0, 0, 0.10)",
        legendBg: "rgba(0, 0, 0, 0.04)",
        legendBorder: "rgba(0, 0, 0, 0.10)",
        legendTitleColour: "rgba(20, 20, 20, 0.88)",
        legendText: "rgba(20, 20, 20, 0.70)",
        lineWidthMultiplier: 1.0,
        knightBendBase: 0.7,
        boardOverlay: "rgba(0, 0, 0, 0)",
        playerGradient: ["#141414", "#141414", "#141414", "#141414"],
        singleColour: { r: 20, g: 20, b: 20 },
      };
    }

    default: {
      // "neon" — maps exactly to all original hardcoded values
      const gRgb = makeGradRgb("#2563eb", "#7c3aed", "#ef4444");
      return {
        bgBase: "#0b0f1a",
        bgGradientInner: "rgba(99, 102, 241, 0.12)",
        bgGradientOuter: "rgba(0, 0, 0, 0)",
        boardLight: "rgba(255,255,255,0.06)",
        boardDark: "rgba(255,255,255,0.02)",
        boardGrid: "rgba(255,255,255,0.06)",
        boardBorder: "rgba(255,255,255,0.12)",
        boardLabel: "rgba(255,255,255,0.25)",
        compositeOperation: "lighter",
        whiteBase: { r: 34, g: 211, b: 238 },
        blackBase: { r: 229, g: 231, b: 235 },
        shadowBlurScale: 1.0,
        opacityRange: [0.25, 0.95],
        gradientOpening: "#2563eb",
        gradientMiddle: "#7c3aed",
        gradientEnd: "#ef4444",
        captureFill: (p) => rgbToCss(gRgb(p), 0.75),
        captureShadow: (p) => rgbToCss(gRgb(p), 0.9),
        castleColour: "rgba(34, 197, 94, 0.75)",
        castleShadow: "rgba(34, 197, 94, 0.9)",
        mateColour: "rgba(250, 204, 21, 0.78)",
        mateShadow: "rgba(250, 204, 21, 0.95)",
        mateStroke: "rgba(250, 204, 21, 0.55)",
        titleColour: "rgba(255,255,255,0.92)",
        subtitleColour: "rgba(255,255,255,0.60)",
        chipBg: "rgba(255,255,255,0.08)",
        chipBorder: "rgba(255,255,255,0.12)",
        chipText: "rgba(255,255,255,0.82)",
        footerPrimaryColour: "rgba(255,255,255,0.65)",
        footerBodyColour: "rgba(255,255,255,0.52)",
        posterBorderColour: "rgba(255,255,255,0.10)",
        legendBg: "rgba(255,255,255,0.05)",
        legendBorder: "rgba(255,255,255,0.10)",
        legendTitleColour: "rgba(255,255,255,0.78)",
        legendText: "rgba(255,255,255,0.60)",
        lineWidthMultiplier: 1.0,
        knightBendBase: 0.7,
        boardOverlay: "rgba(255,255,255,0.03)",
        playerGradient: ["#2563eb", "#7c3aed", "#d97706", "#dc2626"],
      };
    }
  }
}

function getMoveGradientRgb(progress: number, color: "w" | "b", tokens: StyleTokens): RGB {
  const t = Math.min(1, Math.max(0, progress));
  const [wOpen, wEnd, bOpen, bEnd] = tokens.playerGradient;
  const [openHex, endHex] = color === "w" ? [wOpen, wEnd] : [bOpen, bEnd];
  return lerpRgb(hexToRgb(openHex), hexToRgb(endHex), t);
}

function getMoveGradient(progress: number, alpha: number, color: "w" | "b", tokens: StyleTokens) {
  return rgbToCss(getMoveGradientRgb(progress, color, tokens), alpha);
}

// Bands of light and shade running diagonally across the board, so that lines catch the light like foil.
function foilGradient(ctx: CanvasRenderingContext2D, rgb: RGB, alpha: number, x0: number, y0: number, size: number) {
  const gradient = ctx.createLinearGradient(x0, y0, x0 + size, y0 + size * 0.6);
  const bands = 10;
  for (let i = 0; i <= bands; i++) {
    const shade = i % 2 === 0 ? lerpRgb(rgb, { r: 40, g: 22, b: 4 }, 0.24) : lerpRgb(rgb, { r: 255, g: 250, b: 232 }, 0.38);
    gradient.addColorStop(i / bands, rgbToCss(shade, alpha));
  }
  return gradient;
}

// Computes stroke and glow colours for a move line given its position in the game.
function computeMoveStroke(
  ctx: CanvasRenderingContext2D,
  move: Move,
  moveProgress: number,
  tokens: StyleTokens,
  style: ArtStyle,
  board: { x0: number; y0: number; size: number }
): { stroke: string | CanvasGradient; glow: string } {
  const [minOp, maxOp] = tokens.opacityRange;
  const opacity = minOp + moveProgress * (maxOp - minOp);
  let gradRgb: RGB;
  if (style === "watercolor") {
    const colorBase = move.color === "w" ? tokens.whiteBase : tokens.blackBase;
    gradRgb = lerpRgb(makeGradRgb("#bfdbfe", "#ddd6fe", "#fecaca")(moveProgress), colorBase, 0.3);
  } else {
    gradRgb = getMoveGradientRgb(moveProgress, move.color, tokens);
  }
  return {
    stroke: tokens.foil
      ? foilGradient(ctx, gradRgb, opacity, board.x0, board.y0, board.size)
      : rgbToCss(gradRgb, opacity),
    glow: rgbToCss(gradRgb, Math.min(1, opacity * 0.85)),
  };
}

export function squareToCenter(square: string, boardX: number, boardY: number, squareSize: number, flipped = false) {
  const file = square.charCodeAt(0) - "a".charCodeAt(0);
  const rank = Number(square[1]) - 1;
  const column = flipped ? 7 - file : file;
  const row = flipped ? rank : 7 - rank;
  return {
    x: boardX + column * squareSize + squareSize / 2,
    y: boardY + row * squareSize + squareSize / 2,
  };
}

// Where the board starts on phone wallpapers, as a share of the height: below the lock screen clock,
// with room for the header in between. The board stays put in all text modes.
const PHONE_BOARD_TOP = 0.355;

// Board layout geometry. The text mode controls how much header/footer space is reserved.
export function getBoardGeometry(width: number, height: number, textMode: TextMode, format: Format = "square") {
  const minDim = Math.min(width, height);
  const margin = Math.round(minDim * 0.06);
  const headerH = textMode === "none" ? 0 : Math.round(minDim * 0.16);
  // The full footer fits the whole movetext, the noMoves one only a single legend line.
  const footerH = { full: Math.round(minDim * 0.23), noMoves: Math.round(minDim * 0.065), none: 0 }[textMode];
  if (format === "phone") {
    const boardSize = width - margin * 2;
    const y0 = Math.round(height * PHONE_BOARD_TOP);
    return {
      x0: margin,
      y0,
      squareSize: boardSize / 8,
      boardSize,
      margin,
      headerH,
      footerH,
      headerY: y0 - headerH,
      footerY: y0 + boardSize + Math.round(minDim * 0.03),
    };
  }
  const availH = height - margin * 2 - headerH - footerH;
  const availW = width - margin * 2;
  const boardSize = Math.floor(Math.min(availW, availH));
  const x0 = Math.floor((width - boardSize) / 2);
  const y0 = margin + headerH + Math.floor((availH - boardSize) / 2);
  return {
    x0,
    y0,
    squareSize: boardSize / 8,
    boardSize,
    margin,
    headerH,
    footerH,
    // Without the move list the header sits right on top of the board
    headerY: textMode === "full" ? margin : y0 - headerH,
    footerY: height - margin - footerH,
  };
}

function pieceWidth(piece: PieceType, squareSize: number) {
  switch (piece) {
    case "Pawn":
      return squareSize * 0.08;
    case "Knight":
      return squareSize * 0.13;
    case "Bishop":
      return squareSize * 0.12;
    case "Rook":
      return squareSize * 0.18;
    case "Queen":
      return squareSize * 0.22;
    case "King":
      return squareSize * 0.1;
  }
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function fillBackground(ctx: CanvasRenderingContext2D, width: number, height: number, tokens: StyleTokens) {
  const minDim = Math.min(width, height);
  ctx.save();
  ctx.fillStyle = tokens.bgBase;
  ctx.fillRect(0, 0, width, height);
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.35,
    minDim * 0.1,
    width * 0.5,
    height * 0.55,
    minDim * 0.9
  );
  grad.addColorStop(0, tokens.bgGradientInner);
  grad.addColorStop(1, tokens.bgGradientOuter);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawBoard(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  boardSize: number,
  tokens: StyleTokens,
  showLabels: boolean,
  flipped: boolean
) {
  const squareSize = boardSize / 8;

  ctx.save();
  for (let r = 0; r < 8; r++) {
    for (let f = 0; f < 8; f++) {
      ctx.fillStyle = (r + f) % 2 === 0 ? tokens.boardLight : tokens.boardDark;
      ctx.fillRect(x0 + f * squareSize, y0 + r * squareSize, squareSize, squareSize);
    }
  }

  ctx.strokeStyle = tokens.boardGrid;
  ctx.lineWidth = hairline(ctx);
  for (let i = 0; i <= 8; i++) {
    const p = x0 + i * squareSize;
    ctx.beginPath();
    ctx.moveTo(p, y0);
    ctx.lineTo(p, y0 + boardSize);
    ctx.stroke();

    const q = y0 + i * squareSize;
    ctx.beginPath();
    ctx.moveTo(x0, q);
    ctx.lineTo(x0 + boardSize, q);
    ctx.stroke();
  }

  if (showLabels) {
    ctx.fillStyle = tokens.boardLabel;
    ctx.font = sansFont(Math.max(10, Math.round(squareSize * 0.18)));
    ctx.textBaseline = "top";
    for (let f = 0; f < 8; f++) {
      const file = String.fromCharCode("a".charCodeAt(0) + (flipped ? 7 - f : f));
      ctx.fillText(file, x0 + f * squareSize + squareSize * 0.08, y0 + boardSize + squareSize * 0.08);
    }
    ctx.textBaseline = "middle";
    for (let r = 0; r < 8; r++) {
      const rank = String(flipped ? r + 1 : 8 - r);
      ctx.fillText(rank, x0 - squareSize * 0.18, y0 + r * squareSize + squareSize * 0.5);
    }
  }

  ctx.strokeStyle = tokens.boardBorder;
  ctx.lineWidth = 2 * hairline(ctx);
  ctx.strokeRect(x0 - 1, y0 - 1, boardSize + 2, boardSize + 2);
  ctx.restore();
}

// Draws a knight's curved move line using a pre-computed control point.
function drawKnightArc(
  ctx: CanvasRenderingContext2D,
  start: { x: number; y: number },
  end: { x: number; y: number },
  cp: { x: number; y: number }
) {
  ctx.beginPath();
  ctx.moveTo(start.x, start.y);
  ctx.quadraticCurveTo(cp.x, cp.y, end.x, end.y);
  ctx.stroke();
}

// Computes the quadratic Bézier control point for a knight move. The bend is
// pushed outward from the board centre to avoid arcs crossing through the centre.
function knightControlPoint(
  start: { x: number; y: number },
  end: { x: number; y: number },
  boardCentreX: number,
  boardCentreY: number,
  squareSize: number,
  moveIndex: number,
  knightBendBase: number
): { x: number; y: number } {
  const midX = (start.x + end.x) / 2;
  const midY = (start.y + end.y) / 2;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  const dot = nx * (midX - boardCentreX) + ny * (midY - boardCentreY);
  const direction = dot >= 0 ? 1 : -1;
  const bend = squareSize * (knightBendBase + (moveIndex % 3) * 0.18) * direction;
  return { x: midX + nx * bend, y: midY + ny * bend };
}

// Builds a star/burst path. Alternates between outerRadius and innerRadius for
// each of the `points` vertices. Does not fill or stroke — caller must do that.
function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  innerRadius: number,
  points: number
) {
  ctx.beginPath();
  for (let k = 0; k < points; k++) {
    const angle = (Math.PI * 2 * k) / points - Math.PI / 2;
    const r = k % 2 === 0 ? outerRadius : innerRadius;
    const px = cx + Math.cos(angle) * r;
    const py = cy + Math.sin(angle) * r;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function drawPixelLine(
  ctx: CanvasRenderingContext2D,
  start: { x: number; y: number },
  end: { x: number; y: number },
  pixelSize: number
) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const steps = Math.max(1, Math.round(Math.hypot(dx, dy) / pixelSize));
  ctx.save();
  ctx.shadowBlur = 0;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = Math.round((start.x + dx * t) / pixelSize) * pixelSize;
    const y = Math.round((start.y + dy * t) / pixelSize) * pixelSize;
    ctx.fillRect(x - pixelSize / 2, y - pixelSize / 2, pixelSize, pixelSize);
  }
  ctx.restore();
}

type LegendIcon = "capture" | "castling" | "checkmate";

// Draws an icon of the given size, vertically centred in a line of height lineH that starts at y.
function drawLegendIcon(
  ctx: CanvasRenderingContext2D,
  icon: LegendIcon,
  x: number,
  y: number,
  size: number,
  lineH: number,
  blur: number,
  tokens: StyleTokens,
  style: ArtStyle
) {
  const cx = x + size * 0.5;
  const cy = y + lineH * 0.5;
  ctx.save();
  ctx.shadowBlur = blur;
  if (icon === "capture") {
    ctx.shadowColor = tokens.captureShadow(0.85);
    ctx.fillStyle = tokens.captureFill(0.85);
    if (style === "retro") {
      const s = size * 0.68;
      ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.34, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (icon === "castling") {
    ctx.shadowColor = tokens.castleShadow;
    ctx.fillStyle = tokens.castleColour;
    if (style === "retro") {
      const s = size * 0.7;
      ctx.fillRect(cx - s / 2, cy - s / 2, s, s);
    } else {
      roundedRectPath(ctx, x + size * 0.15, y + lineH * 0.2, size * 0.7, size * 0.7, size * 0.28);
      ctx.fill();
    }
  } else {
    ctx.shadowColor = tokens.mateShadow;
    ctx.fillStyle = tokens.mateColour;
    drawStarShape(ctx, cx, cy, size * 0.45, size * 0.2, 10);
    ctx.fill();
  }
  ctx.restore();
}

function drawGradientBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  from: string,
  to: string,
  tokens: StyleTokens
) {
  const gradient = ctx.createLinearGradient(x, 0, x + w, 0);
  gradient.addColorStop(0, from);
  gradient.addColorStop(1, to);
  roundedRectPath(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = gradient;
  ctx.fill();
  ctx.strokeStyle = tokens.boardBorder;
  ctx.lineWidth = hairline(ctx);
  ctx.stroke();
}

const singleColourGradient = (rgb: RGB) => [rgbToCss(rgb, 0.1), rgbToCss(rgb, 0.88)] as const;

// Start and end of the legend bars of White and Black.
function playerBars({ playerGradient: [wOpen, wEnd, bOpen, bEnd], flatColours }: StyleTokens) {
  return flatColours
    ? ([singleColourGradient(hexToRgb(wEnd)), singleColourGradient(hexToRgb(bEnd))] as const)
    : ([[wOpen, wEnd], [bOpen, bEnd]] as const);
}

const LEGEND_ITEMS: [LegendIcon, string][] = [
  ["capture", "Capture"],
  ["castling", "Castling"],
  ["checkmate", "Checkmate"],
];

// The legend as a single line: gradients on the left, move markers on the right.
function drawLegendLine(
  ctx: CanvasRenderingContext2D,
  x: number,
  centerY: number,
  w: number,
  fontSize: number,
  tokens: StyleTokens,
  style: ArtStyle
) {
  const barW = fontSize * 5;
  const barH = Math.round(fontSize * 0.55);
  const iconS = Math.round(fontSize * 0.95);
  const innerGap = fontSize * 0.5;
  const itemGap = fontSize * 1.3;

  ctx.save();
  ctx.font = sansFont(fontSize);
  ctx.textBaseline = "middle";
  const drawLabel = (text: string, at: number) => {
    ctx.fillStyle = tokens.legendText;
    ctx.fillText(text, at, centerY);
    return ctx.measureText(text).width;
  };

  const [whiteBar, blackBar] = playerBars(tokens);
  const bars: [string, string, string][] =
    tokens.singleColour
      ? [["Opening → Endgame", ...singleColourGradient(tokens.singleColour)]]
      : [
          ["White", ...whiteBar],
          ["Black", ...blackBar],
        ];
  let left = x;
  for (const [label, from, to] of bars) {
    left += drawLabel(label, left) + innerGap;
    drawGradientBar(ctx, left, centerY - barH / 2, barW, barH, from, to, tokens);
    left += barW + itemGap;
  }

  const itemWidth = (label: string) => iconS + innerGap + ctx.measureText(label).width;
  const itemsW = LEGEND_ITEMS.reduce((sum, [, label]) => sum + itemWidth(label), itemGap * (LEGEND_ITEMS.length - 1));
  let right = x + w - itemsW;
  for (const [icon, label] of LEGEND_ITEMS) {
    drawLegendIcon(ctx, icon, right, centerY - iconS / 2, iconS, iconS, fontSize * 0.6, tokens, style);
    drawLabel(label, right + iconS + innerGap);
    right += itemWidth(label) + itemGap;
  }
  ctx.restore();
}

function drawLegend(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  tokens: StyleTokens,
  style: ArtStyle
) {
  ctx.save();
  roundedRectPath(ctx, x, y, w, h, Math.max(10, h * 0.18));
  ctx.fillStyle = tokens.legendBg;
  ctx.fill();
  ctx.strokeStyle = tokens.legendBorder;
  ctx.lineWidth = hairline(ctx);
  ctx.stroke();

  // Auto-scale legend typography so all items fit without overlap.
  const padX0 = w * 0.08;
  const padY0 = h * 0.14; // top + bottom breathing room
  const titleSize0 = Math.max(11, Math.round(h * 0.18));
  const barH0 = Math.max(8, Math.round(h * 0.096));
  const labelSize0 = Math.max(9, Math.round(h * 0.13));
  const itemH0 = Math.max(13, Math.round(h * 0.128));
  const sectionGap = h * 0.08; // title → label, White bar → Black bar
  const tightGap = h * 0.03; // label → first bar, last bar → items (descriptor relationship)

  const required =
    padY0 * 2 + titleSize0 + sectionGap + labelSize0 + tightGap + barH0 + sectionGap + barH0 + tightGap + itemH0 * 3;
  const scale = Math.min(1, h / Math.max(1, required));

  const padX = padX0;
  const padY = padY0 * scale;
  const titleSize = Math.max(10, Math.floor(titleSize0 * scale));
  const barH = Math.max(7, Math.floor(barH0 * scale));
  const labelSize = Math.max(8, Math.floor(labelSize0 * scale));
  const itemH = Math.max(12, Math.floor(itemH0 * scale));

  const x0 = x + padX;
  let y0 = y + padY;

  // Title
  ctx.fillStyle = tokens.legendTitleColour;
  ctx.textBaseline = "top";
  ctx.font = sansFont(titleSize, 600);
  ctx.fillText("Legend", x0, y0);
  y0 += titleSize + sectionGap;

  const barW = w - padX * 2;

  if (tokens.singleColour) {
    // Single opacity bar — no colour gradient, no player distinction
    ctx.fillStyle = tokens.legendText;
    ctx.font = sansFont(labelSize);
    ctx.textBaseline = "top";
    ctx.fillText("Opening → Endgame", x0, y0);
    y0 += labelSize + tightGap;

    drawGradientBar(ctx, x0, y0, barW, barH, ...singleColourGradient(tokens.singleColour), tokens);
    y0 += barH + tightGap;
  } else {
    // Shared label above both gradient bars
    ctx.fillStyle = tokens.legendText;
    ctx.font = sansFont(labelSize);
    ctx.textBaseline = "top";
    ctx.fillText("Opening → Endgame", x0, y0);
    y0 += labelSize + tightGap;

    // Per-player gradient colours
    const [whiteBar, blackBar] = playerBars(tokens);

    // Measure "White"/"Black" label width to align the bar
    ctx.font = sansFont(labelSize);
    const sideW = Math.max(ctx.measureText("White").width, ctx.measureText("Black").width) + w * 0.04;
    const gradBarX = x0 + sideW;
    const gradBarW = barW - sideW;

    // White player bar
    drawGradientBar(ctx, gradBarX, y0, gradBarW, barH, ...whiteBar, tokens);
    ctx.fillStyle = tokens.legendText;
    ctx.textBaseline = "middle";
    ctx.fillText("White", x0, y0 + barH / 2);
    y0 += barH + sectionGap;

    // Black player bar
    drawGradientBar(ctx, gradBarX, y0, gradBarW, barH, ...blackBar, tokens);
    ctx.fillStyle = tokens.legendText;
    ctx.textBaseline = "middle";
    ctx.fillText("Black", x0, y0 + barH / 2);
    y0 += barH + tightGap;
  }

  // Items: Capture, Castling, Checkmate only
  const iconS = Math.max(10, Math.round(itemH * 0.7));
  const textX = x0 + iconS + w * 0.06;

  ctx.textBaseline = "middle";
  ctx.font = sansFont(labelSize);
  for (const [icon, label] of LEGEND_ITEMS) {
    drawLegendIcon(ctx, icon, x0, y0, iconS, itemH, Math.max(10, h * 0.16), tokens, style);
    ctx.fillStyle = tokens.legendText;
    ctx.fillText(label, textX, y0 + itemH / 2);
    y0 += itemH;
  }

  ctx.restore();
}

// Sets the font to the largest size (down to minSize) at which the text fits, and returns the text,
// shortened with an ellipsis if it doesn't fit even then.
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxW: number,
  size: number,
  minSize: number,
  weight?: 600
): string {
  let fontSize = size;
  ctx.font = sansFont(fontSize, weight);
  while (ctx.measureText(text).width > maxW && fontSize > minSize) {
    fontSize -= 1;
    ctx.font = sansFont(fontSize, weight);
  }
  if (ctx.measureText(text).width <= maxW) return text;
  const chars = Array.from(text);
  while (chars.length > 0 && ctx.measureText(chars.join("") + "…").width > maxW) chars.pop();
  return chars.join("").trimEnd() + "…";
}

function drawPosterText(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  meta: PosterMeta,
  header: { x: number; y: number; w: number },
  margin: number,
  headerH: number,
  footer: { y: number; h: number },
  footerMaxW: number,
  tokens: StyleTokens
) {
  const base = Math.min(width, height);
  ctx.save();
  const title = meta.title ?? "Chess Artwork";
  const subtitle = meta.subtitle ?? "";
  const white = meta.white ?? "White";
  const black = meta.black ?? "Black";
  const result = meta.result ?? "*";
  const termination = meta.termination ?? "";
  const movesText = meta.movesText ?? "";

  const { x: leftX, y: topY, w: maxTitleW } = header;
  const defaultTitleSize = Math.max(18, Math.round(base * 0.03));
  const minTitleSize = Math.max(14, Math.round(base * 0.018));

  const displayTitle = fitText(ctx, title, maxTitleW, defaultTitleSize, minTitleSize, 600);
  ctx.fillStyle = tokens.titleColour;
  ctx.textBaseline = "top";
  ctx.fillText(displayTitle, leftX, topY);

  ctx.fillStyle = tokens.subtitleColour;
  if (subtitle) {
    const subtitleSize = Math.max(12, Math.round(base * 0.016));
    const displaySubtitle = fitText(ctx, subtitle, maxTitleW, subtitleSize, Math.max(11, Math.round(base * 0.012)));
    ctx.fillText(displaySubtitle, leftX, topY + base * 0.038);
  }

  const playersY = topY + headerH * 0.54;
  const chipH = Math.max(22, Math.round(headerH * 0.22));
  const chipPadX = Math.round(chipH * 0.45);
  const chipGap = Math.round(chipH * 0.32);

  const chipFontSize = Math.max(12, Math.round(chipH * 0.45));
  const labels = [white && `White: ${white}`, black && `Black: ${black}`].filter(Boolean);
  ctx.font = sansFont(chipFontSize, 600);

  const chipY = playersY;
  const drawChip = (x: number, label: string) => {
    ctx.save();
    const w = ctx.measureText(label).width + chipPadX * 2;
    roundedRectPath(ctx, x, chipY, w, chipH, chipH / 2);
    ctx.fillStyle = tokens.chipBg;
    ctx.fill();
    ctx.strokeStyle = tokens.chipBorder;
    ctx.lineWidth = hairline(ctx);
    ctx.stroke();
    ctx.fillStyle = tokens.chipText;
    ctx.textBaseline = "middle";
    ctx.fillText(label, x + chipPadX, chipY + chipH / 2);
    ctx.restore();
    return w;
  };

  // Names too long to sit side by side get an equal share of the row
  const labelsMaxW = maxTitleW - chipPadX * 2 * labels.length - chipGap * (labels.length - 1);
  const labelsW = labels.reduce((sum, label) => sum + ctx.measureText(label).width, 0);
  let chipX = leftX;
  for (const label of labels) {
    const text =
      labelsW > labelsMaxW ? fitText(ctx, label, labelsMaxW / labels.length, chipFontSize, chipFontSize, 600) : label;
    chipX += drawChip(chipX, text) + chipGap;
  }

  const footerY = footer.y + Math.round(footer.h * 0.14);
  const footerBottom = footer.y + footer.h;
  ctx.fillStyle = tokens.footerPrimaryColour;
  ctx.textBaseline = "top";
  const footerLine = termination || result;
  if (footerLine) {
    const footerSize = Math.max(12, Math.round(base * 0.016));
    ctx.fillText(fitText(ctx, footerLine, footerMaxW, footerSize, footerSize, 600), margin, footerY);
  }

  ctx.fillStyle = tokens.footerBodyColour;
  ctx.font = sansFont(Math.max(10, Math.round(base * 0.0125)));
  if (movesText) {
    const maxW = footerMaxW;
    const words = movesText.split(/\s+/).filter(Boolean);
    let line = "";
    let lineY = footerY + Math.round(footer.h * 0.28);
    const lineH = Math.round(base * 0.016);
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > maxW && line) {
        ctx.fillText(line, margin, lineY);
        line = word;
        lineY += lineH;
        if (lineY > footerBottom - lineH) break;
      } else {
        line = next;
      }
    }
    if (line && lineY <= footerBottom - lineH) ctx.fillText(line, margin, lineY);
  }

  ctx.restore();
}

function quadraticLength(
  start: { x: number; y: number },
  control: { x: number; y: number },
  end: { x: number; y: number },
  steps = 20
): number {
  let length = 0;
  let prev = start;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const mt = 1 - t;
    const x = mt * mt * start.x + 2 * mt * t * control.x + t * t * end.x;
    const y = mt * mt * start.y + 2 * mt * t * control.y + t * t * end.y;
    length += Math.hypot(x - prev.x, y - prev.y);
    prev = { x, y };
  }
  return length;
}

function lineLength(start: { x: number; y: number }, end: { x: number; y: number }): number {
  return Math.hypot(end.x - start.x, end.y - start.y);
}

export function drawMoveAtProgress(
  ctx: CanvasRenderingContext2D,
  move: Move,
  moveIndex: number,
  totalMoves: number,
  x0: number,
  y0: number,
  squareSize: number,
  style: ArtStyle,
  tokens: StyleTokens,
  progress: number,
  flipped = false
): void {
  const t = Math.min(1, Math.max(0, progress));
  const m = move;
  const i = moveIndex;

  const start = squareToCenter(m.from, x0, y0, squareSize, flipped);
  const end = squareToCenter(m.to, x0, y0, squareSize, flipped);

  const moveProgress = totalMoves <= 1 ? 1 : i / (totalMoves - 1);
  const { stroke, glow } = computeMoveStroke(ctx, m, moveProgress, tokens, style, {
    x0,
    y0,
    size: squareSize * 8,
  });

  ctx.save();
  ctx.globalCompositeOperation = tokens.compositeOperation;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = pieceWidth(m.piece, squareSize) * tokens.lineWidthMultiplier;
  ctx.strokeStyle = stroke;
  ctx.shadowColor = glow;
  ctx.shadowBlur = tokens.shadowBlurScale === 0 ? 0 : Math.max(6, squareSize * 0.15) * tokens.shadowBlurScale;

  if (m.piece === "Knight") {
    const cp = knightControlPoint(
      start, end,
      x0 + squareSize * 4, y0 + squareSize * 4,
      squareSize, i, tokens.knightBendBase,
    );
    const totalLen = quadraticLength(start, cp, end);
    const drawnLen = totalLen * t;

    ctx.setLineDash([drawnLen, totalLen + 1]);
    ctx.lineDashOffset = 0;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.quadraticCurveTo(cp.x, cp.y, end.x, end.y);
    ctx.stroke();
  } else {
    const totalLen = lineLength(start, end);
    const drawnLen = totalLen * t;

    ctx.setLineDash([drawnLen, totalLen + 1]);
    ctx.lineDashOffset = 0;
    ctx.beginPath();
    ctx.moveTo(start.x, start.y);
    ctx.lineTo(end.x, end.y);
    ctx.stroke();
  }

  ctx.setLineDash([]);

  if (t >= 1) {
    if (m.capture) {
      ctx.save();
      ctx.shadowBlur = Math.max(10, squareSize * 0.25);
      ctx.shadowColor = tokens.captureShadow(moveProgress);
      ctx.fillStyle = tokens.crispMarkers
        ? getMoveGradient(moveProgress, 0.75, m.color, tokens)
        : tokens.captureFill(moveProgress);
      if (style === "retro") {
        const s = squareSize * 0.18;
        ctx.fillRect(end.x - s, end.y - s, s * 2, s * 2);
      } else {
        ctx.beginPath();
        ctx.arc(end.x, end.y, squareSize * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (m.castle) {
      ctx.save();
      ctx.shadowBlur = Math.max(10, squareSize * 0.22);
      ctx.shadowColor = tokens.castleShadow;
      ctx.fillStyle = tokens.castleColour;
      const s = squareSize * 0.16;
      if (style === "retro") {
        ctx.fillRect(end.x - s, end.y - s, s * 2, s * 2);
      } else {
        roundedRectPath(ctx, end.x - s, end.y - s, s * 2, s * 2, s * 0.55);
        ctx.fill();
      }
      ctx.restore();
    }

    if (m.mate) {
      ctx.save();
      ctx.shadowBlur = Math.max(14, squareSize * 0.28);
      ctx.shadowColor = tokens.mateShadow;
      ctx.fillStyle = tokens.mateColour;
      drawStarShape(ctx, end.x, end.y, squareSize * 0.22, squareSize * 0.1, 12);
      ctx.fill();
      ctx.strokeStyle = tokens.mateStroke;
      ctx.lineWidth = Math.max(1, squareSize * 0.02);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();
}

export function drawChessArt(canvas: HTMLCanvasElement, moves: Move[], options: DrawOptions) {
  const width = Math.max(256, Math.floor(options.width));
  const height = Math.max(256, Math.floor(options.height));
  const minDim = Math.min(width, height);
  const { poster: meta, textMode, format, flipped = false } = options;
  const { x0, y0, squareSize, boardSize, margin, headerH, footerH, headerY, footerY } = getBoardGeometry(
    width,
    height,
    textMode,
    format
  );
  const footer = { y: footerY, h: footerH };

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.width = width;
  canvas.height = height;

  const style = options.style ?? "neon";
  const tokens = getTokens(style, options.colors);
  const visibleMoves = options.moveLimit !== undefined ? moves.slice(0, options.moveLimit) : moves;

  fillBackground(ctx, width, height, tokens);

  drawBoard(ctx, x0, y0, boardSize, tokens, textMode !== "none", flipped);

  if (textMode === "noMoves") {
    const header = { x: x0, y: headerY, w: boardSize };
    drawPosterText(ctx, width, height, meta, header, margin, headerH, footer, boardSize, tokens);
    const fontSize = Math.max(10, Math.round(minDim * 0.0125));
    drawLegendLine(ctx, x0, y0 + boardSize + footerH - fontSize / 2, boardSize, fontSize, tokens, style);
  } else if (textMode === "full") {
    const legendW = Math.round(minDim * 0.3);
    const gap = Math.round(minDim * 0.02);
    const legendH = Math.round(footerH * 0.78);
    const legendX = width - margin - legendW;
    const legendY = footerY + Math.round((footerH - legendH) / 2);

    const footerMaxW = width - margin * 2 - legendW - gap;
    const header = { x: margin, y: headerY, w: width - margin * 2 };
    drawPosterText(ctx, width, height, meta, header, margin, headerH, footer, footerMaxW, tokens);
    drawLegend(ctx, legendX, legendY, legendW, legendH, tokens, style);
  }

  const total = visibleMoves.length;
  ctx.save();
  ctx.globalCompositeOperation = tokens.compositeOperation;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  for (let i = 0; i < visibleMoves.length; i++) {
    const m = visibleMoves[i];
    const progress = total <= 1 ? 1 : i / (total - 1);
    const start = squareToCenter(m.from, x0, y0, squareSize, flipped);
    const end = squareToCenter(m.to, x0, y0, squareSize, flipped);

    ctx.lineWidth = pieceWidth(m.piece, squareSize) * tokens.lineWidthMultiplier;

    // Watercolour uses a single 3-stop gradient tinted by player base colour.
    // Multiply blend makes separate warm/cool gradients muddy; the whiteBase/blackBase
    // tint at 30% gives warm/cool distinction without hue clashes.
    const { stroke, glow } = computeMoveStroke(ctx, m, progress, tokens, style, { x0, y0, size: boardSize });

    ctx.shadowColor = glow;
    const blurBase = Math.max(6, squareSize * 0.15);
    ctx.shadowBlur = tokens.shadowBlurScale === 0 ? 0 : blurBase * tokens.shadowBlurScale;
    ctx.strokeStyle = stroke;

    if (m.piece === "Knight") {
      const cp = knightControlPoint(
        start, end,
        x0 + boardSize / 2, y0 + boardSize / 2,
        squareSize, i, tokens.knightBendBase,
      );
      drawKnightArc(ctx, start, end, cp);
    } else {
      if (style === "retro") {
        const pixelSize = Math.max(4, Math.round(squareSize * 0.08));
        ctx.fillStyle = stroke;
        drawPixelLine(ctx, start, end, pixelSize);
      } else {
        ctx.beginPath();
        ctx.moveTo(start.x, start.y);
        ctx.lineTo(end.x, end.y);
        ctx.stroke();
      }
    }

    if (m.capture) {
      ctx.save();
      if (style === "retro") {
        const s = squareSize * 0.18;
        ctx.fillStyle = tokens.captureFill(progress);
        ctx.fillRect(end.x - s, end.y - s, s * 2, s * 2);
      } else {
        ctx.shadowBlur = tokens.crispMarkers ? 0 : Math.max(10, squareSize * 0.25);
        ctx.shadowColor = getMoveGradient(progress, 0.9, m.color, tokens);
        ctx.fillStyle = getMoveGradient(progress, 0.75, m.color, tokens);
        ctx.beginPath();
        ctx.arc(end.x, end.y, squareSize * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (m.castle) {
      ctx.save();
      const s = squareSize * 0.16;
      ctx.fillStyle = tokens.castleColour;
      if (style === "retro") {
        ctx.fillRect(end.x - s, end.y - s, s * 2, s * 2);
      } else {
        ctx.shadowBlur = Math.max(10, squareSize * 0.22);
        ctx.shadowColor = tokens.castleShadow;
        roundedRectPath(ctx, end.x - s, end.y - s, s * 2, s * 2, s * 0.55);
        ctx.fill();
      }
      ctx.restore();
    }

    if (m.mate) {
      ctx.save();
      ctx.shadowBlur = Math.max(14, squareSize * 0.28);
      ctx.shadowColor = tokens.mateShadow;
      ctx.fillStyle = tokens.mateColour;
      drawStarShape(ctx, end.x, end.y, squareSize * 0.22, squareSize * 0.1, 12);
      ctx.fill();

      ctx.strokeStyle = getMoveGradient(progress, 0.55, m.color, tokens);
      ctx.lineWidth = Math.max(1, squareSize * 0.02);
      ctx.stroke();
      ctx.restore();
    }
  }

  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = tokens.boardOverlay;
  ctx.fillRect(x0, y0, boardSize, boardSize);
  ctx.restore();

  // Frame. The rounded corners of a phone screen would cut it off.
  if (format === "phone") return;
  ctx.save();
  ctx.strokeStyle = tokens.posterBorderColour;
  ctx.lineWidth = Math.max(2, Math.round(minDim * 0.003));
  roundedRectPath(
    ctx,
    margin * 0.35,
    margin * 0.35,
    width - margin * 0.7,
    height - margin * 0.7,
    Math.round(minDim * 0.03)
  );
  ctx.stroke();
  ctx.restore();
}
