"use client"

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react"
import { Room, RoomEvent, Track } from "livekit-client"
import { supabase } from "../../lib/supabase"

type Mode = "audio" | "video"
type Phase = "idle" | "calling" | "connecting" | "connected"
type Person = { name: string; avatar: string | null }

export type StartArgs = {
  conversationId: string
  receiverId?: string | null
  name: string
  avatar: string | null
}

export type CallManagerHandle = {
  start: (mode: Mode, args: StartArgs) => Promise<void>
}

const RING_TIMEOUT_MS = 45000

const CallManager = forwardRef<CallManagerHandle, { myId: string }>(
  function CallManager({ myId }, ref) {
    const [phase, setPhase] = useState<Phase>("idle")
    const [mode, setMode] = useState<Mode>("audio")
    const [peer, setPeer] = useState<Person | null>(null)
    const [statusText, setStatusText] = useState("")
    const [seconds, setSeconds] = useState(0)
    const [micMuted, setMicMuted] = useState(false)
    const [camOn, setCamOn] = useState(true)
    const [remoteHasVideo, setRemoteHasVideo] = useState(false)
    const [localHasVideo, setLocalHasVideo] = useState(false)
    const [incoming, setIncoming] = useState<any>(null)
    const [incomingPerson, setIncomingPerson] = useState<Person | null>(null)
    const [notice, setNotice] = useState("")
    const [busy, setBusy] = useState(false)

    const phaseRef = useRef<Phase>("idle")
    const roomRef = useRef<Room | null>(null)
    const callIdRef = useRef<string | null>(null)
    const incomingRef = useRef<any>(null)
    const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)
    const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    const remoteTrackRef = useRef<any>(null)
    const localTrackRef = useRef<any>(null)
    const remoteDivRef = useRef<HTMLDivElement>(null)
    const localDivRef = useRef<HTMLDivElement>(null)
    const facingRef = useRef<"user" | "environment">("user")
    const finishRef = useRef<(msg?: string, db?: string) => any>(() => {})

    const changePhase = (p: Phase) => {
      phaseRef.current = p
      setPhase(p)
    }

    const showNotice = (msg: string) => {
      setNotice(msg)
      setTimeout(() => setNotice((c) => (c === msg ? "" : c)), 3000)
    }

    const fmt = (s: number) =>
      `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`

    const markConnected = () => {
      if (phaseRef.current === "connected") return
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      changePhase("connected")
      setSeconds(0)
      if (timerRef.current) clearInterval(timerRef.current)
      timerRef.current = setInterval(() => setSeconds((x) => x + 1), 1000)
    }

    const finishCall = async (msg = "Call ended", dbStatus?: string) => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
      if (timerRef.current) clearInterval(timerRef.current)
      timeoutRef.current = null
      timerRef.current = null

      const signalId = callIdRef.current
      callIdRef.current = null
      const room = roomRef.current
      roomRef.current = null
      remoteTrackRef.current = null
      localTrackRef.current = null
      document.querySelectorAll("[data-call-audio]").forEach((el) => el.remove())

      setRemoteHasVideo(false)
      setLocalHasVideo(false)
      setPeer(null)
      setSeconds(0)
      setMicMuted(false)
      setCamOn(true)
      changePhase("idle")
      if (msg) showNotice(msg)

      if (room) {
        try {
          await room.disconnect()
        } catch {}
      }
      if (signalId && dbStatus) {
        await supabase
          .from("call_signals")
          .update({ status: dbStatus })
          .eq("id", signalId)
      }
    }
    finishRef.current = finishCall

    const joinRoom = async (m: Mode, roomName: string) => {
      const {
        data: { session },
      } = await supabase.auth.getSession()
      if (!session?.access_token) throw new Error("Please login again.")

      const res = await fetch("/api/call-token", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ roomName }),
      })
      const tokenData = await res.json()
      if (!res.ok) throw new Error(tokenData.error || "Call token error")

      const room = new Room({ adaptiveStream: true, dynacast: true })
      roomRef.current = room

      room.on(RoomEvent.TrackSubscribed, (track) => {
        if (track.kind === Track.Kind.Video) {
          remoteTrackRef.current = track
          setRemoteHasVideo(true)
        }
        if (track.kind === Track.Kind.Audio) {
          const el = track.attach() as HTMLAudioElement
          el.setAttribute("data-call-audio", "1")
          el.setAttribute("playsinline", "true")
          el.autoplay = true
          el.style.display = "none"
          document.body.appendChild(el)
          el.play().catch(() => {})
        }
      })

      room.on(RoomEvent.TrackUnsubscribed, (track) => {
        if (track.kind === Track.Kind.Video) {
          remoteTrackRef.current = null
          setRemoteHasVideo(false)
        }
        track.detach().forEach((el) => el.remove())
      })

      room.on(RoomEvent.ParticipantConnected, () => markConnected())
      room.on(RoomEvent.ParticipantDisconnected, () =>
        finishRef.current("Call ended", "ended")
      )
      room.on(RoomEvent.Disconnected, () => {
        if (roomRef.current === room) finishRef.current("Call ended", "ended")
      })

      await room.connect(tokenData.serverUrl, tokenData.token)
      try {
        await room.startAudio()
      } catch {}

      await room.localParticipant.setMicrophoneEnabled(true)

      if (m === "video") {
        const pub = await room.localParticipant.setCameraEnabled(true)
        if (pub?.videoTrack) {
          localTrackRef.current = pub.videoTrack
          setLocalHasVideo(true)
        }
      }

      const remotes: any =
        (room as any).remoteParticipants ?? (room as any).participants
      if (remotes && remotes.size > 0) markConnected()
    }

    // CALLER
    const startCall = async (m: Mode, args: StartArgs) => {
      if (!myId || busy || phaseRef.current !== "idle") return
      if (!args.receiverId) {
        showNotice("Group calls inka ledu")
        return
      }

      try {
        setBusy(true)
        setPeer({ name: args.name, avatar: args.avatar })
        setMode(m)
        changePhase("calling")
        setStatusText("Calling...")

        const { data: signal, error } = await supabase
          .from("call_signals")
          .insert({
            conversation_id: args.conversationId,
            caller_id: myId,
            receiver_id: args.receiverId,
            call_type: m,
            status: "ringing",
          })
          .select("id")
          .single()

        if (error || !signal) throw new Error(error?.message || "Call start error")
        callIdRef.current = signal.id

        await joinRoom(m, args.conversationId)
        if (String(phaseRef.current) === "calling") {
  setStatusText("Ringing...")
        }

        timeoutRef.current = setTimeout(() => {
          if (phaseRef.current === "calling") {
            finishRef.current("No answer", "ended")
          }
        }, RING_TIMEOUT_MS)
      } catch (err: any) {
        console.error("Call start error:", err)
        await finishCall(err?.message || "Call failed", "ended")
      } finally {
        setBusy(false)
      }
    }

    useImperativeHandle(ref, () => ({ start: startCall }))
        // RECEIVER
    const acceptCall = async () => {
      const call = incomingRef.current
      if (!call) return
      const person = incomingPerson
      incomingRef.current = null
      setIncoming(null)

      try {
        setBusy(true)
        callIdRef.current = call.id
        setPeer(person || { name: "ChitPix member", avatar: null })
        setMode(call.call_type)
        changePhase("connecting")
        setStatusText("Connecting...")

        const { error } = await supabase
          .from("call_signals")
          .update({ status: "accepted" })
          .eq("id", call.id)
        if (error) throw new Error(error.message)

        await joinRoom(call.call_type, call.conversation_id)
      } catch (err: any) {
        console.error("Call accept error:", err)
        await finishCall(err?.message || "Call failed", "ended")
      } finally {
        setBusy(false)
      }
    }

    const declineCall = async () => {
      const call = incomingRef.current
      incomingRef.current = null
      setIncoming(null)
      if (!call) return
      await supabase
        .from("call_signals")
        .update({ status: "rejected" })
        .eq("id", call.id)
    }

    const endCall = () => finishCall("Call ended", "ended")

    const toggleMic = async () => {
      const room = roomRef.current
      if (!room) return
      const next = !micMuted
      await room.localParticipant.setMicrophoneEnabled(!next)
      setMicMuted(next)
    }

    const toggleCam = async () => {
      const room = roomRef.current
      if (!room || mode !== "video") return
      const next = !camOn
      const pub = await room.localParticipant.setCameraEnabled(next)
      setCamOn(next)
      if (next && pub?.videoTrack) {
        localTrackRef.current = pub.videoTrack
        setLocalHasVideo(true)
      }
    }

    const flipCamera = async () => {
      const room = roomRef.current
      if (!room || mode !== "video") return
      try {
        facingRef.current = facingRef.current === "user" ? "environment" : "user"
        const pub: any = room.localParticipant.getTrackPublication(
          Track.Source.Camera
        )
        await pub?.videoTrack?.restartTrack({ facingMode: facingRef.current })
      } catch (err) {
        console.warn("Flip camera failed:", err)
      }
    }

    // INCOMING + STATUS LISTENERS
    useEffect(() => {
      if (!myId) return

      const hideIncoming = () => {
        incomingRef.current = null
        setIncoming(null)
      }

      const onUpdate = (payload: any) => {
        const row = payload.new
        if (!row) return

        // Caller cancel chesadu leda no answer
        if (incomingRef.current?.id === row.id && row.status !== "ringing") {
          hideIncoming()
          return
        }

        if (callIdRef.current === row.id) {
          if (row.status === "rejected") finishRef.current("Call declined")
          else if (row.status === "ended") finishRef.current("Call ended")
          else if (row.status === "accepted") setStatusText("Connecting...")
        }
      }

      const channel = supabase
        .channel(`calls-${myId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "call_signals",
            filter: `receiver_id=eq.${myId}`,
          },
          async (payload: any) => {
            const call = payload.new
            if (!call || call.status !== "ringing") return

            if (
              call.created_at &&
              Date.now() - new Date(call.created_at).getTime() > 60000
            )
              return

            if (phaseRef.current !== "idle" || incomingRef.current) {
              await supabase
                .from("call_signals")
                .update({ status: "rejected" })
                .eq("id", call.id)
              return
            }

            const { data: prof } = await supabase
              .from("profiles")
              .select("id, username, avatar_url")
              .eq("id", call.caller_id)
              .maybeSingle()

            incomingRef.current = call
            setIncomingPerson({
              name: prof?.username || "ChitPix member",
              avatar: prof?.avatar_url || null,
            })
            setIncoming(call)
            if (typeof navigator !== "undefined")
              navigator.vibrate?.([300, 200, 300, 200, 300])

            setTimeout(() => {
              if (incomingRef.current?.id === call.id) hideIncoming()
            }, RING_TIMEOUT_MS)
          }
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "call_signals",
            filter: `caller_id=eq.${myId}`,
          },
          onUpdate
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "call_signals",
            filter: `receiver_id=eq.${myId}`,
          },
          onUpdate
        )
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    }, [myId])

    // Video tracks ni screen lo attach
    useEffect(() => {
      const track = remoteTrackRef.current
      const el = remoteDivRef.current
      if (phase === "idle" || !remoteHasVideo || !track || !el) return
      const v = track.attach() as HTMLVideoElement
      v.className = "h-full w-full object-cover"
      el.replaceChildren(v)
      return () => {
        try {
          track.detach(v)
        } catch {}
        v.remove()
      }
    }, [phase, remoteHasVideo])

    useEffect(() => {
      const track = localTrackRef.current
      const el = localDivRef.current
      if (phase === "idle" || !localHasVideo || !track || !el) return
      const v = track.attach() as HTMLVideoElement
      v.className = "h-full w-full object-cover"
      v.style.transform = "scaleX(-1)"
      v.muted = true
      el.replaceChildren(v)
      return () => {
        try {
          track.detach(v)
        } catch {}
        v.remove()
      }
    }, [phase, localHasVideo])

    useEffect(() => {
      return () => {
        if (timerRef.current) clearInterval(timerRef.current)
        if (timeoutRef.current) clearTimeout(timeoutRef.current)
        roomRef.current?.disconnect()
      }
    }, [])

    const showVideoStage = mode === "video" && remoteHasVideo

    return (
      <>
        {notice && phase === "idle" && !incoming && (
          <div className="fixed bottom-28 left-1/2 z-[600] -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2 text-sm text-white shadow-lg">
            {notice}
          </div>
        )}

        {/* INCOMING CALL */}
        {incoming && phase === "idle" && (
          <div className="fixed inset-0 z-[700] flex items-center justify-center bg-black/80 p-4">
            <div className="w-full max-w-sm rounded-3xl bg-white p-6 text-center shadow-2xl dark:bg-gray-950">
              <div className="mx-auto mb-4 h-24 w-24 overflow-hidden rounded-full bg-gray-200 dark:bg-gray-800">
                {incomingPerson?.avatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={incomingPerson.avatar}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-4xl">
                    {incoming.call_type === "video" ? "📹" : "📞"}
                  </div>
                )}
              </div>
              <h2 className="text-xl font-bold">
                {incomingPerson?.name || "ChitPix member"}
              </h2>
              <p className="mt-1 text-sm text-gray-500">
                Incoming {incoming.call_type === "video" ? "video" : "audio"} call...
              </p>
              <div className="mt-6 flex gap-3">
                <button
                  type="button"
                  onClick={declineCall}
                  className="flex-1 rounded-full bg-red-600 px-4 py-3 font-semibold text-white"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={acceptCall}
                  disabled={busy}
                  className="flex-1 rounded-full bg-green-600 px-4 py-3 font-semibold text-white disabled:opacity-60"
                >
                  Accept
                </button>
              </div>
            </div>
          </div>
        )}
                {/* IN-CALL SCREEN */}
        {phase !== "idle" && (
          <div className="fixed inset-0 z-[650] flex flex-col bg-zinc-950 text-white">
            <div
              ref={remoteDivRef}
              className={
                showVideoStage
                  ? "absolute inset-0"
                  : "pointer-events-none absolute h-px w-px opacity-0"
              }
            />

            {mode === "video" && (
              <div
                ref={localDivRef}
                className={`absolute right-4 top-4 z-10 h-40 w-28 overflow-hidden rounded-2xl border border-white/20 bg-zinc-800 shadow-xl ${
                  camOn && localHasVideo ? "" : "opacity-30"
                }`}
              />
            )}

            <div
              className={`relative z-10 flex flex-1 flex-col items-center px-6 ${
                showVideoStage ? "justify-start pt-10" : "justify-center"
              }`}
            >
              {!showVideoStage && (
                <div className="mb-6 h-36 w-36 overflow-hidden rounded-full bg-zinc-800 ring-4 ring-white/10">
                  {peer?.avatar ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={peer.avatar}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-5xl font-semibold">
                      {(peer?.name || "?").charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
              )}
              <h2 className="text-2xl font-semibold drop-shadow">{peer?.name}</h2>
              <p className="mt-1 text-base text-white/70 drop-shadow">
                {phase === "connected" ? fmt(seconds) : statusText}
              </p>
            </div>

            <div className="relative z-10 flex items-center justify-center gap-5 pb-10 pt-6">
              <button
                type="button"
                onClick={toggleMic}
                aria-label="Mute"
                className={`flex h-16 w-16 items-center justify-center rounded-full text-2xl ${
                  micMuted ? "bg-white text-zinc-900" : "bg-white/15"
                }`}
              >
                {micMuted ? "🔇" : "🎤"}
              </button>

              {mode === "video" && (
                <>
                  <button
                    type="button"
                    onClick={toggleCam}
                    aria-label="Camera"
                    className={`flex h-16 w-16 items-center justify-center rounded-full text-2xl ${
                      camOn ? "bg-white/15" : "bg-white text-zinc-900"
                    }`}
                  >
                    {camOn ? "📷" : "🚫"}
                  </button>
                  <button
                    type="button"
                    onClick={flipCamera}
                    aria-label="Flip camera"
                    className="flex h-16 w-16 items-center justify-center rounded-full bg-white/15 text-2xl"
                  >
                    🔄
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={endCall}
                aria-label="End call"
                className="flex h-16 w-16 items-center justify-center rounded-full bg-red-600 text-2xl"
              >
                ✕
              </button>
            </div>
          </div>
        )}
      </>
    )
  }
)

export default CallManager
