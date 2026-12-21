import { HeartHandshake, X } from "lucide-react"
import {
  communityCategory,
  communityInitials,
  communityTopics,
} from "./communityMeta"

export function CommunityDetails({
  community,
  onLeave,
  onClose,
  showClose,
}) {
  if (!community) return null

  const topics = communityTopics(community)
  const description = String(community.description || "").trim()
  const aboutText =
    description || "Your care team has not added a description yet."

  return (
    <aside className="community-details">
      <div className="community-details__toolbar">
        <h3>Details</h3>
        {showClose ? (
          <button type="button" className="community-details__close" onClick={onClose}>
            <X size={16} />
            Close
          </button>
        ) : null}
      </div>

      <div className="community-details__scroll">
        <div className="community-details__hero">
          <span className="community-details__mark">
            {community.image ? (
              <img src={community.image} alt="" />
            ) : (
              communityInitials(community.name)
            )}
          </span>
          <div>
            <strong>{community.name || "Community"}</strong>
            <small>{communityCategory(community)}</small>
            <span className="community-details__joined">
              <span />
              Joined
            </span>
          </div>
        </div>

        <section className="community-details__section">
          <h4>About</h4>
          <div
            className={`community-details__about${description ? "" : " is-empty"}`}
          >
            {aboutText}
          </div>
        </section>

        {topics.length ? (
          <section className="community-details__section">
            <h4>Topics</h4>
            <div className="community-details__topics">
              {topics.map((topic) => (
                <span key={topic}>{topic}</span>
              ))}
            </div>
          </section>
        ) : null}

        <div className="community-details__note">
          <HeartHandshake size={18} />
          <div>
            <strong>Clinician moderated</strong>
            <p>
              Posts are reviewed to keep discussion respectful and health
              information responsible.
            </p>
          </div>
        </div>
      </div>

      <div className="community-details__footer">
        <button type="button" className="community-details__leave" onClick={onLeave}>
          Leave community
        </button>
      </div>
    </aside>
  )
}
