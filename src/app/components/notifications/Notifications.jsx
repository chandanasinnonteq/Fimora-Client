import {
  Activity,
  CalendarDays,
  MessageCircle,
  ShoppingBag,
} from "lucide-react"
import { Button } from "../ui/Button"
import { PageHeading } from "../ui/PageHeading"

export function Notifications() {
  const notifications = [
    [
      CalendarDays,
      "Your consultation starts in 30 minutes",
      "Join when you’re ready from the consultation page.",
      "Now",
      "mint",
    ],
    [
      MessageCircle,
      "New message from Dr. Anjali Menon",
      "Your latest report looks good.",
      "2m",
      "blue",
    ],
    [
      Activity,
      "Uzhichil therapy marked complete",
      "Your care journey has been updated.",
      "1h",
      "peach",
    ],
    [
      ShoppingBag,
      "Your marketplace order has shipped",
      "Order #MD28419 is on its way.",
      "Yesterday",
      "lilac",
    ],
  ]
  return (
    <>
      <PageHeading
        title="Notifications"
        description="Reminders and updates from across your healthcare journey."
        action={<Button variant="secondary">Mark all as read</Button>}
      />
      <section className="surface notification-list">
        <span className="section-kicker">Today</span>
        {notifications.map(([ItemIcon, title, text, time, color], index) => (
          <article className={index < 2 ? "is-unread" : ""} key={title}>
            <span className={`notification-icon notification-icon--${color}`}>
              <ItemIcon size={19} />
            </span>
            <div>
              <h3>{title}</h3>
              <p>{text}</p>
            </div>
            <time>{time}</time>
            {index < 2 && <i />}
          </article>
        ))}
      </section>
    </>
  )
}
