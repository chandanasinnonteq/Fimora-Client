import { CalendarDays, Clock3, Video } from "lucide-react"
import { appointments } from "../../data/appointments"
import { Button } from "../ui/Button"
import { Status } from "../ui/Status"

export function AppointmentList({ booking = false }) {
  return (
    <div className="record-list">
      {appointments.map((item, index) => (
        <article className="record-card" key={item.name + index}>
          <span className={`avatar avatar--lg avatar--${item.color}`}>
            {item.name
              .split(" ")
              .slice(1)
              .map((x) => x[0])
              .join("")}
          </span>
          <div className="record-card__main">
            <small>{item.specialty}</small>
            <h3>{item.name}</h3>
            <div>
              <span>
                <CalendarDays size={15} />
                {item.date}
              </span>
              <span>
                <Clock3 size={15} />
                {item.time}
              </span>
              <span>
                <Video size={15} />
                {item.type}
              </span>
            </div>
          </div>
          <Status tone={item.status === "Completed" ? "neutral" : "success"}>
            {item.status}
          </Status>
          <div className="record-card__actions">
            <Button variant="secondary">View details</Button>
            {!booking && index === 0 && (
              <Button>
                <Video size={16} /> Join
              </Button>
            )}
          </div>
        </article>
      ))}
    </div>
  )
}
