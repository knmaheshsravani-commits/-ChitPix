"use client"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { supabase } from "../../lib/supabase"

export default function BottomNav({
  active,
  activeTab,
  setActiveTab,
  avatar = "",
  onCreate,
  dmUnread = 0,
}: any) {
  const pathname = usePathname()
  const router = useRouter()

  const [profilePhoto, setProfilePhoto] = useState(avatar || "")
  const [isNavHidden, setIsNavHidden] = useState(false)
  const [showCreate, setShowCreate] = useState(false)
  const lastScrollY = useRef(0)

  useEffect(() => {
    let cancelled = false

    const loadPhoto = async () => {
      try {
        if (avatar && !avatar.startsWith("blob:")) {
          setProfilePhoto(avatar)
          return
        }

        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser()

        if (authError || !user) {
          if (!cancelled && !avatar) setProfilePhoto("")
          return
        }

        const { data, error } = await supabase
          .from("profiles")
          .select("avatar_url")
          .eq("id", user.id)
          .maybeSingle()

        if (!error && !cancelled && data?.avatar_url) {
          setProfilePhoto(data.avatar_url)
          return
        }

        const saved = localStorage.getItem("chitpix_profile_photo")

        if (!cancelled) {
          setProfilePhoto(avatar || saved || "")
        }
      } catch (error) {
        console.error("BottomNav profile photo error:", error)

        try {
          const saved = localStorage.getItem("chitpix_profile_photo")
          if (!cancelled) setProfilePhoto(avatar || saved || "")
        } catch {
          if (!cancelled) setProfilePhoto(avatar || "")
        }
      }
    }

    void loadPhoto()

    window.addEventListener("storage", loadPhoto)
    window.addEventListener("chitpix-profile-photo-updated", loadPhoto)

    return () => {
      cancelled = true
      window.removeEventListener("storage", loadPhoto)
      window.removeEventListener("chitpix-profile-photo-updated", loadPhoto)
    }
  }, [avatar])

  // Hide on upward finger swipe, show on downward finger swipe
  useEffect(() => {
    setIsNavHidden(false)
    lastScrollY.current = window.scrollY

    const handleScroll = (event: Event) => {
      const target = event.target

      const currentScrollY =
        target === document
          ? window.scrollY
          : target instanceof HTMLElement
          ? target.scrollTop
          : window.scrollY

      const previousScrollY = lastScrollY.current
      const difference = currentScrollY - previousScrollY

      // Page top lo navigation visible
      if (currentScrollY <= 50) {
        setIsNavHidden(false)
      }
      // Finger paiki swipe chesthe hide
      else if (difference > 8 && currentScrollY > 100) {
        setIsNavHidden(true)
      }
      // Finger kindhaki swipe chesthe show
      else if (difference < -8) {
        setIsNavHidden(false)
      }

      lastScrollY.current = currentScrollY
    }

    window.addEventListener("scroll", handleScroll, {
      passive: true,
      capture: true,
    })

    return () => {
      window.removeEventListener("scroll", handleScroll, true)
    }
  }, [pathname])

  const isHome = pathname === "/"
  const isSearch = pathname.startsWith("/search")
  const isDM = pathname.startsWith("/messages")
  const isReels = pathname.startsWith("/reels")
  const isProfile =
    pathname === "/profile" || pathname.startsWith("/profile/")

  const goTo = (path: string, tab: string) => {
    if (setActiveTab) setActiveTab(tab)

    if (pathname !== path) {
      router.push(path)
    }

    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  // CREATE SHEET ACTIONS
  const openPost = () => {
    setShowCreate(false)
    if (typeof onCreate === "function") {
      onCreate()
      return
    }
    router.push("/upload")
  }

  const openStudio = () => {
    setShowCreate(false)
    router.push("/ai-studio")
  }

  const openReel = () => {
    setShowCreate(false)
    router.push("/upload?type=reel")
  }

  const buttonClass = (selected: boolean) =>
    `flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-all duration-200 ${
      selected
        ? "text-[#262626] bg-[#F2F2F2] scale-105"
        : "text-[#262626] bg-transparent active:scale-90"
    }`

  const stroke = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  }

  return (
    <>
      {/* CREATE SHEET */}
      {showCreate && (
        <div
          className="fixed inset-0 z-[1000] flex items-end justify-center bg-black/40"
          onClick={() => setShowCreate(false)}
        >
          <div
            className="mb-[70px] w-full max-w-[480px] rounded-t-3xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#DBDBDB]" />

            <button
              type="button"
              onClick={openPost}
              className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left hover:bg-[#FAFAFA]"
            >
              <span className="text-2xl">📝</span>
              <span>
                <span className="block text-sm font-semibold text-[#262626]">Post</span>
                <span className="block text-xs text-[#8E8E8E]">Photo or video share cheyyandi</span>
              </span>
            </button>

            <button
              type="button"
              onClick={openStudio}
              className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left hover:bg-[#FAFAFA]"
            >
              <span className="text-2xl">✨</span>
              <span>
                <span className="block text-sm font-semibold text-[#262626]">Studio</span>
                <span className="block text-xs text-[#8E8E8E]">AI photo studio</span>
              </span>
            </button>

            <button
              type="button"
              onClick={openReel}
              className="flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left hover:bg-[#FAFAFA]"
            >
              <span className="text-2xl">🎬</span>
              <span>
                <span className="block text-sm font-semibold text-[#262626]">Reel</span>
                <span className="block text-xs text-[#8E8E8E]">Short video create cheyyandi</span>
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="mt-2 w-full rounded-2xl py-3 text-sm font-semibold text-[#8E8E8E] hover:bg-[#FAFAFA]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <nav
        className={`fixed bottom-0 left-0 right-0 z-[999] border-t border-[#EFEFEF] bg-white transition-all duration-300 ease-in-out ${
          isNavHidden
            ? "translate-y-full opacity-0 pointer-events-none"
            : "translate-y-0 opacity-100 pointer-events-auto"
        }`}
      >
        <div className="mx-auto flex h-[62px] max-w-[600px] items-center justify-around px-2">

          {/* 1. HOME */}
          <button
            type="button"
            onClick={() => goTo("/", "home")}
            className={buttonClass(isHome)}
            aria-label="Home"
          >
            <svg width="25" height="25" viewBox="0 0 24 24" {...stroke}>
              <path d="m3 10 9-7 9 7" />
              <path d="M5 9v11h14V9" />
              <path d="M9 20v-7h6v7" />
            </svg>
          </button>

          {/* 2. SEARCH */}
          <button
            type="button"
            onClick={() => goTo("/search", "search")}
            className={buttonClass(isSearch)}
            aria-label="Search"
          >
            <svg width="25" height="25" viewBox="0 0 24 24" {...stroke}>
              <circle cx="11" cy="11" r="7.5" />
              <path d="m16.5 16.5 4 4" />
            </svg>
          </button>

          {/* 3. CREATE (+) */}
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="flex h-10 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-fuchsia-600 to-pink-500 text-white shadow-md active:scale-95"
            aria-label="Create"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>

          {/* 4. REELS */}
          <button
            type="button"
            onClick={() => goTo("/reels", "reels")}
            className={buttonClass(isReels)}
            aria-label="Reels"
          >
            <svg width="25" height="25" viewBox="0 0 24 24" {...stroke}>
              <rect x="3" y="3" width="18" height="18" rx="4" />
              <path d="m10 8 6 4-6 4Z" />
              <path d="m3 8 18 0" />
              <path d="m8 3 4 5" />
              <path d="m15 3 4 5" />
            </svg>
          </button>

          {/* 5. DM */}
          <button
            type="button"
            onClick={() => goTo("/messages", "dm")}
            className={`${buttonClass(isDM)} relative`}
            aria-label="Messages"
          >
            <svg width="25" height="25" viewBox="0 0 24 24" {...stroke}>
              <path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-4-.9L3 21l1.9-5.5a9 9 0 0 1-.9-4A8.5 8.5 0 0 1 12.5 3H13a8.5 8.5 0 0 1 8 8.5Z" />
              <path d="M8 12h.01M12 12h.01M16 12h.01" />
            </svg>
            {dmUnread > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {dmUnread > 9 ? "9+" : dmUnread}
              </span>
            )}
          </button>

          {/* 6. PROFILE */}
          <button
            type="button"
            onClick={() => goTo("/profile", "profile")}
            className={buttonClass(isProfile)}
            aria-label="Profile"
          >
            {profilePhoto ? (
              <img
                src={profilePhoto}
                alt="Profile"
                className={`h-[27px] w-[27px] rounded-full object-cover ${
                  isProfile
                    ? "ring-2 ring-[#262626] ring-offset-2 ring-offset-white"
                    : "border border-[#DBDBDB]"
                }`}
              />
            ) : (
              <svg width="25" height="25" viewBox="0 0 24 24" {...stroke}>
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21a8 8 0 0 1 16 0" />
              </svg>
            )}
          </button>

        </div>
      </nav>
    </>
  )
            }
