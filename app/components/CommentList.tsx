"use client";

import { useMemo, useState } from "react";
import CommentItem, { type CommentData } from "./CommentItem";

type CommentListProps = {
  comments: CommentData[];
  onLike: (commentId: string) => void;
  onReply: (comment: CommentData) => void;
};

export default function CommentList({ comments, onLike, onReply }: CommentListProps) {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});

  // Top-level comments and replies grouped by parent_id
  const { topLevel, repliesByParent } = useMemo(() => {
    const top: CommentData[] = [];
    const map: Record<string, CommentData[]> = {};

    for (const c of comments) {
      if (c.parent_id) {
        (map[c.parent_id] ??= []).push(c);
      } else {
        top.push(c);
      }
    }

    // Replies oldest first
    for (const key of Object.keys(map)) {
      map[key].sort(
        (a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      );
    }

    return { topLevel: top, repliesByParent: map };
  }, [comments]);

  if (topLevel.length === 0) {
    return (
      <div className="px-4 py-10 text-center text-sm text-neutral-500">
        Inka comments ledu. First comment pettandi.
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      {topLevel.map((comment) => {
        const replies = repliesByParent[comment.id] ?? [];
        const isOpen = !!expanded[comment.id];
        const hiddenCount = replies.length;

        return (
          <div key={comment.id}>
            <CommentItem comment={comment} onLike={onLike} onReply={onReply} />

            {hiddenCount > 0 && (
              <>
                {!isOpen && (
                  <button
                    type="button"
                    onClick={() => setExpanded((prev) => ({ ...prev, [comment.id]: true }))}
                    className="flex items-center gap-3 pb-2 pl-16 pr-4 text-xs font-semibold text-neutral-500"
                  >
                    <span className="h-px w-6 bg-neutral-300" />
                    View {hiddenCount} {hiddenCount === 1 ? "more reply" : "more replies"}
                  </button>
                )}

                {isOpen &&
                  replies.map((reply) => (
                    <CommentItem
                      key={reply.id}
                      comment={reply}
                      isReply
                      onLike={onLike}
                      onReply={onReply}
                    />
                  ))}

                {isOpen && (
                  <button
                    type="button"
                    onClick={() => setExpanded((prev) => ({ ...prev, [comment.id]: false }))}
                    className="flex items-center gap-3 pb-2 pl-16 pr-4 text-xs font-semibold text-neutral-500"
                  >
                    <span className="h-px w-6 bg-neutral-300" />
                    Hide replies
                  </button>
                )}
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
