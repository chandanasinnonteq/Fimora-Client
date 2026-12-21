import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Check } from "lucide-react"
import { usePatient } from "../../context/PatientContext"
import { getAllCarePrograms } from "../../services/careProgramService"
import {
  activityStatusMeta,
  getActivitiesForDay,
  mapCareProgram,
  withoutExpiredPrograms,
} from "../care/mapCareProgram"
import { toDateInput } from "../care/programUtils"
import { Button } from "../ui/Button"
import { Loader } from "../ui/Loader"
import { Status } from "../ui/Status"

const pickActiveProgram = (programs = []) =>
  programs.find((item) => item.status === "in-progress") ||
  programs.find((item) => item.status === "paused") ||
  programs.find((item) => item.status === "to-start") ||
  programs[0] ||
  null

const resolveTimelineDay = (program) => {
  if (!program) return 1
  const today = toDateInput(new Date())
  const plans = Array.isArray(program.dailyPlans) ? program.dailyPlans : []
  const todayPlan = plans.find((plan) => toDateInput(plan.date) === today)
  if (todayPlan?.dayNumber) return todayPlan.dayNumber

  if (program.status === "to-start") {
    return plans[0]?.dayNumber || 1
  }
  if (program.status === "completed") {
    return (
      plans[plans.length - 1]?.dayNumber ||
      program.totalDays ||
      program.currentDay ||
      1
    )
  }
  return program.currentDay || plans[0]?.dayNumber || 1
}

const mapActivityToTimelineItem = (activity) => {
  const meta = activityStatusMeta(activity?.executionStatus)
  const timeLabel =
    activity?.time && activity.time !== "Time TBD"
      ? activity.time.split("–")[0].trim()
      : "—"
  const detailParts = [activity?.clinician, activity?.team].filter(
    (part) => part && part !== "Care team",
  )
  return {
    id: activity.id,
    time: timeLabel,
    title: activity.title || "Care activity",
    meta: detailParts[0] || activity?.instructions || "Care activity",
    state: meta.label,
    tone: meta.className,
    statusTone: meta.tone,
  }
}

export function TodayTimeline({ program: programProp }) {
  const navigate = useNavigate()
  const { patient, isLoadingPatients } = usePatient()
  const [program, setProgram] = useState(programProp || null)
  const [isLoading, setIsLoading] = useState(!programProp)

  useEffect(() => {
    if (programProp) {
      setProgram(programProp)
      setIsLoading(false)
    }
  }, [programProp])

  useEffect(() => {
    if (programProp) return undefined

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
            .filter(
              (item) =>
                item && String(item.apiStatus || "").toLowerCase() !== "draft",
            ),
        )
        setProgram(pickActiveProgram(mapped))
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
  }, [patient?.id, isLoadingPatients, programProp])

  const dayNumber = useMemo(() => resolveTimelineDay(program), [program])

  const items = useMemo(() => {
    if (!program) return []
    return getActivitiesForDay(program, dayNumber).map(mapActivityToTimelineItem)
  }, [program, dayNumber])

  const timelineCopy =
    program?.status === "completed"
      ? ["Program summary", "Completion milestones"]
      : program?.status === "to-start"
        ? ["Before you begin", "Getting ready"]
        : ["Today's care", "Your daily journey"]

  if (isLoading || isLoadingPatients) {
    return (
      <section className="surface timeline-card">
        <Loader compact label="Loading today’s care…" />
      </section>
    )
  }

  return (
    <section className="surface timeline-card">
      <div className="section-heading">
        <div>
          <span>{timelineCopy[0]}</span>
          <h2>{timelineCopy[1]}</h2>
        </div>
        <Button
          variant="ghost"
          onClick={() =>
            navigate(program?.id ? `/care/${program.id}` : "/care")
          }
        >
          View all
        </Button>
      </div>
      <div className="timeline">
        {!program || items.length === 0 ? (
          <div className="timeline__item">
            <time>—</time>
            <span className="timeline__dot" />
            <div>
              <strong>
                {!program
                  ? "No care procedure yet"
                  : "No activities scheduled for today"}
              </strong>
              <small>
                {!program
                  ? "Assigned care activities will appear here."
                  : `Day ${dayNumber} has no steps yet.`}
              </small>
            </div>
            <Status tone="neutral">Waiting</Status>
          </div>
        ) : (
          items.map((item) => (
            <div className={`timeline__item ${item.tone}`} key={item.id}>
              <time>{item.time}</time>
              <span className="timeline__dot">
                {item.tone === "done" && <Check size={12} />}
              </span>
              <div>
                <strong>{item.title}</strong>
                <small>{item.meta}</small>
              </div>
              <Status tone={item.statusTone}>{item.state}</Status>
            </div>
          ))
        )}
      </div>
    </section>
  )
}
