import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
  CalendarDays,
  ChevronRight,
  FileHeart,
  MessageCircle,
  Stethoscope,
} from "lucide-react"
import { usePatient } from "../../context/PatientContext"
import { getAllCarePrograms } from "../../services/careProgramService"
import {
  mapCareProgram,
  withoutExpiredPrograms,
} from "../care/mapCareProgram"

const baseActions = [
  { id: "book", icon: Stethoscope, label: "Book consultation", path: "/bookings", color: "mint" },
  { id: "bookings", icon: CalendarDays, label: "My bookings", path: "/bookings", color: "blue" },
  { id: "message", icon: MessageCircle, label: "Message care team", path: "/messages", color: "lilac" },
  { id: "records", icon: FileHeart, label: "Health records", path: "/documents", color: "peach" },
]

const messagesPathForProgram = (programId) => {
  const id = String(programId || "").trim()
  return id ? `/messages?program=${encodeURIComponent(id)}` : "/messages"
}

const pickActiveProgramId = (programs = []) => {
  const mapped = withoutExpiredPrograms(
    programs.map(mapCareProgram).filter(Boolean),
  )
  const active =
    mapped.find((item) => item.status === "in-progress") ||
    mapped.find((item) => item.status === "paused") ||
    mapped[0] ||
    null
  return String(active?.id || active?.programId || "").trim()
}

export function QuickActions() {
  const { patient, isLoadingPatients } = usePatient()
  const trackRef = useRef(null)
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [activeProgramId, setActiveProgramId] = useState("")

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (isLoadingPatients) return
      if (!patient?.id) {
        if (!cancelled) setActiveProgramId("")
        return
      }
      try {
        const res = await getAllCarePrograms({
          patientId: patient.id,
          page: 1,
          limit: 100,
        })
        if (cancelled) return
        const rows = Array.isArray(res?.data) ? res.data : []
        setActiveProgramId(pickActiveProgramId(rows))
      } catch {
        if (!cancelled) setActiveProgramId("")
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [patient?.id, isLoadingPatients])

  const actions = baseActions.map((action) =>
    action.id === "message"
      ? { ...action, path: messagesPathForProgram(activeProgramId) }
      : action,
  )

  const scrollToIndex = (index) => {
    const track = trackRef.current
    if (!track) return
    const card = track.children[index]
    if (!card) return
    track.scrollTo({ left: card.offsetLeft, behavior: "smooth" })
    setActive(index)
  }

  useEffect(() => {
    const track = trackRef.current
    if (!track) return

    const onScroll = () => {
      const cards = [...track.children]
      if (!cards.length) return
      const center = track.scrollLeft + track.clientWidth / 2
      let nearest = 0
      let nearestDist = Infinity
      cards.forEach((card, index) => {
        const cardCenter = card.offsetLeft + card.clientWidth / 2
        const dist = Math.abs(cardCenter - center)
        if (dist < nearestDist) {
          nearestDist = dist
          nearest = index
        }
      })
      setActive(nearest)
    }

    track.addEventListener("scroll", onScroll, { passive: true })
    return () => track.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    if (paused) return
    const id = setInterval(() => {
      scrollToIndex((active + 1) % actions.length)
    }, 3200)
    return () => clearInterval(id)
  }, [active, paused, actions.length])

  return (
    <div
      className="quick-actions-carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
    >
      <div className="quick-actions" ref={trackRef}>
        {actions.map(({ id, icon: ActionIcon, label, path, color }) => (
          <Link
            to={path}
            key={id}
            className={`quick-action quick-action--${color}`}
          >
            <span>
              <ActionIcon size={21} />
            </span>
            <strong>{label}</strong>
            <ChevronRight size={16} />
          </Link>
        ))}
      </div>
      <div className="quick-actions__footer">
        <div className="quick-actions__dots" role="tablist" aria-label="Quick actions">
          {actions.map(({ id, label }, index) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-label={`Show ${label}`}
              aria-selected={active === index}
              className={active === index ? "is-active" : undefined}
              onClick={() => {
                setPaused(true)
                scrollToIndex(index)
              }}
            />
          ))}
        </div>
      </div>
    </div>
  )
}
