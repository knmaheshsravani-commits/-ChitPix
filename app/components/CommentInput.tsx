"use client";

import { useState } from "react";

type CommentInputProps = {
  avatarUrl?: string | null;
  username?: string;
  replyingTo?: string | null;
  onCancelReply?: () => void;
  onSubmit: (text: string) => Promise<void> | void;
  onGifClick?: () => void;
  onImageClick?: () => void;
};

export default function CommentInput({
  avatarUrl,
  username = "",
  replyingTo,
  onCancelReply,
  onSubmit,
  onGifClick,
  onImageClick,
}: CommentInputProps) {
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const canPost = text.trim().length > 0 && !submitting;

  async function handlePost() {
    if (!canPost) return;
    setSubmitting(true);
    try {
      await onSubmit(text.trim());
      setText("");
    } finally {
      setSubmitting(false);
    }
  }

  const initial = username.charAt(0).toUpperCase() || "?";

  return (
    <div className="border-t border-neutral-200 bg-white">
      {replyingTo && (
        <div className="flex items-center justify-between px-4 pt-2 text-xs text-neutral-500">
          <span>
            Replying to <span className="font-semibold">@{replyingTo}</span>
          </span>
          <button type="button" onClick={onCancelReply} className="font-semibold">
            Cancel
          </button>
        </div>
      )}

      <div className="flex items-center gap-3 px-3 py-2">
        {avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={avatarUrl} alt={username} className="h-9 w-9 shrink-0 rounded-full object-cover" />
        ) : (
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-sm font-semibold text-neutral-600">
            {initial}
          </div>
        )}

        <div className="flex flex-1 items-center rounded-full border border-neutral-200 bg-neutral-50 px-4 py-2">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                handlePost();
              }
            }}
            placeholder="Add a comment..."
            className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-neutral-400"
          />

          {onImageClick && (
            <button type="button" onClick={onImageClick} aria-label="Attach image" className="ml-2 text-neutral-500">
              🖼️
            </button>
          )}
          {onGifClick && (
            <button type="button" onClick={onGifClick} aria-label="Add GIF" className="ml-2 text-xs font-bold text-neutral-500">
              GIF
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={handlePost}
          disabled={!canPost}
          className="shrink-0 text-sm font-semibold text-sky-500 disabled:opacity-40"
        >
          {submitting ? "Posting..." : "Post"}
        </button>
      </div>
    </div>
  );
}
