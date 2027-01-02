"use client"

import { useState, useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { supabase } from "../../lib/supabase"

const R2_PUBLIC =
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
  "https://pub-62904f82f9ea4d4ebf8da6283b4e5e65.r2.dev"

const WA = "916363373372"

export type Post = {
  id: string
  user_id?: string
  username?: string
  avatar_url?: string | null
  avatar?: string | null
  full_name?: string | null
  image_url?: string
  r2_url?: string
  url?: string
  caption?: string
  price?: string | number | null
  created_at?: string
  location?: string
  post_type?: string
}

// ---------- HELPERS ----------

function fixR2Url(post: Post | string | null | undefined): string {
  if (!post) return ""
  if (typeof post === "string") return post.trim()
  return String(post.image_url || post.r2_url || post.url || "").trim()
}

function fixAvatarUrl(value: any): string {
  if (!value) return ""

  let raw = ""

  if (typeof value === "string") {
    raw = value
  } else if (typeof value === "object") {
    raw =
      value.avatar_url ||
      value.avatarUrl ||
      value.avatar ||
      value.image_url ||
      value.url ||
      value.publicUrl ||
      value.public_url ||
      value.r2Url ||
      value.r2_url ||
      value.key ||
      ""
  }

  raw = String(raw).trim()
  if (!raw) return ""

  if (/^(https?:\/\/|data:image\/|blob:)/i.test(raw)) {
    return raw
  }

  const baseUrl = R2_PUBLIC.replace(/\/$/, "")
  const cleanPath = raw.replace(/^\/+/, "")

  if (cleanPath.startsWith("r2://")) {
    return `${baseUrl}/${cleanPath.slice(5)}`
  }

  if (cleanPath.startsWith("avatars/") || cleanPath.startsWith("profiles/")) {
    return `${baseUrl}/${cleanPath}`
  }

  return `${baseUrl}/avatars/${cleanPath}`
}

function getMediaType(post: Post): "video" | "image" {
  const url = fixR2Url(post).toLowerCase().split("?")[0]
  return /\.(mp4|webm|mov|m4v|ogg)$/.test(url) ? "video" : "image"
}

function ChitIcon({
  name,
  size = 24,
  active = false,
}: {
  name: "heart" | "comment" | "share" | "bookmark" | "send" | "more" | "close"
  size?: number
  active?: boolean
}) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    fill: "none",
  }

  switch (name) {
    case "heart":
      return (
        <svg
          {...common}
          fill={active ? "#ED4956" : "none"}
          stroke={active ? "#ED4956" : "currentColor"}
        >
          <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1.1L12 21l7.8-7.5 1.1-1.1a5.5 5.5 0 0 0-.1-7.8Z" />
        </svg>
      )

    case "comment":
      return (
        <svg {...common}>
          <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8Z" />
        </svg>
      )

    case "share":
      return (
        <svg {...common}>
          <path d="m22 2-7 20-4-9-9-4Z" />
          <path d="M22 2 11 13" />
        </svg>
      )

    case "send":
      return (
        <svg {...common}>
          <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8.5Z" />
          <path d="M8 12h.01M12 12h.01M16 12h.01" />
        </svg>
      )

    case "bookmark":
      return (
        <svg {...common} fill={active ? "currentColor" : "none"}>
          <path d="M6 3.8A1.8 1.8 0 0 1 7.8 2h8.4A1.8 1.8 0 0 1 18 3.8V22l-6-4-6 4Z" />
        </svg>
      )

    case "more":
      return (
        <svg {...common}>
          <circle cx="5" cy="12" r="1" fill="currentColor" />
          <circle cx="12" cy="12" r="1" fill="currentColor" />
          <circle cx="19" cy="12" r="1" fill="currentColor" />
        </svg>
      )

    case "close":
      return (
        <svg {...common}>
          <path d="m18 6-12 12M6 6l12 12" />
        </svg>
      )

    default:
      return null
  }
}

