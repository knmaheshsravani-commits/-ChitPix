import { NextRequest, NextResponse } from "next/server";
import { AccessToken } from "livekit-server-sdk";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const LIVEKIT_URL = process.env.LIVEKIT_URL;
    const LIVEKIT_API_KEY = process.env.LIVEKIT_API_KEY;
    const LIVEKIT_API_SECRET = process.env.LIVEKIT_API_SECRET;

    const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const SUPABASE_ANON_KEY =
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (
      !LIVEKIT_URL ||
      !LIVEKIT_API_KEY ||
      !LIVEKIT_API_SECRET ||
      !SUPABASE_URL ||
      !SUPABASE_ANON_KEY
    ) {
      return NextResponse.json(
        { error: "Server environment variables missing" },
        { status: 500 }
      );
    }

    const authHeader = req.headers.get("authorization");
    const accessToken = authHeader?.startsWith("Bearer ")
      ? authHeader.slice(7)
      : null;

    if (!accessToken) {
      return NextResponse.json(
        { error: "Login required" },
        { status: 401 }
      );
    }

        const supabase = createClient(
      SUPABASE_URL,
      SUPABASE_ANON_KEY,
      {
        global: {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      }
    );

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(accessToken);

    if (authError || !user) {
      return NextResponse.json(
        { error: "Invalid login session" },
        { status: 401 }
      );
    }

    const body = await req.json();
    const roomName = String(body.roomName || "").trim();

    if (!roomName) {
      return NextResponse.json(
        { error: "roomName is required" },
        { status: 400 }
      );
    }

    // Check accepted conversation
    const { data: conversation, error: conversationError } =
      await supabase
        .from("conversations")
        .select("id, request_status")
        .eq("id", roomName)
        .eq("request_status", "accepted")
        .maybeSingle();

    if (conversationError || !conversation) {
      return NextResponse.json(
        { error: "Conversation not found or not accepted" },
        { status: 403 }
      );
    }

    // Check logged-in user membership
    const { data: membership, error: memberError } =
      await supabase
        .from("conversation_members")
        .select("conversation_id")
        .eq("conversation_id", roomName)
        .eq("user_id", user.id)
        .maybeSingle();

    if (memberError || !membership) {
      return NextResponse.json(
        { error: "You are not a member of this conversation" },
        { status: 403 }
      );
    }

    const token = new AccessToken(
      LIVEKIT_API_KEY,
      LIVEKIT_API_SECRET,
      {
        identity: user.id,
        ttl: "1h",
      }
    );

    token.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
    });

    const jwt = await token.toJwt();

    return NextResponse.json({
      token: jwt,
      serverUrl: LIVEKIT_URL,
      roomName,
    });
  } catch (error) {
    console.error("LiveKit token error:", error);

    return NextResponse.json(
      { error: "Unable to create call token" },
      { status: 500 }
    );
  }
}
