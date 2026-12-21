import { useEffect, useMemo, useState } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { ArrowLeft, ArrowRight, MessageCircle, Search, Stethoscope } from "lucide-react"
import { usePatient } from "../../context/PatientContext"
import { PATHS } from "../../paths"
import { getAllCarePrograms } from "../../services/careProgramService"
import {
  ensureChatRoom,
  ensureDoctorChatRoom,
  ensureSupportChatRoom,
} from "../../services/chatService"
import { mapApiStatus } from "../care/mapCareProgram"
import { Loader } from "../ui/Loader"
import { PageHeading } from "../ui/PageHeading"
import { ChatThread } from "./ChatThread"

const programKey = (value) => String(value || "").trim().toLowerCase()

/** Same preference as the dashboard Active Care Procedure card. */
const sortProgramsForChat = (programs = []) =>
  [...programs].sort((a, b) => {
    const rank = (program) => {
      const status = mapApiStatus(program?.status)
      if (status === "in-progress") return 0
      if (status === "paused") return 1
      if (status === "to-start") return 2
      return 3
    }
    return rank(a) - rank(b)
  })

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

const safeReturnPath = (value = "") => {
  const path = String(value || "").trim()
  if (!path.startsWith("/") || path.startsWith("//")) return ""
  if (path.startsWith("/feed/") || path === "/feed") return path
  return ""
}

