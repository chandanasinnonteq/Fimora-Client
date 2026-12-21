import { useEffect, useMemo, useState } from "react"
import { Activity } from "lucide-react"
import { usePatient } from "../../context/PatientContext"
import { getAllCarePrograms } from "../../services/careProgramService"
import {
  getActivitiesForDay,
  mapCareProgram,
  withoutExpiredPrograms,
} from "../care/mapCareProgram"
import { toDateInput } from "../care/programUtils"
import { Status } from "../ui/Status"

const pickActiveProgram = (programs = []) =>
  programs.find((item) => item.status === "in-progress") ||
  programs.find((item) => item.status === "paused") ||
  programs.find((item) => item.status === "to-start") ||
  null

/** "10:30 AM – 11:00 AM" → minutes since midnight for the start time. */
const startMinutes = (timeLabel) => {
  const match = String(timeLabel || "").match(/(\d{1,2}):(\d{2})\s*(AM|PM)?/i)
  if (!match) return null
  let hours = Number(match[1])
  const minutes = Number(match[2])
  const meridiem = String(match[3] || "").toUpperCase()
  if (meridiem === "PM" && hours < 12) hours += 12
  if (meridiem === "AM" && hours === 12) hours = 0
  return hours * 60 + minutes
}

const startLabel = (timeLabel) => String(timeLabel || "").split("–")[0].trim()

const resolveTodayActivities = (program) => {
  const plans = Array.isArray(program?.dailyPlans) ? program.dailyPlans : []
  const today = toDateInput(new Date())
  const todayPlan = plans.find((plan) => toDateInput(plan.date) === today)
  if (!todayPlan?.dayNumber) return []
  return getActivitiesForDay(program, todayPlan.dayNumber)
}

/** Builds the pulse message from the patient's own care procedure, or null. */
const buildPulse = (program) => {
  if (!program) return null

  if (program.status === "completed") {
    return {
      message: `Your care procedure "${program.title}" is complete.`,
      tone: "success",
      label: "Completed",
    }
  }

  if (program.status === "to-start") {
    return {
      message: `Your care procedure "${program.title}" is ready to begin.`,
      tone: "info",
      label: "Ready",
    }
  }

  if (program.status === "paused") {
    return {
      message: `Your care procedure "${program.title}" is currently paused.`,
      tone: "warning",
      label: "Paused",
    }
  }

  const activities = resolveTodayActivities(program)
  if (!activities.length) {
    return {
      message: "No activities are scheduled for you today.",
      tone: "neutral",
      label: "Rest day",
    }
  }

  const pending = activities.filter((item) => item.executionStatus !== "completed")
  if (!pending.length) {
    return {
      message: "You're all caught up. All of today's activities are done.",
      tone: "success",
      label: "On track",
    }
  }

  const now = new Date()
  const nowMinutes = now.getHours() * 60 + now.getMinutes()
  const timed = pending
    .map((item) => ({ item, start: startMinutes(item.time) }))
    .filter((entry) => entry.start !== null)
    .sort((a, b) => a.start - b.start)
  const futureTimed = timed.filter((entry) => entry.start >= nowMinutes)
  const upcoming = futureTimed[0]
  // Pending activities that are past their time (or have no time set).
  const overdueCount = pending.length - futureTimed.length

  if (upcoming && overdueCount === 0) {
    return {
      message: `You're all caught up. Your next activity starts at ${startLabel(upcoming.item.time)}.`,
      tone: "success",
      label: "On track",
    }
  }

  const count = overdueCount || pending.length
  return {
    message: `You have ${count} pending ${count === 1 ? "activity" : "activities"} today.${
      upcoming ? ` Next one starts at ${startLabel(upcoming.item.time)}.` : ""
    }`,
    tone: "warning",
    label: "Pending",
  }
}

export function HealthPulse() {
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
  }, [patient?.id, isLoadingPatients])

  const pulse = useMemo(() => buildPulse(program), [program])

  // Only show the pulse when it applies to an assigned care procedure.
  if (isLoading || isLoadingPatients || !pulse) return null

  return (
    <div className="health-pulse">
      <span>
        <Activity size={18} />
        <b>Health pulse</b>
      </span>
      <p>{pulse.message}</p>
      <Status tone={pulse.tone}>{pulse.label}</Status>
    </div>
  )
}
