"use client";

export type CommentUser = {
  id: string;
  username: string;
  avatar_url?: string | null;
};

export type CommentData = {
  id: string;
  text: string;
  created_at: string;
  user: CommentUser;
  likes_count: number;
  liked_by_me: boolean;
  liked_by_creator?: boolean;
  parent_id?: string | null;
  gif_url?: string | null;
};

type CommentItemProps = {
  comment: CommentData;
  isReply?: boolean;
  onLike: (commentId: string) => void;
  onReply: (comment: CommentData) => void;
};

function timeAgo(dateString: string) {
  const seconds = Math.floor((Date.now() - new Date(dateString).getTime()) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w`;
  return new Date(dateString).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export default function CommentItem({ comment, isReply = false, onLike, onReply }: CommentItemProps) {
  const initial = comment.user.username.charAt(0).toUpperCase() || "?";

  return (
    <div className={`flex gap-3 px-4 py-3 ${isReply ? "pl-14" : ""}`}>
      {comment.user.avatar_url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={comment.user.avatar_url}
          alt={comment.user.username}
          className="h-9 w-9 shrink-0 rounded-full object-cover"
        />
      ) : (
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-neutral-200 text-sm font-semibold text-neutral-600">
          {initial}
        </div>
      )}

      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-semibold">{comment.user.username}</span>{" "}
          <span className="text-neutral-800">{comment.text}</span>
        </p>
                 {comment.gif_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={comment.gif_url}
            alt="GIF"
            loading="lazy"
            className="mt-2 max-h-48 rounded-xl object-cover"
          />
        )}
        <div className="mt-1 flex items-center gap-3 text-xs text-neutral-500">
          <span>{timeAgo(comment.created_at)}</span>
          {comment.likes_count > 0 && (
            <span>
              {comment.likes_count} {comment.likes_count === 1 ? "like" : "likes"}
            </span>
          )}
          {comment.liked_by_creator && <span className="font-semibold">Liked by creator</span>}
          <button type="button" onClick={() => onReply(comment)} className="font-semibold">
            Reply
          </button>
        </div>
      </div>

      <div className="flex shrink-0 flex-col items-center pt-1">
        <button
          type="button"
          onClick={() => onLike(comment.id)}
          aria-label={comment.liked_by_me ? "Unlike comment" : "Like comment"}
          className="transition active:scale-90"
        >
          <span className={`text-lg ${comment.liked_by_me ? "text-red-500" : "text-neutral-400"}`}>
            {comment.liked_by_me ? "❤️" : "🤍"}
          </span>
        </button>
      </div>
    </div>
  );
}
