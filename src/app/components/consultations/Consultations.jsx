import { useNavigate } from "react-router-dom"
import { ArrowRight, Plus, Stethoscope } from "lucide-react"
import { PATHS } from "../../paths"
import { PatientSelector } from "../shared/PatientSelector"
import { Button } from "../ui/Button"
import { PageHeading } from "../ui/PageHeading"
import { Tabs } from "../ui/Tabs"
import { AppointmentList } from "./AppointmentList"

export function Consultations() {
  const navigate = useNavigate()
  return (
    <>
      <PageHeading
        title="Consultations"
        description="Connect with your doctors and review your care history."
        action={
          <Button onClick={() => navigate(PATHS.bookings)}>
            <Plus size={17} /> Book consultation
          </Button>
        }
      />
      <div className="toolbar">
        <Tabs labels={["Upcoming", "Completed", "Cancelled"]} />
        <PatientSelector compact />
      </div>
      <AppointmentList />
      <section className="surface empty-prompt">
        <span>
          <Stethoscope size={24} />
        </span>
        <div>
          <h3>Need to see a specialist?</h3>
          <p>
            Find the right doctor and book a convenient time in just a few
            steps.
          </p>
        </div>
        <Button onClick={() => navigate(PATHS.bookings)}>
          Find a doctor <ArrowRight size={16} />
        </Button>
      </section>
    </>
  )
}
