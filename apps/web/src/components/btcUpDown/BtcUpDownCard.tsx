import { useState } from "react";

interface BtcUpDownCardProps {
  title?: string;
  upPercent?: number;
  volumeText?: string;
  onSelect?: (side?: "Up" | "Down") => void;
}

export function BtcUpDownCard({
  title = "BTC Up or Down 1m",
  upPercent = 51,
  volumeText = "$15M Vol.",
  onSelect,
}: BtcUpDownCardProps) {
  const [bookmarked, setBookmarked] = useState(false);

  const clamped = Math.min(99, Math.max(1, upPercent));
  const arcLength = Math.PI * 22; // half-circle circumference for r=22
  const dashOffset = arcLength * (1 - clamped / 100);

  return (
    <div
      onClick={() => onSelect?.()}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={(e) => {
        if (onSelect && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSelect();
        }
      }}
      className="flex h-full cursor-pointer flex-col rounded-xl border border-[#1f242b] bg-[#13171c] p-4 text-left transition hover:border-[#2f3742]"
    >
      {/* Top row: Bitcoin icon + title + semi-circular probability gauge */}
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f7931a] text-white">
          <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
            <path d="M14.8 11.4c1-.5 1.6-1.3 1.4-2.6-.2-1.6-1.5-2.2-3.2-2.4V4.5h-1.3v1.8h-1V4.5H9.4v1.9H6.8v1.4h1c.5 0 .7.2.7.6v6.9c0 .4-.2.6-.6.6H7v1.5h2.4v1.9h1.3v-1.9h1v1.9H13v-1.9c2.2-.2 3.7-.9 3.9-3 .1-1.3-.5-2.2-2.1-2.5zM10.7 8h1.5c.9 0 1.8.2 1.8 1.2 0 1-.8 1.3-1.8 1.3h-1.5V8zm1.8 7.5h-1.8v-2.9h1.8c1.2 0 2.1.3 2.1 1.4 0 1.2-.9 1.5-2.1 1.5z" />
          </svg>
        </div>

        <h3 className="flex-1 pt-0.5 text-sm font-semibold leading-snug text-gray-100">
          {title}
        </h3>

        <div className="relative flex w-14 shrink-0 flex-col items-center">
          <svg viewBox="0 0 56 32" className="h-8 w-14 overflow-visible" aria-hidden="true">
            <path
              d="M 6 28 A 22 22 0 0 1 50 28"
              fill="none"
              stroke="#2a3038"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <path
              d="M 6 28 A 22 22 0 0 1 50 28"
              fill="none"
              stroke="#1ca35a"
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={arcLength}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <span className="-mt-4 text-sm font-bold leading-none text-white">
            {clamped}%
          </span>
          <span className="mt-0.5 text-[10px] font-medium text-gray-400">
            Up
          </span>
        </div>
      </div>

      {/* Middle row: Up / Down quick buttons */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.("Up");
          }}
          className="rounded-md bg-[#103527] py-2.5 text-center text-sm font-semibold text-[#3fcf8e] transition hover:bg-[#15452f]"
        >
          Up
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect?.("Down");
          }}
          className="rounded-md bg-[#3a1815] py-2.5 text-center text-sm font-semibold text-[#ff6b54] transition hover:bg-[#4a1c17]"
        >
          Down
        </button>
      </div>

      {/* Footer row: LIVE badge + volume + bookmark */}
      <div className="mt-3 flex items-center justify-between text-xs text-gray-500">
        <div className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-red-500" />
          <span className="font-semibold tracking-wide text-red-500">LIVE</span>
          <span>
            {volumeText} · Bitcoin
          </span>
        </div>

        <button
          type="button"
          aria-label="Bookmark market"
          onClick={(e) => {
            e.stopPropagation();
            setBookmarked((b) => !b);
          }}
          className={`transition ${
            bookmarked ? "text-white" : "text-gray-500 hover:text-gray-300"
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill={bookmarked ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="2"
          >
            <path d="M6 4h12v16l-6-4-6 4V4z" />
          </svg>
        </button>
      </div>
    </div>
  );
}
