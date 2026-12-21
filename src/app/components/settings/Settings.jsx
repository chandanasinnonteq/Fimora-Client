import { Link } from "react-router-dom"
import {
  Bell,
  ChevronRight,
  CircleHelp,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react"
import { PageHeading } from "../ui/PageHeading"

export function Settings() {
  const groups = [
    ["Account", "Personal details and linked patient profiles", Users],
    ["Notifications", "Choose push, email, and SMS preferences", Bell],
    [
      "Privacy & security",
      "Sessions, permissions, and health data privacy",
      ShieldCheck,
    ],
    [
      "Language & accessibility",
      "Language, text size, contrast, and motion",
      Sparkles,
    ],
    [
      "Help center",
      "Contact the hospital or raise a support request",
      CircleHelp,
    ],
  ]
  return (
    <>
      <PageHeading
        title="Settings"
        description="Make Fimora work the way you need it to."
      />
      <div className="settings-list">
        {groups.map(([title, description, ItemIcon]) => {
          const content = (
            <>
              <span>
                <ItemIcon size={21} />
              </span>
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              <ChevronRight size={19} />
            </>
          )
          if (title === "Help center") {
            return (
              <Link className="surface" key={title} to="/support">
                {content}
              </Link>
            )
          }
          return (
            <button className="surface" key={title} type="button">
              {content}
            </button>
          )
        })}
      </div>
    </>
  )
}
