"use client";

import { useCallback, useEffect, useState } from "react";
import CommentInput from "./CommentInput";
import CommentList from "./CommentList";
import ReactionBar, { type Reaction } from "./ReactionBar";
import type { CommentData } from "./CommentItem";
import {
  fetchComments,
  addComment,
  toggleCommentLike,
 } from "../../lib/comments";

type CurrentUser = {
  id: string;
  username: string;
  avatar_url?: string | null;
};

type CommentSheetProps = {
  postId: string;
  postOwnerId: string;
  currentUser: CurrentUser;
  onClose: () => void;
};

export default function CommentSheet({
  postId,
  postOwnerId,
  currentUser,
  onClose,
}: CommentSheetProps) {
  const [comments, setComments] = useState<CommentData[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replyTarget, setReplyTarget] = useState<CommentData | null>(null);

  // Initial fetch
  useEffect(() => {
    let active = true;

    (async () => {
      try {
        setLoading(true);
        const data = await fetchComments(postId, currentUser.id, postOwnerId);
        if (active) setComments(data);
      } catch {
        if (active) setError("Comments load avvaledu. Malli try cheyyandi.");
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [postId, currentUser.id, postOwnerId]);

  // Optimistic like toggle, error vasthe revert
  const handleLike = useCallback(
    async (commentId: string) => {
      const target = comments.find((c) => c.id === commentId);
      if (!target) return;

      const nextLiked = !target.liked_by_me;

      setComments((prev) =>
        prev.map((c) =>
          c.id === commentId
            ? {
                ...c,
                liked_by_me: nextLiked,
                likes_count: c.likes_count + (nextLiked ? 1 : -1),
              }
            : c
        )
      );

      try {
        await toggleCommentLike(commentId, currentUser.id, nextLiked);
      } catch {
        // Revert
        setComments((prev) =>
          prev.map((c) =>
            c.id === commentId
              ? {
                  ...c,
                  liked_by_me: target.liked_by_me,
                  likes_count: target.likes_count,
                }
              : c
          )
        );
      }
    },
    [comments, currentUser.id]
  );

  // Post new comment or reply
  const handleSubmit = useCallback(
    async (text: string) => {
      // Flat structure: reply to a reply still attaches to the top-level parent
      const parentId = replyTarget ? replyTarget.parent_id ?? replyTarget.id : null;

            const created = await addComment({
        postId,
        userId: currentUser.id,
        username: currentUser.username,
        text,
        parentId,
      });

      setComments((prev) => [
        ...prev,
        {
          ...created,
          user: {
            id: currentUser.id,
            username: currentUser.username,
            avatar_url: currentUser.avatar_url ?? null,
          },
          likes_count: 0,
          liked_by_me: false,
          liked_by_creator: currentUser.id === postOwnerId,
        },
      ]);
      setReplyTarget(null);
    },
    [postId, currentUser, postOwnerId, replyTarget]
  );

  // ReactionBar tap = emoji ni comment ga post cheyyadam
  const handleReaction = useCallback(
    (emoji: Reaction) => {
      handleSubmit(emoji);
    },
    [handleSubmit]
  );

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end bg-black/40">
      <button
        type="button"
        aria-label="Close comments"
        onClick={onClose}
        className="flex-1"
      />

      <div className="flex max-h-[85vh] flex-col rounded-t-3xl bg-white pb-[env(safe-area-inset-bottom)]">
        {/* Drag handle */}
        <div className="flex justify-center pt-2">
          <div className="h-1 w-12 rounded-full bg-neutral-300" />
        </div>

        {/* Header */}
        <div className="relative flex items-center justify-center border-b border-neutral-200 py-3">
          <h2 className="text-base font-semibold">Comments</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="absolute right-4 text-xl leading-none text-neutral-700"
          >
            ✕
          </button>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto">
          {loading && (
            <div className="px-4 py-10 text-center text-sm text-neutral-500">Loading...</div>
          )}
          {error && (
            <div className="px-4 py-10 text-center text-sm text-red-500">{error}</div>
          )}
          {!loading && !error && (
            <CommentList
              comments={comments}
              onLike={handleLike}
              onReply={(c) => setReplyTarget(c)}
            />
          )}
        </div>

        {/* Reactions + input */}
        <ReactionBar onSelect={handleReaction} />
        <CommentInput
          avatarUrl={currentUser.avatar_url}
          username={currentUser.username}
          replyingTo={replyTarget?.user.username ?? null}
          onCancelReply={() => setReplyTarget(null)}
          onSubmit={handleSubmit}
        />
      </div>
    </div>
  );
}
