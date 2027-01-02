// @ts-nocheck
"use client"

import { useState, useEffect, useRef, useCallback } from "react"
import { Component, type ReactNode } from "react"
import { supabase } from "../../lib/supabase"
import {
  Heart,
  Send,
  Download,
  Pin,
  MoreHorizontal,
  Eye,
  Share2,
  Link2,
  Pause,
  Play,
  Trash2,
  Flag,
} from "lucide-react"
import {
  HeartBurst,
  FloatingReactions,
  PopCount,
} from "../components/StoryEffects"
const QUICK_REACTIONS = ["❤️", "🙌", "🔥", "😢", "😮", "😂"]
const R2_PUBLIC =
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
  "https://pub-62904f82f9ea4d4ebf8da6283b4e5e65.r2.dev"

function getStoryImage(story: any) {
  const value =
    story?.image_url ||
    story?.url ||
    story?.image ||
    story?.publicUrl ||
    story?.video_url ||
    ""

  if (!value) return ""

  if (/^https?:\/\//i.test(value)) return value

  const path = String(value).replace(/^\/+/, "")

  return `${R2_PUBLIC.replace(/\/$/, "")}/${
    path.startsWith("stories/") ? path : `stories/${path}`
  }`
}

function cleanUsername(value: any) {
  return String(value || "").trim().replace(/^@/, "").toLowerCase()
}

  function StoryViewerInner({
  users = [],
  startIndex = 0,
  startStoryIndex = 0,
  onClose,
}: any) {
  const [userIdx, setUserIdx] = useState(startIndex || 0)
  const [storyIdx, setStoryIdx] = useState(startStoryIndex || 0)
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0)

  const [username, setUsername] = useState("")
  const [currentUserId, setCurrentUserId] = useState("")
  const [authReady, setAuthReady] = useState(false)

  const [liked, setLiked] = useState<any>({})
  const [likeCounts, setLikeCounts] = useState<any>({})
  const [likeBusy, setLikeBusy] = useState<any>({})
    const likeVersion = useRef(0)
  const [showSeenList, setShowSeenList] = useState(false)
     const [showInsights, setShowInsights] = useState(false)
    const [viewers, setViewers] = useState<any[]>([])
  const swipeStartY = useRef(0)
  
    const [burstKey, setBurstKey] = useState(0)
  const [floats, setFloats] = useState<{ id: number; emoji: string }[]>([])

  const addFloat = (emoji: string) => {
    const id = Date.now() + Math.random()
    setFloats((old) => [...old, { id, emoji }])
    setTimeout(() => setFloats((old) => old.filter((f) => f.id !== id)), 1400)
  }
  const [showMore, setShowMore] = useState(false)
  const [reply, setReply] = useState("")
  const [status, setStatus] = useState("")
  const [viewCounts, setViewCounts] = useState<any>({})

  const timerRef = useRef<any>(null)
  const startedAtRef = useRef(0)
  const elapsedRef = useRef(0)
  const durationRef = useRef(7000)

  // CURRENT USER AND STORY
  const currentUser = users?.[userIdx]
  const currentStory = currentUser?.stories?.[storyIdx]

  const storyId = String(currentStory?.id || "")
    useEffect(() => {
    if (!showSeenList || !storyId) return
    fetch(`/api/story_views?storyId=${encodeURIComponent(storyId)}`, {
      cache: "no-store",
    })
      .then((res) => res.json())
      .then((data) =>
        setViewers(Array.isArray(data.viewers) ? data.viewers : [])
      )
      .catch(() => setViewers([]))
  }, [showSeenList, storyId])
  const storyImage = getStoryImage(currentStory)

  const owner = cleanUsername(
    currentUser?.username || currentStory?.username
  )

  const ownerId = String(
    currentUser?.user_id ||
    currentStory?.user_id ||
    ""
  )

  const isOwnStory =
    !!currentUserId &&
    !!ownerId &&
    currentUserId === ownerId

  // GET LOGGED-IN USER
  useEffect(() => {
    let active = true

    const loadUsername = async () => {
      try {
        const { data, error } = await supabase.auth.getUser()

        if (error) throw error

        const user = data?.user

        if (!user) {
          if (active) {
            setUsername("")
            setCurrentUserId("")
            setAuthReady(true)
          }
          return
        }

        const { data: profile, error: profileError } =
          await supabase
            .from("profiles")
            .select("username")
            .eq("id", user.id)
            .maybeSingle()

        if (profileError) {
          console.error("Story profile load failed:", profileError)
        }

        const name = cleanUsername(
          profile?.username ||
          user.user_metadata?.username ||
          user.email?.split("@")[0] ||
          ""
        )

        if (active) {
          setCurrentUserId(user.id)
          setUsername(name)
          setAuthReady(true)
        }

      } catch (error) {
        console.error("Story login check failed:", error)

        if (active) setAuthReady(true)
      }
    }

    loadUsername()

    const { data: listener } =
      supabase.auth.onAuthStateChange(() => {
        loadUsername()
      })

    return () => {
      active = false
      listener?.subscription?.unsubscribe()
    }
  }, [])

  // STOP STORY TIMER
  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  // CLOSE VIEWER
  const close = useCallback(() => {
    stopTimer()

    if (typeof onClose === "function") {
      onClose()
    }
  }, [onClose, stopTimer])

  // NEXT STORY
  const goNext = useCallback(() => {
    stopTimer()

    elapsedRef.current = 0
    setProgress(0)

    const storyCount = currentUser?.stories?.length || 0

    if (storyIdx < storyCount - 1) {
      setStoryIdx((n: number) => n + 1)
    } else if (userIdx < users.length - 1) {
      setUserIdx((n: number) => n + 1)
      setStoryIdx(0)
    } else {
      close()
    }
  }, [
    close,
    currentUser,
    storyIdx,
    userIdx,
    users.length,
    stopTimer,
  ])

  // PREVIOUS STORY
  const goPrev = useCallback(() => {
    stopTimer()

    elapsedRef.current = 0
    setProgress(0)

    if (storyIdx > 0) {
      setStoryIdx((n: number) => n - 1)
    } else if (userIdx > 0) {
      const previousStories =
        users[userIdx - 1]?.stories || []

      setUserIdx((n: number) => n - 1)

      setStoryIdx(
        Math.max(0, previousStories.length - 1)
      )
    }
  }, [storyIdx, userIdx, users, stopTimer])

  // LOAD STORY LIKES
  useEffect(() => {
        if (!storyId || !username) return

    let active = true
        const version = likeVersion.current
    const loadLikes = async () => {
      try {
        const query = new URLSearchParams({ storyId })

        if (username) {
          query.set("username", username)
        }

        const res = await fetch(
          `/api/story-likes?${query}`,
          { cache: "no-store" }
        )

        const data = await res.json()

        if (!res.ok) {
          throw new Error(data.error || "Likes load failed")
        }

        if (!active) return
                if (version !== likeVersion.current) return
        setLikeCounts((old: any) => ({
          ...old,
          [storyId]: Number(data.count || 0),
        }))

        setLiked((old: any) => ({
          ...old,
          [storyId]: !!data.liked,
        }))

      } catch (error) {
        console.error("Story likes load failed:", error)
      }
    }

    loadLikes()

    return () => {
      active = false
    }
  }, [storyId, username])

  // REGISTER STORY VIEW
  useEffect(() => {
    if (!storyId || !username) return

    let active = true

    const registerView = async () => {
      try {
        const res = await fetch("/api/story_views", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username,
            storyId,
            storyOwner: owner,
          }),
        })

        const data = await res.json().catch(() => ({}))

        if (
          active &&
          res.ok &&
          typeof data.count === "number"
        ) {
          setViewCounts((old: any) => ({
            ...old,
            [storyId]: data.count,
          }))
        }

      } catch (error) {
        console.error("Story view save failed:", error)
      }
    }

    registerView()

    return () => {
      active = false
    }
  }, [storyId, username, owner])

  // STORY AUTO PLAY TIMER
  useEffect(() => {
    if (!currentStory || paused || showSeenList || showMore) {
      stopTimer()
      return
    }

    startedAtRef.current = Date.now()

    timerRef.current = setInterval(() => {
      const elapsed =
        elapsedRef.current +
        Date.now() -
        startedAtRef.current

      const nextProgress = Math.min(
        (elapsed / durationRef.current) * 100,
        100
      )

      setProgress(nextProgress)

      if (elapsed >= durationRef.current) {
        stopTimer()
        goNext()
      }
    }, 50)

    return () => stopTimer()

  }, [
    currentStory,
    paused,
    showSeenList,
    showMore,
    storyId,
    goNext,
    stopTimer,
  ])

  // PAUSE / RESUME
  const togglePause = () => {
    if (!paused) {
      elapsedRef.current =
        (progress / 100) * durationRef.current
    }

    setPaused((value: boolean) => !value)
  }

  // LIKE STORY
  const toggleLike = async () => {
    if (!storyId) return

    if (!authReady || !username) {
      setStatus("Like cheyyadaniki Gmail tho login avvali.")
      return
    }

    if (likeBusy[storyId]) return
    likeVersion.current += 1
    const wasLiked = !!liked[storyId]
    const previousCount = Number(likeCounts[storyId] || 0)

    setLikeBusy((old: any) => ({
      ...old,
      [storyId]: true,
    }))

    setLiked((old: any) => ({
      ...old,
      [storyId]: !wasLiked,
    }))

    setLikeCounts((old: any) => ({
      ...old,
      [storyId]: Math.max(
        0,
        previousCount + (wasLiked ? -1 : 1)
      ),
    }))

    setStatus("")

    try {
      const res = await fetch("/api/story-likes", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          storyId,
          username,
          storyOwner: owner,
        }),
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Like save avvaledu")
      }

      setLiked((old: any) => ({
        ...old,
        [storyId]: data.action === "liked",
      }))

      setLikeCounts((old: any) => ({
        ...old,
        [storyId]: Number(data.count ?? previousCount),
      }))

    } catch (error: any) {
      setLiked((old: any) => ({
        ...old,
        [storyId]: wasLiked,
      }))

      setLikeCounts((old: any) => ({
        ...old,
        [storyId]: previousCount,
      }))

      setStatus(error.message || "Like save avvaledu.")

    } finally {
      setLikeBusy((old: any) => ({
        ...old,
        [storyId]: false,
      }))
    }
   }
       
  // SEND STORY REPLY
  const sendReply = async () => {
    const message = reply.trim()

    if (!message) return

    if (!authReady || !username) {
      setStatus("Reply pampadaniki Gmail tho login avvali.")
      return
    }

    if (!storyId) {
      setStatus("Story ID dorakaledu.")
      return
    }

    try {
      setStatus("Reply sending...")

      const res = await fetch("/api/story-replies", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          storyId,
          username,
          storyOwner: owner,
          message,
        }),
      })

      const data = await res.json()

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Reply save avvaledu.")
      }

      setReply("")
      setStatus("Reply sent successfully!")

    } catch (error: any) {
      setStatus(error.message || "Reply pampadam fail ayindi.")
    }
  }

  // SHARE STORY
  const shareStory = async () => {
    if (!storyImage) {
      setStatus("Story URL dorakaledu.")
      return
    }

    try {
      if (navigator.share) {
        await navigator.share({
          title: `${owner || "ChitPix"} story`,
          text: `ChitPix story by ${owner || "user"}`,
          url: storyImage,
        })
      } else {
        await navigator.clipboard.writeText(storyImage)
        setStatus("Story link copied.")
      }
    } catch (error: any) {
      if (error?.name !== "AbortError") {
        setStatus("Share cheyyalekapoyanu.")
      }
    }
  }

  // DOWNLOAD STORY
  const downloadStory = async () => {
    if (!storyImage) {
      setStatus("Story URL dorakaledu.")
      return
    }

    try {
      setStatus("Download preparing...")

      const response = await fetch(storyImage)

      if (!response.ok) {
        throw new Error("Media download failed")
      }

      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const link = document.createElement("a")

      link.href = objectUrl
      link.download = `chitpix-story-${storyId || Date.now()}`
      document.body.appendChild(link)
      link.click()
      link.remove()

      URL.revokeObjectURL(objectUrl)

      setStatus("Download started.")

    } catch (error) {
      console.error("Story download failed:", error)

      window.open(storyImage, "_blank", "noopener,noreferrer")

      setStatus("Story open chesanu. Download option browser lo try cheyyi.")
    }
  }

  // CONVERT STORY TO POST
  const convertToPost = async () => {
    if (!storyImage) {
      setStatus("Story URL dorakaledu.")
      return
    }

    if (!authReady || !currentUserId || !username) {
      setStatus("Post cheyyadaniki Gmail tho login avvali.")
      return
    }

    try {
      setStatus("Post create chestunnanu...")

      const { data, error } = await supabase
        .from("posts")
        .insert({
          user_id: currentUserId,
          image_url: storyImage,
          r2_url: storyImage,
          caption: String(currentStory?.caption || "").trim(),
          price: null,
          username,
        })
        .select("*")
        .single()

      if (error) throw error

      setStatus("Post create ayyindi! Feed refresh chesi check cheyyi.")

    } catch (error: any) {
      console.error("Story to post failed:", error)
      setStatus(error?.message || "Post create avvaledu.")
    }
  }

  // DELETE OWN STORY
  const deleteStory = async () => {
    if (!isOwnStory) {
      setStatus("Mee story matrame delete cheyyagalru.")
      return
    }

    if (!window.confirm("Ee story delete cheyyala?")) return

    try {
      const res = await fetch(
        `/api/stories?id=${encodeURIComponent(storyId)}`,
        { method: "DELETE" }
      )

      const data = await res.json().catch(() => ({}))

      if (!res.ok || data.success === false) {
        throw new Error(data.error || "Story delete avvaledu")
      }

      setStatus("Story deleted.")
      goNext()

    } catch (error: any) {
      setStatus(error.message || "Story delete avvaledu.")
    }
  }

  // CHECK CURRENT STORY
  if (!currentStory || !currentUser) return null

  const isVideo =
    currentStory.type === "video" ||
    currentStory.type === "reel" ||
    !!currentStory.video_url ||
    /\.(mp4|webm|mov)(\?|$)/i.test(storyImage)
    const timeAgo = (iso: string) => {
    const minutes = Math.floor(
      Math.max(0, Date.now() - new Date(iso).getTime()) / 60000
    )
    if (minutes < 1) return "ippude"
    if (minutes < 60) return `${minutes}m`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h`
    return `${Math.floor(hours / 24)}d`
    }
  const displayedViews = Number(
    viewCounts[storyId] ?? currentStory.views ?? 0
  )

  return (
    <div className="fixed inset-0 z-[99999] bg-black text-white flex flex-col w-full max-w-[480px] mx-auto overflow-hidden">

      {/* STORY PROGRESS BARS */}

      <div className="absolute top-0 left-0 right-0 z-30 flex gap-1 p-2">
        {(currentUser.stories || []).map((_: any, i: number) => (
          <div
            key={i}
            className="flex-1 h-1 bg-white/30 rounded-full overflow-hidden"
          >
            <div
              className="h-full bg-white"
              style={{
                width:
                  i < storyIdx
                    ? "100%"
                    : i === storyIdx
                    ? `${progress}%`
                    : "0%",
              }}
            />
          </div>
        ))}
      </div>

      {/* TOP PROFILE BAR */}

      <div className="absolute top-4 left-0 right-0 z-30 flex justify-between items-center px-3 pt-5">

        <button
          type="button"
          onClick={() => {
            setPaused(true)
            window.location.href =
              `/profile/${encodeURIComponent(owner)}`
          }}
          className="flex items-center gap-2 text-left"
        >
          <img
            src={currentUser.avatar || currentStory.avatar_url || ""}
            className="w-9 h-9 rounded-full object-cover"
            alt=""
          />

          <span>
            <span className="block text-sm font-bold">
              {owner || "user"} {currentUser.verified ? "👑" : ""}
            </span>

            <span className="block text-[10px] text-white/70">
              Story · {likeCounts[storyId] || 0} likes
            </span>
          </span>
        </button>

        <div className="flex items-center gap-3">

          <button
            type="button"
            onClick={togglePause}
            aria-label={paused ? "Resume" : "Pause"}
          >
            {paused ? "▶️" : "⏸️"}
          </button>

          <button
            type="button"
            onClick={close}
            className="text-2xl"
            aria-label="Close"
          >
            ×
          </button>

        </div>
      </div>

      {/* STORY MEDIA */}

            <div
        className="flex-1 relative flex items-center justify-center bg-zinc-950"
        onDoubleClick={() => {
          if (!isOwnStory && !liked[storyId]) toggleLike()
          setBurstKey(Date.now())
        }}
               onTouchStart={(e: any) => {
          swipeStartY.current = e.touches[0].clientY
        }}
        onTouchEnd={(e: any) => {
          const dy = e.changedTouches[0].clientY - swipeStartY.current
          if (dy < -80 && isOwnStory) setShowSeenList(true)
          if (dy > 120 && !showSeenList && !showMore) close()
        }}
      >

        {storyImage ? (
          isVideo ? (
            <video
              key={storyImage}
              src={storyImage}
              className="max-w-full max-h-full object-contain"
              controls
              autoPlay
              playsInline
            />
          ) : (
            <img
              key={storyImage}
              src={storyImage}
              alt="Story"
              className="max-w-full max-h-full object-contain"
              onError={() =>
                setStatus("Story photo load avvaledu. URL check cheyyali.")
              }
            />
          )
        ) : (
          <p className="text-sm text-white/70">
            Story photo URL dorakaledu.
          </p>
        )}

        {/* PREVIOUS STORY */}

        <button
          type="button"
          aria-label="Previous story"
          onClick={goPrev}
          className="absolute left-0 top-1/4 bottom-1/4 w-1/5 z-10"
        />

        {/* NEXT STORY */}

        <button
          type="button"
          aria-label="Next story"
          onClick={goNext}
          className="absolute right-0 top-1/4 bottom-1/4 w-1/5 z-10"
        />

        {/* CAPTION */}

                <div className={`absolute top-[30%] left-3 bg-black/60 rounded-full px-3 py-1 text-xs pointer-events-none ${currentStory.caption ? "" : "hidden"}`}>
          {currentStory.caption || ""}
        </div>

                        {/* RIGHT SIDE ACTIONS */}

        <div className="absolute right-3 bottom-28 z-[60] flex flex-col items-center gap-6">
          {!isOwnStory && (
            <button
              type="button"
              onClick={toggleLike}
              disabled={!!likeBusy[storyId]}
              aria-label="Like story"
              className="flex flex-col items-center"
            >
              <Heart
                size={30}
                strokeWidth={1.8}
                className={liked[storyId] ? "fill-red-500 text-red-500" : "text-white"}
              />
              <span className="mt-1 text-xs font-semibold text-white">
                {Number(likeCounts[storyId] || 0)}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={shareStory}
            aria-label="Share"
            className="flex flex-col items-center text-white"
          >
            <Send size={28} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={downloadStory}
            aria-label="Download"
            className="flex flex-col items-center text-white"
          >
            <Download size={28} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={convertToPost}
            aria-label="To post"
            className="flex flex-col items-center text-white"
          >
            <Pin size={28} strokeWidth={1.8} />
          </button>

          <button
            type="button"
            onClick={() => setShowMore(!showMore)}
            aria-label="More"
            className="flex flex-col items-center text-white"
          >
            <MoreHorizontal size={28} strokeWidth={1.8} />
          </button>
        </div>

        {/* HEART ANIMATION */}
                <HeartBurst trigger={burstKey} />
        <FloatingReactions items={floats} />
        {liked[storyId] && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-7xl pointer-events-none">
            ❤️
          </div>
        )}

        {/* STATUS */}

        {status && (
          <div className="absolute top-16 left-3 right-3 z-40 rounded-lg bg-black/80 p-3 text-center text-xs">
            {status}

            <button
              type="button"
              className="ml-3 underline"
              onClick={() => setStatus("")}
            >
              Close
            </button>
          </div>
        )}

      </div>

            {/* BOTTOM BAR */}

      <div className="absolute bottom-0 left-0 right-0 z-[100] px-3 pb-6 pt-6 bg-gradient-to-t from-black/80 to-transparent">
        {isOwnStory ? (
          <button
            type="button"
            onClick={() => setShowSeenList(true)}
            className="flex w-full items-center justify-center gap-2 rounded-full border border-white/30 bg-white/10 px-4 py-3 text-sm font-semibold text-white"
          >
            <Eye size={18} />
            Viewers (<PopCount value={displayedViews} />)
          </button>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-center gap-4">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    addFloat(emoji)
                    setReply(emoji)
                    setPaused(true)
                  }}
                  className="text-2xl active:scale-90"
                  aria-label={`Quick reply ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3">
              <input
                value={reply}
                onChange={(e: any) => setReply(e.target.value)}
                placeholder={`Send message to ${owner || "user"}...`}
                className="min-w-0 flex-1 rounded-full border border-white/40 bg-transparent px-4 py-3 text-sm text-white placeholder:text-white/70 outline-none"
                onFocus={() => setPaused(true)}
                onKeyDown={(e: any) => {
                  if (e.key === "Enter") sendReply()
                }}
              />

              <button
                type="button"
                onClick={sendReply}
                disabled={!reply.trim()}
                aria-label="Send"
                className="text-white disabled:opacity-40"
              >
                <Send size={26} strokeWidth={1.8} />
              </button>

              <span className="flex items-center gap-1 text-xs text-white/80">
                <Eye size={16} />
                                <PopCount value={displayedViews} />
              </span>
            </div>
          </>
        )}
      </div>
            {/* MORE OPTIONS */}

      {showMore && (
        <div
          className="fixed inset-0 z-[150] flex items-end bg-black/60"
          onClick={() => setShowMore(false)}
        >
          <div
            className="mx-auto w-full max-w-[480px] rounded-t-3xl bg-white px-2 pb-6 pt-3 text-black"
            onClick={(e: any) => e.stopPropagation()}
          >
            <div className="mx-auto mb-3 h-1 w-12 rounded-full bg-gray-300" />

            <button
              type="button"
              onClick={() => {
                setPaused(!paused)
                setShowMore(false)
              }}
              className="flex w-full items-center gap-4 px-4 py-3 text-left text-[15px]"
            >
              {paused ? <Play size={22} /> : <Pause size={22} />}
              {paused ? "Resume" : "Pause"}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMore(false)
                shareStory()
              }}
              className="flex w-full items-center gap-4 px-4 py-3 text-left text-[15px]"
            >
              <Share2 size={22} />
              Share
            </button>

            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(window.location.href)
                  setStatus("Link copy ayyindi.")
                } catch {
                  setStatus("Link copy avvaledu.")
                }
                setShowMore(false)
              }}
              className="flex w-full items-center gap-4 px-4 py-3 text-left text-[15px]"
            >
              <Link2 size={22} />
              Copy link
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMore(false)
                downloadStory()
              }}
              className="flex w-full items-center gap-4 px-4 py-3 text-left text-[15px]"
            >
              <Download size={22} />
              Download
            </button>

            <button
              type="button"
              onClick={() => {
                setShowMore(false)
                convertToPost()
              }}
              className="flex w-full items-center gap-4 px-4 py-3 text-left text-[15px]"
            >
              <Pin size={22} />
              Share to post
            </button>

            {isOwnStory ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setShowMore(false)
                    setShowSeenList(true)
                  }}
                  className="flex w-full items-center gap-4 px-4 py-3 text-left text-[15px]"
                >
                  <Eye size={22} />
                  Story viewers ({displayedViews})
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMore(false)
                    deleteStory()
                  }}
                  className="flex w-full items-center gap-4 px-4 py-3 text-left text-[15px] text-red-600"
                >
                  <Trash2 size={22} />
                  Delete story
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setStatus("Report API inka connect cheyyali.")}
                className="flex w-full items-center gap-4 px-4 py-3 text-left text-[15px] text-red-600"
              >
                <Flag size={22} />
                Report story
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowMore(false)}
              className="mt-3 w-full rounded-full bg-black py-3 text-sm font-semibold text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
            {showInsights && (
        <div
          className="fixed inset-0 z-[150] flex items-end bg-black/60"
          onClick={() => setShowInsights(false)}
        >
          <div
            className="mx-auto w-full max-w-[480px] rounded-t-3xl bg-white p-5 text-black"
            onClick={(e: any) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-300" />
            <h2 className="mb-4 text-lg font-bold">Story insights</h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-zinc-100 p-4">
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <Eye size={14} /> Views
                </div>
                <p className="mt-1 text-2xl font-bold">{displayedViews}</p>
              </div>

              <div className="rounded-2xl bg-zinc-100 p-4">
                <div className="flex items-center gap-2 text-xs text-zinc-500">
                  <Heart size={14} /> Likes
                </div>
                <p className="mt-1 text-2xl font-bold">
                  {Number(likeCounts[storyId] || 0)}
                </p>
              </div>

              <div className="rounded-2xl bg-zinc-100 p-4">
                <p className="text-xs text-zinc-500">Like rate</p>
                <p className="mt-1 text-2xl font-bold">
                  {displayedViews > 0
                    ? Math.round(
                        (Number(likeCounts[storyId] || 0) / displayedViews) * 100
                      )
                    : 0}
                  %
                </p>
              </div>

              <div className="rounded-2xl bg-zinc-100 p-4">
                <p className="text-xs text-zinc-500">Top fan</p>
                <p className="mt-1 truncate text-base font-bold">
                  {viewers[0]?.username || "-"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowInsights(false)}
              className="mt-5 w-full rounded-full bg-black py-3 text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* STORY VIEWS */}
      {/* STORY VIEWS */}

            {showSeenList && (
        <div
          className="fixed inset-0 z-[150] flex items-end bg-black/60"
          onClick={() => setShowSeenList(false)}
        >
          <div
            className="mx-auto flex max-h-[75vh] w-full max-w-[480px] flex-col rounded-t-3xl bg-white p-5 text-black"
            onClick={(e: any) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-300" />

            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-bold">Story views</h2>
              <span className="flex items-center gap-1 text-sm text-zinc-500">
                <Eye size={16} />
                {displayedViews}
              </span>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto">
              {viewers.length === 0 ? (
                <p className="py-6 text-center text-sm text-zinc-500">
                  Inka views ledu
                </p>
              ) : (
                viewers.map((v: any, i: number) => (
                  <div key={`${v.username}-${i}`} className="flex items-center gap-3">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-full bg-zinc-200">
                      {v.avatar_url ? (
                        <img
                          src={v.avatar_url}
                          alt={v.username}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm font-bold text-zinc-600">
                          {String(v.username || "?").charAt(0).toUpperCase()}
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{v.username}</p>
                      <p className="text-xs text-zinc-500">{timeAgo(v.viewed_at)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowSeenList(false)}
              className="mt-5 w-full rounded-full bg-black py-3 text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}

    </div>
  )
       }
       class ViewerErrorBoundary extends Component<
  { children: ReactNode; onClose?: () => void },
  { error: string | null }
> {
  state = { error: null as string | null }

  static getDerivedStateFromError(err: any) {
    return { error: String(err?.message || err) }
  }

  componentDidCatch(err: any) {
    console.error("StoryViewer crash:", err)
  }

  render() {
    if (this.state.error) {
      return (
        <div className="fixed inset-0 z-[99999] flex flex-col items-center justify-center gap-4 bg-black p-6 text-center text-white">
          <p className="font-bold">Story open avvaledu</p>
          <p className="break-all text-xs text-white/70">{this.state.error}</p>
          <button
            type="button"
            onClick={() => this.props.onClose?.()}
            className="rounded-full bg-white px-6 py-2 text-black"
          >
            Close
          </button>
        </div>
      )
    }
    return this.props.children
  }
}

export default function StoryViewer(props: any) {
  return (
    <ViewerErrorBoundary onClose={props.onClose}>
      <StoryViewerInner {...props} />
    </ViewerErrorBoundary>
  )
}