export function Messages() {
  const { patient, isLoadingPatients } = usePatient()
  const [searchParams] = useSearchParams()
  const requestedProgramId = searchParams.get("program") || ""
  const requestedDoctorId = searchParams.get("doctor") || ""
  const requestedDoctorName = searchParams.get("doctorName") || ""
  const wantsContact = searchParams.get("contact") === "1"
  const returnTo = safeReturnPath(searchParams.get("from") || "")
  const [threads, setThreads] = useState([])
  const [activeId, setActiveId] = useState("")
  const [threadOpen, setThreadOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [noCarePrograms, setNoCarePrograms] = useState(false)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (isLoadingPatients) return
      if (!patient?.id) {
        setThreads([])
        setNoCarePrograms(false)
        setError("Select a patient to open care messages.")
        setLoading(false)
        return
      }

      setLoading(true)
      setError("")
      setNoCarePrograms(false)
      try {
        const res = await getAllCarePrograms({
          patientId: patient.id,
          page: 1,
          limit: 100,
        })
        const programs = sortProgramsForChat(
          Array.isArray(res?.data) ? res.data : [],
        )
        const failures = []
        const rooms = await Promise.all(
          programs.map(async (program) => {
            const careProgramId = String(
              program.programId || program.id || "",
            ).trim()
            if (!careProgramId) return null
            try {
              const room = await ensureChatRoom({
                careProgramId,
                patientId: program.patientId || patient.id,
                orgId: program.orgId || program.organizationId || undefined,
              })
              if (!room?.roomId) {
                failures.push("Care chat did not return a room.")
                return null
              }
              return {
                id: room.roomId,
                roomId: room.roomId,
                careProgramId,
                doctorId: "",
                name: program.name || "Care program",
                role: "Care program",
                preview: "Message your care team",
                initials: initials(program.name),
                isSupport: false,
                isDoctor: false,
              }
            } catch (err) {
              console.error("[messages] care room failed", careProgramId, err)
              failures.push(err.message || "Failed to open care chat")
              return null
            }
          }),
        )
        if (cancelled) return

        let next = rooms.filter(Boolean)
        const withoutPrograms = programs.length === 0
        let doctorThread = null

        // Health Feed Contact Care Team → open a 1:1 chat with the publishing doctor.
        if (requestedDoctorId) {
          try {
            const doctorRoom = await ensureDoctorChatRoom({
              patientId: patient.id,
              doctorId: requestedDoctorId,
              doctorName: requestedDoctorName,
            })
            if (doctorRoom?.roomId) {
              const name =
                requestedDoctorName ||
                doctorRoom.doctorName ||
                "Your doctor"
              doctorThread = {
                id: doctorRoom.roomId,
                roomId: doctorRoom.roomId,
                careProgramId: "",
                doctorId: doctorRoom.doctorId || requestedDoctorId,
                name,
                role: "Doctor",
                preview: `Message ${name}`,
                initials: initials(name),
                isSupport: false,
                isDoctor: true,
              }
              next = [
                doctorThread,
                ...next.filter((item) => item.roomId !== doctorThread.roomId),
              ]
            }
          } catch (doctorError) {
            failures.push(
              doctorError.message || "Could not open doctor conversation",
            )
          }
        }

        // New users without care procedures still need a way to reach help / care staff.
        if (!next.length) {
          try {
            const support = await ensureSupportChatRoom({ patientId: patient.id })
            if (support?.roomId) {
              next = [
                {
                  id: support.roomId,
                  roomId: support.roomId,
                  careProgramId: "",
                  doctorId: "",
                  name: "Care support",
                  role: "Support",
                  preview: "Ask for help reaching your doctor or care team",
                  initials: "CS",
                  isSupport: true,
                  isDoctor: false,
                },
              ]
            }
          } catch (supportError) {
            failures.push(
              supportError.message || "Could not open care support chat",
            )
          }
        }

        setThreads(next)
        setNoCarePrograms(withoutPrograms && !doctorThread)

        const requestedKey = programKey(requestedProgramId)
        const requested = requestedKey
          ? next.find((item) => programKey(item.careProgramId) === requestedKey)
          : null
        const supportThread = next.find((item) => item.isSupport)
        const initial =
          doctorThread ||
          requested ||
          (wantsContact && supportThread) ||
          next[0] ||
          null
        setActiveId(initial?.id || "")
        setThreadOpen(
          Boolean(
            doctorThread || requested || (wantsContact && initial),
          ),
        )

        if (!next.length) {
          setError(
            failures[0] ||
              (programs.length
                ? "Care chat could not be opened."
                : "No care conversations are available yet."),
          )
        } else if (requestedDoctorId && !doctorThread && failures.length) {
          setError(failures[0])
        } else {
          setError("")
        }
      } catch (err) {
        if (!cancelled) {
          setThreads([])
          setNoCarePrograms(false)
          setError(err.message || "Failed to open care messages")
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [
    patient?.id,
    isLoadingPatients,
    requestedProgramId,
    requestedDoctorId,
    requestedDoctorName,
    wantsContact,
  ])

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase()
    if (!term) return threads
    return threads.filter((thread) =>
      `${thread.name} ${thread.role}`.toLowerCase().includes(term),
    )
  }, [query, threads])

  const active = threads.find((thread) => thread.id === activeId) || null
  const supportOnly = noCarePrograms && threads.some((thread) => thread.isSupport)

  return (
    <div className="messages-page">
      {returnTo ? (
        <Link className="ui-button ui-button--secondary messages-back" to={returnTo}>
          <ArrowLeft size={16} /> Back to health feed
        </Link>
      ) : null}
      <PageHeading
        title="Messages"
        description={
          supportOnly
            ? "You can message care support here until a care procedure chat is available."
            : "Private conversations with your doctors and care procedures."
        }
      />
      <div className={`chat-shell${threadOpen ? " is-thread" : ""}`}>
        <aside className="chat-list">
          <div className="chat-list__head">
            <div className="mini-search">
              <Search size={16} />
              <input
                value={query}
                placeholder="Search conversations"
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
          </div>
          {loading ? <Loader compact label="Opening care chats…" /> : null}

          {!loading && supportOnly ? (
            <div className="chat-list__empty" role="status">
              <strong>No care-program chats yet</strong>
              <p>
                Start a care procedure to message your assigned doctor or care
                team directly. Until then, you can reach Care support for help.
              </p>
              <div className="chat-list__empty-actions">
                <Link className="chat-list__empty-link" to={PATHS.care}>
                  <Stethoscope size={15} aria-hidden="true" />
                  Browse care procedures
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link className="chat-list__empty-link" to={PATHS.support}>
                  <MessageCircle size={15} aria-hidden="true" />
                  Open help &amp; support
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : null}

          {!loading && error && !threads.length ? (
            <div className="chat-list__empty" role="status">
              <strong>Unable to open messages</strong>
              <p>{error}</p>
              <div className="chat-list__empty-actions">
                <Link className="chat-list__empty-link" to={PATHS.care}>
                  Browse care procedures
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
                <Link className="chat-list__empty-link" to={PATHS.support}>
                  Contact support
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          ) : null}

          {!loading && threads.length > 0 && visible.length === 0 ? (
            <div className="chat-list__empty" role="status">
              <strong>No conversation found</strong>
              <p>
                No matching conversations for “{query.trim()}”. Try another
                name.
              </p>
            </div>
          ) : null}

          {visible.map((thread) => (
            <button
              className={activeId === thread.id ? "is-active" : ""}
              type="button"
              key={thread.id}
              onClick={() => {
                setActiveId(thread.id)
                setThreadOpen(true)
              }}
            >
              <span className="avatar avatar--sm avatar--mint">{thread.initials}</span>
              <div>
                <strong>{thread.name}</strong>
                <small className="thread-type">{thread.role}</small>
                <p>{thread.preview}</p>
              </div>
            </button>
          ))}
        </aside>
        <div className="conversation-wrap">
          <button
            type="button"
            className="conversation-back"
            onClick={() => setThreadOpen(false)}
          >
            <ArrowLeft size={16} /> Conversations
          </button>
          <ChatThread
            roomId={active?.roomId || ""}
            title={active?.name || "Care team"}
            subtitle={
              active?.isDoctor
                ? "Doctor · Private conversation"
                : active?.isSupport
                  ? "Support · Help reaching your care team"
                  : "Care program · Private conversation"
            }
            careProgramId={active?.careProgramId || ""}
            patientId={patient?.id || ""}
            loadingRoom={loading}
            roomError={active ? "" : error}
          />
        </div>
        <aside className="chat-context">
          <span className="eyebrow-label">Patient</span>
          <h3>{patient?.name || "Patient"}</h3>
          <p>{patient?.id || "No patient selected"}</p>
          {active ? (
            <div>
              <small>
                {active.isDoctor
                  ? "Doctor"
                  : active.isSupport
                    ? "Conversation"
                    : "Care program"}
              </small>
              <strong>{active.name}</strong>
              <span>{active.roomId}</span>
            </div>
          ) : null}
          {supportOnly ? (
            <div className="chat-context__hint">
              <small>Next step</small>
              <p>
                Join a care procedure to message your assigned doctor. Care
                support can help you get started.
              </p>
              <Link to={PATHS.care}>
                View care procedures <ArrowRight size={14} />
              </Link>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
