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
  type CustomColors,
  type Format,
  type ParsedGame,
  type TextMode,
} from "@/lib/chessArt";
import { buildPosterMeta, defaultPosterText, type PosterText } from "@/lib/posterText";

export type ChessArtCanvasHandle = {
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
    colors: CustomColors; // only used by the "custom" style
    text: PosterText | null; // null = derive from the PGN tags
    textMode: TextMode;
    flipped: boolean; // board from Black's side
    onMoveChange?: (n: number) => void;
    onPlayEnd?: () => void;
  }
>(function ChessArtCanvas({ pgn, format, style, colors, text, textMode, flipped, onMoveChange, onPlayEnd }, ref) {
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
  const formatRef = useRef(format);
  formatRef.current = format;
  // Text, colors and board side can be edited during playback, so running animations must read them from refs
  const colorsRef = useRef(colors);
  colorsRef.current = colors;
  const textRef = useRef(text);
  textRef.current = text;
  const textModeRef = useRef(textMode);
  textModeRef.current = textMode;
  const flippedRef = useRef(flipped);
  flippedRef.current = flipped;

  // Number of moves on the canvas when it is not showing the full game
  const currentMoveRef = useRef<number | null>(null);
  const renderedEditsRef = useRef<{
    text: PosterText | null;
    textMode: TextMode;
    colors: CustomColors;
    flipped: boolean;
  } | null>(null);

  const buildPosterOptions = (game: ParsedGame, moveLimit?: number) => ({
    ...formatDimensions(format),
    format,
    flipped: flippedRef.current,
    style,
    colors: colorsRef.current,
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

      const { x0, y0, squareSize } = getBoardGeometry(
        widthRef.current,
        heightRef.current,
        textModeRef.current,
        formatRef.current
      );
      const tokens = getTokens(styleRef.current, colorsRef.current);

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
        progress,
        flippedRef.current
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
    renderedEditsRef.current = { text, textMode, colors, flipped };
    if (!parsed || parsed.moves.length === 0) return;
    render();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pgn, format, style]);

  // Text, color and board side edits keep the playback position; a running animation picks them up on its next frame.
  useLayoutEffect(() => {
    const last = renderedEditsRef.current;
    if (
      last?.text === text &&
      last.textMode === textMode &&
      last.colors === colors &&
      last.flipped === flipped
    ) {
      return; // the effect above has just drawn it
    }
    renderedEditsRef.current = { text, textMode, colors, flipped };
    if (isPlayingRef.current) return;
    if (currentMoveRef.current === null) render();
    else renderAtMove(currentMoveRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, textMode, colors, flipped]);

  // Cleanup on unmount
  useEffect(() => {
    return () => stopAnimation();
  }, []);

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

  useImperativeHandle(ref, () => ({ play, pause, seekTo }));

  return (
    <div className="relative">
      <div className="absolute -inset-10 -z-10 rounded-[36px] bg-[radial-gradient(50%_50%_at_50%_30%,rgba(99,102,241,0.04),rgba(0,0,0,0))] blur-xl dark:bg-[radial-gradient(70%_70%_at_50%_30%,rgba(99,102,241,0.28),rgba(0,0,0,0))]" />
      <div className="relative flex items-center justify-center rounded-2xl border border-black/[0.06] bg-black/[0.03] p-3 dark:border-white/10 dark:bg-black/20 dark:shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_24px_64px_rgba(0,0,0,0.55)]">
        {/* Phone wallpapers are so tall that they are shown narrower, to fit on the screen */}
        <div className="relative w-full" style={{ maxWidth: format === "phone" ? 320 : 720 }}>
          <canvas ref={canvasRef} width={width} height={height} className="block h-auto w-full rounded-xl" />
          <div
            className="pointer-events-none absolute inset-0 rounded-xl"
            style={{
              background: "radial-gradient(ellipse 88% 88% at 50% 50%, transparent 60%, rgba(0,0,0,0.18) 100%)",
            }}
          />
        </div>
      </div>
    </div>
  );
});
