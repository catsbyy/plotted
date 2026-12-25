"use client";

import { useEffect, useRef } from "react";
import { drawChessArt, type ArtStyle, type Move } from "@/lib/chessArt";

const STYLES: { value: ArtStyle; label: string }[] = [
  { value: "neon", label: "Neon" },
  { value: "ink", label: "Ink on Paper" },
  { value: "blueprint", label: "Blueprint" },
  { value: "watercolor", label: "Watercolour" },
  { value: "mono", label: "Monochrome" },
  { value: "retro", label: "Retro" },
];

// Drawn larger than shown: some glow sizes have a minimum in pixels and would look too heavy on a tiny canvas.
const PREVIEW_SIZE = 512;

function StylePreview({ moves, style }: { moves: Move[] | null; style: ArtStyle }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    // While the PGN is invalid, keep showing the last game
    if (!canvasRef.current || !moves) return;
    drawChessArt(canvasRef.current, moves, {
      width: PREVIEW_SIZE,
      height: PREVIEW_SIZE,
      style,
      poster: {},
      textMode: "none",
    });
  }, [moves, style]);

  return (
    <canvas
      ref={canvasRef}
      width={PREVIEW_SIZE}
      height={PREVIEW_SIZE}
      aria-hidden="true"
      className="aspect-[3/2] w-full rounded-lg bg-black/5 object-cover dark:bg-white/5"
    />
  );
}

export function StylePicker({
  moves,
  value,
  onChange,
}: {
  moves: Move[] | null;
  value: ArtStyle;
  onChange: (style: ArtStyle) => void;
}) {
  return (
    <fieldset>
      <legend className="text-xs font-medium text-zinc-600 dark:text-zinc-300">Style</legend>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {STYLES.map(({ value: style, label }) => (
          <label key={style} className="group min-w-0 cursor-pointer">
            <input
              type="radio"
              name="art-style"
              value={style}
              checked={value === style}
              onChange={() => onChange(style)}
              className="peer sr-only"
            />
            <span className="block rounded-lg ring-1 ring-black/10 transition group-hover:ring-black/25 peer-checked:ring-2 peer-checked:ring-indigo-500 peer-focus-visible:ring-4 peer-focus-visible:ring-indigo-500/60 dark:ring-white/10 dark:group-hover:ring-white/30 dark:peer-checked:ring-indigo-400">
              <StylePreview moves={moves} style={style} />
            </span>
            <span className="mt-1 block truncate text-center text-[11px] text-zinc-500 peer-checked:font-medium peer-checked:text-zinc-900 dark:text-zinc-400 dark:peer-checked:text-zinc-100">
              {label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
