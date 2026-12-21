import { initialsFromName } from "../../utils/patientCard"
import {
  doctorName,
  flattenSteps,
  formatClockTime,
  formatLongDate,
  nextPlanDate,
  programProgress,
  staffLabel,
  stepStatus,
  toDateInput,
} from "./programUtils"

/** Today as a local YYYY-MM-DD string. */
const localToday = () => {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, "0")
  const day = String(now.getDate()).padStart(2, "0")
  return `${now.getFullYear()}-${month}-${day}`
}

/**
 * A program whose end date is before today and that was never completed has
 * expired — it must not be shown as today's active care.
 */
export const isProgramExpired = (program, today = localToday()) => {
  if (!program || program.status === "completed") return false
  const plans = Array.isArray(program.dailyPlans) ? program.dailyPlans : []
  const lastPlanDate = plans
    .map((plan) => toDateInput(plan?.date))
    .filter(Boolean)
    .sort()
    .pop()
  const end = toDateInput(program.endDate) || lastPlanDate || ""
  return Boolean(end) && end < today
}

/** Programs that can still be shown as current (not expired). */
export const withoutExpiredPrograms = (programs = []) =>
  programs.filter((program) => !isProgramExpired(program))

export const careStatus = {
  "in-progress": { label: "In progress", tone: "success" },
  "to-start": { label: "To start", tone: "warning" },
  completed: { label: "Completed", tone: "neutral" },
  paused: { label: "Paused", tone: "warning" },
}

/** Map API care-program status → Fimora-03 UI status keys. */
export const mapApiStatus = (status) => {
  const key = String(status || "").toLowerCase()
  if (key === "active") return "in-progress"
  if (key === "completed") return "completed"
  if (key === "paused") return "paused"
  // Published = ready for patient, not started yet. Draft is hidden by API.
  if (key === "published" || key === "draft" || key === "pending") return "to-start"
  return "to-start"
}

/**
 * Derive status from actual step execution so the UI always reflects what the
 * patient has done, not what a provider typed into the status field.
 *
 * Rules (in order):
 *  1. Provider-paused programs stay paused regardless of steps.
 *  2. If steps exist, trust execution counts only:
 *     - all completed    → "completed"
 *     - some started     → "in-progress"
 *     - none started     → "to-start"
 *     The raw API status is ignored in this branch to prevent a provider
 *     marking the program "Completed" from showing completion milestones
 *     before the patient has actually done any work.
 *  3. No steps at all → fall back to mapped API status, but cap at "to-start"
 *     unless the API itself says "completed" AND the provider explicitly
 *     finished it (no steps present means nothing to track).
 */
export const resolveProgramUiStatus = (apiProgram) => {
  const apiKey = String(apiProgram?.status || "").toLowerCase()
  if (apiKey === "paused") return "paused"

  const steps = flattenSteps(apiProgram)
  if (steps.length) {
    const statuses = steps.map((step) => stepStatus(step))
    const completedCount = statuses.filter((status) => status === "completed").length
    const startedCount = statuses.filter(
      (status) => status === "completed" || status === "active",
    ).length

    // Only "completed" when every step was actually completed by the patient.
    if (completedCount === steps.length && completedCount > 0) return "completed"
    if (startedCount > 0) return "in-progress"
    return "to-start"
  }

  // No steps present — only trust the API status if the provider deliberately
  // marked it completed (step-less programs used as placeholders).
  if (apiKey === "completed") return "completed"
  return mapApiStatus(apiProgram?.status)
}

const formatDateRange = (startDate, endDate) => {
  const start = formatLongDate(startDate)
  const end = formatLongDate(endDate)
  if (start && end) return `${start} — ${end}`
  return start || end || "Dates to be confirmed"
}

const isPlanFullyComplete = (plan) => {
  const steps = Array.isArray(plan?.steps) ? plan.steps : []
  if (!steps.length) return false
  return steps.every((step) => stepStatus(step) === "completed")
}

const resolveCurrentDay = (program, uiStatus) => {
  const plans = [...(program?.dailyPlans || [])].sort(
    (a, b) => (a.dayNumber || 0) - (b.dayNumber || 0),
  )
  if (!plans.length) return 0
  if (uiStatus === "completed") return plans.length
  if (uiStatus === "to-start") return 0

  // Advance only when prior days' required steps are actually completed.
  const incomplete = plans.find((plan) => {
    const steps = Array.isArray(plan.steps) ? plan.steps : []
    if (!steps.length) return false
    return steps.some((step) => stepStatus(step) !== "completed")
  })
  if (incomplete) return incomplete.dayNumber || 1

  return plans[plans.length - 1]?.dayNumber || plans.length
}

export const isCareDayComplete = (program, dayNumber) => {
  if (String(program?.status || "") === "completed") return true
  const plans = program?.dailyPlans || []
  const plan =
    plans.find((item) => Number(item.dayNumber) === Number(dayNumber)) ||
    plans[Number(dayNumber) - 1]
  return isPlanFullyComplete(plan)
}

