import { NextResponse } from "next/server"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { supabaseAdmin } from "../../../lib/supabaseAdmin"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"
async function getAuthenticatedUser() {
  const cookieStore = await cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll() {},
      },
    }
  )
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()
  if (error || !user) return null
  return user
}

// Users jinnu nenu follow cheyyaledo, avi suggestions
export async function GET() {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return NextResponse.json({ error: "Please login first" }, { status: 401 })
    }

    const { data: follows } = await supabaseAdmin
      .from("user_follows")
      .select("following_id")
      .eq("follower_id", user.id)

    const excluded = new Set<string>([
      user.id,
      ...(follows || []).map((f: any) => String(f.following_id)),
    ])

    const { data: profiles, error } = await supabaseAdmin
      .from("profiles")
            .select("id, username, avatar_url")
      .not("username", "is", null)
      .limit(60)

    if (error) {
      console.error("Suggestions error:", error)
      return NextResponse.json({ error: "Could not load suggestions" }, { status: 500 })
    }

    const suggestions = (profiles || [])
      .filter((p: any) => !excluded.has(String(p.id)))
      .slice(0, 10)
      .map((p: any) => ({
        id: p.id,
        username: p.username,
        avatar_url: p.avatar_url,
      }))

    return NextResponse.json(suggestions)
  } catch (error) {
    console.error("Suggestions GET error:", error)
    return NextResponse.json({ error: "Server error" }, { status: 500 })
  }
}
