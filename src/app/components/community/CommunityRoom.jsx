import { useState } from "react"
import { ArrowLeft, Users } from "lucide-react"
import { CommunityChat } from "./CommunityChat"
import { CommunityDetails } from "./CommunityDetails"

export function CommunityRoom({
  community,
  currentUserName = "",
  currentUserId = "",
  onLeave,
  onBack,
}) {
  const [detailsOpen, setDetailsOpen] = useState(false)

  if (!community) {
    return (
      <div className="conversation community-panel community-workspace__empty">
        <div className="community-panel__empty">
          <Users size={28} />
          <strong>Select a community</strong>
          <p>Open one of your joined communities to start the discussion.</p>
          {onBack ? (
            <button type="button" className="community-join" onClick={onBack}>
              Back to communities
            </button>
          ) : null}
        </div>
      </div>
    )
  }

  return (
    <div className="community-workspace">
      {onBack ? (
        <div className="community-workspace__bar">
          <button
            type="button"
            className="community-workspace__back"
            onClick={onBack}
            aria-label="Back to joined communities"
          >
            <ArrowLeft size={18} />
          </button>
        </div>
      ) : null}

      <div className={`community-room${detailsOpen ? " is-details" : ""}`}>
        <CommunityChat
          community={community}
          currentUserName={currentUserName}
          currentUserId={currentUserId}
          onOpenDetails={() => setDetailsOpen(true)}
        />
        <CommunityDetails
          community={community}
          currentUserName={currentUserName}
          onLeave={onLeave}
          showClose
          onClose={() => setDetailsOpen(false)}
        />
      </div>
    </div>
  )
}