const resolveNextStep = (program) => {
  const steps = flattenSteps(program)
  const next = steps.find((step) => stepStatus(step) !== "completed")
  if (!next) {
    const nextDate = nextPlanDate(program)
    return nextDate
      ? `Next session on ${formatLongDate(nextDate)}`
      : "Review your care plan"
  }

  const title =
    next.title || next.planned?.therapyName || `Step ${next.stepNumber}`
  const time = formatClockTime(next.planned?.time)
  if (time) return `${title} at ${time}`
  return title
}

const formatParameterValue = (value, unit = "") => {
  if (value == null) return ""
  if (typeof value === "object") {
    const nested = value.value ?? value.reading ?? value.result ?? ""
    const nestedUnit = value.unit || unit || ""
    return formatParameterValue(nested, nestedUnit)
  }
  const text = String(value).trim()
  if (!text) return ""
  const unitText = String(unit || "").trim()
  if (unitText && !text.toLowerCase().includes(unitText.toLowerCase())) {
    return `${text} ${unitText}`
  }
  return text
}

const humanizeParameterLabel = (label) => {
  const text = String(label || "").trim()
  if (!text) return "Reading"
  if (text === "bloodPressure") return "Blood pressure"
  if (text === "heartRate") return "Heart rate"
  return text
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

const normalizeParameterList = (parsed) => {
  if (Array.isArray(parsed)) {
    return parsed
      .map((item) => {
        if (item == null) return null
        if (typeof item !== "object") {
          const value = formatParameterValue(item)
          return value ? { label: "Reading", value } : null
        }
        const value = formatParameterValue(
          item.value ?? item.reading ?? item.result ?? item,
          item.unit,
        )
        if (!value) return null
        return {
          label: humanizeParameterLabel(
            item.label || item.name || item.key || "Reading",
          ),
          value,
        }
      })
      .filter(Boolean)
  }

  if (parsed && typeof parsed === "object") {
    return Object.entries(parsed)
      .map(([label, value]) => {
        const formatted = formatParameterValue(value)
        if (!formatted) return null
        return {
          label: humanizeParameterLabel(label),
          value: formatted,
        }
      })
      .filter(Boolean)
  }

  return []
}

const parseParameters = (raw) => {
  if (raw == null || raw === "") return []

  // Provider may already send an object/array before stringification.
  if (typeof raw === "object") {
    return normalizeParameterList(raw)
  }

  const text = String(raw).trim()
  if (!text || text === "{}" || text === "[]") return []

  try {
    const parsed = JSON.parse(text)
    // Valid JSON object/array (including empty `{}` / `[]`) must not fall
    // through to plain-text parsing, or empty days render as "{}".
    if (parsed !== null && typeof parsed === "object") {
      return normalizeParameterList(parsed)
    }
    const formatted = formatParameterValue(parsed)
    return formatted ? [{ label: "Reading", value: formatted }] : []
  } catch {
    // fall through to line parsing for plain text notes
  }

  return text
    .split(/\n|;/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [label, ...rest] = line.split(":")
      if (rest.length) {
        return { label: label.trim(), value: rest.join(":").trim() }
      }
      return { label: "Note", value: line }
    })
}

const mapMedicine = (medicine) => {
  const name = medicine?.medicineName || medicine?.name || "Medicine"
  const doseParts = [
    medicine?.dosage || medicine?.dose,
    medicine?.route,
    medicine?.frequency,
  ].filter(Boolean)
  return {
    name,
    dose: doseParts.join(" · ") || medicine?.quantity || "As prescribed",
    guidance:
      medicine?.foodTiming ||
      medicine?.instructions ||
      medicine?.guidance ||
      medicine?.note ||
      "",
  }
}

const formatNoteTimestamp = (value) => {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return formatClockTime(value) || String(value)
  }
  const day = date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
  const time = date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  })
  return `${day} · ${time}`
}

const parseCareNotes = (raw, fallbackAuthor = "Care team") => {
  const normalize = (item) => {
    if (item == null) return null
    if (typeof item === "string") {
      const text = item.trim()
      return text
        ? {
            name: fallbackAuthor,
            role: "",
            time: "",
            text,
          }
        : null
    }
    if (typeof item !== "object") return null

    const text = String(
      item.text || item.note || item.content || item.notes || "",
    ).trim()
    if (!text) return null

    return {
      name: String(item.name || item.author || fallbackAuthor).trim() || fallbackAuthor,
      role: String(item.role || item.senderRole || "").trim(),
      time: formatNoteTimestamp(item.time || item.at || item.createdAt || item.updatedAt),
      text,
    }
  }

  if (!raw) return []

  if (Array.isArray(raw)) {
    return raw.map(normalize).filter(Boolean)
  }

  if (typeof raw === "object") {
    const note = normalize(raw)
    return note ? [note] : []
  }

  const text = String(raw).trim()
  if (!text) return []

  try {
    const parsed = JSON.parse(text)
    if (Array.isArray(parsed)) {
      return parsed.map(normalize).filter(Boolean)
    }
    if (parsed && typeof parsed === "object") {
      const note = normalize(parsed)
      return note ? [note] : []
    }
  } catch {
    /* plain text notes */
  }

  return [
    {
      name: fallbackAuthor,
      role: "",
      time: "",
      text,
    },
  ]
}

