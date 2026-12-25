"use client";

import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef } from "react";
import {
  drawChessArt,
  drawMoveAtProgress,
  formatDimensions,
  getBoardGeometry,
  getTokens,
  parsePgn,
  type ArtStyle,
  type Format,
  type ParsedGame,
  type TextMode,
} from "@/lib/chessArt";
import { buildPosterMeta, defaultPosterText, type PosterText } from "@/lib/posterText";

export type ChessArtCanvasHandle = {
  downloadPng: () => void;
  play: (from: number, speed: number) => void;
  pause: () => void;
  seekTo: (n: number) => void;
};

export const ChessArtCanvas = forwardRef<
  ChessArtCanvasHandle,
  {
    pgn: string;
    format: Format;
    style: ArtStyle;
    text: PosterText | null; // null = derive from the PGN tags
    textMode: TextMode;
    onMoveChange?: (n: number) => void;
    onPlayEnd?: () => void;
  }
>(function ChessArtCanvas({ pgn, format, style, text, textMode, onMoveChange, onPlayEnd }, ref) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPlayingRef = useRef(false);
  const rafRef = useRef<number | null>(null);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Keep latest callbacks in refs so the animation closure always sees current values
  const onMoveChangeRef = useRef(onMoveChange);
  const onPlayEndRef = useRef(onPlayEnd);
  onMoveChangeRef.current = onMoveChange;
  onPlayEndRef.current = onPlayEnd;

  const { width, height } = formatDimensions(format);

  const parsed = useMemo(() => {
    try {
      return parsePgn(pgn);
    } catch {
      return null;
    }
  }, [pgn]);

  // Keep latest parsed/style/format in refs for use inside animation closures
  const parsedRef = useRef(parsed);
  parsedRef.current = parsed;
  const styleRef = useRef(style);
  styleRef.current = style;
  const widthRef = useRef(width);
  widthRef.current = width;
  const heightRef = useRef(height);
  heightRef.current = height;
  // Text can be edited during playback, so running animations must read it from refs
  const textRef = useRef(text);
  textRef.current = text;
  const textModeRef = useRef(textMode);
  textModeRef.current = textMode;

  // Number of moves on the canvas when it is not showing the full game
  const currentMoveRef = useRef<number | null>(null);
  const renderedTextRef = useRef<{ text: PosterText | null; textMode: TextMode } | null>(null);

  const buildPosterOptions = (game: ParsedGame, moveLimit?: number) => ({
    ...formatDimensions(format),
    style,
    poster: buildPosterMeta(game, textRef.current ?? defaultPosterText(game), textModeRef.current),
    textMode: textModeRef.current,
    ...(moveLimit !== undefined ? { moveLimit } : {}),
  });

  const renderAtMove = (moveLimit: number) => {
    const canvas = canvasRef.current;
    const game = parsedRef.current;
    if (!canvas || !game) return;
    drawChessArt(canvas, game.moves, buildPosterOptions(game, moveLimit));
  };

  const stopAnimation = () => {
    isPlayingRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (timeoutRef.current !== null) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  const scheduleNext = (moveIndex: number, speed: number) => {
    const game = parsedRef.current;
    if (!isPlayingRef.current || !game) return;

    if (moveIndex >= game.moves.length) {
      isPlayingRef.current = false;
      currentMoveRef.current = null;
      onPlayEndRef.current?.();
      return;
    }

    // Render all previous moves as a static base
    currentMoveRef.current = moveIndex;
    renderAtMove(moveIndex);

    const drawDuration = Math.min(250, Math.max(15, speed * 0.5));
    const startTime = performance.now();

    const animate = () => {
      if (!isPlayingRef.current) return;

      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, elapsed / drawDuration);

      // Re-render static base each frame to keep a clean canvas
      renderAtMove(moveIndex);

      const canvas = canvasRef.current;
      const g = parsedRef.current;
      if (!canvas || !g) return;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const { x0, y0, squareSize } = getBoardGeometry(widthRef.current, heightRef.current, textModeRef.current);
      const tokens = getTokens(styleRef.current);

      drawMoveAtProgress(
        ctx,
        g.moves[moveIndex],
        moveIndex,
        g.moves.length,
        x0,
        y0,
        squareSize,
        styleRef.current,
        tokens,
        progress
      );

      if (progress < 1) {
        rafRef.current = requestAnimationFrame(animate);
      } else {
        // Move fully drawn — notify scrubber, then schedule next
        onMoveChangeRef.current?.(moveIndex + 1);
        timeoutRef.current = setTimeout(() => {
          scheduleNext(moveIndex + 1, speed);
        }, 0);
      }
    };

    rafRef.current = requestAnimationFrame(animate);
  };

  const render = () => {
    const canvas = canvasRef.current;
    if (!canvas || !parsed || parsed.moves.length === 0) return;
    drawChessArt(canvas, parsed.moves, buildPosterOptions(parsed));
  };

  // Re-render when pgn / format / style changes (also stops any in-progress animation).
  // A layout effect, so that no animation frame of the previous game can run after the change.
  useLayoutEffect(() => {
    stopAnimation();
    currentMoveRef.current = null;
    renderedTextRef.current = { text, textMode };
    if (!parsed || parsed.moves.length === 0) return;
    render();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pgn, format, style]);

  // Text edits keep the playback position; a running animation picks them up on its next frame.
  useLayoutEffect(() => {
    const last = renderedTextRef.current;
    if (last?.text === text && last.textMode === textMode) return; // the effect above has just drawn it
    renderedTextRef.current = { text, textMode };
    if (isPlayingRef.current) return;
    if (currentMoveRef.current === null) render();
    else renderAtMove(currentMoveRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, textMode]);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopAnimation();
  }, []);

  const downloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let fresh: ReturnType<typeof parsePgn>;
    try {
      fresh = parsePgn(pgn);
      drawChessArt(canvas, fresh.moves, buildPosterOptions(fresh));
    } catch {
      return;
    }

    const { white, black } = textRef.current ?? defaultPosterText(fresh);
    const slug = (name: string) => name.trim().toLowerCase().replace(/[\s\\/:*?"<>|]+/g, "-");
    const whiteSlug = slug(white) || "white";
    const blackSlug = slug(black) || "black";
    const year = (fresh.tags.Date ?? fresh.tags.UTCDate ?? "").slice(0, 4).replace("????", "") || null;
    const parts = ["plotted", `${whiteSlug}-vs-${blackSlug}`, year, format, style].filter(Boolean);
    const filename = `${parts.join("-")}.png`;

    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  const play = (from: number, speed: number) => {
    stopAnimation();
    isPlayingRef.current = true;
    scheduleNext(from, speed);
  };

  const pause = () => {
    stopAnimation();
  };

  const seekTo = (n: number) => {
    stopAnimation();
    currentMoveRef.current = n;
    renderAtMove(n);
  };

  useImperativeHandle(ref, () => ({ downloadPng, play, pause, seekTo }));

  return (
    <div className="relative">
      <div className="absolute -inset-10 -z-10 rounded-[36px] bg-[radial-gradient(50%_50%_at_50%_30%,rgba(99,102,241,0.04),rgba(0,0,0,0))] blur-xl dark:bg-[radial-gradient(70%_70%_at_50%_30%,rgba(99,102,241,0.28),rgba(0,0,0,0))]" />
      <div className="relative flex items-center justify-center rounded-2xl border border-black/[0.06] bg-black/[0.03] p-3 dark:border-white/10 dark:bg-black/20 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_24px_64px_rgba(0,0,0,0.55)]">
        <canvas
          ref={canvasRef}
          width={width}
          height={height}
          style={{ width: "100%", height: "auto", maxWidth: Math.min(width, 720) }}
          className="rounded-xl"
        />
        <div
          className="pointer-events-none absolute inset-3 rounded-xl"
          style={{
            background: "radial-gradient(ellipse 88% 88% at 50% 50%, transparent 60%, rgba(0,0,0,0.18) 100%)",
          }}
        />
      </div>
      <p className="mt-3 text-center text-xs text-zinc-500 dark:text-zinc-400">
        {parsed ? `Rendered ${parsed.moves.length} half-moves.` : "Paste a PGN to generate artwork."}
      </p>
    </div>
  );
});
