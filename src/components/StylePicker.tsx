"use client";

import { useEffect, useRef } from "react";
import { contrastRatio, drawChessArt, type ArtStyle, type CustomColors, type Move } from "@/lib/chessArt";

const STYLES: { value: ArtStyle; label: string }[] = [
  { value: "neon", label: "Neon" },
  { value: "ink", label: "Ink on Paper" },
  { value: "blueprint", label: "Blueprint" },
  { value: "watercolor", label: "Watercolour" },
  { value: "mono", label: "Monochrome" },
  { value: "retro", label: "Retro" },
  { value: "gold", label: "Gold" },
  { value: "custom", label: "Custom" },
];

// Drawn larger than shown: some glow sizes have a minimum in pixels and would look too heavy on a tiny canvas.
const PREVIEW_SIZE = 512;

// Contrast with the background. Below this the lines, most of which are translucent, melt into the background.
const MIN_CONTRAST = 2;

const COLOR_FIELDS: { key: keyof CustomColors; label: string }[] = [
  { key: "background", label: "Background" },
  { key: "white", label: "White" },
  { key: "black", label: "Black" },
];

function StylePreview({
  moves,
  flipped,
  style,
  colors,
}: {
  moves: Move[] | null;
  flipped: boolean;
  style: ArtStyle;
  colors?: CustomColors;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    // While the PGN is invalid, keep showing the last game
    if (!canvasRef.current || !moves) return;
    drawChessArt(canvasRef.current, moves, {
      width: PREVIEW_SIZE,
      height: PREVIEW_SIZE,
      flipped,
      style,
      colors,
      poster: {},
      textMode: "none",
    });
  }, [moves, flipped, style, colors]);

  return (
    <canvas
      ref={canvasRef}
      width={PREVIEW_SIZE}
      height={PREVIEW_SIZE}
      aria-hidden="true"
      className="aspect-[4/3] w-full rounded-lg bg-black/5 object-cover dark:bg-white/5"
    />
  );
}

export function StylePicker({
  moves,
  flipped,
  value,
  colors,
  onChange,
  onColorsChange,
}: {
  moves: Move[] | null;
  flipped: boolean;
  value: ArtStyle;
  colors: CustomColors;
  onChange: (style: ArtStyle) => void;
  onColorsChange: (colors: CustomColors) => void;
}) {
  const faint = COLOR_FIELDS.filter(
    ({ key }) => key !== "background" && contrastRatio(colors.background, colors[key]) < MIN_CONTRAST
  );

  return (
    <fieldset>
      <legend className="text-xs font-medium text-zinc-600 dark:text-zinc-300">Style</legend>
      <div className="mt-2 grid grid-cols-4 gap-2">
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
              <StylePreview
                moves={moves}
                flipped={flipped}
                style={style}
                colors={style === "custom" ? colors : undefined}
              />
            </span>
            <span className="mt-1 block truncate text-center text-[11px] text-zinc-500 peer-checked:font-medium peer-checked:text-zinc-900 dark:text-zinc-400 dark:peer-checked:text-zinc-100">
              {label}
            </span>
          </label>
        ))}
      </div>

      {value === "custom" && (
        <div className="mt-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-white/10 dark:bg-white/5">
          <div className="flex flex-wrap gap-x-2.5 gap-y-2 sm:gap-x-5">
            {COLOR_FIELDS.map(({ key, label }) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-1.5 text-xs font-medium sm:gap-2 text-zinc-600 dark:text-zinc-300"
              >
                <input
                  type="color"
                  value={colors[key]}
                  onChange={(e) => onColorsChange({ ...colors, [key]: e.target.value })}
                  className="h-7 w-9 cursor-pointer rounded-md border border-zinc-200 bg-transparent p-0.5 dark:border-white/10"
                />
                {label}
              </label>
            ))}
          </div>
          {faint.length > 0 && (
            <p role="status" className="mt-2 text-xs leading-5 text-amber-700 dark:text-amber-300">
              {faint.map(({ label }) => label).join(" and ")} will be hard to see on this background.
            </p>
          )}
        </div>
      )}
    </fieldset>
  );
}
