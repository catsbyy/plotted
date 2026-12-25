"use client";

import { useState } from "react";
import { ChevronIcon } from "@/components/ui";

export function PgnInput({ pgn, onChange }: { pgn: string; onChange: (pgn: string) => void }) {
  const [helpOpen, setHelpOpen] = useState(false);

  return (
    <div className="mt-3">
      <textarea
        value={pgn}
        onChange={(e) => onChange(e.target.value)}
        aria-label="PGN"
        spellCheck={false}
        className="h-48 w-full resize-none rounded-xl border border-zinc-200 bg-white/80 px-3 py-2 font-mono text-xs leading-5 text-zinc-900 outline-none ring-0 placeholder:text-zinc-400 focus:border-indigo-400 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 dark:border-white/10 dark:bg-black/30 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-indigo-400 dark:focus:ring-indigo-500/20"
        placeholder="Paste PGN here…"
      />

      <div className="mt-2">
        <button
          type="button"
          onClick={() => setHelpOpen((v) => !v)}
          className="flex items-center gap-1 text-xs text-zinc-500 transition hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          <ChevronIcon open={helpOpen} />
          How to export your PGN
        </button>
        {helpOpen && (
          <div className="mt-2 rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-3 text-xs leading-5 text-zinc-600 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300">
            <p className="mb-1 font-semibold text-zinc-700 dark:text-zinc-200">Chess.com</p>
            <ol className="mb-3 list-inside list-decimal space-y-0.5">
              <li>Open any game from your profile or the Analysis page</li>
              <li>
                Click the <span className="font-medium">⋯ menu</span> (top-right of the board)
              </li>
              <li>
                Select <span className="font-medium">Share &amp; Export → Export PGN</span>
              </li>
              <li>Copy all the text and paste it above</li>
            </ol>
            <p className="mb-1 font-semibold text-zinc-700 dark:text-zinc-200">Lichess</p>
            <ol className="list-inside list-decimal space-y-0.5">
              <li>Open a game from your profile</li>
              <li>
                Click <span className="font-medium">FEN &amp; PGN</span> in the left panel
              </li>
              <li>Copy the PGN section and paste it above</li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
