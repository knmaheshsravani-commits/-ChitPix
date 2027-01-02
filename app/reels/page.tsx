"use client"

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { useRouter } from "next/navigation"
import { useSwipeNav } from "../../lib/useSwipeNav"
import {
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  Video,
  Volume2,
  VolumeX,
  MoreHorizontal,
  Play,
  Pause,
  Plus,
  X,
  Smile,
  Copy,
  Download,
  Music2,
  LoaderCircle,
  RefreshCw,
  Flag,
  Search,
  Sparkles,
  BarChart3,
  ListVideo,
  Repeat2,
  WandSparkles,
  CalendarClock,
  History,
  Users,
  Link2,
  Scissors,
  Check,
  ChevronDown,
  Captions,
  Clock3,
  UserRound,
  Settings,
  Eye,
  Share2,
    ArrowLeft,
  ChevronRight,
} from "lucide-react"

import BottomNav from "../components/BottomNav"
import { supabase } from "../../lib/supabase"

type Reel = {
  id: string
  videoUrl?: string
  video_url?: string
  url?: string
  imageUrl?: string
  image_url?: string
  caption?: string
  user?: string
  username?: string
  userAvatar?: string
  avatar_url?: string
  user_id?: string
  likes?: number
  comments?: number
  views?: string | number
  type?: string
  audio_name?: string
  audio_title?: string
  created_at?: string
}

type ReelComment = {
  id: string | number
  post_id?: string
  user_id?: string
  user: string
  username: string
  avatar: string
  text: string
  likes: number
  time: string
  parent_id?: string | null
}

type UserProfile = {
  id?: string
  username?: string
  full_name?: string
  avatar_url?: string
}

const DEFAULT_AVATAR =
  "https://i.pravatar.cc/100?u=chitpix-user"

