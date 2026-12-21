import {
  ArrowLeft,
  CheckCircle2,
  Heart,
  HeartHandshake,
  Lock,
} from "lucide-react"
import {
  communityAdminDepartment,
  communityCategory,
  communityInitials,
} from "./communityMeta"

const GUIDELINES = [
  {
    id: "support",
    icon: Heart,
    text: "Share support, not medical diagnoses",
  },
  {
    id: "privacy",
    icon: Lock,
    text: "Respect every member's privacy",
  },
  {
    id: "urgent",
    icon: HeartHandshake,
    text: "For urgent concerns, contact your care team",
  },
]

const subtitleFor = (community) => {
  const category = communityCategory(community)
  if (category === "Wellness") return "Everyday wellbeing"
  if (category === "Cardiac health") return "Heart health support"
  if (category === "Maternal health") return "Maternal care support"
  if (category === "Nutrition") return "Nutrition & habits"
  return "Health community"
}

const tagFor = (community) => {
  const category = communityCategory(community)
  if (category === "General") return "Public health community"
  return `${category} community`
}

const adminRoleFor = (community) => communityAdminDepartment(community)

export function CommunityPreview({
  community,
  onBack,
  onJoin,
  onNotNow,
}) {
  if (!community) {
    return (
      <div className="community-preview">
        <button type="button" className="community-preview__back" onClick={onBack}>
          <ArrowLeft size={18} />
        </button>
        <div className="community-preview__missing">
          <strong>Community not found</strong>
          <p>This community is no longer available to join.</p>
          <button type="button" className="community-join" onClick={onBack}>
            Back to discover
          </button>
        </div>
      </div>
    )
  }

  const adminName = (() => {
    const host = String(community.createdByName || "").trim()
    if (!host || /super\s*admin|^admin$/i.test(host)) return "Care team"
    return host
  })()
  const description =
    String(community.description || "").trim() ||
    "A welcoming space to discuss everyday habits and get support from your care community."

  return (
    <div className="community-preview">
      <div className="community-preview__top">
        <button type="button" className="community-preview__back" onClick={onBack}>
          <ArrowLeft size={18} />
        </button>
        <div className="community-preview__heading">
          <h1>Community</h1>
          <p>{subtitleFor(community)}</p>
        </div>
      </div>

      <div className="community-preview__shell">
        <section className="community-preview__intro">
          <div className="community-preview__mark" aria-hidden="true">
            {community.image ? (
              <img src={community.image} alt="" />
            ) : (
              <span>{communityInitials(community.name)}</span>
            )}
          </div>
          <span className="community-preview__tag">
            <span />
            {tagFor(community)}
          </span>
          <h2>{community.name || "Community"}</h2>
          <p>{description}</p>

          <div className="community-preview__stats">
            <div>
              <strong>1</strong>
              <small>Members</small>
            </div>
            <div>
              <strong>Active</strong>
              <small>Daily discussions</small>
            </div>
            <div>
              <strong>Clinician</strong>
              <small>Moderated</small>
            </div>
          </div>
        </section>

        <section className="community-preview__side">
          <div className="community-preview__admin">
            <span className="community-chat__avatar tone-mint">
              {communityInitials(adminName)}
            </span>
            <div>
              <small>Community admin</small>
              <strong>{adminName}</strong>
              <span>{adminRoleFor(community)}</span>
            </div>
            <CheckCircle2 size={18} />
          </div>

          <div className="community-preview__rules">
            <h3>Before you join</h3>
            <ul>
              {GUIDELINES.map((item) => {
                const Icon = item.icon
                return (
                  <li key={item.id}>
                    <span>
                      <Icon size={16} />
                    </span>
                    <p>{item.text}</p>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="community-preview__actions">
            <button type="button" className="community-preview__join" onClick={onJoin}>
              Join community
            </button>
            <button type="button" className="community-preview__skip" onClick={onNotNow}>
              Not now
            </button>
          </div>
        </section>
      </div>
    </div>
  )
}
