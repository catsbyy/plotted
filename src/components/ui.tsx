export const inputCls =
  "h-9 w-full min-w-0 rounded-lg border border-zinc-200 bg-white/80 px-3 text-xs text-zinc-900 outline-none placeholder:text-zinc-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-white/10 dark:bg-black/30 dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:ring-indigo-500/20";

export const selectCls =
  "rounded-lg border border-zinc-200 bg-white px-2 py-1 text-xs text-zinc-800 shadow-sm outline-none focus:border-indigo-400 focus:ring-4 focus:ring-indigo-500/10 dark:border-white/10 dark:bg-white/5 dark:text-zinc-100 dark:focus:ring-indigo-500/20";

export const ChevronIcon = ({ open }: { open: boolean }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="12"
    height="12"
    viewBox="0 0 20 20"
    fill="currentColor"
    className={`transition-transform duration-200 ${open ? "rotate-90" : ""}`}
    aria-hidden="true"
  >
    <path
      fillRule="evenodd"
      d="M7.293 4.293a1 1 0 011.414 0L14 9.586a1 1 0 010 1.414L8.707 15.707a1 1 0 01-1.414-1.414L11.586 11H3a1 1 0 110-2h8.586L7.293 5.707a1 1 0 010-1.414z"
      clipRule="evenodd"
    />
  </svg>
);
