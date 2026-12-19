"use client";

export const REACTIONS = ["❤️", "🙌", "🔥", "👏", "😢", "😍", "😮", "😂"] as const;
export type Reaction = (typeof REACTIONS)[number];

type ReactionBarProps = {
  onSelect: (emoji: Reaction) => void;
};

export default function ReactionBar({ onSelect }: ReactionBarProps) {
  return (
    <div className="flex items-center justify-between gap-1 overflow-x-auto border-y border-neutral-200 px-3 py-2">
      {REACTIONS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onSelect(emoji)}
          aria-label={`React with ${emoji}`}
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-2xl transition hover:bg-neutral-100 active:scale-90"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
