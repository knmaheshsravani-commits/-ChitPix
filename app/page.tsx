"use client"

import { useState, useEffect, useRef, useMemo } from "react"
import { useRouter } from "next/navigation"
import BottomNav from "./components/BottomNav"
import Stories from "./components/Stories"
import PostCard from "./components/PostCard"
import { supabase } from "../lib/supabase"
import { useStoryRingUsers } from "../lib/storyRing"
import { getBlockedUserIds } from "../lib/blocks"
import { useSwipeNav } from "../lib/useSwipeNav"
export const dynamic = "force-dynamic"

const R2_PUBLIC =
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
  "https://pub-62904f82f9ea4d4ebf8da6283b4e5e65.r2.dev"

const WA = "916363373372"

type Post = {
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

function fixR2Url(post: Post | string | null | undefined): string {
  if (!post) return ""
  if (typeof post === "string") return post.trim()

  return String(post.image_url || post.r2_url || post.url || "").trim()
}

// PROFILE AVATAR URL FIX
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

async function uploadToR2(file: File): Promise<string> {
  const response = await fetch("/api/r2-presign", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      fileName: `posts/${Date.now()}_${file.name.replace(/\s+/g, "-")}`,
      contentType: file.type,
      fileSize: file.size,
    }),
  })

  const result = await response.json()

  if (!response.ok || !result.url) {
    throw new Error(result.error || "R2 presign failed")
  }

  const uploadResponse = await fetch(result.url, {
    method: "PUT",
    headers: {
      "Content-Type": file.type,
    },
    body: file,
  })

  if (!uploadResponse.ok) {
    throw new Error("R2 upload failed")
  }

  return (
    result.publicUrl ||
    `${R2_PUBLIC.replace(/\/$/, "")}/${result.key}`
  )
}

