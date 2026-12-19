import { supabase } from "@/lib/supabase";
import type { CommentData } from "@/app/components/CommentItem";

type ProfileRow = {
  id: string;
  username: string;
  avatar_url: string | null;
};

type CommentRow = {
  id: string;
  post_id: string;
  user_id: string;
  text: string;
  parent_id: string | null;
  gif_url: string | null;
  created_at: string;
  profiles: ProfileRow | null;
};

type LikeRow = {
  comment_id: string;
  user_id: string;
};

const COMMENT_SELECT = "*, profiles:user_id(id, username, avatar_url)";

// Post ki unna comments + likes anni fetch chesi CommentData ga map chestundi
export async function fetchComments(
  postId: string,
  currentUserId: string,
  postOwnerId: string
): Promise<CommentData[]> {
  const { data: rows, error } = await supabase
    .from("comments")
    .select(COMMENT_SELECT)
    .eq("post_id", postId)
    .order("created_at", { ascending: true });

  if (error) throw error;
  const comments = (rows ?? []) as unknown as CommentRow[];
  if (comments.length === 0) return [];

  const ids = comments.map((c) => c.id);

  const { data: likeRows, error: likesError } = await supabase
    .from("comment_likes")
    .select("comment_id, user_id")
    .in("comment_id", ids);

  if (likesError) throw likesError;
  const likes = (likeRows ?? []) as LikeRow[];

  // Count, liked by me, liked by creator ni precompute chestham
  const likesCount: Record<string, number> = {};
  const likedByMe = new Set<string>();
  const likedByCreator = new Set<string>();

  for (const like of likes) {
    likesCount[like.comment_id] = (likesCount[like.comment_id] ?? 0) + 1;
    if (like.user_id === currentUserId) likedByMe.add(like.comment_id);
    if (like.user_id === postOwnerId) likedByCreator.add(like.comment_id);
  }

  return comments.map((c) => mapRow(c, {
    likes_count: likesCount[c.id] ?? 0,
    liked_by_me: likedByMe.has(c.id),
    liked_by_creator: likedByCreator.has(c.id),
  }));
}

// New comment or reply insert chestundi
// Sheet lo user, likes, liked_by_creator anni client side lo add avthay
export async function addComment(input: {
  postId: string;
  userId: string;
  text: string;
  parentId: string | null;
  gifUrl?: string | null;
}) {
  const { data, error } = await supabase
    .from("comments")
    .insert({
      post_id: input.postId,
      user_id: input.userId,
      text: input.text,
      parent_id: input.parentId,
      gif_url: input.gifUrl ?? null,
    })
    .select("id, post_id, user_id, text, parent_id, gif_url, created_at")
    .single();

  if (error) throw error;

  const row = data as Omit<CommentRow, "profiles">;
  return {
    id: row.id,
    text: row.text,
    created_at: row.created_at,
    parent_id: row.parent_id,
    gif_url: row.gif_url,
  };
}

// Like add/remove. Duplicate like error (23505) ignore chestham.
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

// Own comment matrame delete cheyyali (RLS lo kuda check cheyyali)
export async function deleteComment(commentId: string, userId: string) {
  const { error } = await supabase
    .from("comments")
    .delete()
    .eq("id", commentId)
    .eq("user_id", userId);

  if (error) throw error;
}

function mapRow(
  row: CommentRow,
  meta: { likes_count: number; liked_by_me: boolean; liked_by_creator: boolean }
): CommentData {
  return {
    id: row.id,
    text: row.text,
    created_at: row.created_at,
    parent_id: row.parent_id,
    gif_url: row.gif_url,
    user: {
      id: row.user_id,
      username: row.profiles?.username ?? "user",
      avatar_url: row.profiles?.avatar_url ?? null,
    },
    ...meta,
  };
}
