import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"

export const dynamic = "force-dynamic"
export const revalidate = 0

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

function getSupabase() {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Supabase server environment variables missing")
  }

  return createClient(supabaseUrl, supabaseKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

// LOAD COMMENTS
export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url)
        // BATCH COUNTS: /api/comment?postIds=id1,id2,id3
    const idsParam = searchParams.get("postIds")
    if (idsParam) {
      const ids = idsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, 100)

      const counts: Record<string, number> = {}
      ids.forEach((id) => (counts[id] = 0))

      if (ids.length > 0) {
        const supabase = getSupabase()

        const { data, error } = await supabase
          .from("post_comments")
          .select("post_id")
          .in("post_id", ids)
          .is("parent_id", null)

        if (error) {
          console.error("Comment counts error:", error.message)
          return NextResponse.json(
            { error: "Could not load comment counts" },
            { status: 500 }
          )
        }

        ;(data || []).forEach((row: any) => {
          const key = String(row.post_id)
          counts[key] = (counts[key] || 0) + 1
        })
      }

      return NextResponse.json({ counts })
    }
    const postId = searchParams.get("postId")

    if (!postId) {
      return NextResponse.json(
        { error: "postId is required" },
        { status: 400 }
      )
    }

    const supabase = getSupabase()

    const { data, error } = await supabase
  .from("post_comments")
  .select("*")
  .eq("post_id", postId)
  .order("created_at", { ascending: true })

if (error) {
  console.error("Load comments error:", error.message)
  return NextResponse.json(
    { error: "Could not load comments" },
    { status: 500 }
  )
}

const userIds = Array.from(
  new Set(
    (data || [])
      .map((comment: any) => comment.user_id)
      .filter(Boolean)
  )
)

let profiles: any[] = []

if (userIds.length > 0) {
  const { data: profileData, error: profileError } =
    await supabase
      .from("profiles")
      .select("id, avatar_url")
      .in("id", userIds)

  if (profileError) {
    console.error("Comment profile lookup:", profileError.message)
  }

  profiles = profileData || []
}

const commentsWithAvatar = (data || []).map((comment: any) => {
  const profile = profiles.find(
    (item: any) => item.id === comment.user_id
  )

  return {
    ...comment,
    user_photo:
      comment.user_photo ||
      profile?.avatar_url ||
      null,
  }
})

return NextResponse.json({
  comments: commentsWithAvatar,
})

    if (error) {
      console.error("Load comments error:", error.message)
      return NextResponse.json(
        { error: "Could not load comments" },
        { status: 500 }
      )
    }

    return NextResponse.json({ comments: data || [] })
  } catch (error: any) {
    console.error("Comments GET error:", error.message)
    return NextResponse.json(
      { error: "Server error loading comments" },
      { status: 500 }
    )
  }
}

// SAVE COMMENT
export async function POST(req: Request) {
  try {
    const body = await req.json()

    const postId = String(body.postId || body.post_id || "").trim()
    const content = String(body.text || body.content || "").trim()
    const userId = String(body.userId || body.user_id || "").trim()
    const username = String(body.username || "ChitPix user").trim()
    const userPhoto = body.userPhoto || body.user_photo || null
    const parentId = body.parentId || body.parent_id || null

    if (!postId || !content) {
      return NextResponse.json(
        { error: "postId and comment text are required" },
        { status: 400 }
      )
    }

    if (!userId) {
      return NextResponse.json(
        { error: "Please login before commenting" },
        { status: 401 }
      )
    }

    const supabase = getSupabase()

    const { data: user, error: userError } =
      await supabase.auth.admin.getUserById(userId)

    if (userError || !user?.user) {
      return NextResponse.json(
        { error: "Logged-in user could not be verified" },
        { status: 401 }
      )
    }

    const actualUsername = String(
      user.user.user_metadata?.username ||
      user.user.user_metadata?.full_name ||
      user.user.email?.split("@")[0] ||
      username
    )

    const { data, error } = await supabase
      .from("post_comments")
      .insert({
        post_id: postId,
        user_id: userId,
        username: actualUsername,
        content,
        user_photo: userPhoto,
        parent_id: parentId,
        likes: 0,
      })
      .select("*")
      .single()

    if (error) {
      console.error("Save comment error:", error.message)
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      )
    }

    return NextResponse.json(
      { success: true, comment: data },
      { status: 201 }
    )
  } catch (error: any) {
    console.error("Comments POST error:", error?.message || error)
    return NextResponse.json(
      { error: "Server error saving comment" },
      { status: 500 }
    )
  }
}
