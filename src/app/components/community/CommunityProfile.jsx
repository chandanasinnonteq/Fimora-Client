import {
  ArrowLeft,
  CheckCircle2,
  Heart,
  HeartPulse,
  Lock,
} from "lucide-react"
import {
  communityAdminDepartment,
  communityCategory,
  communityInitials,
  communityMemberCount,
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
    icon: HeartPulse,
    text: "For urgent concerns, contact your care team",
  },
]

const adminSpecialty = (community) => communityAdminDepartment(community)

const adminName = (community) => {
  const host = String(community?.createdByName || "").trim()
  if (!host || /super\s*admin|^admin$/i.test(host)) return "Care team"
  return host
}

const subtitleFromCommunity = (community) => {
  const topics = String(community?.description || "")
    .split(/[^A-Za-z0-9]+/)
    .filter((word) => word.length > 3)
    .slice(0, 2)
  if (topics.length) {
    return topics.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" · ")
  }
  return communityCategory(community)
}

export function CommunityProfile({
  community,
  joined = false,
  currentUserName = "",
  onBack,
  onJoin,
  onOpenChat,
  onLeave,
}) {
  if (!community) {
    return (
      <div className="community-profile">
        <button type="button" className="community-profile__back" onClick={onBack}>
          <ArrowLeft size={18} />
        </button>
        <p className="community-empty">This community could not be found.</p>
      </div>
    )
  }

  const members = communityMemberCount(community, currentUserName)
  const host = adminName(community)
  const category = communityCategory(community)
  const description =
    String(community.description || "").trim() ||
    "A welcoming space from your care team to share everyday habits, questions, and support."

  return (
    <div className="community-profile">
      <header className="community-profile__top">
        <button type="button" className="community-profile__back" onClick={onBack} aria-label="Back">
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1>Community</h1>
          <p>{subtitleFromCommunity(community)}</p>
        </div>
      </header>

      <div className="community-profile__layout">
        <section className="community-profile__main">
          <div className="community-profile__brand">
            <div className="community-profile__mark">
              {community.image ? (
                <img src={community.image} alt="" />
              ) : (
                <span>{communityInitials(community.name)}</span>
              )}
              <i className="dot-a" />
              <i className="dot-b" />
            </div>
            <span className="community-profile__tag">
              <span />
              Public {category.toLowerCase()} community
            </span>
            <h2>{community.name || "Community"}</h2>
            <p>{description}</p>
          </div>

          <div className="community-profile__stats">
            <div>
              <strong>{members}</strong>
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

        <aside className="community-profile__side">
          <div className="community-profile__admin">
            <span className="community-profile__admin-mark">
              {communityInitials(host)}
            </span>
            <div>
              <small>Community admin</small>
              <strong>{host}</strong>
              <span>{adminSpecialty(community)}</span>
            </div>
            <CheckCircle2 size={18} />
          </div>

          <div className="community-profile__guidelines">
            <h3>Before you join</h3>
            <ul>
              {GUIDELINES.map((item) => {
                const Icon = item.icon
                return (
                  <li key={item.id}>
                    <Icon size={18} />
                    <span>{item.text}</span>
                  </li>
                )
              })}
            </ul>
          </div>

          <div className="community-profile__actions">
            {joined ? (
              <>
                <button type="button" className="community-profile__join" onClick={onOpenChat}>
                  Open discussion
                </button>
                <button type="button" className="community-profile__skip" onClick={onLeave}>
                  Leave community
                </button>
              </>
            ) : (
              <>
                <button type="button" className="community-profile__join" onClick={onJoin}>
                  Join community
                </button>
                <button type="button" className="community-profile__skip" onClick={onBack}>
                  Not now
                </button>
              </>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}