function CommentAvatar({
  src,
  name,
  size = 32,
}: {
  src?: string
  name?: string
  size?: number
}) {
  const [failed, setFailed] = useState(false)

  return (
    <div
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#EFEFEF] text-xs font-bold text-[#8E8E8E]"
      style={{ width: size, height: size }}
    >
      {(name || "U").charAt(0).toUpperCase()}
      {src && !failed && (
        <img
          src={src}
          alt=""
          onError={() => setFailed(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      )}
    </div>
  )
}

// ---------- POST CARD (LOGIC) ----------
function timeAgo(iso?: string) {
  if (!iso) return ""

  const diff = Math.max(0, Date.now() - new Date(iso).getTime())
  const minutes = Math.floor(diff / 60000)

  if (minutes < 1) return "now"
  if (minutes < 60) return `${minutes}m`

  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`

  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d`

  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  })
}
export default function PostCard({
  post,
  index,
  currentUserId,
  currentUserName,
  onRefresh,
}: {
  post: Post
  index?: number
  currentUserId: string | null
  currentUserName: string
  onRefresh: () => void
}) {
  const router = useRouter()

  const [liked, setLiked] = useState(false)
  const [shareCount, setShareCount] = useState(0)
    const [reposted, setReposted] = useState(false)
  const [repostCount, setRepostCount] = useState(0)
  const [saved, setSaved] = useState(false)
  const [followed, setFollowed] = useState(false)
  const [likes, setLikes] = useState(0)
  const [commentCount, setCommentCount] = useState(0)
  const [comments, setComments] = useState<any[]>([])
  const [commentText, setCommentText] = useState("")
  const [showComments, setShowComments] = useState(false)

  const [commentLikeCounts, setCommentLikeCounts] = useState<Record<string, number>>({})
  const [likedComments, setLikedComments] = useState<Record<string, boolean>>({})

  const [replyingTo, setReplyingTo] = useState<any | null>(null)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [showMore, setShowMore] = useState(false)
    const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({})
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState("")

  const [avatarFailed, setAvatarFailed] = useState(false)

  const mediaUrl = fixR2Url(post)
  const mediaType = getMediaType(post)
  const avatarUrl = fixAvatarUrl(post.avatar_url || post.avatar)

  useEffect(() => {
    setAvatarFailed(false)
  }, [avatarUrl, post.username])

  const isOwner = !!currentUserId && currentUserId === post.user_id

  const videoRef = useRef<HTMLVideoElement | null>(null)

  // Video sirf visible hone par play
  useEffect(() => {
    const video = videoRef.current
    if (!video) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && entry.intersectionRatio >= 0.6) {
          video.play().catch(() => {})
        } else {
          video.pause()
        }
      },
      { threshold: [0, 0.6] }
    )

    observer.observe(video)

    return () => {
      observer.disconnect()
      video.pause()
    }
  }, [mediaUrl])

  // Likes, comments, shares, saved, follow status load
  useEffect(() => {
    let cancelled = false

    async function loadPostActions() {
      const { count, error: countError } = await supabase
        .from("post_likes")
              .select("id", { count: "exact", head: true })
        .eq("post_id", post.id)

      if (!cancelled && !countError) setLikes(count || 0)

      const { count: cmtCount, error: cmtError } = await supabase
        .from("post_comments")
        .select("id", { count: "exact", head: true })
        .eq("post_id", post.id)

      if (!cancelled && !cmtError) setCommentCount(cmtCount || 0)

      const { count: shares, error: sharesError } = await supabase
        .from("post_shares")
        .select("id", { count: "exact", head: true })
        .eq("post_id", post.id)

      if (!cancelled && !sharesError) setShareCount(shares || 0)

      if (!currentUserId) {
        setLiked(false)
        setSaved(false)
        setFollowed(false)
        return
      }

      const [likeResult, saveResult, followResult] = await Promise.all([
        supabase
          .from("post_likes")
          .select("id")
          .eq("post_id", post.id)
          .eq("user_id", currentUserId)
          .maybeSingle(),

        supabase
          .from("saved_posts")
          .select("id")
          .eq("post_id", post.id)
          .eq("user_id", currentUserId)
          .maybeSingle(),

        post.user_id
          ? supabase
              .from("user_follows")
              .select("id")
              .eq("follower_id", currentUserId)
              .eq("following_id", post.user_id)
              .maybeSingle()
          : Promise.resolve({ data: null, error: null }),
      ])

      if (cancelled) return

      if (!likeResult.error) setLiked(!!likeResult.data)
      if (!saveResult.error) setSaved(!!saveResult.data)
      if (!followResult.error) setFollowed(!!followResult.data)
    }

    loadPostActions()

    return () => {
      cancelled = true
    }
  }, [currentUserId, post.id, post.user_id])
     // LOAD REPOSTS
  useEffect(() => {
    let cancelled = false

    async function loadReposts() {
      const { count } = await supabase
        .from("post_reposts")
        .select("id", { count: "exact", head: true })
        .eq("post_id", post.id)

      if (!cancelled) setRepostCount(count || 0)

      if (!currentUserId) {
        setReposted(false)
        return
      }

      const { data } = await supabase
        .from("post_reposts")
        .select("id")
        .eq("post_id", post.id)
        .eq("user_id", currentUserId)
        .maybeSingle()

      if (!cancelled) setReposted(!!data)
    }

    loadReposts()

    return () => {
      cancelled = true
    }
  }, [currentUserId, post.id])

  // REPOST / UNREPOST
  const handleRepost = async () => {
    if (!currentUserId) {
      setMessage("Repost cheyadaniki login avvali")
      return
    }
    if (busy) return

    setBusy(true)
    setMessage("")

    try {
      if (!reposted) {
        const { error } = await supabase
          .from("post_reposts")
          .insert({ post_id: post.id, user_id: currentUserId })

        if (error && error.code !== "23505") throw error

        setReposted(true)
        setRepostCount((value) => value + 1)
      } else {
        const { error } = await supabase
          .from("post_reposts")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", currentUserId)

        if (error) throw error

        setReposted(false)
        setRepostCount((value) => Math.max(0, value - 1))
      }
    } catch (error: any) {
      setMessage(error.message || "Repost failed")
    } finally {
      setBusy(false)
    }
  }
  // LIKE
  const handleLike = async () => {
    if (!currentUserId) {
      setMessage("Like cheyadaniki login avvali")
      return
    }
    if (busy) return

    setBusy(true)
    setMessage("")

    try {
      if (!liked) {
        const { error } = await supabase
          .from("post_likes")
          .insert({ post_id: post.id, user_id: currentUserId })

        if (error && error.code !== "23505") throw error

        if (!error) setLikes(value => value + 1)
                if (!error && post.user_id && post.user_id !== currentUserId) {
          supabase
            .from("notifications")
            .upsert(
              {
                recipient_id: post.user_id,
                actor_id: currentUserId,
                type: "like",
                content_id: post.id,
                message: "liked your post",
                is_read: false,
              },
              {
                onConflict: "recipient_id,actor_id,type,content_id",
                ignoreDuplicates: true,
              }
            )
            .then(({ error: notifError }) => {
              if (notifError) console.warn("Like notification failed:", notifError)
            })
                }
        setLiked(true)
      } else {
        const { error } = await supabase
          .from("post_likes")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", currentUserId)
       
        if (error) throw error
                supabase
          .from("notifications")
          .delete()
          .eq("recipient_id", post.user_id)
          .eq("actor_id", currentUserId)
          .eq("type", "like")
          .eq("content_id", post.id)
          .then(({ error: notifError }) => {
            if (notifError) console.warn("Like notification remove failed:", notifError)
          })
        setLiked(false)
        setLikes(value => Math.max(0, value - 1))
      }
    } catch (error: any) {
      setMessage(error.message || "Like update failed")
    } finally {
      setBusy(false)
    }
  }

  // SAVE
  const handleSave = async () => {
    if (!currentUserId) {
      setMessage("Save cheyadaniki login avvali")
      return
    }
    if (busy) return

    setBusy(true)
    setMessage("")

    try {
      if (!saved) {
        const { error } = await supabase
          .from("saved_posts")
          .insert({ post_id: post.id, user_id: currentUserId })

        if (error && error.code !== "23505") throw error

        setSaved(true)
      } else {
        const { error } = await supabase
          .from("saved_posts")
          .delete()
          .eq("post_id", post.id)
          .eq("user_id", currentUserId)

        if (error) throw error

        setSaved(false)
      }
    } catch (error: any) {
      setMessage(error.message || "Save update failed")
    } finally {
      setBusy(false)
    }
  }

  // FOLLOW
  const handleFollow = async () => {
    if (!currentUserId) {
      setMessage("Follow cheyadaniki login avvali")
      return
    }
    if (!post.user_id || currentUserId === post.user_id) {
      setMessage("Mee own profile ni follow cheyyaleru")
      return
    }
    if (busy) return

    setBusy(true)
    setMessage("")

    try {
      const res = await fetch("/api/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ following: post.user_id }),
      })
      const result = await res.json().catch(() => ({}))

      if (!res.ok || !result?.success) {
        throw new Error(result?.error || "Follow update failed")
      }

      setFollowed(result.action === "followed")
    } catch (error: any) {
      setMessage(error.message || "Follow update failed")
    } finally {
      setBusy(false)
    }
  }

  // COMMENT OR REPLY
    const handleComment = async (override?: string) => {
    const text = (override ?? commentText).trim()

    if (!text) {
      setMessage("Comment type cheyyi bro")
      return
    }
    if (!currentUserId) {
      setMessage("Comment cheyadaniki login avvali")
      return
    }
    if (busy) return

    setBusy(true)
    setMessage("")

    try {
      const {
        data: { user },
                error: authError,
      } = await supabase.auth.getUser()

      if (authError || !user) throw new Error("Malli login avvali")

      const username =
        user.user_metadata?.username ||
        user.user_metadata?.full_name ||
        user.email?.split("@")[0] ||
        "ChitPix User"

      const { data, error } = await supabase
        .from("post_comments")
        .insert({
          post_id: post.id,
          user_id: user.id,
          username,
          content: text,
          parent_id: replyingTo?.id || null,
        })
        .select("id, post_id, user_id, username, content, created_at, parent_id")
        .single()

      if (error) throw error
            // Post owner ki comment notification (self-comment kaadu)
      if (post.user_id && post.user_id !== user.id) {
        supabase
          .from("notifications")
          .upsert(
            {
              recipient_id: post.user_id,
              actor_id: user.id,
              type: "comment",
              content_id: post.id,
              message: "commented on your post",
              is_read: false,
            },
            {
              onConflict: "recipient_id,actor_id,type,content_id",
            }
          )
          .then(({ error: notifError }) => {
            if (notifError) console.warn("Comment notification failed:", notifError)
          })
      }
            // Reply ayithe, mee comment owner ki reply notification (self-reply kaadu)
      if (replyingTo?.user_id && replyingTo.user_id !== user.id) {
        supabase
          .from("notifications")
          .upsert(
            {
              recipient_id: replyingTo.user_id,
              actor_id: user.id,
              type: "reply",
              content_id: post.id,
              message: "replied to your comment",
              is_read: false,
            },
            {
              onConflict: "recipient_id,actor_id,type,content_id",
            }
          )
          .then(({ error: notifError }) => {
            if (notifError) console.warn("Reply notification failed:", notifError)
          })
      }
      // @mentions ni notify cheyyali (case-insensitive, self-mention kaadu)
      const mentionNames = Array.from(
        new Set(
          (text.match(/@([A-Za-z0-9_.]+)/g) || []).map((m: string) =>
            m.slice(1).toLowerCase()
          )
        )
      )

      if (mentionNames.length > 0) {
        const matchedUsers = await Promise.all(
          mentionNames.map(async (name) => {
            const escaped = name.replace(/[\\%_]/g, "\\$&")
            const { data: profile } = await supabase
              .from("profiles")
              .select("id")
              .ilike("username", escaped)
              .maybeSingle()
            return profile?.id || null
          })
        )

        Array.from(
          new Set(
            matchedUsers.filter(
              (id): id is string => Boolean(id) && id !== user.id
            )
          )
        ).forEach((recipientId) => {
          supabase
            .from("notifications")
            .upsert(
              {
                recipient_id: recipientId,
                actor_id: user.id,
                type: "mention",
                content_id: post.id,
                message: "mentioned you in a comment",
                is_read: false,
                created_at: new Date().toISOString(),
              },
              {
                onConflict: "recipient_id,actor_id,type,content_id",
              }
            )
            .then(({ error: notifError }) => {
              if (notifError) console.warn("Mention notification failed:", notifError)
            })
        })
      }
      setComments(previous => [
        ...previous,
        {
          ...data,
          avatar: previous.find((c: any) => c.user_id === user.id)?.avatar || "",
        },
      ])
      setCommentCount(previous => previous + 1)
      setCommentText("")
      setReplyingTo(null)
      setShowEmojiPicker(false)

      setMessage(
        data.parent_id ? "Reply posted successfully" : "Comment posted successfully"
      )
    } catch (error: any) {
      setMessage(error.message || "Comment save avvaledu")
    } finally {
      setBusy(false)
    }
  }

  // COMMENTS + COMMENT LIKES LOAD
  const loadComments = async () => {
    setShowComments(true)
    setMessage("")

    const { data, error } = await supabase
      .from("post_comments")
      .select("id, post_id, user_id, username, content, created_at, parent_id")
      .eq("post_id", post.id)
      .order("created_at", { ascending: true })

    if (error) {
      setMessage(error.message || "Comments load avvaledu")
      return
    }

    const rows = data || []

    const userIds = Array.from(new Set(rows.map((r: any) => r.user_id).filter(Boolean)))
    const avatarMap: Record<string, string> = {}

    if (userIds.length > 0) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, avatar_url")
        .in("id", userIds)

      ;(profs || []).forEach((p: any) => {
        if (p.avatar_url) avatarMap[p.id] = fixAvatarUrl(p.avatar_url)
      })
    }

    setCommentCount(rows.length)
    setComments(rows.map((r: any) => ({ ...r, avatar: avatarMap[r.user_id] || "" })))

    if (rows.length === 0) {
      setCommentLikeCounts({})
      setLikedComments({})
      return
    }

    const commentIds = rows.map((item: any) => item.id)

    const { data: likeRows, error: likesError } = await supabase
      .from("comment_likes")
      .select("comment_id, user_id")
      .in("comment_id", commentIds)

    if (likesError) {
      setMessage(likesError.message || "Comment likes load avvaledu")
      return
    }

    const counts: Record<string, number> = {}
    const mine: Record<string, boolean> = {}

    ;(likeRows || []).forEach((like: any) => {
      counts[like.comment_id] = (counts[like.comment_id] || 0) + 1
      if (currentUserId && like.user_id === currentUserId) {
        mine[like.comment_id] = true
      }
    })

    setCommentLikeCounts(counts)
    setLikedComments(mine)
  }

  // COMMENT LIKE / UNLIKE
  const handleCommentLike = async (comment: any) => {
    if (!currentUserId) {
      setMessage("Comment like cheyadaniki login avvali")
      return
    }
    if (busy) return

    setBusy(true)
    setMessage("")

    try {
      if (likedComments[comment.id]) {
        const { error } = await supabase
          .from("comment_likes")
          .delete()
          .eq("comment_id", comment.id)
          .eq("user_id", currentUserId)

        if (error) throw error

        setLikedComments(previous => ({ ...previous, [comment.id]: false }))
        setCommentLikeCounts(previous => ({
          ...previous,
          [comment.id]: Math.max(0, (previous[comment.id] || 0) - 1),
        }))
      } else {
        const { error } = await supabase
          .from("comment_likes")
          .insert({
            comment_id: comment.id,
            user_id: currentUserId,
            username: currentUserName || "ChitPix User",
          })

        if (error && error.code !== "23505") throw error

        setLikedComments(previous => ({ ...previous, [comment.id]: true }))

        if (!error) {
          setCommentLikeCounts(previous => ({
            ...previous,
            [comment.id]: (previous[comment.id] || 0) + 1,
          }))
        }
      }
    } catch (error: any) {
      setMessage(error.message || "Comment like update failed")
    } finally {
      setBusy(false)
    }
  }

  // SHARE
  const handleShare = async () => {
    const link = `${window.location.origin}/post/${post.id}`

    try {
      if (navigator.share) {
        await navigator.share({
          title: "ChitPix",
          text: post.caption || "Check out this post on ChitPix!",
          url: link,
        })
      } else {
        await navigator.clipboard.writeText(link)
        setMessage("Post link copied!")
      }

      if (currentUserId) {
        const { error } = await supabase
          .from("post_shares")
          .insert({ post_id: post.id, user_id: currentUserId })

        if (error) {
          console.error("Share count save failed:", error)
        } else {
          setShareCount(value => value + 1)
        }
      }
    } catch {
      // share cancel chesthe ignore
    }
  }

  const handleCopyLink = async () => {
    try {
      const link = `${window.location.origin}/post/${post.id}`
      await navigator.clipboard.writeText(link)
      setShowMore(false)
      setMessage("Link copied successfully!")
    } catch {
      setMessage("Link copy failed")
    }
  }
  
  const handleDM = () => {
    const text = `Hi! Check this post on ChitPix: ${post.caption || ""} ${window.location.origin}/post/${post.id}`
    window.open(`https://wa.me/${WA}?text=${encodeURIComponent(text)}`, "_blank")
  }

  // REPORT (other users' posts)
  const handleReport = async () => {
    if (!currentUserId) {
      setMessage("Please login to report this post")
      return
    }

    const reason = window.prompt("Why are you reporting this post?")
    if (!reason?.trim()) return

    setBusy(true)

    const { error } = await supabase.from("post_reports").insert({
      post_id: post.id,
      reporter_id: currentUserId,
      reason: reason.trim(),
    })

    setBusy(false)

    if (error) {
      setMessage(error.message)
    } else {
      setShowMore(false)
      setMessage("Report submitted. Thank you!")
    }
  }

  // DELETE (own post)
  const handleDelete = async () => {
    if (!currentUserId || currentUserId !== post.user_id) {
      setMessage("Mee post matrame delete cheyyagalaru")
      return
    }

    const confirmed = window.confirm("Ee post ni delete cheyyala?")
    if (!confirmed) return

    setShowMore(false)
    setBusy(true)
    setMessage("")

    try {
      const { data, error } = await supabase
        .from("posts")
        .delete()
        .eq("id", post.id)
        .eq("user_id", currentUserId)
        .select("id")

      if (error) throw error

      if (!data || data.length === 0) {
        throw new Error("Post delete avvaledu, permission ledu")
      }

      onRefresh()
    } catch (error: any) {
      setMessage(error.message || "Post delete failed")
    } finally {
      setBusy(false)
    }
  }

    const handleProfile = () => {
    if (!post.username) return
    router.push(`/profile/${encodeURIComponent(post.username)}`)
  }

  return (
    <>
      <article className="border-b border-[#EFEFEF] bg-white">
        {/* HEADER */}
        <div className="flex items-center gap-3 px-3 py-2.5">
                     <button
            type="button"
            onClick={handleProfile}
            className="h-[34px] w-[34px] shrink-0 rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 p-[2px]"
            aria-label="Open profile"
          >
            <span className="flex h-full w-full overflow-hidden rounded-full border-2 border-white bg-[#EFEFEF]">
              {avatarUrl && !avatarFailed ? (
                <img
                  src={avatarUrl}
                  alt={`${post.username || "User"} profile`}
                  className="h-full w-full object-cover"
                  loading="eager"
                  onError={() => setAvatarFailed(true)}
                />
              ) : (
                <span className="flex h-full w-full items-center justify-center text-xs font-bold text-[#8E8E8E]">
                  {(post.username || "U").charAt(0).toUpperCase()}
                </span>
              )}
            </span>
          </button>

          <button type="button" onClick={handleProfile} className="min-w-0 flex-1 text-left">
                        <p className="truncate text-[13px] font-bold text-[#262626]">
              {post.username || "ChitPix User"}
            </p>
            {post.location && (
              <p className="truncate text-[11px] text-[#8E8E8E]">{post.location}</p>
            )}
          </button>

          {!isOwner && (
            <button
              type="button"
              onClick={handleFollow}
              disabled={busy}
              className={`text-[13px] font-semibold disabled:opacity-50 ${
                followed ? "text-[#262626]" : "text-[#0095F6]"
              }`}
            >
              {followed ? "Following" : "Follow"}
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowMore(!showMore)}
            className="p-1 text-[#262626]"
            aria-label="More options"
          >
            <ChitIcon name="more" size={20} />
          </button>
        </div>

                {/* 3-DOT BOTTOM SHEET */}
        {showMore && (
          <div
            className="fixed inset-0 z-[100001] flex items-end justify-center bg-black/50"
            onClick={() => setShowMore(false)}
          >
            <div
              className="w-full max-w-[480px] rounded-t-3xl bg-white px-2 pb-8 pt-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#DBDBDB]" />

              <button
                type="button"
                onClick={handleProfile}
                className="w-full rounded-xl px-4 py-3.5 text-left text-[15px] text-[#262626] hover:bg-[#FAFAFA]"
              >
                View profile
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="w-full rounded-xl px-4 py-3.5 text-left text-[15px] text-[#262626] hover:bg-[#FAFAFA]"
              >
                Copy link
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMore(false)
                  handleShare()
                }}
                className="w-full rounded-xl px-4 py-3.5 text-left text-[15px] text-[#262626] hover:bg-[#FAFAFA]"
              >
                Share to...
              </button>

              <div className="my-2 border-t border-[#EFEFEF]" />

              {isOwner ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={busy}
                  className="w-full rounded-xl px-4 py-3.5 text-left text-[15px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Delete post
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleReport}
                  className="w-full rounded-xl px-4 py-3.5 text-left text-[15px] font-semibold text-red-600 hover:bg-red-50"
                >
                  Report
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowMore(false)}
                className="w-full rounded-xl px-4 py-3.5 text-left text-[15px] text-[#8E8E8E] hover:bg-[#FAFAFA]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* MEDIA */}
        {mediaUrl && (
                    <div className="relative w-full overflow-hidden bg-white">
            {mediaType === "video" ? (
              <video
                ref={videoRef}
                src={mediaUrl}
                controls
                playsInline
                muted
                loop
                preload="metadata"
                                className="aspect-[4/5] w-full object-cover"
              />
            ) : (
              <img
                src={mediaUrl}
                alt={post.caption || "ChitPix post"}
                loading={index !== undefined && index > 2 ? "lazy" : "eager"}
                                className="aspect-[4/5] w-full object-cover"
              />
            )}

            {post.price !== null &&
              post.price !== undefined &&
              String(post.price).trim() !== "" && (
                <div className="absolute bottom-3 left-3 rounded-full bg-black/65 px-3 py-1.5 text-xs font-bold text-white">
                  ₹{post.price}
                </div>
              )}
          </div>
        )}

                        {/* ACTIONS */}
        <div className="flex items-center px-3 pb-1 pt-2.5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleLike}
              disabled={busy}
              className="flex items-center gap-1.5"
              aria-label="Like post"
            >
              <ChitIcon name="heart" size={26} active={liked} />
              {likes > 0 && (
                <span className="text-sm font-semibold text-[#262626]">
                  {likes.toLocaleString("en-IN")}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowComments(true)
                loadComments()
              }}
              className="flex items-center gap-1.5 text-[#262626]"
              aria-label="Comments"
            >
              <ChitIcon name="comment" size={26} />
              {commentCount > 0 && (
                <span className="text-sm font-semibold text-[#262626]">
                  {commentCount.toLocaleString("en-IN")}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleRepost}
              disabled={busy}
              className={`flex items-center gap-1.5 ${
                reposted ? "text-[#0095F6]" : "text-[#262626]"
              }`}
              aria-label="Repost"
            >
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m17 2 4 4-4 4" />
                <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
                <path d="m7 22-4-4 4-4" />
                <path d="M21 13v1a4 4 0 0 1-4 4H3" />
              </svg>
              {repostCount > 0 && (
                <span className="text-sm font-semibold">
                                    {repostCount.toLocaleString("en-IN")}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="flex items-center gap-1.5 text-[#262626]"
              aria-label="Share post"
            >
              <ChitIcon name="share" size={26} />
              {shareCount > 0 && (
                <span className="text-sm font-semibold text-[#262626]">
                  {shareCount.toLocaleString("en-IN")}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={handleSave}
            className="ml-auto text-[#262626]"
            aria-label="Save post"
          >
            <ChitIcon name="bookmark" size={26} active={saved} />
          </button>
        </div>

        {/* DETAILS */}
        <div className="px-3 pb-3 pt-1">
          <p className="text-[13px] font-semibold text-[#262626]">
          </p>

          {post.caption && (
            <p className="mt-1 whitespace-pre-wrap break-words text-[13px] text-[#262626]">
              <button type="button" onClick={handleProfile} className="mr-1.5 font-semibold">
                {post.username || "user"}
              </button>
              {post.caption}
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              setShowComments(true)
              loadComments()
            }}
            className="mt-1 text-[13px] text-[#8E8E8E]"
          >
            {commentCount > 0
              ? `View all ${commentCount.toLocaleString("en-IN")} comments`
              : "Add a comment"}
          </button>

          {message && <p className="mt-2 text-xs font-medium text-[#0095F6]">{message}</p>}
        </div>
      </article>

            {/* COMMENTS SHEET (INSTAGRAM STYLE) */}
      {showComments && (
        <div
          className="fixed inset-0 z-[100000] flex items-end justify-center bg-black/50"
          onClick={() => {
            setShowComments(false)
            setReplyingTo(null)
          }}
        >
          <section
            className="flex h-[85dvh] max-h-[85dvh] w-full max-w-[480px] flex-col overflow-hidden rounded-t-2xl bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* HANDLE */}
            <div className="flex shrink-0 justify-center pt-2">
              <div className="h-1 w-10 rounded-full bg-[#DBDBDB]" />
            </div>

            {/* HEADER */}
            <header className="relative flex shrink-0 items-center justify-center border-b border-[#EFEFEF] py-3">
              <h3 className="text-[15px] font-semibold text-[#262626]">Comments</h3>
              <button
                type="button"
                onClick={() => setShowComments(false)}
                className="absolute right-3 p-1 text-[#262626]"
                aria-label="Close comments"
              >
                <ChitIcon name="close" size={20} />
              </button>
            </header>

            {/* COMMENT LIST */}
            <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
              {comments.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                  <p className="text-base font-semibold text-[#262626]">No comments yet</p>
                  <p className="mt-1 text-sm text-[#8E8E8E]">Start the conversation.</p>
                </div>
              ) : (
                <div className="space-y-5">
                  {comments
                    .filter((c: any) => !c.parent_id)
                    .map((comment: any) => (
                      <div key={comment.id}>
                        {/* MAIN COMMENT */}
                        <div className="flex items-start gap-3">
                          <CommentAvatar src={comment.avatar} name={comment.username} size={36} />

                          <div className="min-w-0 flex-1">
                            <p className="break-words text-[14px] leading-snug text-[#262626]">
                              <span className="mr-1.5 font-semibold">
                                {comment.username || "user"}
                              </span>
                              {comment.content}
                            </p>

                            <div className="mt-1 flex items-center gap-3 text-xs text-[#8E8E8E]">
                              <span>{timeAgo(comment.created_at)}</span>

                              {(commentLikeCounts[comment.id] || 0) > 0 && (
                                <span className="font-semibold">
                                  {commentLikeCounts[comment.id]} {commentLikeCounts[comment.id] === 1 ? "like" : "likes"}
                                </span>
                              )}

                              <button
                                type="button"
                                onClick={() => setReplyingTo(comment)}
                                className="font-semibold"
                              >
                                Reply
                              </button>
                            </div>
                          </div>

                          {/* COMMENT LIKE */}
                          <button
                            type="button"
                            onClick={() => handleCommentLike(comment)}
                            className="flex shrink-0 flex-col items-center pt-1"
                            aria-label="Like comment"
                          >
                            <ChitIcon
                              name="heart"
                              size={16}
                              active={!!likedComments[comment.id]}
                            />
                          </button>
                        </div>

                                                {/* REPLIES */}
                        {(() => {
                          const replies = comments.filter(
                            (reply: any) => reply.parent_id === comment.id
                          )

                          if (replies.length === 0) return null

                          const isOpen = !!expandedReplies[comment.id]

                          return (
                            <div className="ml-12 mt-3 space-y-3">
                              {!isOpen && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedReplies((prev) => ({
                                      ...prev,
                                      [comment.id]: true,
                                    }))
                                  }
                                  className="flex items-center gap-2 text-xs font-semibold text-[#8E8E8E]"
                                >
                                  <span className="h-px w-6 bg-[#DBDBDB]" />
                                  View {replies.length} more{" "}
                                  {replies.length === 1 ? "reply" : "replies"}
                                </button>
                              )}

                              {isOpen &&
                                replies.map((reply: any) => (
                                  <div key={reply.id} className="flex items-start gap-3">
                                    <CommentAvatar src={reply.avatar} name={reply.username} size={24} />

                                    <div className="min-w-0 flex-1">
                                      <p className="break-words text-[14px] leading-snug text-[#262626]">
                                        <span className="mr-1.5 font-semibold">
                                          {reply.username || "user"}
                                        </span>
                                        {reply.content}
                                      </p>
                                      <div className="mt-1 text-xs text-[#8E8E8E]">
                                        {timeAgo(reply.created_at)}
                                      </div>
                                    </div>
                                  </div>
                                ))}

                               {isOpen && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedReplies((prev) => ({
                                      ...prev,
                                      [comment.id]: false,
                                    }))
                                  }
                                  className="flex items-center gap-2 text-xs font-semibold text-[#8E8E8E]"
                                >
                                  <span className="h-px w-6 bg-[#DBDBDB]" />
                                  Hide replies
                                </button>
                              )}
                            </div>
                          )
                        })()}
                        </div>
                      ))}
                    </div>
                  )}
                </div>


            {/* REPLYING TO */}
            {replyingTo && (
              <div className="flex shrink-0 items-center justify-between bg-[#FAFAFA] px-4 py-2">
                <p className="text-xs text-[#262626]">
                  Replying to{" "}
                  <span className="font-semibold">{replyingTo.username || "user"}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setReplyingTo(null)}
                  className="text-xs font-semibold text-[#8E8E8E]"
                >
                  Cancel
                </button>
              </div>
            )}

            {/* QUICK EMOJI BAR */}
            <div className="flex shrink-0 items-center justify-around border-t border-[#EFEFEF] px-2 py-2 text-2xl">
              {["❤️", "🙌", "🔥", "👏", "😢", "😍", "😮", "😂"].map((emoji) => (
                <button
                  type="button"
                  key={emoji}
                 onClick={() => handleComment(emoji)}
                  className="active:scale-90"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* INPUT */}
            <form
              onSubmit={(e) => {
                e.preventDefault()
                handleComment()
              }}
              className="flex shrink-0 items-center gap-3 border-t border-[#EFEFEF] bg-white px-3 py-2.5 pb-[max(10px,env(safe-area-inset-bottom))]"
            >
              <CommentAvatar name={currentUserName} size={32} />

              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder={replyingTo ? "Write a reply..." : "Add a comment..."}
                className="min-w-0 flex-1 rounded-full border border-[#EFEFEF] bg-[#FAFAFA] px-4 py-2 text-sm text-[#262626] outline-none"
              />

              <button
                type="submit"
                disabled={!commentText.trim() || busy}
                className="shrink-0 text-sm font-semibold text-[#0095F6] disabled:opacity-40"
              >
                Post
              </button>
                        </form>
          </section>
        </div>
      )}
    </>
  )
}
