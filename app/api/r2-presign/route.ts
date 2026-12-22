import { r2Client, R2_BUCKET } from "../../../lib/r2"
import { PutObjectCommand } from "@aws-sdk/client-s3"
import { getSignedUrl } from "@aws-sdk/s3-request-presigner"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { randomUUID } from "crypto"

export const runtime = "nodejs"

const R2_PUBLIC_URL =
  process.env.NEXT_PUBLIC_R2_PUBLIC_URL ||
  "https://pub-62904f82f9ea4d4ebf8da6283b4e5e65.r2.dev"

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

export async function POST(req: Request) {
  try {
    const user = await getAuthenticatedUser()
    if (!user) {
      return Response.json({ error: "Please login first" }, { status: 401 })
    }

    const { fileName, contentType, fileSize } = await req.json()

    if (
      typeof contentType !== "string" ||
      !(contentType.startsWith("image/") || contentType.startsWith("video/"))
    ) {
      return Response.json({ error: "Invalid file type" }, { status: 400 })
    }

    if (typeof fileSize === "number" && fileSize > 100 * 1024 * 1024) {
      return Response.json({ error: "File too large" }, { status: 400 })
    }

    const ext = (String(fileName || "").split(".").pop() || "bin")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")

    // Unique key: overwrite avvadu, spaces problem undadu
    const key = `posts/${user.id}/${Date.now()}-${randomUUID()}.${ext}`

    const command = new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
      ContentType: contentType,
    })

    const url = await getSignedUrl(r2Client, command, { expiresIn: 3600 })

    return Response.json({
      uploadUrl: url,
      url,
      publicUrl: `${R2_PUBLIC_URL}/${key}`,
      key,
    })
  } catch (e) {
    console.error("R2 Presign Error:", e)
    return Response.json({ error: "Failed to prepare upload" }, { status: 500 })
  }
}
