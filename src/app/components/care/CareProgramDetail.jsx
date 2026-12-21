import { useEffect, useState } from "react"
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom"
import {
  ArrowLeft,
  CalendarDays,
  HeartHandshake,
  Leaf,
  MessageCircle,
} from "lucide-react"
import { usePatient } from "../../context/PatientContext"
import {
  getAllCarePrograms,
  getCareProgramById,
} from "../../services/careProgramService"
import { Loader } from "../ui/Loader"
import { Status } from "../ui/Status"
import { CareProgramChat } from "./CareProgramChat"
import { DailyCarePlan } from "./DailyCarePlan"
import { careStatus, mapCareProgram } from "./mapCareProgram"

const DETAIL_TABS = [
  ["plan", "Daily plan", CalendarDays],
  ["messages", "Messages", MessageCircle],
]

const pickPreferredProgram = (programs = []) =>
  programs.find((item) => item.status === "in-progress") ||
  programs.find((item) => item.status === "paused") ||
  programs.find((item) => item.status === "to-start") ||
  programs[0] ||
  null

export function CareProgramDetail() {
  const { programId } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { patient, isLoadingPatients } = usePatient()
  const [program, setProgram] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const activeTab = searchParams.get("tab") === "messages" ? "messages" : "plan"

  const setActiveTab = (tab) => {
    const next = new URLSearchParams(searchParams)
    if (tab === "messages") next.set("tab", "messages")
    else next.delete("tab")
    setSearchParams(next, { replace: true })
  }

  useEffect(() => {
    let cancelled = false

    const loadForPatient = async () => {
      if (isLoadingPatients) return

      if (!patient?.id) {
        setProgram(null)
        setError("Select a patient profile to view care procedures.")
        setIsLoading(false)
        return
      }

      if (!programId) {
        setProgram(null)
        setError("Care program not found")
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setError("")

      try {
        const res = await getCareProgramById(programId)
        if (cancelled) return

        const raw = Array.isArray(res?.data) ? res.data[0] : null
        const mapped = raw ? mapCareProgram(raw) : null
        const belongsToPatient =
          mapped &&
          String(mapped.patientId || "").trim() === String(patient.id).trim()

        if (belongsToPatient) {
          setProgram(mapped)
          return
        }

        // Patient changed (or URL program is for someone else): load this patient's programs.
        const listRes = await getAllCarePrograms({
          patientId: patient.id,
          page: 1,
          limit: 100,
        })
        if (cancelled) return

        const programs = (Array.isArray(listRes?.data) ? listRes.data : [])
          .map(mapCareProgram)
          .filter(
            (item) =>
              item?.id &&
              String(item.apiStatus || "").toLowerCase() !== "draft",
          )

        const nextProgram = pickPreferredProgram(programs)
        if (!nextProgram) {
          setProgram(null)
          setError(
            `${patient.name || "This patient"} doesn’t have a care procedure yet.`,
          )
          navigate("/care", { replace: true })
          return
        }

        if (String(nextProgram.id) === String(programId)) {
          setProgram(nextProgram)
          return
        }

        navigate(`/care/${nextProgram.id}`, { replace: true })
      } catch (err) {
        if (!cancelled) {
          setProgram(null)
          setError(err.message || "Failed to load care procedure")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadForPatient()
    return () => {
      cancelled = true
    }
  }, [programId, patient?.id, patient?.name, isLoadingPatients, navigate])

  useEffect(() => {
    if (window.location.hash !== "#care-chat") return
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev)
        if (next.get("tab") === "messages") return prev
        next.set("tab", "messages")
        return next
      },
      { replace: true },
    )
  }, [programId, setSearchParams])

  if (isLoading || isLoadingPatients) {
    return <Loader label="Loading care procedure…" />
  }

  if (!program) {
    return (
      <section className="surface care-program-missing">
        <HeartHandshake size={30} />
        <h2>Care program not found</h2>
        <p>
          {error ||
            "This plan may no longer be assigned to this patient."}
        </p>
        <Link to="/care" className="ui-button ui-button--primary">
          <ArrowLeft size={16} /> Back to care procedures
        </Link>
      </section>
    )
  }

  const status = careStatus[program.status] || careStatus["to-start"]

  return (
    <>
      <Link to="/care" className="care-detail-back">
        <span className="care-detail-back__icon" aria-hidden="true">
          <ArrowLeft size={15} />
        </span>
        <span className="care-detail-back__copy">
          <small>Back</small>
          <strong>All care procedures</strong>
        </span>
      </Link>
      <section className="care-detail-intro surface">
        <div className="care-detail-intro__top">
          <span className="care-detail-intro__icon" aria-hidden="true">
            <Leaf size={20} />
          </span>
          <div className="care-detail-intro__badges">
            <span className="care-detail-intro__type">{program.category}</span>
            <Status tone={status.tone}>{status.label}</Status>
          </div>
        </div>
        <h1>{program.title}</h1>
        {program.description ? (
          <p>{program.description}</p>
        ) : (
          <p className="care-detail-intro__fallback">
            Your personalized care plan and daily schedule.
          </p>
        )}
      </section>
      <section className={`care-hero care-hero--${program.status === "paused" ? "in-progress" : program.status}`}>
        <div>
          <span className="eyebrow-label">
            {status.label}
            {program.status === "in-progress" &&
              program.totalSteps > 0 &&
              ` · ${program.completedSteps || 0} of ${program.totalSteps} steps`}
          </span>
          <h2>Your personalized care plan</h2>
          <p>{program.nextStep}</p>
          <div className="care-hero__people">
            <span className="avatar avatar--sm avatar--mint">
              {program.doctorInitials}
            </span>
            <span>
              <small>Program doctor</small>
              <strong>{program.doctor}</strong>
            </span>
            <span className="avatar avatar--sm avatar--lilac">
              {program.coordinatorInitials}
            </span>
            <span>
              <small>Coordinator</small>
              <strong>{program.coordinator}</strong>
            </span>
          </div>
        </div>
        <div className="care-progress-large">
          <div
            className="progress-ring"
            style={{ "--progress": `${program.progress}%` }}
          >
            <span>
              <strong>{program.progress}%</strong>
              <small>complete</small>
            </span>
          </div>
          <p>{program.dates}</p>
        </div>
      </section>
      <div className="care-detail-tabs" role="tablist" aria-label="Care program sections">
        {DETAIL_TABS.map(([value, label, Icon]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={activeTab === value}
            className={activeTab === value ? "is-active" : ""}
            onClick={() => setActiveTab(value)}
          >
            <Icon size={15} aria-hidden="true" />
            {label}
          </button>
        ))}
      </div>

      {activeTab === "plan" ? (
        <DailyCarePlan
          program={program}
          onOpenMessages={() => setActiveTab("messages")}
        />
      ) : (
        <CareProgramChat program={program} />
      )}
    </>
  )
}
