import { useEffect, useId, useRef, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import {
  ArrowRight,
  Check,
  ListChecks,
  MessageCircle,
  MoreHorizontal,
  Sparkles,
} from "lucide-react"
import { usePatient } from "../../context/PatientContext"
import { Loader } from "../ui/Loader"
import { getAllCarePrograms } from "../../services/careProgramService"
import {
  getActivitiesForDay,
  mapCareProgram,
  withoutExpiredPrograms,
} from "../care/mapCareProgram"

function CareProgramMenu({ programId }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const menuId = useId()

  useEffect(() => {
    if (!open) return undefined
    const onPointerDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false)
      }
    }
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("pointerdown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  const go = (path) => {
    setOpen(false)
    navigate(path)
  }

  return (
    <div className="care-card__menu" ref={rootRef}>
      <button
        type="button"
        className="care-card__menu-trigger"
        aria-label="Care program options"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <MoreHorizontal size={20} />
      </button>
      {open ? (
        <ul id={menuId} className="care-card__menu-list" role="menu">
          <li role="none">
            <button
              type="button"
              role="menuitem"
              onClick={() => go(`/care/${programId}`)}
            >
              <ArrowRight size={15} /> View care procedure
            </button>
          </li>
          <li role="none">
            <button type="button" role="menuitem" onClick={() => go("/care")}>
              <ListChecks size={15} /> All care procedures
            </button>
          </li>
          <li role="none">
            <button
              type="button"
              role="menuitem"
              onClick={() =>
                go(
                  programId
                    ? `/messages?program=${encodeURIComponent(programId)}`
                    : "/messages",
                )
              }
            >
              <MessageCircle size={15} /> Message care team
            </button>
          </li>
        </ul>
      ) : null}
    </div>
  )
}

export function CareProgramCard() {
  const { patient, isLoadingPatients } = usePatient()
  const [program, setProgram] = useState(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (isLoadingPatients) return
      if (!patient?.id) {
        setProgram(null)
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
        const mapped = withoutExpiredPrograms(
          (Array.isArray(res?.data) ? res.data : [])
            .map(mapCareProgram)
            .filter(Boolean),
        )
        const active =
          mapped.find((item) => item.status === "in-progress") ||
          mapped.find((item) => item.status === "paused") ||
          mapped[0] ||
          null
        setProgram(active)
      } catch {
        if (!cancelled) setProgram(null)
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [patient?.id, isLoadingPatients])

  if (isLoading || isLoadingPatients) {
    return (
      <article className="care-card">
        <Loader compact label="Loading care procedure…" />
      </article>
    )
  }

  if (!program) {
    return (
      <article className="care-card">
        <div className="care-card__head">
          <span className="care-card__icon">
            <Sparkles size={21} />
          </span>
          <div>
            <small>Active care procedure</small>
            <h2>No program yet</h2>
          </div>
        </div>
        <p>Your assigned care procedures will appear here.</p>
        <Link to="/care" className="text-link">
          View care procedures <ArrowRight size={15} />
        </Link>
      </article>
    )
  }

  const activities = getActivitiesForDay(
    program,
    program.currentDay || program.dailyPlans?.[0]?.dayNumber || 1,
  ).slice(0, 3)

  return (
    <article className="care-card">
      <div className="care-card__head">
        <span className="care-card__icon">
          <Sparkles size={21} />
        </span>
        <div>
          <small>Active care procedure</small>
          <h2>{program.title}</h2>
        </div>
        <CareProgramMenu programId={program.id} />
      </div>
      <div className="progress-summary">
        <div
          className="progress-ring"
          style={{ "--progress": `${program.progress}%` }}
        >
          <span>
            <strong>{program.currentDay || 0}</strong>
            <small>of {program.totalDays || 0}</small>
          </span>
        </div>
        <div>
          <strong>
            {program.progress > 0
              ? "You're making great progress"
              : "Your care plan is ready"}
          </strong>
          <p>
            {program.totalDays
              ? `${Math.max(program.totalDays - (program.currentDay || 0), 0)} days remaining`
              : program.dates}{" "}
            · {program.doctor}
          </p>
          <div className="progress-track">
            <span style={{ width: `${program.progress}%` }} />
          </div>
        </div>
      </div>
      <div className="mini-activities">
        {activities.length === 0 && <span>No activities scheduled yet</span>}
        {activities.map((activity) => (
          <span key={activity.id}>
            <i className={activity.executionStatus === "completed" ? "done" : activity.executionStatus === "active" ? "active" : ""}>
              {activity.executionStatus === "completed" ? (
                <Check size={12} />
              ) : null}
            </i>{" "}
            {activity.title}{" "}
            {activity.time && activity.time !== "Time TBD" ? (
              <b>{activity.time.split("–")[0].trim()}</b>
            ) : null}
          </span>
        ))}
      </div>
      <Link to={`/care/${program.id}`} className="text-link">
        View care procedure <ArrowRight size={15} />
      </Link>
    </article>
  )
}
