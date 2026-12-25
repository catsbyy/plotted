"use client";

import { selectCls } from "@/components/ui";

export function PlaybackControls({
  isPlaying,
  position,
  movesCount,
  speed,
  onToggle,
  onSeek,
  onSpeedChange,
}: {
  isPlaying: boolean;
  position: number;
  movesCount: number;
  speed: number; // ms per move
  onToggle: () => void;
  onSeek: (move: number) => void;
  onSpeedChange: (speed: number) => void;
}) {
  return (
    <div className="mt-3 flex items-center gap-2">
      <button
        type="button"
        onClick={onToggle}
        aria-label={isPlaying ? "Pause" : "Play"}
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 shadow-sm transition hover:bg-zinc-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/10"
      >
        {isPlaying ? (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">
            <rect x="1.5" y="1.5" width="2.5" height="7" rx="0.5" />
            <rect x="6" y="1.5" width="2.5" height="7" rx="0.5" />
          </svg>
        ) : (
          <svg width="10" height="10" viewBox="0 0 10 10" fill="currentColor" aria-hidden="true">
            <path d="M2 1.5l7 3.5-7 3.5V1.5z" />
          </svg>
        )}
      </button>
      <input
        type="range"
        min={0}
        max={movesCount}
        value={position}
        aria-label="Move"
        onChange={(e) => onSeek(Number(e.target.value))}
        className="min-w-0 flex-1 accent-indigo-500"
        style={{ touchAction: "none" }}
      />
      <span className="w-16 shrink-0 text-right text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
        {position}/{movesCount}
      </span>
      <select
        aria-label="Playback speed"
        value={speed}
        onChange={(e) => onSpeedChange(Number(e.target.value))}
        className={selectCls}
      >
        <option value={600}>Slow</option>
        <option value={300}>Normal</option>
        <option value={100}>Fast</option>
        <option value={30}>Very Fast</option>
      </select>
    </div>
  );
}
