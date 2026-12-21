export const toDateInput = (value) => {
  if (!value) return ""
  const text = String(value)
  if (/^\d{4}-\d{2}-\d{2}/.test(text)) return text.slice(0, 10)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const year = date.getUTCFullYear()
  const month = String(date.getUTCMonth() + 1).padStart(2, "0")
  const day = String(date.getUTCDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export const formatLongDate = (value) => {
  const ymd = toDateInput(value)
  if (!ymd) return ""
  const [year, month, day] = ymd.split("-").map(Number)
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  })
}

export const formatClockTime = (value) => {
  if (!value) return ""
  const text = String(value)
  const match = text.match(/^(\d{1,2}):(\d{2})/)
  if (match) {
    const hour = Number(match[1])
    const minutes = match[2]
    const suffix = hour >= 12 ? "PM" : "AM"
    const twelve = hour % 12 || 12
    return `${String(twelve).padStart(2, "0")}:${minutes} ${suffix}`
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return text
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
  })
}

export const staffLabel = (person) => {
  if (!person) return ""
  if (typeof person === "string") return person.trim()
  return String(person.name || person.staff_name || "").trim()
}

export const doctorName = (program) => {
  const named = staffLabel(program?.primaryDoctor)
  if (named) return named
  const planned = program?.dailyPlans?.[0]?.steps?.[0]?.planned?.doctor
  return staffLabel(planned) || "—"
}

export const flattenSteps = (program) =>
  (program?.dailyPlans || []).flatMap((plan, dayIndex) =>
    (plan.steps || []).map((step, stepIndex) => ({
      ...step,
      dayNumber: plan.dayNumber || dayIndex + 1,
      date: plan.date,
      planned: step.planned || {},
      execution: step.execution || {},
      stepNumber: Number(step.stepNumber) || stepIndex + 1,
    })),
  )

export const stepStatus = (step) => {
  const raw = String(step?.execution?.status || "pending").toLowerCase()
  if (raw === "completed") return "completed"
  if (raw === "active" || raw === "in-progress") return "active"
  return "pending"
}

export const programProgress = (program) => {
  const steps = flattenSteps(program)
  const totalSteps = steps.length
  const completedSteps = steps.filter(
    (step) => stepStatus(step) === "completed",
  ).length
  const percent = totalSteps
    ? Math.min(100, Math.round((completedSteps / totalSteps) * 100))
    : 0

  return {
    totalDays: (program?.dailyPlans || []).length,
    totalSteps,
    completedSteps,
    percent,
  }
}

export const nextPlanDate = (program) => {
  const today = toDateInput(new Date())
  const upcoming = (program?.dailyPlans || [])
    .map((plan) => toDateInput(plan.date))
    .filter((date) => date && date >= today)
    .sort()
  return upcoming[0] || ""
}
