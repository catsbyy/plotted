"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { posterFileName, renderPosterPng, saveFile, type Poster } from "@/lib/exportPoster";

const iconButtonCls =
  "inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-zinc-200 bg-white text-zinc-700 shadow-sm transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/10 dark:bg-white/5 dark:text-zinc-300 dark:hover:bg-white/10";

const Icon = ({ children }: { children: ReactNode }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const neverChanges = () => () => {};
const canCopyImages = () => typeof ClipboardItem !== "undefined" && !!navigator.clipboard?.write;
const canShareImages = () => !!navigator.canShare?.({ files: [new File([], "poster.png", { type: "image/png" })] });
const onServer = () => false;

type Action = "download" | "copy" | "share";

const FAILURES: Record<Action, string> = {
  download: "Couldn't create the image.",
  copy: "Couldn't copy the image. Your browser may be blocking clipboard access.",
  share: "Couldn't share the image. Try downloading it instead.",
};

/** `scale` applies to the download only: a double-size image is too heavy for messengers. */
export function ExportControls({ poster, scale }: { poster: Poster | null; scale: number }) {
  const canCopy = useSyncExternalStore(neverChanges, canCopyImages, onServer);
  const canShare = useSyncExternalStore(neverChanges, canShareImages, onServer);
  const [busy, setBusy] = useState<Action | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const copiedTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(copiedTimerRef.current), []);

  const run = async (action: Action, task: (poster: Poster) => Promise<void>) => {
    if (!poster) return;
    setBusy(action);
    setError(null);
    setCopied(false);
    try {
      await task(poster);
    } catch (e) {
      // Closing the share sheet is not a failure
      if (!(e instanceof DOMException && e.name === "AbortError")) setError(FAILURES[action]);
    } finally {
      setBusy(null);
    }
  };

  const download = () =>
    run("download", async (p) => {
      // Let the busy label paint first: drawing the large poster blocks the page for a moment
      await new Promise((resolve) => setTimeout(resolve, 50));
      saveFile(await renderPosterPng(p, scale), posterFileName(p, scale));
    });

  const copy = () =>
    run("copy", async (p) => {
      // Safari only allows writing to the clipboard right in the click, hence a promise instead of an awaited blob
      await navigator.clipboard.write([new ClipboardItem({ "image/png": renderPosterPng(p) })]);
      setCopied(true);
      clearTimeout(copiedTimerRef.current);
      copiedTimerRef.current = setTimeout(() => setCopied(false), 2000);
    });

  const share = () =>
    run("share", async (p) => {
      const file = new File([await renderPosterPng(p)], posterFileName(p), { type: "image/png" });
      await navigator.share({ files: [file] });
    });

  const disabled = !poster || busy !== null;

  return (
    <div>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={download}
          disabled={disabled}
          className="inline-flex h-10 min-w-0 flex-1 items-center justify-center rounded-xl bg-zinc-900 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-100"
        >
          {busy === "download" ? "Rendering…" : "Download PNG"}
        </button>
        {canCopy && (
          <button type="button" onClick={copy} disabled={disabled} aria-label="Copy image" title="Copy image" className={iconButtonCls}>
            {copied ? (
              <Icon>
                <path d="M20 6 9 17l-5-5" />
              </Icon>
            ) : (
              <Icon>
                <rect x="9" y="9" width="12" height="12" rx="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </Icon>
            )}
          </button>
        )}
        {canShare && (
          <button type="button" onClick={share} disabled={disabled} aria-label="Share image" title="Share image" className={iconButtonCls}>
            <Icon>
              <path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
            </Icon>
          </button>
        )}
      </div>
      <p role="status" className="sr-only">
        {copied ? "Image copied" : ""}
      </p>
      {error && (
        <p
          role="alert"
          className="mt-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200"
        >
          {error}
        </p>
      )}
    </div>
  );
}
