import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { Plus } from "lucide-react"
import { PATHS } from "../../paths"
import { usePatient } from "../../context/PatientContext"
import { PatientSelector } from "../shared/PatientSelector"
import { Button } from "../ui/Button"
import { PageHeading } from "../ui/PageHeading"
import { AppointmentHero } from "./AppointmentHero"
import { CareProgramCard } from "./CareProgramCard"
import { FeedPreview } from "./FeedPreview"
import { HealthPulse } from "./HealthPulse"
import { MessagesPreview } from "./MessagesPreview"
import { QuickActions } from "./QuickActions"
import { TodayTimeline } from "./TodayTimeline"

const formatToday = (date) =>
  date.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  })

const greetingFor = (date) => {
  const hour = date.getHours()
  if (hour < 12) return "Good morning"
  if (hour < 17) return "Good afternoon"
  return "Good evening"
}

/** Re-renders at midnight so the date stays current on a long-open tab. */
function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 60 * 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

export function Dashboard() {
  const { patient } = usePatient()
  const navigate = useNavigate()
  const now = useNow()
  const today = formatToday(now)
  const greeting = greetingFor(now)
  const firstName = String(patient?.name || "there").split(" ")[0]
  return (
    <>
      <PageHeading
        eyebrow={today}
        title={`${greeting}, ${firstName}`}
        description="Here’s what’s happening with your care today."
        action={
          <>
            <PatientSelector compact />
            <Button onClick={() => navigate(PATHS.bookings)}>
              <Plus size={17} /> Book consultation
            </Button>
          </>
        }
      />
      <HealthPulse />
      <QuickActions />
      <div className="dashboard-primary">
        <AppointmentHero />
        <CareProgramCard />
      </div>
      <div className="dashboard-secondary">
        <TodayTimeline />
        <MessagesPreview />
      </div>
      <FeedPreview />
    </>
  )
}