export const mapStepToActivity = (step, index, programDoctor = "") => {
  const planned = step?.planned || {}
  const execution = step?.execution || {}
  const start = formatClockTime(planned.time)
  const end = formatClockTime(planned.endTime)
  const time = start && end ? `${start} – ${end}` : start || end || "Time TBD"
  const therapists = (Array.isArray(planned.therapists)
    ? planned.therapists
    : []
  )
    .map(staffLabel)
    .filter(Boolean)
  const clinician = staffLabel(planned.doctor) || programDoctor || "Care doctor"
  const notes = parseCareNotes(execution.notes, clinician)
  const clientRemarks = parseCareNotes(execution.clientRemarks, "Patient")
  const observations = parseCareNotes(execution.observations, clinician)

  return {
    id: String(step?._id || step?.stepNumber || `step-${index + 1}`),
    title: step?.title || planned.therapyName || `Activity ${index + 1}`,
    time,
    clinician,
    team: therapists.join(", ") || "Care team",
    instructions:
      planned.instructions ||
      "Follow the instructions shared by your care team.",
    medicines: (planned.medicines || []).map(mapMedicine),
    parameters: parseParameters(execution.medicalParameters),
    observations,
    clientRemarks,
    notes,
    note:
      notes[0]?.text ||
      observations[0]?.text ||
      clientRemarks[0]?.text ||
      "Your care team will update notes for this activity.",
    executionStatus: stepStatus(step),
  }
}

/** Normalize API care procedure into the shape used by Fimora-03 care UI. */
export function mapCareProgram(apiProgram) {
  if (!apiProgram) return null

  const progress = programProgress(apiProgram)
  const uiStatus = resolveProgramUiStatus(apiProgram)
  const doctor = doctorName(apiProgram)
  const primaryDoctor = apiProgram.primaryDoctor
  const doctorId = String(
    (primaryDoctor && typeof primaryDoctor === "object"
      ? primaryDoctor.staff_id ||
        primaryDoctor.staffId ||
        primaryDoctor.doctorId ||
        primaryDoctor.id ||
        ""
      : "") || "",
  ).trim()
  const dailyPlans = [...(apiProgram.dailyPlans || [])].sort(
    (a, b) => (a.dayNumber || 0) - (b.dayNumber || 0),
  )
  const totalDays =
    progress.totalDays ||
    dailyPlans.length ||
    (apiProgram.startDate && apiProgram.endDate ? 1 : 0)
  const currentDay = resolveCurrentDay(apiProgram, uiStatus)

  return {
    id: String(apiProgram.programId || ""),
    programId: String(apiProgram.programId || ""),
    title: apiProgram.name || "Care Procedure",
    category: apiProgram.programType || "Care program",
    description:
      apiProgram.description ||
      "Your personalized care plan and daily schedule.",
    doctor,
    doctorKey: doctorId || doctor || "—",
    doctorInitials: initialsFromName(doctor === "—" ? "Care" : doctor),
    coordinator: "Care team",
    coordinatorInitials: "CT",
    dates: formatDateRange(apiProgram.startDate, apiProgram.endDate),
    totalDays,
    currentDay,
    completedSteps: progress.completedSteps,
    totalSteps: progress.totalSteps,
    progress: progress.percent,
    status: uiStatus,
    apiStatus: apiProgram.status || "",
    nextStep: resolveNextStep(apiProgram),
    dailyPlans,
    patientId: apiProgram.patientId || "",
    startDate: apiProgram.startDate,
    endDate: apiProgram.endDate,
    primaryDoctor,
  }
}

export function getActivitiesForDay(program, dayNumber) {
  const plans = program?.dailyPlans || []
  const plan =
    plans.find((item) => Number(item.dayNumber) === Number(dayNumber)) ||
    plans[Number(dayNumber) - 1]

  if (!plan) return []

  return (plan.steps || []).map((step, index) =>
    mapStepToActivity(step, index, program.doctor),
  )
}

export function activityStatusMeta(executionStatus) {
  if (executionStatus === "completed") {
    return { label: "Completed", tone: "success", className: "done" }
  }
  if (executionStatus === "active") {
    return { label: "In progress", tone: "info", className: "active" }
  }
  return { label: "Upcoming", tone: "warning", className: "" }
}