const BLUE = "#087BFF"
const DARK = "#05070B"
const CAPTION_LANGUAGES = [
  "Afrikaans", "Arabic", "Bengali", "Burmese", "Chinese", "Dutch",
  "English", "French", "German", "Gujarati", "Hindi", "Japanese",
  "Kannada", "Korean", "Malay", "Malayalam", "Marathi", "Polish",
  "Portuguese", "Punjabi", "Russian", "Sinhala", "Spanish", "Swedish",
  "Tagalog", "Tamil", "Telugu", "Thai", "Turkish", "Urdu",
]
export default function ReelsPage() {
  const router = useRouter()
    useSwipeNav(undefined, "/")
  const R2_PUBLIC =
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
  "https://pub-62904f82f9ea4d4ebf8da6283b4e5e65.r2.dev"

function fixAvatarUrl(value: any): string {
  if (!value) return ""

  const raw = String(value).trim()
  if (!raw) return ""

  if (/^(https?:\/\/|data:image\/|blob:)/i.test(raw)) return raw

  const baseUrl = R2_PUBLIC.replace(/\/$/, "")
  const cleanPath = raw.replace(/^\/+/, "")

  if (cleanPath.startsWith("r2://")) {
    return `${baseUrl}/${cleanPath.slice(5)}`
  }

  if (
    cleanPath.startsWith("avatars/") ||
    cleanPath.startsWith("profiles/")
  ) {
    return `${baseUrl}/${cleanPath}`
  }

  return `${baseUrl}/avatars/${cleanPath}`
}
  // =====================================
  // REELS FEED
  // =====================================

  const [posts, setPosts] = useState<Reel[]>([])
  const [currentIndex, setCurrentIndex] = useState(0)
  const [loadingReels, setLoadingReels] = useState(true)
  const [reelsError, setReelsError] = useState("")
  const [likesCount, setLikesCount] =
    useState<Record<string, number>>({})

  // =====================================
  // REEL ACTION STATES
  // =====================================

  const [liked, setLiked] =
    useState<Record<string, boolean>>({})

  const [saved, setSaved] =
    useState<Record<string, boolean>>({})
     const savedIds = Object.keys(saved).filter(
  (id) => saved[id]
)
  const [followed, setFollowed] =
    useState<Record<string, boolean>>({})

  const [muted, setMuted] = useState(true)
  const [isPlaying, setIsPlaying] = useState(true)
  const [progress, setProgress] = useState(0)

  const [captionExpand, setCaptionExpand] =
    useState<Record<string, boolean>>({})

  const [playbackSpeed, setPlaybackSpeed] = useState(1)
  const [loopEnabled, setLoopEnabled] = useState(true)
  const [autoCaptions, setAutoCaptions] = useState(false)

  // =====================================
  // MODAL STATES
  // =====================================

  const [showComments, setShowComments] = useState(false)
  const [showShare, setShowShare] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const [dmUsers, setDmUsers] = useState<UserProfile[]>([])
const [selectedDmUsers, setSelectedDmUsers] = useState<string[]>([])
const [dmSearch, setDmSearch] = useState("")
const [dmLoading, setDmLoading] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [showCreateMenu, setShowCreateMenu] = useState(false)
  const [showAudioPanel, setShowAudioPanel] = useState(false)
  const [showReferencePanel, setShowReferencePanel] = useState(false)
  const [showAnalytics, setShowAnalytics] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showCollections, setShowCollections] = useState(false)
    const [showSaved, setShowSaved] = useState(false)
  const [showSpeedMenu, setShowSpeedMenu] = useState(false)
    const [showPlayback, setShowPlayback] = useState(false)
  const [autoScroll, setAutoScroll] = useState(false)
    const [showCaptionsSheet, setShowCaptionsSheet] = useState(false)
  const [showLanguageList, setShowLanguageList] = useState(false)
  const [captionLanguage, setCaptionLanguage] = useState("Telugu")
    const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const longPressFired = useRef(false)

  const startLongPress = () => {
    longPressFired.current = false
    longPressTimer.current = setTimeout(() => {
      longPressFired.current = true
      setShowPlayback(true)
    }, 450)
  }

  const cancelLongPress = () => {
    if (longPressTimer.current) clearTimeout(longPressTimer.current)
    longPressTimer.current = null
  }

  const handleMediaTap = () => {
    if (longPressFired.current) {
      longPressFired.current = false
      return
    }
    togglePlayback()
  }
  // =====================================
  // COMMENTS
  // =====================================

  const [comments, setComments] = useState<ReelComment[]>([])
  const [commentsLoading, setCommentsLoading] = useState(false)
  const [commentsError, setCommentsError] = useState("")
  const [commentText, setCommentText] = useState("")
  const [replyTo, setReplyTo] = useState<ReelComment | null>(null)
    const [commentCounts, setCommentCounts] =
    useState<Record<string, number>>({})
  const [openReplies, setOpenReplies] =
    useState<Record<string, boolean>>({})
  const [commentLikes, setCommentLikes] =
    useState<Record<string, boolean>>({})

  const [sortBy, setSortBy] =
    useState<"new" | "top">("new")

  const [pinnedId, setPinnedId] =
    useState<string | number | null>(null)

  const [postingComment, setPostingComment] = useState(false)

  // =====================================
  // SIGNED-IN USER
  // =====================================

  const [currentUserId, setCurrentUserId] =
    useState<string | null>(null)

  const [currentUsername, setCurrentUsername] =
    useState("ChitPix User")

  const [currentAvatar, setCurrentAvatar] =
    useState(DEFAULT_AVATAR)

  // =====================================
  // EXTRA REELS FEATURES
  // =====================================

  const [reelHistory, setReelHistory] =
    useState<string[]>([])

  const [collectionIds, setCollectionIds] =
    useState<string[]>([])

  const [notInterested, setNotInterested] =
    useState<string[]>([])

  const [feedMode, setFeedMode] =
    useState<"all" | "following">("all")

  const [reelSearch, setReelSearch] = useState("")
  const [showSearch, setShowSearch] = useState(false)
  const [featureMessage, setFeatureMessage] = useState("")

  // =====================================
  // REFERENCES
  // =====================================

  const containerRef = useRef<HTMLDivElement>(null)

  const videoRefs =
    useRef<Record<number, HTMLVideoElement>>({})

  const likingRef =
    useRef<Record<string, boolean>>({})

  const followingRef =
    useRef<Record<string, boolean>>({})

  const selectedAudioRef =
    useRef<Reel | null>(null)

  // =====================================
  // CURRENT REEL
  // =====================================

  const visiblePosts = useMemo(() => {
    return posts.filter((post) => {
      const id = String(post.id)
      const creatorId = String(post.user_id || "")

      if (notInterested.includes(id)) return false

      if (
        feedMode === "following" &&
        creatorId &&
        !followed[creatorId] &&
        creatorId !== currentUserId
      ) {
        return false
      }

      if (reelSearch.trim()) {
        const search = reelSearch.toLowerCase()

        const caption =
          (post.caption || "").toLowerCase()

        const username =
          (post.username || post.user || "").toLowerCase()

        if (
          !caption.includes(search) &&
          !username.includes(search)
        ) {
          return false
        }
      }

      return true
    })
  }, [
    posts,
    notInterested,
    feedMode,
    followed,
    currentUserId,
    reelSearch,
  ])

  const currentReel = visiblePosts[currentIndex] || null

  // =====================================
  // LOAD SIGNED-IN USER
  // =====================================

    useEffect(() => {
    let active = true

    const loadUser = async () => {
      try {
        const { data, error } = await supabase.auth.getUser()

        if (error || !data.user || !active) return

        const user = data.user

        let username =
          user.user_metadata?.username ||
          user.user_metadata?.full_name ||
          user.email?.split("@")[0] ||
          "ChitPix User"

        let avatar =
          user.user_metadata?.avatar_url ||
          user.user_metadata?.picture ||
          DEFAULT_AVATAR

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("id, username, full_name, avatar_url")
          .eq("id", user.id)
          .maybeSingle()

        if (profileError) {
          console.warn("Profile lookup:", profileError.message)
        }

        if (!active) return

        const savedProfile = profile as UserProfile | null

        if (savedProfile) {
          username =
            savedProfile.username ||
            savedProfile.full_name ||
            username

          avatar =
            fixAvatarUrl(savedProfile.avatar_url) ||
            user.user_metadata?.avatar_url ||
            user.user_metadata?.picture ||
            DEFAULT_AVATAR
        }

        setCurrentUserId(user.id)
        setCurrentUsername(username)
        setCurrentAvatar(avatar)
      } catch (error) {
        console.error("Current user load error:", error)
      }
    }

    void loadUser()

    return () => {
      active = false
    }
  }, [])

  // =====================================
  // LOAD REELS FROM API
  // =====================================

  const loadReels = useCallback(async () => {
    setLoadingReels(true)
    setReelsError("")

    try {
      const savedMute =
        localStorage.getItem("reels_muted")

      if (savedMute !== null) {
        setMuted(savedMute === "true")
      }

      const response = await fetch(
        "/api/reels?limit=50",
        { cache: "no-store" }
      )

      if (!response.ok) {
        throw new Error("Reels API request failed")
      }

      const data = await response.json()

      let reels: Reel[] =
        data.reels || data.posts || []

      // FALLBACK TO POSTS API
      if (reels.length === 0) {
        const fallback = await fetch(
          "/api/posts?limit=50",
          { cache: "no-store" }
        )

        if (fallback.ok) {
          const fallbackData =
            await fallback.json()

          const allPosts: Reel[] =
            fallbackData.posts || []

          reels = allPosts.filter((post) => {
            const media =
              post.videoUrl ||
              post.video_url ||
              post.url ||
              ""

            return (
              post.type === "video" ||
              post.type === "reel" ||
              /\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(media)
            )
          })
        }
      }

      setPosts(reels)
      setCurrentIndex(0)
    } catch (error) {
      console.error("Reels loading error:", error)

      setReelsError(
        "Reels load avvaledu bro. Malli try cheyyi."
      )

      setPosts([])
    } finally {
      setLoadingReels(false)
    }
  }, [])

  useEffect(() => {
    void loadReels()
  }, [loadReels])

  // PART 2 CONTINUES BELOW
  // =====================================
  // LOAD REEL LIKES FROM SUPABASE
  // =====================================

  useEffect(() => {
    if (!posts.length) return

    let active = true

    const loadReelLikes = async () => {
      const postIds = posts.map((post) => String(post.id))

      const {
        data,
        error,
      } = await supabase
        .from("post_likes")
        .select("post_id, user_id")
        .in("post_id", postIds)

      if (error) {
        console.error("Reel likes loading error:", error)
        return
      }

      if (!active) return

      const counts: Record<string, number> = {}
      const myLikes: Record<string, boolean> = {}

      postIds.forEach((id) => {
        counts[id] = 0
      })

      data?.forEach((like) => {
        const id = String(like.post_id)

        counts[id] = (counts[id] || 0) + 1

        if (like.user_id === currentUserId) {
          myLikes[id] = true
        }
      })

      setLikesCount(counts)
      setLiked(myLikes)
    }

    void loadReelLikes()

    return () => {
      active = false
    }
  }, [posts, currentUserId])

  // =====================================
  // PLAY ONLY CURRENT REEL
  // =====================================

  useEffect(() => {
    Object.entries(videoRefs.current).forEach(
      ([index, video]) => {
        const reelIndex = Number(index)

        if (!video) return

        if (reelIndex !== currentIndex) {
          video.pause()
          video.muted = true
          return
        }

        video.muted = muted
        video.loop = loopEnabled
        video.playbackRate = playbackSpeed

                        if (isPlaying) {
          void video.play().catch(() => {
            video.muted = true
            setMuted(true)
            void video.play().catch(() => {})
          })
        } else {
          video.pause()
        }
      }
    )
  }, [
    currentIndex,
    posts,
    muted,
    isPlaying,
    playbackSpeed,
    loopEnabled,
  ])

    // =====================================
  // LOAD COMMENTS
  // =====================================

  const loadComments = useCallback(
    async (postId: string) => {
      setCommentsLoading(true)
      setCommentsError("")
      setComments([])

      try {
        const response = await fetch(
          `/api/comment?postId=${encodeURIComponent(postId)}`,
          { cache: "no-store" }
        )

        if (!response.ok) {
          throw new Error("Comments API request failed")
        }

        const result = await response.json()

        const rows = Array.isArray(result.comments)
          ? result.comments
          : []

        const userIds = Array.from(
          new Set(rows.map((r: any) => r.user_id).filter(Boolean))
        )

        const profileMap: Record<string, UserProfile> = {}
        if (userIds.length) {
          const { data: profs } = await supabase
            .from("profiles")
            .select("id, username, full_name, avatar_url")
            .in("id", userIds as string[])
          profs?.forEach((p: any) => (profileMap[p.id] = p))
        }

        const ids = rows.map((r: any) => String(r.id))
        const likeCount: Record<string, number> = {}
        const mine: Record<string, boolean> = {}
        if (ids.length) {
          const { data: cl } = await supabase
            .from("comment_likes")
            .select("comment_id, user_id")
            .in("comment_id", ids)
          cl?.forEach((l: any) => {
            likeCount[l.comment_id] = (likeCount[l.comment_id] || 0) + 1
            if (l.user_id === currentUserId) mine[l.comment_id] = true
          })
        }
        setCommentLikes(mine)

        const mapped: ReelComment[] = rows.map((item: any) => {
          const p = profileMap[item.user_id]
          const name =
            p?.username || p?.full_name || item.username || "ChitPix User"
          return {
            id: item.id,
            post_id: item.post_id,
            user_id: item.user_id,
            user: name,
            username: name,
            avatar: fixAvatarUrl(p?.avatar_url || item.user_photo), 
            text: item.content || item.text || "",
            likes: likeCount[String(item.id)] || 0,
            time: item.created_at
              ? new Date(item.created_at).toLocaleString()
              : "Just now",
            parent_id: item.parent_id || null,
          }
        })

        setComments(mapped)
        setCommentCounts((prev) => ({ ...prev, [postId]: mapped.length }))
      } catch (error) {
        console.error("Comments load error:", error)

        setCommentsError(
          "Comments load avvaledu. Malli try cheyyi bro."
        )
      } finally {
        setCommentsLoading(false)
      }
    },
    [currentUserId]
  )

  // =====================================
  // OPEN COMMENTS
  // =====================================

  const openComments = async () => {
    const post = currentReel

    if (!post?.id) {
      alert("Reel ID dorakaledu bro.")
      return
    }

    setCommentText("")
    setReplyTo(null)
    setShowEmojiPicker(false)
    setShowComments(true)

    await loadComments(String(post.id))
  }

  // =====================================
  // POST COMMENT / REPLY
  // =====================================

  const postComment = async () => {
    const text = commentText.trim()
    const post = currentReel

    if (!text || !post?.id || postingComment) return

    if (!currentUserId) {
      alert("Bro, comment cheyyadaniki mundu login avvu.")
      return
    }

    setPostingComment(true)

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession()

      if (!session?.access_token) {
        alert("Login session expired bro. Malli login avvu.")
        return
      }

      const response = await fetch("/api/comment", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          postId: String(post.id),
          text,
          userId: currentUserId,
          username: currentUsername,
          userPhoto: currentAvatar,
          parentId: replyTo
            ? String(replyTo.id)
            : null,
        }),
      })

      const result = await response.json().catch(() => ({}))

      if (!response.ok) {
        console.error("Comment API error:", result)
        alert(result.error || "Comment save avvaledu bro.")
        return
      }

      setCommentText("")
      setReplyTo(null)
      if (replyTo) setOpenReplies((p) => ({ ...p, [String(replyTo.id)]: true }))
      await loadComments(String(post.id))
    } catch (error) {
      console.error("Post comment error:", error)
      alert("Network problem bro. Malli try cheyyi.")
    } finally {
      setPostingComment(false)
    }
  }

  // =====================================
  // REFRESH COMMENTS WHEN REEL CHANGES
  // =====================================

  useEffect(() => {
    if (!showComments || !currentReel?.id) return

    void loadComments(String(currentReel.id))
  }, [
    currentIndex,
    showComments,
    currentReel?.id,
    loadComments,
  ])

  // =====================================
  // COMMENT LIKE
  // LOCAL UI ONLY - BACKEND PERSISTENCE
  // WILL BE ADDED SEPARATELY
  // =====================================

    const toggleCommentLike = async (id: string | number) => {
    if (!currentUserId) {
      alert("Like cheyyadaniki login avvu bro.")
      return
    }
    const key = String(id)
    const wasLiked = Boolean(commentLikes[key])

    setCommentLikes((p) => ({ ...p, [key]: !wasLiked }))
    setComments((p) =>
      p.map((c) =>
        String(c.id) === key
          ? { ...c, likes: Math.max(0, c.likes + (wasLiked ? -1 : 1)) }
          : c
      )
    )

    const { error } = wasLiked
      ? await supabase.from("comment_likes").delete()
          .eq("comment_id", key).eq("user_id", currentUserId)
      : await supabase.from("comment_likes")
          .insert({ comment_id: key, user_id: currentUserId })

    if (error) console.error("Comment like error:", error)
    }

  // =====================================
  // LIKE / UNLIKE REEL
  // SUPABASE PERSISTENCE
  // =====================================

  const toggleLike = async (postId: string) => {
    if (likingRef.current[postId]) return

    likingRef.current[postId] = true

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()

      if (authError || !user) {
        alert("Please login to like this Reel.")
        return
      }

      const {
        data: existingLike,
        error: checkError,
      } = await supabase
        .from("post_likes")
        .select("id")
        .eq("post_id", postId)
        .eq("user_id", user.id)
        .maybeSingle()

            if (checkError) throw checkError

      const reelOwner = posts.find(
        (p) => String(p.id) === String(postId)
      )?.user_id

      if (existingLike) {
        const { error } = await supabase
          .from("post_likes")
          .delete()
          .eq("id", existingLike.id)

        if (error) throw error

        if (reelOwner && reelOwner !== user.id) {
          supabase
            .from("notifications")
            .delete()
            .eq("recipient_id", reelOwner)
            .eq("actor_id", user.id)
            .eq("type", "like")
            .eq("content_id", postId)
            .then(({ error: notifError }) => {
              if (notifError)
                console.warn("Reel unlike notification failed:", notifError)
            })
        }

        setLiked((previous) => ({
          ...previous,
          [postId]: false,
        }))
      } else {
        const { error } = await supabase
          .from("post_likes")
          .insert({
            post_id: postId,
            user_id: user.id,
          })

        if (error) throw error

        let ownerId = reelOwner || null
        if (!ownerId) {
          const { data: postRow } = await supabase
            .from("posts")
            .select("user_id")
            .eq("id", postId)
            .maybeSingle()
          ownerId = postRow?.user_id || null
        }

        if (ownerId && ownerId !== user.id) {
          supabase
            .from("notifications")
            .upsert(
              {
                recipient_id: ownerId,
                actor_id: user.id,
                type: "like",
                content_id: postId,
                message: "liked your post",
                is_read: false,
                created_at: new Date().toISOString(),
              },
              {
                onConflict: "recipient_id,actor_id,type,content_id",
              }
            )
            .then(({ error: notifError }) => {
              if (notifError)
                console.warn("Reel like notification failed:", notifError)
            })
        }

        setLiked((previous) => ({
          ...previous,
          [postId]: true,
        }))
      }
      const {
        count,
        error: countError,
      } = await supabase
        .from("post_likes")
        .select("id", {
          count: "exact",
          head: true,
        })
        .eq("post_id", postId)

      if (countError) throw countError

      setLikesCount((previous) => ({
        ...previous,
        [postId]: count ?? 0,
      }))
    } catch (error) {
      console.error("Reel like error:", error)
      alert("Like save avvaledu bro. Malli try cheyyi.")
    } finally {
      delete likingRef.current[postId]
    }
  }

  // =====================================
  // SAVE REEL - LOCAL STATE
  // =====================================

  const toggleSave = (postId: string) => {
    setSaved((previous) => ({
      ...previous,
      [postId]: !previous[postId],
    }))
  }

  // PART 3 CONTINUES BELOW
      
  // =====================================
  // LOAD FOLLOWING USERS
  // =====================================

  useEffect(() => {
    if (!currentUserId) return

    let active = true

    const loadFollowing = async () => {
      const {
        data,
        error,
      } = await supabase
        .from("user_follows")
        .select("following_id")
        .eq("follower_id", currentUserId)

      if (error) {
        console.error("Following load error:", error)
        return
      }

      if (!active) return

      const followingMap: Record<string, boolean> = {}

      data?.forEach((item) => {
        followingMap[String(item.following_id)] = true
      })

      setFollowed(followingMap)
    }

    void loadFollowing()

    return () => {
      active = false
    }
  }, [currentUserId])

  // =====================================
  // FOLLOW / UNFOLLOW
  // =====================================

  const toggleFollow = async (userId: string) => {
    if (!currentUserId || !userId) return
    if (userId === currentUserId) return

    if (followingRef.current[userId]) return

    followingRef.current[userId] = true

        try {
      const res = await fetch("/api/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ following: userId }),
      })
      const result = await res.json().catch(() => ({}))

      if (!res.ok || !result?.success) {
        throw new Error(result?.error || "Follow action failed")
      }

      const isNowFollowing = result.action === "followed"
      setFollowed((previous) => ({
        ...previous,
        [userId]: isNowFollowing,
      }))
      setFeatureMessage(
        isNowFollowing ? "Following successfully." : "Unfollowed successfully."
      )
    } catch (error) {
      console.error("Follow error:", error)
      alert("Follow action failed bro. Malli try cheyyi.")
    } finally {
      delete followingRef.current[userId]
    }
  }

  // =====================================
  // MUTE / UNMUTE
  // =====================================

  const toggleMute = () => {
    setMuted((previous) => {
      const next = !previous

      try {
        localStorage.setItem(
          "reels_muted",
          String(next)
        )
      } catch (error) {
        console.error("Mute preference error:", error)
      }

      return next
    })
  }

  // =====================================
  // PLAY / PAUSE
  // =====================================

  const togglePlayback = () => {
    const video = videoRefs.current[currentIndex]

    if (!video) {
      setIsPlaying((previous) => !previous)
      return
    }

    if (video.paused) {
      void video.play().catch((error) => {
        console.error("Video play error:", error)
      })
    } else {
      video.pause()
    }
  }

  // =====================================
  // CHANGE PLAYBACK SPEED
  // =====================================

  const speedOptions = [0.5, 1, 1.5, 2]

  const changePlaybackSpeed = (speed: number) => {
    setPlaybackSpeed(speed)

    const video = videoRefs.current[currentIndex]

    if (video) {
      video.playbackRate = speed
    }

    setShowSpeedMenu(false)
  }
    const goNextReel = () => {
    const container = containerRef.current
    if (!container) return
    container.scrollTo({
      top: (currentIndex + 1) * container.clientHeight,
      behavior: "smooth",
    })
  }

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      document.exitFullscreen?.()
    } else {
      document.documentElement.requestFullscreen?.()
    }
  }
  // =====================================
