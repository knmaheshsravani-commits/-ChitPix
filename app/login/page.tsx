"use client"

import { useState, useEffect } from "react"
import Link from "next/link"
import { supabase } from "../../lib/supabase"
import { useRouter } from "next/navigation"

export default function LoginPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  // Already logged in ఉంటే నేరుగా Home feed కి పంపడం
  useEffect(() => {
    let active = true

    const checkSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (active && session?.user) {
        router.replace("/")
      }
    }

    checkSession()

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active && session?.user) {
        router.replace("/")
      }
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [router])

  const handleGmailLogin = async () => {
    try {
      setLoading(true)
      setErrorMsg(null)

      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: `${window.location.origin}/auth/callback`,
          queryParams: { prompt: "select_account" },
        },
      })

      if (error) {
        setErrorMsg(error.message)
        setLoading(false)
      }
    } catch {
      setErrorMsg("Unable to start Google sign-in. Please try again.")
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-white px-5">
      <div className="w-full max-w-[360px] rounded-3xl bg-zinc-50 border border-zinc-200/80 p-7 text-center shadow-xs">
        {/* నీ logo ఫైల్ ని public/chitpix-logo.png గా సేవ్ చేసుకో */}
        <img
          src="/chitpix-logo.png"
          alt="ChitPix logo"
          className="w-16 h-16 rounded-2xl mx-auto mb-3 object-cover shadow-2xs"
        />

        <h1 className="text-[28px] font-extrabold tracking-tight text-zinc-900">
          ChitPix
        </h1>
        <p className="text-[13px] text-zinc-500 mt-1">Share your world</p>

        <div className="mt-6 p-4 border border-zinc-200/80 rounded-2xl bg-white">
          <p className="text-[13px] font-bold text-zinc-900">
            Sign in with Gmail
          </p>
          <p className="text-[12px] text-zinc-500 mt-1">
            Auto profile setup • Fast access
          </p>
        </div>

        <button
          type="button"
          onClick={handleGmailLogin}
          disabled={loading}
          className="mt-5 w-full h-[52px] bg-white hover:bg-zinc-100 disabled:opacity-60 text-zinc-900 border border-zinc-300 rounded-full font-semibold text-[15px] flex items-center justify-center gap-2.5 transition shadow-2xs"
        >
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.8z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.26v3.14C3.22 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.26C.46 8.22 0 10.06 0 12s.46 3.78 1.26 5.38l4.02-3.14z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.22 2.7 1.26 6.62l4.02 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
            />
          </svg>
          <span>{loading ? "Opening Gmail..." : "Continue with Google"}</span>
        </button>

        {errorMsg && (
          <p className="text-[12px] text-red-600 mt-3">{errorMsg}</p>
        )}

        <p className="text-[11px] text-zinc-400 mt-4">
          Secure Google sign-in • Auto login next time
        </p>

        <p className="text-[11px] text-zinc-500 mt-3 leading-relaxed">
          By continuing, you agree to our{" "}
          <Link
            href="/privacy-policy"
            className="underline hover:text-zinc-800"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </div>
    </main>
  )
}
