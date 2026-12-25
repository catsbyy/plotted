"use client";

import { useState } from "react";
import { ChevronIcon, inputCls, selectCls } from "@/components/ui";
import type { TextMode } from "@/lib/chessArt";
import type { PosterText } from "@/lib/posterText";

const FIELDS: { key: keyof PosterText; label: string; wide: boolean }[] = [
  { key: "title", label: "Title", wide: true },
  { key: "white", label: "White", wide: false },
  { key: "black", label: "Black", wide: false },
  { key: "caption", label: "Caption", wide: true },
];

const labelCls = "text-xs font-medium text-zinc-600 dark:text-zinc-300";

export function PosterTextEditor({
  text,
  mode,
  customized,
  onTextChange,
  onModeChange,
  onReset,
}: {
  text: PosterText;
  mode: TextMode;
  customized: boolean;
  onTextChange: (key: keyof PosterText, value: string) => void;
  onModeChange: (mode: TextMode) => void;
  onReset: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-1 text-xs text-zinc-500 transition hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        <ChevronIcon open={open} />
        Customize text
      </button>

      {open && (
        <div className="mt-2 grid grid-cols-2 gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-white/10 dark:bg-white/5">
          <div className="col-span-2 flex items-center gap-2">
            <label htmlFor="poster-text-mode" className={labelCls}>
              Show
            </label>
            <select
              id="poster-text-mode"
              value={mode}
              onChange={(e) => onModeChange(e.target.value as TextMode)}
              className={selectCls}
            >
              <option value="full">All text</option>
              <option value="noMoves">No move list</option>
              <option value="none">No text</option>
            </select>
            {customized && mode !== "none" && (
              <button
                type="button"
                onClick={onReset}
                className="ml-auto text-xs font-medium text-zinc-500 underline underline-offset-2 transition hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
              >
                Reset
              </button>
            )}
          </div>
          {mode !== "none" &&
            FIELDS.map(({ key, label, wide }) => (
              <label key={key} className={`flex min-w-0 flex-col gap-1 ${labelCls} ${wide ? "col-span-2" : ""}`}>
                {label}
                <input
                  value={text[key]}
                  onChange={(e) => onTextChange(key, e.target.value)}
                  autoComplete="off"
                  className={`${inputCls} font-normal`}
                />
              </label>
            ))}
        </div>
      )}
    </div>
  );
}