// LOAD DM FRIENDS
// =====================================

const loadDmUsers = async () => {
  if (!currentUserId) {
    setFeatureMessage("Please login first.")
    return
  }

  try {
    setDmLoading(true)

    const [followingResult, followersResult] =
      await Promise.all([
        supabase
          .from("user_follows")
          .select("following_id")
          .eq("follower_id", currentUserId),

        supabase
          .from("user_follows")
          .select("follower_id")
          .eq("following_id", currentUserId),
      ])

    if (followingResult.error) throw followingResult.error
    if (followersResult.error) throw followersResult.error

    const userIds = Array.from(
      new Set([
        ...(followingResult.data || []).map(
          (item) => item.following_id
        ),
        ...(followersResult.data || []).map(
          (item) => item.follower_id
        ),
      ])
    ).filter((id) => id !== currentUserId)

    if (userIds.length === 0) {
      setDmUsers([])
      setFeatureMessage("No followers or following found.")
      return
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, username, full_name, avatar_url")
      .in("id", userIds)

    if (error) throw error

    setDmUsers((data || []) as UserProfile[])
    setSelectedDmUsers([])
  } catch (error) {
    console.error("DM users load error:", error)
    setFeatureMessage("Friends load avvaledu. Try again.")
  } finally {
    setDmLoading(false)
  }
}
  // =====================================
// SEND REEL TO DM FRIENDS
// =====================================

const sendReelToDM = async () => {
  const post = currentReel

  if (!currentUserId || !post) {
    setFeatureMessage("Please login first.")
    return
  }

  if (selectedDmUsers.length === 0) {
    setFeatureMessage("Select at least one friend.")
    return
  }

  try {
    setDmLoading(true)

    const reelUrl =
      `${window.location.origin}/reels/${encodeURIComponent(post.id)}`

    const thumbnailUrl =
      post.imageUrl || post.image_url || ""

    let sentCount = 0

    for (const userId of selectedDmUsers) {
      const { data, error } = await supabase.rpc(
        "create_direct_conversation",
        { p_other_user: userId }
      )

      if (error) throw error

      const result = Array.isArray(data) ? data[0] : data

      const conversationId =
        typeof result === "string"
          ? result
          : result?.create_direct_conversation ||
            result?.conversation_id ||
            result?.id

      if (!conversationId) {
        throw new Error("Conversation ID not found.")
      }

      const { error: messageError } = await supabase
        .from("messages")
        .insert({
          conversation_id: conversationId,
          sender_id: currentUserId,
          content: "🎬 Shared a Reel",
          message_type: "text",
          metadata: {
            kind: "reel",
            reel_id: post.id,
            reel_url: reelUrl,
            thumbnail_url: thumbnailUrl,
            creator_username: currentUsername,
            caption: post.caption || "",
          },
        })

      if (messageError) throw messageError

      sentCount++
    }

    setSelectedDmUsers([])
    setShowShare(false)
    setFeatureMessage(
      `Reel shared with ${sentCount} friend(s)! ❤️`
    )
  } catch (error) {
    console.error("Reel DM share error:", error)
    setFeatureMessage("Reel share failed. Please check DM.")
  } finally {
    setDmLoading(false)
  }
}
  // =====================================
  // SHARE CURRENT REEL
  // =====================================
  
  const doShare = async (method: string) => {
    const post = currentReel

    if (!post) return

    const mediaUrl =
      post.videoUrl ||
      post.video_url ||
      post.url ||
      post.imageUrl ||
      post.image_url ||
      ""

    const shareUrl =
      `${window.location.origin}/reels/${encodeURIComponent(post.id)}`

    const shareText =
      `${post.caption || "Watch this on ChitPix!"} ${shareUrl}`

    try {
      if (method === "copy") {
        await navigator.clipboard.writeText(shareUrl)
        setFeatureMessage("Reel link copied bro!")
      } else if (method === "whatsapp") {
        window.open(
          `https://wa.me/?text=${encodeURIComponent(shareText)}`,
          "_blank",
          "noopener,noreferrer"
        )
      } else if (method === "telegram") {
        window.open(
          `https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(post.caption || "ChitPix Reel")}`,
          "_blank",
          "noopener,noreferrer"
        )
      } else if (method === "facebook") {
        window.open(
          `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
          "_blank",
          "noopener,noreferrer"
        )
      } else if (
        method === "instagram" ||
        method === "chitpix" ||
        method === "native"
      ) {
        if (navigator.share) {
          await navigator.share({
            title: "ChitPix Reel",
            text: post.caption || "Watch this Reel",
            url: shareUrl,
          })
        } else {
          await navigator.clipboard.writeText(shareText)
          setFeatureMessage("Share link copied bro!")
        }
      } else if (method === "download") {
        if (mediaUrl) {
          window.open(
            mediaUrl,
            "_blank",
            "noopener,noreferrer"
          )
        } else {
          alert("Media URL dorakaledu bro.")
        }
      } else if (method === "qr") {
        await navigator.clipboard.writeText(shareUrl)
        setFeatureMessage("Link copied. QR feature can be added next.")
      }
    } catch (error) {
      console.error("Share error:", error)
    } finally {
      setShowShare(false)
    }
  }

  // =====================================
  // FORMAT COUNTS
  // =====================================

  const formatCount = (count: number) => {
    if (count >= 1000000) {
      return `${(count / 1000000).toFixed(1)}M`
    }

    if (count >= 1000) {
      return `${(count / 1000).toFixed(1)}K`
    }

    return String(count)
  }

  // =====================================
  // WATCH HISTORY
  // =====================================

  const addToWatchHistory = (postId: string) => {
    setReelHistory((previous) => {
      const updated = [
        postId,
        ...previous.filter((id) => id !== postId),
      ].slice(0, 100)

      try {
        localStorage.setItem(
          "chitpix_reel_history",
          JSON.stringify(updated)
        )
      } catch (error) {
        console.error("History save error:", error)
      }

      return updated
    })
  }

  // =====================================
  // RESTORE SAVED PREFERENCES
  // =====================================

  useEffect(() => {
    try {
      const history =
        localStorage.getItem("chitpix_reel_history")

      const collections =
        localStorage.getItem("chitpix_reel_collections")

      const interests =
        localStorage.getItem("chitpix_reel_not_interested")

      if (history) {
        const parsed = JSON.parse(history)
        if (Array.isArray(parsed)) setReelHistory(parsed)
      }

      if (collections) {
        const parsed = JSON.parse(collections)
        if (Array.isArray(parsed)) setCollectionIds(parsed)
      }

      if (interests) {
        const parsed = JSON.parse(interests)
        if (Array.isArray(parsed)) setNotInterested(parsed)
      }
    } catch (error) {
      console.error("Reel preferences load error:", error)
    }
  }, [])

  // =====================================
  // SAVE REEL TO COLLECTION
  // =====================================

  const toggleCollection = (postId: string) => {
    setCollectionIds((previous) => {
      const updated = previous.includes(postId)
        ? previous.filter((id) => id !== postId)
        : [postId, ...previous]

      try {
        localStorage.setItem(
          "chitpix_reel_collections",
          JSON.stringify(updated)
        )
      } catch (error) {
        console.error("Collection save error:", error)
      }

      return updated
    })
  }

  // =====================================
  // NOT INTERESTED
  // =====================================

  const markNotInterested = (postId: string) => {
    setNotInterested((previous) => {
      const updated = previous.includes(postId)
        ? previous
        : [...previous, postId]

      try {
        localStorage.setItem(
          "chitpix_reel_not_interested",
          JSON.stringify(updated)
        )
      } catch (error) {
        console.error("Preference save error:", error)
      }

      return updated
    })

    setShowMore(false)
    setFeatureMessage("We'll show you fewer similar Reels.")
  }

  // PART 4 CONTINUES BELOW
          
  // =====================================
  // AUDIO PAGE
  // =====================================

  const currentAudioName =
    currentReel?.audio_name ||
    "Original audio · ChitPix"

  const audioReels = useMemo(() => {
    return posts.filter(
      (post) =>
        (post.audio_name || "Original audio · ChitPix") ===
        currentAudioName
    )
  }, [posts, currentAudioName])

  const openAudioPage = () => {
    setShowAudioPanel(true)
    setIsPlaying(false)
  }

  // =====================================
  // USE SELECTED AUDIO
  // =====================================

  const useThisAudio = (selectedPost?: Reel) => {
    const post = selectedPost || currentReel

    if (!post) {
      setFeatureMessage("Audio Reel dorakaledu bro.")
      return
    }

    const audioName =
      post.audio_name || "Original audio · ChitPix"

    try {
      sessionStorage.setItem(
        "chitpix_selected_audio",
        JSON.stringify({
          name: audioName,
          reelId: post.id,
          creator:
            post.username ||
            post.user ||
            "ChitPix User",
        })
      )

      setShowAudioPanel(false)

      router.push("/upload?type=reel&useAudio=1")
    } catch (error) {
      console.error("Audio selection error:", error)
      setFeatureMessage("Audio selection failed.")
    }
  }

  // =====================================
  // USE CURRENT REEL AS REFERENCE
  // =====================================

  const useAsReference = () => {
    const post = currentReel

    if (!post) return

    try {
      sessionStorage.setItem(
        "chitpix_reel_reference",
        JSON.stringify({
          reelId: post.id,
          caption: post.caption || "",
          username:
            post.username || post.user || "",
          mediaUrl:
            post.videoUrl ||
            post.video_url ||
            post.url ||
            "",
        })
      )

      setShowReferencePanel(false)

      router.push("/upload?type=reel&reference=1")
    } catch (error) {
      console.error("Reference save error:", error)
      setFeatureMessage("Reference save avvaledu bro.")
    }
  }

  // =====================================
  // CREATE A REMIX
  // =====================================

  const startRemix = () => {
    const post = currentReel

    if (!post) return

    try {
      sessionStorage.setItem(
        "chitpix_remix_source",
        JSON.stringify({
          reelId: post.id,
          username:
            post.username || post.user || "",
          caption: post.caption || "",
        })
      )

      setShowCreateMenu(false)

      router.push("/upload?type=reel&remix=1")
    } catch (error) {
      console.error("Remix request error:", error)
      setFeatureMessage("Remix start avvaledu bro.")
    }
  }

  // =====================================
  // OPEN CREATOR PROFILE
  // =====================================

  const openCreatorProfile = (post: Reel) => {
    const username = post.username || post.user

    if (username) {
      router.push(
        `/profile/${encodeURIComponent(username)}`
      )
    } else {
      setFeatureMessage("Creator username dorakaledu.")
    }
  }

  // =====================================
  // OPEN REEL DETAIL
  // =====================================

  const openReelDetail = (post: Reel) => {
    router.push(
      `/reels/${encodeURIComponent(post.id)}`
    )
  }

  // =====================================
  // REPORT REEL
  // =====================================

  const reportCurrentReel = async () => {
    const post = currentReel

    if (!post?.id || !currentUserId) {
      alert("Report cheyyadaniki login avvu bro.")
      return
    }

    const reason = window.prompt(
      "Report reason enter cheyyi:"
    )

    if (!reason?.trim()) return

    try {
      const { error } = await supabase
        .from("post_reports")
        .insert({
          post_id: post.id,
          reporter_id: currentUserId,
          reason: reason.trim(),
        })

      if (error) throw error

      setShowMore(false)
      setFeatureMessage("Report submitted. Thank you.")
    } catch (error) {
      console.error("Report error:", error)
      alert("Report submit avvaledu bro.")
    }
  }

  // =====================================
  // REEL ANALYTICS
  // =====================================

  const currentReelLikes = currentReel
    ? likesCount[String(currentReel.id)] ??
      Number(currentReel.likes || 0)
    : 0

  const currentReelComments =
    Number(currentReel?.comments || 0)

  const currentReelViews =
    currentReel?.views ?? "Not available"

  // =====================================
  // HANDLE VISIBLE REEL SCROLL
  // =====================================

  const handleVisibleFeedScroll = () => {
    const container = containerRef.current

    if (!container || visiblePosts.length === 0) return

    const height = container.clientHeight

    if (!height) return

    const nextIndex = Math.max(
      0,
      Math.min(
        Math.round(container.scrollTop / height),
        visiblePosts.length - 1
      )
    )

    if (nextIndex !== currentIndex) {
      setCurrentIndex(nextIndex)
      setProgress(0)
      setIsPlaying(true)
      setPlaybackSpeed(1)

      const nextPost = visiblePosts[nextIndex]

      if (nextPost?.id) {
        addToWatchHistory(String(nextPost.id))
      }
    }
  }

  // =====================================
  // RESET FEED AFTER FILTER CHANGE
  // =====================================

  useEffect(() => {
    setCurrentIndex(0)
    setProgress(0)

    if (containerRef.current) {
      containerRef.current.scrollTop = 0
    }
  }, [feedMode, reelSearch, notInterested])

  // =====================================
  // KEEP CURRENT INDEX IN RANGE
  // =====================================

  useEffect(() => {
    if (visiblePosts.length === 0) {
      setCurrentIndex(0)
      return
    }

    if (currentIndex >= visiblePosts.length) {
      setCurrentIndex(visiblePosts.length - 1)
    }
  }, [visiblePosts.length, currentIndex])

  // =====================================
  // OPEN CREATE OPTIONS
  // =====================================

  const openCreateOptions = () => {
    setShowCreateMenu(true)
    setIsPlaying(false)
  }

  // PART 5 CONTINUES BELOW
    
  // =====================================
  // PART 5A - MAIN REELS SCREEN
  // =====================================

      return (
    <main
                        className="reels-light relative h-[100dvh] w-full overflow-hidden bg-white text-[#262626]"
    >

      {/* REELS FEED */}

      <div
        ref={containerRef}
        onScroll={handleVisibleFeedScroll}
        className="h-[calc(100dvh-68px)] snap-y snap-mandatory overflow-y-auto overscroll-y-contain scrollbar-hide"
      >

        {/* LOADING */}

        {loadingReels ? (
          <div className="flex h-full flex-col items-center justify-center">

            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-blue-500/40 bg-blue-500/10 shadow-[0_0_35px_rgba(0,120,255,0.25)]">
              <LoaderCircle
                className="animate-spin text-blue-400"
                size={32}
              />
            </div>

            <p className="mt-4 text-sm font-semibold text-white">
              Loading ChitPix Reels
            </p>

            <p className="mt-1 text-xs text-blue-300/70">
              Share Your World
            </p>

          </div>

        ) : reelsError ? (

          <div className="flex h-full flex-col items-center justify-center px-6 text-center">

            <div className="rounded-full border border-red-500/30 bg-red-500/10 p-5">
              <RefreshCw size={30} className="text-red-400" />
            </div>

            <p className="mt-5 text-base font-bold">
              Reels load avvaledu bro
            </p>

                        <p className="mt-2 text-sm text-[#262626]">
              {reelsError}
            </p>

            <button
              onClick={loadReels}
              className="mt-5 rounded-full bg-blue-600 px-6 py-3 text-sm font-bold shadow-[0_0_20px_rgba(0,120,255,0.35)]"
            >
              <RefreshCw size={16} className="mr-2 inline" />
              Try Again
            </button>

          </div>

        ) : visiblePosts.length === 0 ? (


          <div className="flex h-full flex-col items-center justify-center px-6 text-center">

            <div className="rounded-3xl border border-blue-500/30 bg-blue-500/10 p-6">
              <Play size={40} className="text-blue-400" />
            </div>

            <p className="mt-5 text-lg font-bold">
              No Reels found
            </p>

            <p className="mt-2 text-sm text-white/50">
              Search or Following filter change chesi try cheyyi.
            </p>

            <button
              onClick={() => {
                setFeedMode("all")
                setReelSearch("")
                setShowSearch(false)
                setNotInterested([])
              }}
              className="mt-5 rounded-full bg-blue-600 px-6 py-3 text-sm font-bold"
            >
              Show All Reels
            </button>

          </div>

        ) : (


          visiblePosts.map((post, idx) => {

            const postId = String(post.id)

            const media =
              post.videoUrl ||
              post.video_url ||
              post.url ||
              post.imageUrl ||
              post.image_url ||
              ""

            const isVideo =
              /\.(mp4|webm|mov|m4v|m3u8)(\?.*)?$/i.test(media) ||
              post.type === "video" ||
              post.type === "reel" ||
              post.type === "reels"

            const username =
              post.username ||
              post.user ||
              "chitpix_user"

            const avatar =
              post.userAvatar ||
              post.avatar_url ||
              DEFAULT_AVATAR

            const isCurrent = idx === currentIndex

            const isLiked = !!liked[postId]

            const isFollowed =
              !!followed[String(post.user_id || "")]

            const reelLikes =
              likesCount[postId] ??
              Number(post.likes || 0)

            const isSaved = !!saved[postId]

            return (
              <section
                key={postId}
                data-reel-slide
                                className="relative h-full w-full snap-start snap-always overflow-hidden bg-white"
              >

                {/* REEL VIDEO / IMAGE */}

                {media ? (

                  isVideo ? (

                    <video
                      ref={(el) => {
                        if (el) {
                          videoRefs.current[idx] = el
                        } else {
                          delete videoRefs.current[idx]
                        }
                      }}
                      src={media}
                       onLoadedMetadata={(event) => {
                        if (event.currentTarget.videoWidth === 0) {
                          markNotInterested(String(postId))
                        }
                      }}
                      className="absolute inset-0 h-full w-full object-contain"
                      playsInline
                      loop={loopEnabled}
                     onPointerDown={startLongPress}
                      onPointerUp={cancelLongPress}
                      onPointerLeave={cancelLongPress}
                      onPointerCancel={cancelLongPress}
                       onEnded={() => {
                        if (autoScroll) goNextReel()
                      }}
                      muted={muted}
                      preload="metadata"
                      onClick={handleMediaTap}
                      onPlay={() => {
                        if (isCurrent) setIsPlaying(true)
                      }}
                      onPause={() => {
                        if (isCurrent) setIsPlaying(false)
                      }}
                      onTimeUpdate={(event) => {
                        const video = event.currentTarget

                        if (isCurrent && video.duration) {
                          setProgress(
                            (video.currentTime / video.duration) * 100
                          )
                        }
                      }}
                      onError={(event) => {
  const video = event.currentTarget
  const errorCode = video.error?.code || 0
    if (errorCode === 3 || errorCode === 4) {
          markNotInterested(String(postId))
    return
    }
    
  const errorReasons: Record<number, string> = {
    1: "Video loading cancelled",
    2: "Network error",
    3: "Video decoding failed",
    4: "Video format or URL not supported",
  }

  console.error("CHITPIX VIDEO ERROR:", {
    src: video.currentSrc || video.src,
    code: errorCode,
    reason: errorReasons[errorCode] || "Unknown video error",
    networkState: video.networkState,
    readyState: video.readyState,
  })

  if (isCurrent) {
    setFeatureMessage(
      errorReasons[errorCode] || "Video load failed."
    )
    }
}}
/>
                  ) : (

                    <img
                      src={media}
                      alt="ChitPix Reel"
                      onPointerDown={startLongPress}
                      onPointerUp={cancelLongPress}
                      onPointerLeave={cancelLongPress}
                      onPointerCancel={cancelLongPress}
                      className="absolute inset-0 h-full w-full object-contain"
                       onClick={handleMediaTap}
                    />

                  )

                ) : (

                  <div className="absolute inset-0 flex items-center justify-center">
                    <p className="text-sm text-white/50">
                      Media not available
                    </p>
                  </div>

                )}

                {/* DARK GRADIENT */}

                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/85" />

                {/* BLUE SIDE GLOW */}

                <div className="pointer-events-none absolute right-0 top-1/4 h-64 w-16 bg-blue-600/10 blur-3xl" />

                
{/* INSTAGRAM STYLE TOP HEADER */}
{idx === 0 && (
  <div className="absolute left-0 right-0 top-0 z-30 px-4 pt-0">
    <div className="grid grid-cols-3 items-center">

      {/* CREATE */}
      <button
        onClick={openCreateOptions}
        className="flex items-center justify-start text-white"
        aria-label="Create Reel"
      >
        <Plus size={30} strokeWidth={2.2} />
      </button>

      {/* REELS TITLE */}
      <button
        onClick={() =>
          setFeedMode((previous) =>
            previous === "all" ? "following" : "all"
          )
        }
        className="flex items-center justify-center gap-1 text-xl font-bold text-white"
      >
        Reels
        <ChevronDown size={19} />
      </button>

      {/* SEARCH AND HISTORY */}
      <div className="flex items-center justify-end gap-4">
        <button
          onClick={() => setShowSearch(true)}
          className="text-white"
          aria-label="Search Reels"
        >
          <Search size={23} />
        </button>

        <button
          onClick={() => setShowHistory(true)}
          className="text-white"
          aria-label="Watch history"
        >
          <History size={22} />
        </button>
      </div>

    </div>
  </div>
)}
                
                {/* PART 5B CONTINUES BELOW */}
                        {/* PLAY / PAUSE INDICATOR */}
                {!isCurrent && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="rounded-full bg-black/50 p-5">
                      <Play size={34} className="text-white fill-white" />
                    </div>
                  </div>
                )}

                
{/* RIGHT SIDE ACTIONS */}
<div className="absolute right-3 bottom-0 z-30 flex flex-col items-center gap-2">

  {/* LIKE */}
  <button
    onClick={() => toggleLike(post.id)}
    className="flex flex-col items-center gap-1"
  >
    <Heart
      size={28}
      className={isLiked ? "fill-red-500 text-red-500" : "text-white"}
    />
    <span className="text-xs font-semibold text-white">
      {formatCount(reelLikes)}
    </span>
  </button>

  {/* COMMENTS */}
  <button
    onClick={() => openComments()}
    className="flex flex-col items-center gap-1"
  >
    <MessageCircle size={27} className="text-white" />
    <span className="text-xs font-semibold text-white">
      {formatCount(Number(post.comments || 0))}
    </span>
  </button>

  {/* REMIX */}
  <button
    onClick={() => startRemix()}
    className="flex flex-col items-center gap-1"
  >
    <Repeat2 size={26} className="text-white" />
    <span className="text-[11px] text-white">Remix</span>
  </button>

  {/* SHARE */}
  <button
    onClick={() => setShowShare(true)}
    className="flex flex-col items-center gap-1"
  >
    <Send size={26} className="text-white" />
    <span className="text-[11px] text-white">Share</span>
  </button>

  {/* SAVE */}
  <button
    onClick={() => toggleSave(post.id)}
    className="flex flex-col items-center gap-1"
  >
    <Bookmark
      size={26}
      className={isSaved ? "fill-blue-400 text-blue-400" : "text-white"}
    />
    <span className="text-[11px] text-white">
      {isSaved ? "Saved" : "Save"}
    </span>
  </button>

  {/* MORE */}
  <button
    onClick={() => setShowMore(true)}
    className="flex flex-col items-center"
  >
    <MoreHorizontal size={26} className="text-white" />
  </button>

  {/* AUDIO */}
  <button
    onClick={() => setShowAudioPanel(true)}
    className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-white/60 bg-gradient-to-br from-blue-500 to-black"
  >
    <Music2 size={20} className="text-white" />
  </button>
</div>

{/* BOTTOM CREATOR DETAILS */}
<div className="absolute bottom-[-8px] left-4 right-20 z-20 text-white">

  {/* CREATOR PROFILE + FOLLOW */}
  <div className="mb-3 flex items-center gap-2">

    <button
      onClick={() => openCreatorProfile(post)}
      className="shrink-0 rounded-full border-2 border-white p-0.5"
      aria-label="Open creator profile"
    >
      <img
        src={avatar || DEFAULT_AVATAR}
        alt={username}
        className="h-10 w-10 rounded-full object-cover"
      />
    </button>

    <button
      onClick={() => openCreatorProfile(post)}
      className="max-w-[45%] truncate text-sm font-bold"
    >
      @{username}
    </button>

        {post.user_id !== currentUserId && (
      <button
        onClick={() => toggleFollow(String(post.user_id || ""))}
        className={`rounded-md border px-3 py-1 text-xs font-bold ${
          isFollowed
            ? "border-white/50 bg-black/30 text-white"
            : "border-blue-400 bg-blue-600 text-white"
        }`}
      >
        {isFollowed ? "Following" : "Follow"}
      </button>
    )}
  </div>

  {/* CAPTION */}
  <button
    onClick={() => openReelDetail(post)}
    className="mb-2 block max-w-full text-left text-sm leading-5"
  >
    <span className="line-clamp-3">
      {post.caption || "Watch this Reel on ChitPix ✨"}
    </span>
  </button>

  {/* AUDIO TITLE */}
  <button
    onClick={() => useThisAudio(post)}
    className="flex max-w-full items-center gap-2 text-xs text-white/90"
  >
    <Music2 size={14} />
    <span className="truncate">
      {post.audio_title || post.audio_name || "Original audio"}
    </span>
  </button>

  {/* REEL PROGRESS */}
  {isCurrent && (
    <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-white/30">
      <div
        className="h-full rounded-full bg-blue-400"
        style={{ width: `${progress}%` }}
      />
    </div>
  )}
</div>
                

                {/* TOP RIGHT CONTROLS */}
                <div className="absolute right-3 top-20 z-30 flex items-center gap-2">
                  <button
                    onClick={() => setMuted((v) => !v)}
                    className="rounded-full bg-black/50 p-2 text-white"
                  >
                    {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
                  </button>

                  <button
                    onClick={() => setShowSpeedMenu((v) => !v)}
                    className="rounded-full bg-black/50 px-3 py-2 text-xs font-bold text-white"
                  >
                    {playbackSpeed}x
                  </button>

                  <button
                    onClick={() => setLoopEnabled((v) => !v)}
                    className={`rounded-full p-2 ${
                      loopEnabled ? "bg-blue-600 text-white" : "bg-black/50 text-white"
                    }`}
                  >
                    <Repeat2 size={18} />
                  </button>
                </div>

                {/* SPEED MENU */}
                {showSpeedMenu && isCurrent && (
                  <div className="absolute right-3 top-32 z-40 rounded-xl border border-blue-500/40 bg-black/95 p-2 shadow-xl">
                    {[0.5, 0.75, 1, 1.25, 1.5, 2].map((speed) => (
                      <button
                        key={speed}
                        onClick={() => {
                          setPlaybackSpeed(speed);
                          setShowSpeedMenu(false);
                        }}
                        className={`block w-20 rounded-lg px-3 py-2 text-left text-sm ${
                          playbackSpeed === speed
                            ? "bg-blue-600 text-white"
                            : "text-white hover:bg-white/10"
                        }`}
                      >
                        {speed}x
                      </button>
                    ))}
                  </div>
                )}

                {/* CAPTIONS PREVIEW TOGGLE */}
                {autoCaptions && isCurrent && post.caption && (
                  <div className="absolute bottom-28 left-4 right-20 z-20 rounded-lg bg-black/60 px-3 py-2 text-center text-sm text-white">
                    {post.caption}
                  </div>
                )}
              </section>
            );
          })
        )}
      </div>

      {/* PART 6 CONTINUES BELOW */}
            {/* COMMENTS MODAL */}
      {showComments && (
        <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/75">
          <div className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border-t border-blue-500/30 bg-[#080D18]">
            {/* MODAL HEADER */}
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Comments
                </h2>
                <p className="text-xs text-gray-400">
                  Join the ChitPix conversation
                </p>
              </div>

              <button
                onClick={() => setShowComments(false)}
                className="rounded-full bg-white/10 p-2 text-white"
              >
                <X size={20} />
              </button>
            </div>

            {/* COMMENTS LIST */}
            <div className="min-h-[200px] flex-1 overflow-y-auto px-4 py-3">
              {commentsLoading ? (
                <div className="py-10 text-center text-sm text-gray-400">
                  Loading comments...
                </div>
              ) : comments.length === 0 ? (
                <div className="py-12 text-center">
                  <MessageCircle
                    size={38}
                    className="mx-auto mb-3 text-blue-400"
                  />
                  <p className="font-semibold text-white">
                    No comments yet
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    Be the first to comment!
                  </p>
                </div>
              ) : (
                <div className="space-y-5">
                  {comments.map((comment: any, index: number) => (
                    <div
                      key={comment.id || index}
                      className="flex gap-3"
                    >
                      <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full bg-blue-600">
                        {comment.avatar ? (
                        <img
  src={comment.avatar}
  alt=""
  className="h-full w-full object-cover"
  onError={(e) => {
    e.currentTarget.style.display = "none"
  }}
/>
                        ) : (
                          <div className="flex h-full w-full items-center justify-center font-bold text-white">
                            {(comment.username || "U")
                              .slice(0, 1)
                              .toUpperCase()}
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="rounded-2xl bg-white/5 px-3 py-2">
                          <p className="text-xs font-bold text-blue-300">
                            @{comment.username || "user"}
                          </p>

                          <p className="mt-1 break-words text-sm text-white">
                           {comment.text || ""} 
                          </p>
                        </div>

                        <div className="mt-2 flex items-center gap-4 px-2">
                          <span className="text-[10px] text-gray-500">
                            {comment.time || "Just now"}
                          </span>

                          <button
                            onClick={() => toggleCommentLike(comment.id)}
                            className="text-[11px] font-semibold text-gray-300"
                          >
                            Like
                          </button>

                          <button
                            onClick={() => {
                              setCommentText(
                                `@${comment.username || "user"} `
                              );
                            }}
                            className="text-[11px] font-semibold text-gray-300"
                          >
                            Reply
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* EMOJI QUICK BAR */}
            <div className="flex items-center justify-around border-t border-white/10 px-3 py-2">
              {["❤️", "🔥", "😂", "😍", "👏", "😮", "😢"].map((emoji) => (
                <button
                  key={emoji}
                  onClick={() =>
                    setCommentText((previous) => previous + emoji)
                  }
                  className="text-xl transition-transform active:scale-125"
                >
                  {emoji}
                </button>
              ))}
            </div>

            {/* COMMENT INPUT */}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (commentText.trim()) {
                  postComment();
                }
              }}
              className="flex items-center gap-2 border-t border-white/10 p-3"
            >
              <div className="h-9 w-9 shrink-0 overflow-hidden rounded-full border border-white/20">
  <img
    src={currentAvatar}
    alt={currentUsername}
    className="h-full w-full rounded-full object-cover"
    onError={(e) => {
      e.currentTarget.style.display = "none"
    }}
  />
</div>

              <input
                value={commentText}
                onChange={(event) => setCommentText(event.target.value)}
                placeholder="Add a comment..."
                className="min-w-0 flex-1 rounded-full border border-white/10 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500"
              />

              <button
                type="submit"
                disabled={!commentText.trim()}
                className="rounded-full bg-blue-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      )}

           {showMore && currentReel && (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center bg-black/40"
          onClick={() => setShowMore(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-t-3xl bg-white pb-6 pt-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-12 rounded-full bg-[#DBDBDB]" />

            <h3 className="px-5 pb-2 text-base font-bold text-[#262626]">
              About this reel
            </h3>
            {currentReel.caption && (
              <p className="px-5 pb-4 text-sm leading-6 text-[#262626]">
                {currentReel.caption}
              </p>
            )}

            <div className="flex items-center gap-3 px-5 pb-3">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-[#EFEFEF] text-[#262626]">
                <Music2 size={22} />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-[#262626]">
                  {currentReel.audio_title ||
                    currentReel.audio_name ||
                    `Original audio • ${currentReel.username || "ChitPix"}`}
                </p>
                <p className="text-xs text-[#8E8E8E]">Audio</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setShowMore(false)
                startRemix()
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] text-[#262626]"
            >
              <Repeat2 size={24} />
              Remix and sequence
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMore(false)
                useAsReference()
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] text-[#262626]"
            >
              <Copy size={24} />
              Use as reference
            </button>

            <div className="my-1 border-t border-[#EFEFEF]" />

            <button
              type="button"
              onClick={() => {
                setShowMore(false)
                setShowSpeedMenu(true)
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] text-[#262626]"
            >
              <Play size={24} />
              Playback
            </button>

            <div className="my-1 border-t border-[#EFEFEF]" />

            <button
              type="button"
              onClick={() => {
                setShowMore(false)
                setFeatureMessage(
                  "Ee reel mee follow chesina users and mee interests batti vachindi"
                )
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] text-[#262626]"
            >
              <Eye size={24} />
              Why you're seeing this post
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMore(false)
                setFeatureMessage("Thanks! Mee interest save ayindi")
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] text-[#262626]"
            >
              <Heart size={24} />
              Interested
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMore(false)
                markNotInterested(currentReel.id)
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] text-[#262626]"
            >
              <X size={24} />
              Not interested
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMore(false)
                reportCurrentReel()
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] font-semibold text-red-600"
            >
              <Flag size={24} />
              Report
            </button>
          </div>
        </div>
      )}
            {showPlayback && (
        <div
          className="fixed inset-0 z-[110] flex items-end justify-center bg-black/40"
          onClick={() => setShowPlayback(false)}
        >
          <div
            className="w-full max-w-xl rounded-t-3xl bg-white pb-6 pt-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-12 rounded-full bg-[#DBDBDB]" />

            <button
              type="button"
              onClick={() => {
                setShowPlayback(false)
                toggleFullscreen()
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] text-[#262626]"
            >
              <Video size={24} />
              View fullscreen
            </button>

            <div className="flex items-center gap-4 px-5 py-3.5 text-[15px] text-[#262626]">
              <Play size={24} />
              <span className="flex-1">Speed</span>
              <div className="flex rounded-full bg-[#EFEFEF] p-1">
                {[0.5, 1, 1.5, 2].map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => changePlaybackSpeed(speed)}
                    className={`rounded-full px-3 py-1 text-sm font-semibold ${
                      playbackSpeed === speed
                        ? "bg-[#262626] text-white"
                        : "text-[#262626]"
                    }`}
                  >
                    {speed === 0.5 ? ".5x" : `${speed}x`}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                const next = !autoScroll
                setAutoScroll(next)
                setLoopEnabled(!next)
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] text-[#262626]"
            >
              <ListVideo size={24} />
              <span className="flex-1">Auto scroll</span>
              <span
                className={`relative h-6 w-11 rounded-full transition-colors ${
                  autoScroll ? "bg-[#0095F6]" : "bg-[#DBDBDB]"
                }`}
              >
                <span
                  className={`absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                    autoScroll ? "translate-x-5" : "translate-x-0"
                  }`}
                />
             </span>
            </button>
             <button
              type="button"
              onClick={() => {
                setShowPlayback(false)
                setShowCaptionsSheet(true)
              }}
              className="flex w-full items-center gap-4 px-5 py-3.5 text-left text-[15px] text-[#262626]"
            >
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="shrink-0"
              >
                <rect x="2.5" y="4.5" width="19" height="15" rx="3" />
                <path d="M9.5 10.2a2.4 2.4 0 1 0 0 3.6" />
                <path d="M16.5 10.2a2.4 2.4 0 1 0 0 3.6" />
              </svg>
              Closed Captions
            </button>
          </div>
        </div>
      )}
            {showCaptionsSheet && !showLanguageList && (
        <div
          className="fixed inset-0 z-[120] flex items-end justify-center bg-black/40"
          onClick={() => setShowCaptionsSheet(false)}
        >
          <div
            className="w-full max-w-xl rounded-t-3xl bg-white pb-8 pt-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-12 rounded-full bg-[#DBDBDB]" />
            <h3 className="pb-5 text-center text-base font-bold text-[#262626]">
              Closed captions
            </h3>

            <div className="flex items-center justify-between px-5 py-3">
              <span className="text-[15px] text-[#262626]">
                Turn on closed captions
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={autoCaptions}
                onClick={() => setAutoCaptions((value) => !value)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 ${
                  autoCaptions ? "bg-[#0095F6]" : "bg-[#DBDBDB]"
                }`}
              >
                <span
                  className={`absolute left-1 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200 ${
                    autoCaptions ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {!(currentReel as any)?.captions_url && (
              <p className="px-5 pb-3 text-sm text-[#8E8E8E]">
                Captions are unavailable for this reel.
              </p>
            )}

            <button
              type="button"
              onClick={() => setShowLanguageList(true)}
              className="flex w-full items-center justify-between px-5 py-3.5 text-[15px] text-[#262626]"
            >
              <span>Display language</span>
              <span className="flex items-center gap-1 text-[#8E8E8E]">
                {captionLanguage}
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 6l6 6-6 6" />
                </svg>
              </span>
            </button>
          </div>
        </div>
      )}

      {showLanguageList && (
        <div
          className="fixed inset-0 z-[125] flex items-end justify-center bg-black/40"
          onClick={() => setShowLanguageList(false)}
        >
          <div
            className="flex max-h-[80vh] w-full max-w-xl flex-col rounded-t-3xl bg-white pb-6 pt-3"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-[#DBDBDB]" />
            <div className="flex items-center gap-4 px-5 pb-3">
              <button
                type="button"
                onClick={() => setShowLanguageList(false)}
                aria-label="Back"
                className="text-[#262626]"
              >
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
              <h3 className="text-base font-bold text-[#262626]">Display language</h3>
            </div>

            <div className="overflow-y-auto">
              {CAPTION_LANGUAGES.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => {
                    setCaptionLanguage(lang)
                    setShowLanguageList(false)
                  }}
                  className="flex w-full items-center justify-between px-5 py-3.5 text-[15px] text-[#262626]"
                >
                  {lang}
                  <span
                    className={`h-5 w-5 rounded-full border-2 ${
                      captionLanguage === lang
                        ? "border-[#262626] bg-[#262626] ring-[3px] ring-inset ring-white"
                        : "border-[#C7C7C7]"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {/* PART 7 CONTINUES BELOW */}
            {/* AUDIO LIBRARY MODAL */}
      {showAudioPanel && (
        <div className="fixed inset-0 z-[120] flex items-end justify-center bg-black/80">
          <div className="flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border-t border-blue-500/30 bg-[#080D18]">
            <div className="flex items-center justify-between border-b border-white/10 p-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  ChitPix Audio
                </h2>
                <p className="text-xs text-gray-400">
                  Discover audio from Reels
                </p>
              </div>

              <button
                onClick={() => setShowAudioPanel(false)}
                className="rounded-full bg-white/10 p-2 text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {audioReels.length === 0 ? (
                <div className="py-10 text-center text-sm text-gray-400">
                  No audio available yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {audioReels.map((audioPost: any, index: number) => (
                    <div
                      key={audioPost.id || index}
                      className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3"
                    >
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-black">
                        <Music2 size={23} className="text-white" />
                      </div>

                      <div className="min-w-0 flex-1">
                                                <p className="truncate text-sm font-bold text-[#262626]">
                          {audioPost.audio_title ||
                            audioPost.audio_name ||
                            "Original audio"}
                        </p>
                        <p className="truncate text-xs text-gray-400">
                          @{audioPost.username || "ChitPix Creator"}
                        </p>
                      </div>

                      <button
                        onClick={() => {
                          useThisAudio(audioPost);
                           setShowAudioPanel(false);
                        }}
                        className="rounded-full bg-blue-600 px-3 py-2 text-xs font-bold text-white"
                      >
                        Use Audio
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CREATE REEL OPTIONS */}
      {showCreateMenu && (
        <div
          className="fixed inset-0 z-[125] flex items-end justify-center bg-black/80"
          onClick={() => setShowCreateMenu(false)}
        >
          <div
            className="w-full max-w-xl rounded-t-3xl border-t border-blue-500/30 bg-[#080D18] p-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-12 rounded-full bg-gray-600" />

            <h2 className="mb-5 text-center text-lg font-bold text-white">
              Create on ChitPix
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => {
                  setShowCreateMenu(false);
                  router.push("/upload");
                }}
                className="flex flex-col items-center gap-3 rounded-2xl border border-blue-500/30 bg-blue-600/10 p-5 text-white"
              >
                <Video size={30} className="text-blue-400" />
                <span className="text-sm font-bold">Upload Reel</span>
              </button>

              <button
                onClick={() => {
                  setShowCreateMenu(false);
                  router.push("/create");
                }}
                className="flex flex-col items-center gap-3 rounded-2xl border border-blue-500/30 bg-blue-600/10 p-5 text-white"
              >
                <Plus size={30} className="text-blue-400" />
                <span className="text-sm font-bold">Create Post</span>
              </button>

              <button
                onClick={() => {
                  router.push("/ai-studio");
                }}
                className="flex flex-col items-center gap-3 rounded-2xl border border-blue-500/30 bg-blue-600/10 p-5 text-white"
              >
                <Sparkles size={30} className="text-blue-400" />
                <span className="text-sm font-bold">AI Studio</span>
              </button>

              <button
                onClick={() => {
                  setShowAudioPanel(true);
                }}
                className="flex flex-col items-center gap-3 rounded-2xl border border-blue-500/30 bg-blue-600/10 p-5 text-white"
              >
                <Music2 size={30} className="text-blue-400" />
                <span className="text-sm font-bold">Audio Library</span>
              </button>
            </div>

            <button
              onClick={() => setShowCreateMenu(false)}
              className="mt-5 w-full rounded-xl bg-white/10 py-3 text-sm font-bold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* WATCH HISTORY MODAL */}
      {showHistory && (
        <div className="fixed inset-0 z-[130] flex items-end justify-center bg-black/80">
          <div className="flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border-t border-blue-500/30 bg-[#080D18]">
            <div className="flex items-center justify-between border-b border-white/10 p-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Watch History
                </h2>
                <p className="text-xs text-gray-400">
                  Your recently watched Reels
                </p>
              </div>

              <button
                onClick={() => setShowHistory(false)}
                className="rounded-full bg-white/10 p-2 text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {reelHistory.length === 0 ? (
                <p className="py-10 text-center text-sm text-gray-400">
                  Your watch history is empty.
                </p>
              ) : (
                <div className="space-y-3">
                  {reelHistory.map((historyItem: any, index: number) => {
                    const historyPost = posts.find(
                      (item: any) =>
                        String(item.id) === String(historyItem)
                    );

                    return (
                      <div
                        key={String(historyItem) || index}
                        className="flex items-center gap-3 rounded-xl bg-white/5 p-3"
                      >
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600/20">
                          <Play size={19} className="text-blue-400" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">
                            {historyPost?.caption || "Watched Reel"}
                          </p>
                          <p className="text-xs text-gray-500">
  Recently watched
</p>
                        </div>

                        {historyPost && (
                          <button
                            onClick={() => {
                              setShowHistory(false);
                              openReelDetail(historyPost);
                            }}
                            className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white"
                          >
                            Open
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* REEL ANALYTICS MODAL */}
      {showAnalytics && (
        <div className="fixed inset-0 z-[135] flex items-end justify-center bg-black/80">
          <div className="w-full max-w-xl rounded-t-3xl border-t border-blue-500/30 bg-[#080D18] p-5">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Reel Insights
              </h2>
              <button
                onClick={() => setShowAnalytics(false)}
                className="rounded-full bg-white/10 p-2 text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-blue-600/10 p-4">
                <Eye size={22} className="mb-2 text-blue-400" />
                <p className="text-xl font-bold text-white">
                  {formatCount(Number(currentReel?.views || 0))}
                </p>
                <p className="text-xs text-gray-400">Views</p>
              </div>

              <div className="rounded-xl bg-blue-600/10 p-4">
                <Heart size={22} className="mb-2 text-blue-400" />
                <p className="text-xl font-bold text-white">
                  {formatCount(Number(currentReel?.likes || 0))}
                </p>
                <p className="text-xs text-gray-400">Likes</p>
              </div>

              <div className="rounded-xl bg-blue-600/10 p-4">
                <MessageCircle size={22} className="mb-2 text-blue-400" />
                <p className="text-xl font-bold text-white">
                  {formatCount(Number(currentReel?.comments || 0))}
                </p>
                <p className="text-xs text-gray-400">Comments</p>
              </div>

              <div className="rounded-xl bg-blue-600/10 p-4">
                <Share2 size={22} className="mb-2 text-blue-400" />
                <p className="text-xl font-bold text-white">
                  {formatCount(0)}
                </p>
                <p className="text-xs text-gray-400">Shares</p>
              </div>
            </div>

            <p className="mt-4 text-center text-xs text-gray-500">
              Insights depend on the statistics provided by your Reel data.
            </p>

            <button
              onClick={() => setShowAnalytics(false)}
              className="mt-5 w-full rounded-xl bg-blue-600 py-3 font-bold text-white"
            >
              Done
            </button>
          </div>
        </div>
      )}

      {/* PART 8 CONTINUES BELOW */}
            {/* SAVED REELS MODAL */}
      {showSaved && (
        <div className="fixed inset-0 z-[140] flex items-end justify-center bg-black/80">
          <div className="flex max-h-[80vh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border-t border-blue-500/30 bg-[#080D18]">
            <div className="flex items-center justify-between border-b border-white/10 p-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  Saved Reels
                </h2>
                <p className="text-xs text-gray-400">
                  Your saved collection
                </p>
              </div>

              <button
                onClick={() => setShowSaved(false)}
                className="rounded-full bg-white/10 p-2 text-white"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {posts.filter((post: any) =>
                savedIds.includes(String(post.id))
              ).length === 0 ? (
                <div className="py-12 text-center">
                  <Bookmark
                    size={38}
                    className="mx-auto mb-3 text-blue-400"
                  />
                  <p className="font-semibold text-white">
                    No saved Reels
                  </p>
                  <p className="mt-1 text-xs text-gray-400">
                    Save a Reel to find it here.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {posts
                    .filter((post: any) =>
                      savedIds.includes(String(post.id))
                    )
                    .map((savedPost: any, index: number) => (
                      <div
                        key={savedPost.id || index}
                        className="flex items-center gap-3 rounded-xl bg-white/5 p-3"
                      >
                        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-blue-600/20">
                          <Play size={20} className="text-blue-400" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-white">
                            {savedPost.caption || "Saved Reel"}
                          </p>
                          <p className="text-xs text-gray-400">
                            @{savedPost.username || "creator"}
                          </p>
                        </div>

                        <button
                          onClick={() => {
                            setShowSaved(false);
                            openReelDetail(savedPost);
                          }}
                          className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white"
                        >
                          Open
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SEARCH OVERLAY */}
      {showSearch && (
        <div className="fixed inset-0 z-[145] bg-[#05070B]">
          <div className="flex items-center gap-3 border-b border-white/10 p-4">
            <button
              onClick={() => {
                setShowSearch(false);
                setReelSearch("");
              }}
              className="rounded-full bg-white/10 p-2 text-white"
            >
              <ArrowLeft size={20} />
            </button>

            <input
              autoFocus
              value={reelSearch}
              onChange={(event) => setReelSearch(event.target.value)}
              placeholder="Search creators or captions..."
              className="min-w-0 flex-1 rounded-full border border-blue-500/30 bg-white/5 px-4 py-3 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500"
            />

            {reelSearch && (
              <button
                onClick={() => setReelSearch("")}
                className="text-gray-400"
              >
                <X size={18} />
              </button>
            )}
          </div>

          <div className="h-[calc(100%-75px)] overflow-y-auto p-4">
            {posts
              .filter((post: any) => {
                const searchValue = reelSearch.toLowerCase();

                return (
                  String(post.caption || "")
                    .toLowerCase()
                    .includes(searchValue) ||
                  String(post.username || "")
                    .toLowerCase()
                    .includes(searchValue)
                );
              })
              .map((searchPost: any, index: number) => (
                <button
                  key={searchPost.id || index}
                  onClick={() => {
                    setShowSearch(false);
                    openReelDetail(searchPost);
                  }}
                  className="mb-3 flex w-full items-center gap-3 rounded-xl bg-white/5 p-3 text-left"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600/20">
                    <Video size={20} className="text-blue-400" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-white">
                      @{searchPost.username || "creator"}
                    </p>
                    <p className="truncate text-xs text-gray-400">
                      {searchPost.caption || "ChitPix Reel"}
                    </p>
                  </div>

                  <ChevronRight size={18} className="text-gray-400" />
                </button>
              ))}
          </div>
        </div>
      )}

            {/* SHARE MODAL */}
      {showShare && (
        <div className="fixed inset-0 z-[180] flex items-end justify-center bg-black/75">
          <div className="w-full max-w-xl rounded-t-3xl border-t border-blue-500/30 bg-[#080D18] p-5">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-bold text-white">
                Share ChitPix Reel
              </h2>
              <button
                onClick={() => setShowShare(false)}
                className="rounded-full bg-white/10 p-2 text-white"
              >
                <X size={20} />
              </button>
            </div>
           {/* CHITPIX DM SHARE */}
<div className="mt-5 border-t border-white/10 pt-4">
  <h3 className="mb-3 text-sm font-bold text-white">
    Send to ChitPix Friends
  </h3>

  <button
    onClick={loadDmUsers}
    disabled={dmLoading}
    className="mb-3 w-full rounded-xl bg-blue-600 py-3 font-bold text-white"
  >
    {dmLoading ? "Loading Friends..." : "Load Friends"}
  </button>

  <input
    value={dmSearch}
    onChange={(e) => setDmSearch(e.target.value)}
    placeholder="Search friends..."
    className="mb-3 w-full rounded-xl border border-white/10 bg-white/5 px-3 py-3 text-sm text-white"
  />

  <div className="max-h-48 space-y-2 overflow-y-auto">
    {dmUsers
      .filter((user) =>
        (user.username || user.full_name || "")
          .toLowerCase()
          .includes(dmSearch.toLowerCase())
      )
      .map((user) => (
        <button
          key={user.id}
          onClick={() =>
            setSelectedDmUsers((previous) =>
              previous.includes(user.id)
                ? previous.filter((id) => id !== user.id)
                : [...previous, user.id]
            )
          }
          className={`flex w-full items-center gap-3 rounded-xl p-2 text-left ${
            selectedDmUsers.includes(user.id)
              ? "bg-blue-600/30 border border-blue-400"
              : "bg-white/5 border border-white/10"
          }`}
        >
          <img
            src={user.avatar_url || DEFAULT_AVATAR}
            className="h-10 w-10 rounded-full object-cover"
            alt=""
          />
          <span className="flex-1 text-sm text-white">
            @{user.username || user.full_name || "User"}
          </span>
          <span className="text-blue-400">
            {selectedDmUsers.includes(user.id) ? "✓" : "+"}
          </span>
        </button>
      ))}
  </div>

  <button
    onClick={sendReelToDM}
    disabled={dmLoading || selectedDmUsers.length === 0}
    className="mt-4 w-full rounded-xl bg-blue-600 py-3 font-bold text-white disabled:opacity-40"
  >
    {dmLoading
      ? "Sending..."
      : `Send Reel (${selectedDmUsers.length})`}
  </button>
</div>
            <div className="grid grid-cols-3 gap-3">
              {[
                { label: "Copy Link", method: "copy" },
                { label: "WhatsApp", method: "whatsapp" },
                { label: "Telegram", method: "telegram" },
                { label: "Facebook", method: "facebook" },
                { label: "More", method: "native" },
                { label: "Download", method: "download" },
                { label: "QR Link", method: "qr" },
              ].map((item) => (
                <button
                  key={item.method}
                  onClick={() => doShare(item.method)}
                  className="rounded-xl border border-white/10 bg-white/5 px-2 py-4 text-sm font-semibold text-white active:bg-blue-600"
                >
                  {item.label}
                </button>
              ))}
            </div>

            <button
              onClick={() => setShowShare(false)}
              className="mt-5 w-full rounded-xl bg-white/10 py-3 font-bold text-white"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* FEATURE MESSAGE */}
      {featureMessage && (
        <div className="fixed bottom-24 left-1/2 z-[200] w-[90%] max-w-sm -translate-x-1/2 rounded-xl border border-blue-400/30 bg-[#101B30] px-4 py-3 text-center text-sm text-white shadow-2xl">
          {featureMessage}
        </div>
      )}

      {/* BOTTOM NAVIGATION */}
      <div className="fixed bottom-0 left-0 right-0 z-[90]">
        <BottomNav />
      </div>
    </main>
  );
}
