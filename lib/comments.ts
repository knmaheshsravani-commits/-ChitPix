import { supabase } from "./supabase";
import type { CommentData } from "../app/components/CommentItem";

type CommentRow = {
  id: string;
  post_id: string;
  user_id: string;
  username: string | null;
  content: string;
  parent_id: string | null;
  created_at: string;
};

type ProfileRow = {
  id: string;
  avatar_url: string | null;
};

type LikeRow = {
  comment_id: string;
  user_id: string;
};

// Post ki unna comments + avatars + likes anni fetch chesi CommentData ga map chestundi
export async function fetchComments(
  postId: string,
  currentUserId: string,
  postOwnerId: string
): Promise<CommentData[]> {
  const { data: rows, error } = await supabase
    .from("post_comments")
    .select("id, post_id, user_id, username, content, created_at, parent_id")
    .eq("post_id", postId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  const comments = (rows ?? []) as CommentRow[];
  if (comments.length === 0) return [];

  // Avatars
  const userIds = Array.from(new Set(comments.map((c) => c.user_id)));
  const { data: profs } = await supabase
    .from("profiles")
    .select("id, avatar_url")
    .in("id", userIds);

  const avatarMap: Record<string, string | null> = {};
  ((profs ?? []) as ProfileRow[]).forEach((p) => {
    avatarMap[p.id] = p.avatar_url;
  });

  // Likes
  const { data: likeRows, error: likesError } = await supabase
    .from("comment_likes")
    .select("comment_id, user_id")
    .in(
      "comment_id",
      comments.map((c) => c.id)
    );

  if (likesError) throw likesError;
  const likes = (likeRows ?? []) as LikeRow[];

  const likesCount: Record<string, number> = {};
  const likedByMe = new Set<string>();
  const likedByCreator = new Set<string>();

  for (const like of likes) {
    likesCount[like.comment_id] = (likesCount[like.comment_id] ?? 0) + 1;
    if (like.user_id === currentUserId) likedByMe.add(like.comment_id);
    if (like.user_id === postOwnerId) likedByCreator.add(like.comment_id);
  }

  return comments.map((c) => ({
    id: c.id,
    text: c.content,
    created_at: c.created_at,
    parent_id: c.parent_id,
    user: {
      id: c.user_id,
      username: c.username || "user",
      avatar_url: avatarMap[c.user_id] ?? null,
    },
    likes_count: likesCount[c.id] ?? 0,
    liked_by_me: likedByMe.has(c.id),
    liked_by_creator: likedByCreator.has(c.id),
  }));
}

// New comment or reply insert
export async function addComment(input: {
  postId: string;
  userId: string;
  username: string;
  text: string;
  parentId: string | null;
}) {
  const { data, error } = await supabase
    .from("post_comments")
    .insert({
      post_id: input.postId,
      user_id: input.userId,
      username: input.username,
      content: input.text,
      parent_id: input.parentId,
    })
    .select("id, content, created_at, parent_id")
    .single();

  if (error) throw error;

  const row = data as { id: string; content: string; created_at: string; parent_id: string | null };
  return {
    id: row.id,
    text: row.content,
    created_at: row.created_at,
    parent_id: row.parent_id,
  };
}

// Comment like add/remove. Duplicate like (23505) ignore chestham.
export async function toggleCommentLike(
  commentId: string,
  userId: string,
  like: boolean
) {
  if (like) {
    const { error } = await supabase
      .from("comment_likes")
      .insert({ comment_id: commentId, user_id: userId });

    if (error && error.code !== "23505") throw error;
    return;
  }

  const { error } = await supabase
    .from("comment_likes")
    .delete()
    .eq("comment_id", commentId)
    .eq("user_id", userId);

  if (error) throw error;
}

// Own comment matrame delete
export async function deleteComment(commentId: string, userId: string) {
  const { error } = await supabase
    .from("post_comments")
    .delete()
    .eq("id", commentId)
    .eq("user_id", userId);

  if (error) throw error;
}
