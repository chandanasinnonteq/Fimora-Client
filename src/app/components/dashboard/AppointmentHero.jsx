import {
  CalendarDays,
  Clock3,
  ShieldCheck,
  Video,
} from "lucide-react"
import { doctorPhoto } from "../../data/appointments"
import { Button } from "../ui/Button"
import { Status } from "../ui/Status"

export function AppointmentHero() {
  return (
    <article className="appointment-hero">
      <div className="appointment-hero__top">
        <span className="section-kicker">
          <CalendarDays size={16} /> Next appointment
        </span>
        <Status>Confirmed</Status>
      </div>
      <div className="appointment-hero__doctor">
        <img
          src={doctorPhoto}
          alt="Dr. Anjali Menon consulting with a patient"
        />
        <div>
          <small>Cardiology · Follow-up</small>
          <h2>Dr. Anjali Menon</h2>
          <span>
            <ShieldCheck size={14} /> Senior Consultant
          </span>
        </div>
      </div>
      <div className="appointment-hero__details">
        <span>
          <CalendarDays size={17} />
          <small>Date</small>
          <strong>12 October 2026</strong>
        </span>
        <span>
          <Clock3 size={17} />
          <small>Time</small>
          <strong>10:30 AM</strong>
        </span>
        <span>
          <Video size={17} />
          <small>Type</small>
          <strong>Video consultation</strong>
        </span>
      </div>
      <div className="card-actions">
        <Button>
          <Video size={17} /> Join consultation
        </Button>
        <Button variant="secondary">View details</Button>
      </div>
    </article>
  )
}