function ChitIcon({
  name,
  size = 26,
  active = false,
}: {
  name:
    | "heart"
    | "comment"
    | "share"
    | "bookmark"
    | "send"
    | "more"
    | "user-plus"
    | "link"
    | "close"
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
          fill={active ? "#F43F5E" : "none"}
          stroke={active ? "#F43F5E" : "currentColor"}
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

    case "user-plus":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="4" />
          <path d="M2 21v-2a7 7 0 0 1 12-4.9" />
          <path d="M19 8v6M16 11h6" />
        </svg>
      )

    case "link":
      return (
        <svg {...common}>
          <path d="M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7" />
          <path d="M14 11a5 5 0 0 0-7.1 0l-3 3A5 5 0 0 0 11 21.1l1.7-1.7" />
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
  size = 36,
}: {
  src?: string
  name?: string
  size?: number
}) {
  const [failed, setFailed] = useState(false)

  return (
    <div
      className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-fuchsia-500 to-orange-400 text-xs font-bold text-white"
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

// NOTIFICATION HELPERS
function getNotificationText(item: any): string {
  switch (item.type) {
    case "post":
      return "shared a new post"
    case "reel":
      return "shared a new reel"
    case "story":
      return "added to their story"
    case "follow":
      return "started following you"
    case "like":
      return "liked your post"
    case "comment":
      return "commented on your post"
          case "reply":
      return "replied to your comment"
          case "mention":
      return "mentioned you in a comment"
          case "story_reply":
      return "replied to your story"
    case "story_like":
      return "liked your story"
    default:
      return "sent you a notification"
  }
}

function notificationTimeAgo(iso?: string): string {
  if (!iso) return ""
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return "now"
  if (mins < 60) return `${mins}m`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h`
  const days = Math.floor(hrs / 24)
  if (days < 7) return `${days}d`
  return `${Math.floor(days / 7)}w`
}

function RingAvatar({
  src,
  name,
  hasStory,
}: {
  src?: string | null
  name: string
  hasStory?: boolean
}) {
  const [failed, setFailed] = useState(false)
  const initial = (name || "U").charAt(0).toUpperCase()

  return (
    <div
      className={`flex h-[52px] w-[52px] shrink-0 items-center justify-center rounded-full p-[2.5px] ${
        hasStory
          ? "bg-gradient-to-tr from-[#FEDA75] via-[#D62976] to-[#4F5BD5]"
          : "bg-transparent"
      }`}
    >
      <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 border-white bg-[#EFEFEF] text-[#262626]">
        {src && !failed ? (
          <img
            src={src}
            alt={name}
            onError={() => setFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span className="font-bold">{initial}</span>
        )}
      </div>
    </div>
  )
}
const NOTIF_TABS = [
  { key: "all", label: "All" },
  { key: "likes", label: "Likes" },
  { key: "comments", label: "Comments" },
  { key: "follows", label: "Follows" },
  { key: "mentions", label: "Mentions" },
] as const

function notifTabMatches(tab: string, type: string): boolean {
  switch (tab) {
    case "likes":
      return type === "like" || type === "story_like"
    case "comments":
      return type === "comment" || type === "reply" || type === "story_reply"
    case "follows":
      return type === "follow"
    case "mentions":
      return type === "mention"
    default:
      return true
  }
}
function dedupeNotifications(list: any[]): any[] {
  const seen = new Set<string>()
  return list.filter((n) => {
    const key = `${n.actor_id}|${n.type}|${n.content_id}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
function collapseNotifications(list: any[]) {
  const out: any[] = []
  const seen = new Map<string, any>()
  list.forEach((n: any) => {
    if (n.type === "like" || n.type === "story_like") {
      const key = `${n.type}|${n.content_id}`
      const existing = seen.get(key)
      if (existing) {
        existing.group_count = (existing.group_count || 1) + 1
        return
      }
      const row = { ...n, group_count: 1 }
      seen.set(key, row)
      out.push(row)
      return
    }
    out.push({ ...n, group_count: 1 })
  })
  return out
}
function groupNotifications(list: any[]) {
  const now = Date.now()
  const day = 24 * 60 * 60 * 1000
  const groups = [
    { label: "New followers", rows: [] as any[] },
    { label: "Today", rows: [] as any[] },
    { label: "This week", rows: [] as any[] },
    { label: "This month", rows: [] as any[] },
    { label: "Earlier", rows: [] as any[] },
  ]
    collapseNotifications(list).forEach((n: any) => {
    const age = now - new Date(n.created_at).getTime()
    const unread = !n.read && !n.is_read
    if (n.type === "follow" && age < 7 * day) groups[0].rows.push(n)
    else if (unread && age < day) groups[1].rows.push(n)
    else if (age < 7 * day) groups[2].rows.push(n)
    else if (age < 30 * day) groups[3].rows.push(n)
    else groups[4].rows.push(n)
  })
  return groups.filter((g) => g.rows.length > 0)
}
export default function HomePage() {
  const router = useRouter()
    useSwipeNav("/reels", undefined)
  const [posts, setPosts] = useState<Post[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [currentUsername, setCurrentUsername] = useState("")
    const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)

  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")

  const [search, setSearch] = useState("")
  const [activeFeed, setActiveFeed] = useState<
    "For You" | "Photos" | "Videos" | "Shop"
  >("For You")

  const [showUpload, setShowUpload] = useState(false)
  const [showNotif, setShowNotif] = useState(false)
    const [notifTab, setNotifTab] = useState<"all" | "likes" | "comments" | "follows" | "mentions">("all")
  const [showDMList, setShowDMList] = useState(false)

  const [notifications, setNotifications] = useState<any[]>([])
  const [notifLoading, setNotifLoading] = useState(false)
  const [notifError, setNotifError] = useState("")

  const storyRingUsers = useStoryRingUsers()

  const hasStoryRing = (id: string) => {
    const s: any = storyRingUsers
    if (!s) return false
    if (typeof s.has === "function") return s.has(id)
    if (Array.isArray(s)) return s.includes(id)
    return false
  }

  const [suggestions, setSuggestions] = useState<any[]>([])
  const [suggestFollowMap, setSuggestFollowMap] = useState<Record<string, boolean>>({})
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [caption, setCaption] = useState("")
  const [price, setPrice] = useState("")

  const fileInputRef = useRef<HTMLInputElement>(null)

  // HIDE HEADER ON SCROLL DOWN, SHOW ON SCROLL UP
  const [showHeader, setShowHeader] = useState(true)

  useEffect(() => {
    const lastY = new WeakMap<object, number>()

    const onScroll = (e: Event) => {
      const target = e.target as Document | HTMLElement

      let y = 0

      if (target === document) {
        y = window.scrollY
      } else {
        const el = target as HTMLElement

        // popups, modals, horizontal rows ignore
        if (getComputedStyle(el).position === "fixed") return
        if (el.scrollHeight <= el.clientHeight + 50) return
        if (el.clientHeight < window.innerHeight * 0.5) return

        y = el.scrollTop
      }

      if (y < 10) {
        setShowHeader(true)
        lastY.set(target, y)
        return
      }

      const prev = lastY.get(target) ?? 0
      const diff = y - prev
      if (Math.abs(diff) < 8) return

      setShowHeader(diff < 0)
      lastY.set(target, y)
    }

    window.addEventListener("scroll", onScroll, {
      passive: true,
      capture: true,
    })

    return () =>
      window.removeEventListener("scroll", onScroll, { capture: true })
  }, [])

  // LOGIN USER DETAILS
  useEffect(() => {
    let mounted = true

    const loadUser = async () => {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser()

      if (!mounted) return

      if (error || !user) {
        setCurrentUserId(null)
        setCurrentUsername("")
        return
      }

      setCurrentUserId(user.id)
            getBlockedUserIds(user.id).then((ids) => {
        if (mounted) setBlockedIds(ids)
      })
      const { data: profile } = await supabase
        .from("profiles")
        .select("username, full_name")
        .eq("id", user.id)
        .maybeSingle()

      if (!mounted) return

      setCurrentUsername(
        profile?.username ||
          profile?.full_name ||
          user.email?.split("@")[0] ||
          "user"
      )
    }

    loadUser()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(() => {
      loadUser()
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  // LOAD POSTS FROM SUPABASE
  const loadPosts = async () => {
    setError("")

            let postRows: any[] = []
    const pageSize = 1000
    let from = 0

    while (true) {
      const { data: page, error: pageError } = await supabase
        .from("posts")
        .select("*")
        .not("user_id", "is", null)
        .order("created_at", { ascending: false })
        .range(from, from + pageSize - 1)

      if (pageError) {
        console.error("Posts loading error:", pageError)
        setError("Posts load avvaledu. Please refresh.")
        setLoading(false)
        return
      }

      postRows = postRows.concat(page || [])

      if (!page || page.length < pageSize) break
      from += pageSize
    }

    const userIds = Array.from(
      new Set(
        postRows
          .map((post: any) => post.user_id)
          .filter(Boolean)
      )
    )

    const usernames = Array.from(
      new Set(
        postRows
          .map((post: any) => post.username)
          .filter(Boolean)
      )
    )

    let profiles: any[] = []

    if (userIds.length > 0) {
      const { data: rows, error: profileError } = await supabase
        .from("profiles")
        .select("id, username, avatar_url")
        .in("id", userIds)

      if (profileError) {
        console.error("Profile ID lookup error:", profileError)
      } else {
        profiles = rows || []
      }
    }

    if (usernames.length > 0) {
      const { data: rows, error: usernameError } = await supabase
        .from("profiles")
                .select("id, username, avatar_url")
        .in("username", usernames)

      if (usernameError) {
        console.error("Profile username lookup error:", usernameError)
      } else {
        const existingIds = new Set(profiles.map((p: any) => p.id))
        profiles = [
          ...profiles,
          ...(rows || []).filter((p: any) => !existingIds.has(p.id)),
        ]
      }
    }

    const profileById = new Map(
      profiles.map((profile: any) => [profile.id, profile])
    )

    const profileByUsername = new Map(
      profiles.map((profile: any) => [
        String(profile.username || "").toLowerCase(),
        profile,
      ])
    )

    const formattedPosts: Post[] = postRows.map((post: any) => {
      const profile: any =
        profileById.get(post.user_id) ||
        profileByUsername.get(String(post.username || "").toLowerCase())

      const avatarUrl = fixAvatarUrl(
        profile?.avatar_url ||
          post.avatar_url ||
          post.avatar ||
          null
      )

      return {
        ...post,
        username:
          profile?.username ||
          post.username ||
          profile?.full_name ||
          "ChitPix User",
        full_name: profile?.full_name || post.full_name || null,
        avatar_url: avatarUrl,
        avatar: avatarUrl,
      }
    })

    setPosts(formattedPosts.filter((p: any) => profileById.has(p.user_id)))
    setLoading(false)
  }

  // FIRST FEED LOAD
  useEffect(() => {
    loadPosts()
  }, [])

  // LOAD NOTIFICATIONS (dedupe + expired stories hidden)
  const loadNotifications = async () => {
    setNotifLoading(true)
    setNotifError("")

    try {
      const response = await fetch("/api/notifications", {
        method: "GET",
        cache: "no-store",
      })

      const result = await response.json()

      if (!response.ok) {
        throw new Error(result?.error || "Notifications load failed")
      }

      const items = Array.isArray(result)
        ? result
        : result?.notifications || result?.data || []

      const DAY = 24 * 60 * 60 * 1000
      const visible = items.filter(
        (n: any) =>
          n.type !== "story" ||
          Date.now() - new Date(n.created_at).getTime() < DAY
      )
      setNotifications(dedupeNotifications(visible))
    } catch (err: any) {
      console.error("Notification error:", err)
      setNotifError(err.message || "Notifications load failed")
    } finally {
      setNotifLoading(false)
    }
  }
    // REFRESH FEED
  const refreshFeed = async () => {
    setLoading(true)
    await loadPosts()
  }

  // OPEN CREATE POST
  const openUpload = () => {
    if (!currentUserId) {
      setNotice("Post upload cheyadaniki login avvandi.")
      return
    }

    setSelectedFile(null)
    setCaption("")
    setPrice("")
    setShowUpload(true)
  }

  // SELECT PHOTO OR VIDEO
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]

    if (!file) return

    const isVideo = file.type.startsWith("video/")
    const isImage = file.type.startsWith("image/")

    if (!isVideo && !isImage) {
      setNotice("Please select a photo or video.")
      event.target.value = ""
      return
    }

    if (isVideo && file.size > 100 * 1024 * 1024) {
      setNotice("Video size 100MB lopu undali.")
      event.target.value = ""
      return
    }

    if (isImage && file.size > 15 * 1024 * 1024) {
      setNotice("Photo size 15MB lopu undali.")
      event.target.value = ""
      return
    }

    setSelectedFile(file)
    setNotice("")
  }

  // UPLOAD PHOTO / VIDEO TO R2 AND SAVE POST
  const handleUpload = async (event?: React.FormEvent<HTMLFormElement>) => {
    event?.preventDefault()

    if (!currentUserId) {
      setNotice("Please login to upload a post.")
      return
    }

    if (!selectedFile) {
      setNotice("Please select a photo or video.")
      return
    }

    setUploading(true)
    setNotice("")
    setError("")

    try {
      // STEP 1: GET R2 PRESIGNED URL
      const presignResponse = await fetch("/api/r2-presign", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          fileName: selectedFile.name,
          contentType: selectedFile.type,
          fileSize: selectedFile.size,
        }),
      })

      const presignData = await presignResponse.json()

      if (!presignResponse.ok) {
        throw new Error(presignData?.error || "R2 upload permission failed")
      }

      const uploadUrl = presignData.uploadUrl || presignData.url

      if (!uploadUrl) {
        throw new Error("R2 upload URL missing")
      }

      // STEP 2: UPLOAD FILE TO R2
      const uploadResponse = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": selectedFile.type,
        },
        body: selectedFile,
      })

      if (!uploadResponse.ok) {
        throw new Error("Media upload to R2 failed")
      }

      // STEP 3: GET PUBLIC MEDIA URL
      const publicUrl =
        presignData.publicUrl ||
        (presignData.key
          ? `${R2_PUBLIC}/${String(presignData.key).replace(/^\/+/, "")}`
          : "")

      if (!publicUrl) {
        throw new Error("R2 public URL missing")
      }

      // STEP 4: SAVE POST DETAILS IN SUPABASE
      const { data: newPost, error: insertError } = await supabase
        .from("posts")
        .insert({
          user_id: currentUserId,
          image_url: publicUrl,
          r2_url: publicUrl,
          caption: caption.trim(),
          price: price.trim() || null,
          username: currentUsername || "user",
        })
        .select()
        .single()

      if (insertError) {
        throw insertError
      }

      // STEP 5: SEND POST NOTIFICATION
      try {
        await fetch("/api/notifications", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            type: "post",
            content_id: newPost.id,
          }),
        })
      } catch (notificationError) {
        console.warn("Post notification could not be sent:", notificationError)
      }

      setShowUpload(false)
      setSelectedFile(null)
      setCaption("")
      setPrice("")

      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }

      setNotice("Your post was uploaded successfully!")
      await loadPosts()
    } catch (err: any) {
      console.error("Post upload error:", err)
      setNotice(err.message || "Upload failed. Please try again.")
    } finally {
      setUploading(false)
    }
  }

  // FEED FILTERING (SEARCH + TAB)
  const filteredPosts = posts.filter((post) => {
    const searchText = search.trim().toLowerCase()

    const matchesSearch =
      !searchText ||
      String(post.caption || "").toLowerCase().includes(searchText) ||
      String(post.username || "").toLowerCase().includes(searchText) ||
      String(post.price || "").toLowerCase().includes(searchText)

    if (!matchesSearch) return false
        if (blockedIds.has(String(post.user_id))) return false
    if (activeFeed === "Photos") {
      return getMediaType(post) === "image"
    }

    if (activeFeed === "Videos") {
      return getMediaType(post) === "video"
    }

    if (activeFeed === "Shop") {
      return (
        post.price !== null &&
        post.price !== undefined &&
        String(post.price).trim() !== ""
      )
    }

    // FOR YOU = mixed photo + video feed
    return true
  })
    // OPEN NOTIFICATIONS
  const openNotifications = async () => {
    setShowNotif(true)
    await Promise.all([loadNotifications(), loadSuggestions()])
  }

  // OPEN MESSAGES
  const openMessages = () => {
    router.push("/messages")
  }

  // MARK ALL NOTIFICATIONS AS READ
  const markAllNotificationsRead = async () => {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          markAll: true,
        }),
      })

      if (!response.ok) {
        throw new Error("Could not update notifications")
      }

      setNotifications((old) =>
        old.map((item) => ({
          ...item,
          read: true,
          is_read: true,
        }))
      )
    } catch (err: any) {
      setNotifError(err.message || "Update failed")
    }
  }

  // MARK SINGLE NOTIFICATION AS READ
  const markNotificationRead = async (item: any) => {
    try {
      const response = await fetch("/api/notifications", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id: item.id,
        }),
      })

      if (!response.ok) {
        throw new Error("Could not update notification")
      }

      setNotifications((old) =>
        old.map((notification) =>
          notification.id === item.id
            ? {
                ...notification,
                read: true,
                is_read: true,
              }
            : notification
        )
      )
    } catch (err: any) {
      setNotifError(err.message || "Update failed")
    }
  }

  // FOLLOW BACK FROM NOTIFICATION
  const toggleFollowBack = async (item: any) => {
    const wasFollowing = !!item.is_following_back

    const setFollowState = (value: boolean) =>
      setNotifications((old) =>
        old.map((n) =>
          n.actor_id === item.actor_id && n.type === "follow"
            ? { ...n, is_following_back: value }
            : n
        )
      )

    // Optimistic update
    setFollowState(!wasFollowing)

    try {
      const res = await fetch("/api/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ following: item.actor_id }),
      })
      if (!res.ok) throw new Error("Follow failed")
    } catch {
      // Error vasthe revert
      setFollowState(wasFollowing)
    }
  }

  // LOAD SUGGESTIONS
  const loadSuggestions = async () => {
    try {
      const res = await fetch("/api/suggestions", { cache: "no-store" })
      if (!res.ok) return
      const data = await res.json()
      setSuggestions(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error("Suggestions error:", err)
    }
  }

  // FOLLOW FROM SUGGESTIONS
  const toggleSuggestion = async (userId: string) => {
    const wasFollowing = !!suggestFollowMap[userId]
    setSuggestFollowMap((prev) => ({ ...prev, [userId]: !wasFollowing }))

    try {
      const res = await fetch("/api/follow", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ following: userId }),
      })
      if (!res.ok) throw new Error("Follow failed")
    } catch {
      setSuggestFollowMap((prev) => ({ ...prev, [userId]: wasFollowing }))
    }
  }

  // UNREAD NOTIFICATION COUNT
  const unreadCount = notifications.filter(
    (item: any) => !item.read && !item.is_read
  ).length

  return (
    <main className="min-h-screen bg-white pb-24 text-[#262626]">
            {/* TOP HEADER */}
      <header
        className={`sticky top-0 z-40 border-b border-slate-100 bg-white transition-transform duration-300 ${
          showHeader ? "translate-y-0" : "-translate-y-full"
        }`}
      >
        <div className="mx-auto grid max-w-[600px] grid-cols-3 items-center px-4 py-3">
          {/* CREATE POST (+) */}
          <button
            type="button"
            onClick={openUpload}
            aria-label="Create post"
            className="flex h-9 w-9 items-center justify-start text-[#262626]"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>

          {/* CHITPIX NAME */}
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="justify-self-center"
          >
            <h1 className="bg-gradient-to-r from-fuchsia-600 to-orange-500 bg-clip-text text-2xl font-black tracking-tight text-transparent">
              ChitPix
            </h1>
          </button>

          {/* NOTIFICATIONS (HEART) */}
          <button
            type="button"
            onClick={openNotifications}
            aria-label="Notifications"
            className="relative ml-auto flex h-9 w-9 items-center justify-end text-[#262626]"
          >
            <ChitIcon name="heart" size={26} />
            {unreadCount > 0 && (
              <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white">
                {unreadCount > 9 ? "9+" : unreadCount}
              </span>
            )}
          </button>
        </div>
      </header>
            <div className="mx-auto max-w-[600px]">
        {/* STORIES */}
                <section data-noswipe className="mb-3 overflow-hidden border-y border-slate-100 bg-white py-3">
          <div className="mb-2 flex items-center justify-between px-4">
            <h2 className="text-sm font-extrabold text-slate-900">Stories</h2>
            <p className="text-[11px] font-medium text-slate-400">
              Moments from your people
            </p>
          </div>

          <Stories />
        </section>

        {/* UPLOAD NOTICE */}
        {notice && (
          <div className="mx-4 mb-3 flex items-center justify-between rounded-2xl border border-fuchsia-100 bg-fuchsia-50 px-4 py-3">
            <p className="text-sm font-medium text-fuchsia-700">{notice}</p>
            <button
              type="button"
              onClick={() => setNotice("")}
              className="ml-3 font-bold text-fuchsia-700"
            >
              ×
            </button>
          </div>
        )}

        {/* FEED CONTENT */}
        <section className="pt-2">
          {loading && posts.length === 0 ? (
            <div className="space-y-4">
              {[1, 2].map((item) => (
                <div
                  key={item}
                  className="animate-pulse overflow-hidden bg-white p-4"
                >
                  <div className="mb-4 flex items-center gap-3">
                    <div className="h-8 w-8 rounded-full bg-slate-200" />
                    <div className="space-y-2">
                      <div className="h-3 w-28 rounded bg-slate-200" />
                      <div className="h-2 w-20 rounded bg-slate-100" />
                    </div>
                  </div>
                  <div className="aspect-square bg-slate-200" />
                  <div className="mt-4 h-3 w-2/3 rounded bg-slate-200" />
                </div>
              ))}
            </div>
          ) : error && posts.length === 0 ? (
            <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
              <p className="font-bold text-slate-800">Feed load avvaledu</p>
              <p className="mt-2 text-sm text-slate-500">{error}</p>
              <button
                type="button"
                onClick={refreshFeed}
                className="mt-4 rounded-full bg-fuchsia-600 px-5 py-2.5 text-sm font-bold text-white"
              >
                Try again
              </button>
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="rounded-3xl border border-slate-100 bg-white px-6 py-12 text-center shadow-sm">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-3xl bg-fuchsia-50 text-3xl">
                {search ? "🔍" : "📸"}
              </div>
              <h3 className="text-lg font-black text-slate-900">
                {search ? "No results found" : "No posts yet"}
              </h3>
              <p className="mt-2 text-sm text-slate-500">
                {search
                  ? "Try another search keyword."
                  : "Be the first to share a moment on ChitPix!"}
              </p>
              {!search && (
                <button
                  type="button"
                  onClick={openUpload}
                  className="mt-5 rounded-full bg-gradient-to-r from-fuchsia-600 to-pink-500 px-6 py-3 text-sm font-bold text-white"
                >
                  + Create first post
                </button>
              )}
            </div>
          ) : (
            <div>
              {filteredPosts.map((post, index) => (
                <PostCard
                  key={post.id}
                  post={post}
                  index={index}
                  currentUserId={currentUserId}
                  currentUserName={currentUsername}
                  onRefresh={refreshFeed}
                />
              ))}
            </div>
          )}
        </section>

        {/* HIDDEN FILE INPUT */}
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          className="hidden"
          onChange={handleFileSelect}
        />

        {/* CREATE POST MODAL */}
        {showUpload && (
          <div
            className="fixed inset-0 z-[99990] flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
            onClick={() => {
              if (!uploading) setShowUpload(false)
            }}
          >
            <section
              className="max-h-[92dvh] w-full max-w-[480px] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mx-auto mb-4 h-1 w-12 rounded-full bg-slate-200 sm:hidden" />

              <div className="mb-5 flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-black text-slate-900">Create post</h2>
                  <p className="mt-1 text-xs text-slate-500">
                    Share your moment with ChitPix
                  </p>
                </div>

                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => setShowUpload(false)}
                  className="rounded-full bg-slate-100 p-2 text-slate-600 disabled:opacity-40"
                  aria-label="Close upload"
                >
                  <ChitIcon name="close" size={21} />
                </button>
              </div>

              <form onSubmit={handleUpload} className="space-y-4">
                {/* MEDIA PICKER */}
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="flex min-h-[210px] w-full flex-col items-center justify-center overflow-hidden rounded-3xl border-2 border-dashed border-fuchsia-200 bg-fuchsia-50 p-4 text-center"
                >
                  {selectedFile ? (
                    <>
                      {selectedFile.type.startsWith("video/") ? (
                        <video
                          src={URL.createObjectURL(selectedFile)}
                          controls
                          playsInline
                          className="max-h-[260px] w-full rounded-2xl object-contain"
                        />
                      ) : (
                        <img
                          src={URL.createObjectURL(selectedFile)}
                          alt="Selected preview"
                          className="max-h-[260px] w-full rounded-2xl object-contain"
                        />
                      )}

                      <p className="mt-3 max-w-full truncate text-sm font-bold text-fuchsia-700">
                        {selectedFile.name}
                      </p>
                      <span className="mt-1 text-xs text-slate-500">
                        Tap to change media
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-2xl bg-white text-3xl shadow-sm">
                        📸
                      </div>
                      <p className="font-bold text-slate-800">Add photo or video</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Photos up to 15MB · Videos up to 100MB
                      </p>
                    </>
                  )}
                </button>

                {/* CAPTION */}
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Caption
                  </label>
                  <textarea
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    rows={3}
                    maxLength={2200}
                    placeholder="Write something about your post..."
                    className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm outline-none focus:border-fuchsia-400 focus:ring-2 focus:ring-fuchsia-100"
                  />
                  <p className="mt-1 text-right text-[10px] text-slate-400">
                    {caption.length}/2200
                  </p>
                </div>

                {/* OPTIONAL PRICE */}
                <div>
                  <label className="mb-2 block text-sm font-bold text-slate-800">
                    Product price (optional)
                  </label>
                  <div className="flex items-center rounded-2xl border border-slate-200 bg-slate-50 px-4">
                    <span className="font-bold text-slate-500">₹</span>
                    <input
                      type="number"
                      min="0"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="Enter price"
                      className="w-full bg-transparent p-3 text-sm outline-none"
                    />
                  </div>
                </div>

                {/* UPLOAD ERROR / NOTICE */}
                {notice && (
                  <p className="rounded-xl bg-fuchsia-50 p-3 text-sm text-fuchsia-700">
                    {notice}
                  </p>
                )}

                {/* SUBMIT */}
                <button
                  type="submit"
                  disabled={!selectedFile || uploading}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-fuchsia-600 to-pink-500 p-4 text-sm font-black text-white shadow-lg shadow-pink-200 disabled:opacity-50"
                >
                  {uploading ? (
                    <>
                      <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />
                      Uploading...
                    </>
                  ) : (
                    "Share on ChitPix"
                  )}
                </button>
              </form>
            </section>
          </div>
        )}
                      {/* NOTIFICATIONS SCREEN (Instagram style) */}
        {showNotif && (
          <div className="fixed inset-0 z-[99995] overflow-y-auto bg-white">
            <div className="mx-auto min-h-screen max-w-[600px] bg-white">
              <header className="sticky top-0 z-10 flex items-center justify-between bg-white px-4 py-5">
                <div className="flex items-center gap-6">
                  <button
                    type="button"
                    onClick={() => setShowNotif(false)}
                    aria-label="Back"
                    className="p-1 text-[#262626]"
                  >
                    <svg
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M19 12H5M12 19l-7-7 7-7" />
                    </svg>
                  </button>
                  <h2 className="text-[22px] font-bold text-[#262626]">
                    Notifications
                  </h2>
                </div>

                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="text-[15px] font-medium text-[#0095F6]"
                  >
                    Mark all read
                  </button>
                )}
              </header>
                            <div className="sticky top-[76px] z-10 flex gap-2 overflow-x-auto bg-white px-4 pb-3">
                {NOTIF_TABS.map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setNotifTab(tab.key)}
                    className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold ${
                      notifTab === tab.key
                        ? "bg-[#262626] text-white"
                        : "bg-[#EFEFEF] text-[#262626]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <div className="pb-10">
                {notifError && (
                  <p className="mx-4 mb-3 rounded-xl bg-red-50 p-3 text-sm text-red-600">
                    {notifError}
                  </p>
                )}

                {notifLoading ? (
                  <div className="py-16 text-center text-sm text-[#8E8E8E]">
                    Loading notifications...
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="py-20 text-center">
                    <h3 className="font-bold text-[#262626]">
                      No notifications yet
                    </h3>
                    <p className="mt-2 text-sm text-[#8E8E8E]">
                      When people interact with you, it will show up here.
                    </p>
                  </div>
                                ) : groupNotifications(
                    notifications.filter((n: any) => notifTabMatches(notifTab, n.type))
                  ).length === 0 ? (
                  <div className="py-20 text-center">
                    <h3 className="font-bold text-[#262626]">
                      {notifTab === "likes"
                        ? "No likes yet"
                        : notifTab === "comments"
                        ? "No comments yet"
                        : notifTab === "follows"
                        ? "No new followers yet"
                        : notifTab === "mentions"
                        ? "No mentions yet"
                        : "No notifications yet"}
                    </h3>
                    <p className="mt-2 text-sm text-[#8E8E8E]">
                      Activity will show up here.
                    </p>
                  </div>
                ) : (
                                    groupNotifications(
                    notifications.filter((n: any) => notifTabMatches(notifTab, n.type))
                  ).map((group) => (
                    <section key={group.label}>
                      <h3 className="px-4 pb-2 pt-4 text-[16px] font-bold text-[#262626]">
                        {group.label}
                      </h3>

                      {group.rows.map((item: any) => {
                        const unread = !item.read && !item.is_read
                        const name =
                          item.actor_username || item.username || "ChitPix"
                        const avatar =
                          item.actor_avatar ||
                          item.actor_avatar_url ||
                          item.avatar_url

                        const openProfile = async () => {
                          await markNotificationRead(item)
                                                    if (
                            item.type === "story_like" ||
                            item.type === "story_reply"
                          ) {
                            setShowNotif(false)
                            window.dispatchEvent(
                              new CustomEvent("chitpix:open-story", {
                                detail: { storyId: String(item.content_id || "") },
                              })
                            )
                            return
                                                    }
                          if (item.actor_username || item.username) {
                            setShowNotif(false)
                            router.push(
                              `/profile/${encodeURIComponent(
                                item.actor_username || item.username
                              )}`
                            )
                          }
                        }
                                                const isLikeType =
                          item.type === "like" || item.type === "story_like"
                        const likeCount = isLikeType
                          ? notifications.filter(
                              (n: any) =>
                                n.type === item.type &&
                                n.content_id === item.content_id
                            ).length
                          : 0
                        return (
                          <div
                            key={item.id}
                            className={`flex items-center gap-3 px-4 py-3 ${
                              unread ? "bg-[#EFF8FF]" : "bg-white"
                            }`}
                          >
                              {unread && (
                              <span
                                aria-label="Unread"
                                className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#0095F6]"
                              />
                            )}
                            <button
                              type="button"
                              onClick={openProfile}
                              className="flex min-w-0 flex-1 items-center gap-3 text-left"
                            >
                              <RingAvatar
                                src={avatar}
                                name={name}
                                hasStory={hasStoryRing(item.actor_id)}
                              />

                              <p className="min-w-0 text-[14px] leading-snug text-[#262626]">
                                <span className="font-semibold">{name}</span>{" "}
                                {item.group_count > 1 ? `and ${item.group_count - 1} others ` : ""}
                                {getNotificationText(item)}{" "}
                                <span className="text-[#8E8E8E]">
                                  {notificationTimeAgo(item.created_at)}
                                </span>
                                                                {item.preview && (
                                  <span className="mt-0.5 block truncate text-[13px] text-[#8E8E8E]">
                                    {String(item.preview).length > 60
                                      ? `${String(item.preview).slice(0, 60)}...`
                                      : String(item.preview)}
                                  </span>
                                )}
                              </p>
                            </button>
                                                         {isLikeType && (
                              <div className="flex shrink-0 items-center gap-1">
                                <svg
                                  width="20"
                                  height="20"
                                  viewBox="0 0 24 24"
                                  fill="#ED4956"
                                  aria-label="Like"
                                >
                                  <path d="M12 21s-7.5-4.6-9.5-9.1C1.2 8.6 3.2 5 6.6 5c2.1 0 3.4 1.2 4.4 2.6C12 6.2 13.3 5 15.4 5c3.4 0 5.4 3.6 4.1 6.9C19.5 16.4 12 21 12 21z" />
                                </svg>
                                {likeCount > 1 && (
                                  <span className="text-[13px] font-semibold text-[#262626]">
                                    {likeCount}
                                  </span>
                                )}
                              </div>
                            )}
                            {item.type === "follow" ? (
                              <button
                                type="button"
                                onClick={() => toggleFollowBack(item)}
                                className={`shrink-0 rounded-lg px-4 py-1.5 text-[13px] font-semibold ${
                                  item.is_following_back
                                    ? "bg-[#EFEFEF] text-[#262626]"
                                    : "bg-[#0095F6] text-white"
                                }`}
                              >
                                {item.is_following_back
                                  ? "Following"
                                  : "Follow back"}
                              </button>
                            ) : item.thumb_url ? (
                              /\.(mp4|webm|mov|m4v)(\?|$)/i.test(item.thumb_url) ? (
                                <video
                                  src={item.thumb_url}
                                  muted
                                  playsInline
                                  preload="metadata"
                                  className="h-11 w-11 shrink-0 rounded-md object-cover"
                                />
                              ) : (
                                <img
                                  src={item.thumb_url}
                                  alt=""
                                  className="h-11 w-11 shrink-0 rounded-md object-cover"
                                />
                              )
                            ) : null}
                          </div>
                        )
                      })}
                    </section>
                  ))
                )}

                {suggestions.length > 0 && (
                  <section>
                    <h3 className="px-4 pb-2 pt-5 text-[16px] font-bold text-[#262626]">
                      Suggested for you
                    </h3>

                    {suggestions.map((s: any) => {
                      const followed = !!suggestFollowMap[s.id]
                      const sName = s.username || "user"
                      const avatarSrc = fixAvatarUrl(s.avatar_url)

                      return (
                        <div
                          key={s.id}
                          className="flex items-center gap-3 px-4 py-3"
                        >
                          <RingAvatar
                            src={avatarSrc}
                            name={sName}
                            hasStory={hasStoryRing(s.id)}
                          />

                          <div className="min-w-0 flex-1">
                            <p className="truncate text-[14px] font-semibold text-[#262626]">
                              {sName}
                            </p>
                            <p className="truncate text-[12px] text-[#8E8E8E]">
                              {s.full_name || "Suggested for you"}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => toggleSuggestion(s.id)}
                            className={`shrink-0 rounded-lg px-4 py-1.5 text-[13px] font-semibold ${
                              followed
                                ? "bg-[#EFEFEF] text-[#262626]"
                                : "bg-[#0095F6] text-white"
                            }`}
                          >
                            {followed ? "Following" : "Follow"}
                          </button>
                        </div>
                      )
                    })}
                  </section>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM NAVIGATION */}
      <BottomNav />
    </main>
  )
}
