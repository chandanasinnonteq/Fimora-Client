import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { usePatient } from "../../context/PatientContext"
import { PATHS } from "../../paths"
import { getAllCarePrograms } from "../../services/careProgramService"
import {
  ensureChatRoom,
  ensureSupportChatRoom,
  getChatMessagesByRoom,
} from "../../services/chatService"
import { doctorName } from "../care/programUtils"
import { Loader } from "../ui/Loader"

const AVATAR_COLORS = ["mint", "lilac", "blue"]

const initials = (name) => {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return "CP"
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("")
}

const formatRelativeTime = (value) => {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const diffMs = Date.now() - date.getTime()
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return "Just now"
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days === 1) return "Yesterday"
  if (days < 7) return `${days}d`
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
  })
}

const previewText = (message) => {
  if (!message) return "No messages yet"
  const text = String(message.message || "").trim()
  if (text) {
    return text.length > 64 ? `${text.slice(0, 64)}…` : text
  }
  const attachments = Array.isArray(message.attachments) ? message.attachments : []
  if (attachments.length) {
    const type = String(attachments[0]?.fileType || message.messageType || "").toLowerCase()
    if (type.includes("image") || message.messageType === "image") return "Sent a photo"
    if (type.includes("pdf") || type.includes("file")) return "Sent a file"
    return "Sent an attachment"
  }
  return "No messages yet"
}

const withLatestMessage = async (thread) => {
  try {
    const rows = await getChatMessagesByRoom(thread.roomId, { limit: 1 })
    const latest = Array.isArray(rows) && rows.length ? rows[0] : null
    const fromCareTeam =
      latest &&
      String(latest.senderRole || "").toLowerCase() !== "patient"
    return {
      ...thread,
      hasMessages: Boolean(latest),
      preview: previewText(latest),
      time: formatRelativeTime(latest?.createdAt),
      updatedAt: latest?.createdAt || thread.updatedAt || null,
      unread: fromCareTeam ? 1 : 0,
    }
  } catch {
    return {
      ...thread,
      hasMessages: false,
      preview: thread.preview || "No messages yet",
      time: "",
      updatedAt: null,
      unread: 0,
    }
  }
}

export function MessagesPreview() {
  const { patient, isLoadingPatients } = usePatient()
  const [threads, setThreads] = useState([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (isLoadingPatients) return
      if (!patient?.id) {
        setThreads([])
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      try {
        const res = await getAllCarePrograms({
          patientId: patient.id,
          page: 1,
          limit: 100,
        })
        if (cancelled) return

        const programs = (Array.isArray(res?.data) ? res.data : [])
          .filter(
            (program) =>
              String(program?.status || "").toLowerCase() !== "draft",
          )
          .slice(0, 4)

        const careThreads = (
          await Promise.all(
            programs.map(async (program) => {
              const careProgramId = String(program.programId || "").trim()
              if (!careProgramId) return null
              try {
                const room = await ensureChatRoom({
                  careProgramId,
                  patientId: program.patientId || patient.id,
                  orgId: program.orgId || program.organizationId || undefined,
                })
                if (!room?.roomId) return null
                const doctor = doctorName(program)
                const title =
                  doctor && doctor !== "—"
                    ? doctor
                    : program.name || "Care team"
                return {
                  id: room.roomId,
                  roomId: room.roomId,
                  careProgramId,
                  name: title,
                  role: program.name || "Care program",
                  preview: "Message your care team",
                  initials: initials(title),
                  path: `${PATHS.messages}?program=${encodeURIComponent(careProgramId)}`,
                  isSupport: false,
                  updatedAt: room.updatedAt || room.createdAt || null,
                }
              } catch {
                return null
              }
            }),
          )
        ).filter(Boolean)

        let supportThread = null
        try {
          const support = await ensureSupportChatRoom({ patientId: patient.id })
          if (support?.roomId) {
            supportThread = {
              id: support.roomId,
              roomId: support.roomId,
              careProgramId: "",
              name: "Fimora Support",
              role: "Support",
              preview: "Ask for help with your care",
              initials: "FS",
              path: PATHS.support,
              isSupport: true,
              updatedAt: support.updatedAt || support.createdAt || null,
            }
          }
        } catch {
          supportThread = null
        }

        const base = [
          ...careThreads,
          ...(supportThread ? [supportThread] : []),
        ]

        const withPreviews = await Promise.all(base.map(withLatestMessage))
        if (cancelled) return

        // Recent messages only lists contacts with real message activity
        // (this also keeps an empty Fimora Support room out of the list).
        const sorted = withPreviews
          .filter((thread) => thread.hasMessages)
          .sort((a, b) => {
            const timeA = new Date(a.updatedAt || 0).getTime()
            const timeB = new Date(b.updatedAt || 0).getTime()
            return timeB - timeA
          })
          .slice(0, 3)

        setThreads(sorted)
      } catch {
        if (!cancelled) setThreads([])
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [patient?.id, isLoadingPatients])

  return (
    <section className="surface preview-card">
      <div className="section-heading">
        <div>
          <span>Care team</span>
          <h2>Recent messages</h2>
        </div>
        <Link to={PATHS.messages}>Open inbox</Link>
      </div>

      {isLoading || isLoadingPatients ? (
        <Loader compact label="Loading messages…" />
      ) : threads.length === 0 ? (
        <div className="message-row">
          <span className="avatar avatar--sm avatar--mint">MS</span>
          <div>
            <strong>No conversations yet</strong>
            <small>Messages with your care team will appear here.</small>
          </div>
          <span>
            <time>—</time>
          </span>
        </div>
      ) : (
        threads.map((thread, index) => (
          <Link
            to={thread.path || PATHS.messages}
            className="message-row"
            key={thread.id}
          >
            <span
              className={`avatar avatar--sm avatar--${AVATAR_COLORS[index % AVATAR_COLORS.length]}`}
            >
              {thread.initials}
            </span>
            <div>
              <strong>{thread.name}</strong>
              <small>{thread.preview}</small>
            </div>
            <span>
              <time>{thread.time || "—"}</time>
              {thread.unread > 0 ? <b>{thread.unread}</b> : null}
            </span>
          </Link>
        ))
      )}
    </section>
  )
}
