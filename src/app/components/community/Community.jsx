import { useCallback, useEffect, useMemo, useState } from "react"
import { createPortal } from "react-dom"
import { useNavigate, useSearchParams } from "react-router-dom"
import {
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Search,
  ShieldCheck,
  Users,
  X,
} from "lucide-react"
import { usePatient } from "../../context/PatientContext"
import {
  getClientCommunities,
  getMyJoinedCommunities,
  joinCommunity,
  leaveCommunity,
  readJoinedCommunityIds,
  writeJoinedCommunityIds,
} from "../../services/communityService"
import { getMarketplacePatientScopeId } from "../../utils/patientCard"
import { Loader } from "../ui/Loader"
import { PageHeading } from "../ui/PageHeading"
import { Toast } from "../ui/Toast"
import { CommunityPreview } from "./CommunityPreview"
import { CommunityRoom } from "./CommunityRoom"

const PAGE_SIZE = 6

const initials = (name) => {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (!parts.length) return "C"
  return parts
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("")
}

const hostLabel = (name) => {
  const value = String(name || "").trim()
  if (!value || /super\s*admin|admin|provider/i.test(value)) return "Care team"
  return value
}

const matchesCommunitySearch = (community, query) => {
  const term = String(query || "")
    .trim()
    .toLowerCase()
  if (!term) return true
  const name = String(community?.name || "").toLowerCase()
  return name.includes(term)
}

const parsePageParam = (raw) => {
  const value = Number.parseInt(String(raw || ""), 10)
  return Number.isFinite(value) && value > 0 ? value : 1
}

const communityPath = (params) => {
  const query = params.toString()
  return query ? `/community?${query}` : "/community"
}

export function Community() {
  const { patient } = usePatient()
  const patientScopeId = getMarketplacePatientScopeId(patient)
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get("tab") === "discover" ? "discover" : "joined"
  const openCommunityId = String(searchParams.get("community") || "").trim()
  const previewCommunityId = String(searchParams.get("preview") || "").trim()
  const page = parsePageParam(searchParams.get("page"))
  const [communities, setCommunities] = useState([])
  const [joinedIds, setJoinedIds] = useState(() =>
    readJoinedCommunityIds(getMarketplacePatientScopeId(patient)),
  )
  const [searchByTab, setSearchByTab] = useState({ joined: "", discover: "" })
  const searchQuery = searchByTab[tabParam] || ""
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [leaveTarget, setLeaveTarget] = useState(null)
  const [toast, setToast] = useState(null)
  const dismissToast = useCallback(() => setToast(null), [])

  const writePageParam = (params, nextPage) => {
    const normalized = Math.max(1, Number(nextPage) || 1)
    if (normalized <= 1) params.delete("page")
    else params.set("page", String(normalized))
    return params
  }

  const setPage = (nextPageOrUpdater) => {
    const nextValue =
      typeof nextPageOrUpdater === "function"
        ? nextPageOrUpdater(page)
        : nextPageOrUpdater
    const next = writePageParam(new URLSearchParams(searchParams), nextValue)
    setSearchParams(next, { replace: true })
  }

  const setSearchQuery = (value) => {
    setSearchByTab((current) => ({ ...current, [tabParam]: value }))
    if (page > 1) {
      const next = writePageParam(new URLSearchParams(searchParams), 1)
      setSearchParams(next, { replace: true })
    }
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([
      getClientCommunities(),
      getMyJoinedCommunities({
        patientId: patientScopeId,
      }).catch(() => null),
    ])
      .then(([result, joinedResult]) => {
        if (!active) return
        const rows = Array.isArray(result?.data) ? result.data : []
        setCommunities(rows)
        const serverJoined = Array.isArray(joinedResult?.joinedCommunityIds)
          ? joinedResult.joinedCommunityIds.map(String)
          : null
        if (serverJoined) {
          writeJoinedCommunityIds(serverJoined, patientScopeId)
          setJoinedIds(serverJoined)
          window.dispatchEvent(new Event("fimora-joined-communities"))
        }
        if (!rows.length) setError("No health communities are available yet.")
      })
      .catch((requestError) => {
        if (!active) return
        setCommunities([])
        setError(requestError.message || "Could not load communities")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [patientScopeId])

  useEffect(() => {
    const nextJoined = readJoinedCommunityIds(patientScopeId)
    setJoinedIds(nextJoined)
    setLeaveTarget(null)
    setSearchByTab({ joined: "", discover: "" })
    const openId = String(
      new URLSearchParams(window.location.search).get("community") || "",
    ).trim()
    if (openId && !nextJoined.includes(openId)) {
      navigate("/community", { replace: true })
    }
  }, [patientScopeId, navigate])

  useEffect(() => {
    const sync = () => setJoinedIds(readJoinedCommunityIds(patientScopeId))
    window.addEventListener("storage", sync)
    window.addEventListener("fimora-joined-communities", sync)
    return () => {
      window.removeEventListener("storage", sync)
      window.removeEventListener("fimora-joined-communities", sync)
    }
  }, [patientScopeId])

  const setTab = (tab) => {
    if (
      tab === tabParam &&
      !openCommunityId &&
      !previewCommunityId
    ) {
      return
    }
    const next = new URLSearchParams()
    if (tab === "discover") next.set("tab", "discover")
    // Push tab changes so Discover/Joined remain in history for browser Back.
    navigate(communityPath(next))
  }

  const openPreview = (communityId) => {
    const next = new URLSearchParams()
    next.set("tab", "discover")
    next.set("preview", String(communityId || ""))
    // Push so browser Back returns to Discover instead of leaving Community.
    navigate(communityPath(next))
  }

  const closePreview = () => {
    const next = new URLSearchParams()
    next.set("tab", "discover")
    navigate(communityPath(next), { replace: true })
  }

  const openCommunity = (communityId, { replace = false } = {}) => {
    const next = new URLSearchParams()
    next.set("community", String(communityId || ""))
    // Push from Joined list; replace when coming from preview (join flow).
    navigate(communityPath(next), { replace })
  }

  const closeCommunity = () => {
    navigate("/community", { replace: true })
  }

  const handleJoin = async (communityId) => {
    const id = String(communityId || "").trim()
    if (!id) return
    try {
      const result = await joinCommunity(id, {
        patientId: patientScopeId,
        senderName: patient?.name || patient?.full_name || "",
      })
      const next = Array.isArray(result?.joinedCommunityIds)
        ? result.joinedCommunityIds.map(String)
        : [...new Set([...joinedIds, id])]
      writeJoinedCommunityIds(next, patientScopeId)
      setJoinedIds(next)
      window.dispatchEvent(new Event("fimora-joined-communities"))
    } catch (requestError) {
      setToast({
        id: Date.now(),
        message: requestError.message || "Could not join community.",
        tone: "error",
      })
    }
  }

  const handleJoinFromPreview = async (communityId) => {
    await handleJoin(communityId)
    // Replace the preview entry so Back returns to Discover, not Messages.
    openCommunity(communityId, { replace: true })
  }

  const requestLeave = (communityId) => {
    const id = String(communityId || "").trim()
    if (!id) return
    const match =
      communities.find((row) => String(row.communityId || "") === id) || null
    setLeaveTarget({
      id,
      name: match?.name || "this community",
    })
  }

  const cancelLeave = () => setLeaveTarget(null)

  const confirmLeave = async () => {
    if (!leaveTarget?.id) return
    const communityId = leaveTarget.id
    const communityName = leaveTarget.name
    try {
      const result = await leaveCommunity(communityId, {
        patientId: patientScopeId,
      })
      const next = Array.isArray(result?.joinedCommunityIds)
        ? result.joinedCommunityIds.map(String)
        : joinedIds.filter((value) => value !== communityId)
      writeJoinedCommunityIds(next, patientScopeId)
      setJoinedIds(next)
      window.dispatchEvent(new Event("fimora-joined-communities"))
      setLeaveTarget(null)
      setToast({
        id: Date.now(),
        message: `You have successfully left ${communityName}.`,
        tone: "success",
      })
      if (String(communityId) === openCommunityId) closeCommunity()
    } catch (requestError) {
      setLeaveTarget(null)
      setToast({
        id: Date.now(),
        message: requestError.message || "Could not leave community.",
        tone: "error",
      })
    }
  }

  const discover = useMemo(() => {
    const createdTime = (row) => {
      const raw = row?.createdAt || row?.created_at || ""
      const time = new Date(raw).getTime()
      if (Number.isFinite(time) && time > 0) return time
      const id = String(row?.communityId || "")
      const numeric = Number(id.replace(/\D/g, ""))
      return Number.isFinite(numeric) ? numeric : 0
    }
    return communities
      .filter((row) => !joinedIds.includes(String(row.communityId || "")))
      .slice()
      .sort((left, right) => createdTime(right) - createdTime(left))
  }, [communities, joinedIds])
  const joined = useMemo(
    () => communities.filter((row) => joinedIds.includes(String(row.communityId || ""))),
    [communities, joinedIds],
  )
  const tabCommunities = tabParam === "joined" ? joined : discover
  const hasActiveSearch = Boolean(String(searchQuery || "").trim())
  const visible = useMemo(
    () => tabCommunities.filter((row) => matchesCommunitySearch(row, searchQuery)),
    [tabCommunities, searchQuery],
  )

  const totalPages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  useEffect(() => {
    if (loading) return
    if (page > totalPages) setPage(totalPages)
  }, [loading, page, totalPages])

  const pagedCommunities = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return visible.slice(start, start + PAGE_SIZE)
  }, [visible, currentPage])

  const pageNumbers = useMemo(() => {
    const windowSize = Math.min(5, totalPages)
    const start = Math.max(
      1,
      Math.min(currentPage - 2, totalPages - windowSize + 1),
    )
    return Array.from({ length: windowSize }, (_, index) => start + index)
  }, [currentPage, totalPages])

  const showingFrom =
    visible.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const showingTo = Math.min(currentPage * PAGE_SIZE, visible.length)

  const activeCommunity =
    joined.find((row) => String(row.communityId || "") === openCommunityId) || null
  const previewCommunity =
    communities.find((row) => String(row.communityId || "") === previewCommunityId) || null
  const roomOpen = Boolean(openCommunityId) && tabParam === "joined"
  const previewOpen = Boolean(previewCommunityId) && tabParam !== "joined"

  const leaveDialog =
    leaveTarget && typeof document !== "undefined"
      ? createPortal(
          <div
            className="community-leave-layer"
            role="presentation"
            onClick={cancelLeave}
          >
            <div
              className="community-leave-dialog"
              role="alertdialog"
              aria-modal="true"
              aria-labelledby="community-leave-title"
              aria-describedby="community-leave-copy"
              onClick={(event) => event.stopPropagation()}
            >
              <h3 id="community-leave-title">Leave community?</h3>
              <p id="community-leave-copy">
                Are you sure you want to leave {leaveTarget.name}? You can join
                again anytime from Discover.
              </p>
              <div className="community-leave-dialog__actions">
                <button
                  type="button"
                  className="community-leave-dialog__cancel"
                  onClick={cancelLeave}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="community-leave-dialog__confirm"
                  onClick={confirmLeave}
                >
                  Leave community
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null

  if (previewOpen) {
    return (
      <>
        <CommunityPreview
          community={previewCommunity}
          onBack={closePreview}
          onNotNow={closePreview}
          onJoin={() => handleJoinFromPreview(previewCommunityId)}
        />
        {leaveDialog}
        <Toast toast={toast} onClose={dismissToast} />
      </>
    )
  }

  if (roomOpen) {
    return (
      <>
        <CommunityRoom
          community={activeCommunity}
          currentUserName={patient?.name || ""}
          currentUserId={patient?.id || ""}
          onBack={closeCommunity}
          onLeave={() => requestLeave(openCommunityId)}
        />
        {leaveDialog}
        <Toast toast={toast} onClose={dismissToast} />
      </>
    )
  }

  return (
    <>
      <PageHeading
        title="Health community"
        description="Discover communities from your care team, or open the ones you have already joined."
      />

      <div className="tabs community-tabs" role="tablist" aria-label="Community views">
        <button
          type="button"
          role="tab"
          aria-selected={tabParam === "joined"}
          className={tabParam === "joined" ? "is-active" : ""}
          onClick={() => setTab("joined")}
        >
          Joined
          {!loading ? <b>{joined.length}</b> : null}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tabParam === "discover"}
          className={tabParam === "discover" ? "is-active" : ""}
          onClick={() => setTab("discover")}
        >
          Discover
          {!loading ? <b>{discover.length}</b> : null}
        </button>
      </div>

      {!loading && communities.length ? (
        <div className="community-search">
          <label className="community-search__field">
            <Search size={18} aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              placeholder="Search communities by name..."
              aria-label="Search communities by name"
              onChange={(event) => setSearchQuery(event.target.value)}
            />
          </label>
          {hasActiveSearch ? (
            <button
              type="button"
              className="community-search__clear"
              onClick={() => setSearchQuery("")}
            >
              <X size={15} aria-hidden="true" />
              Clear
            </button>
          ) : null}
        </div>
      ) : null}

      {loading ? <Loader compact label="Loading communities" /> : null}
      {!loading && error && !communities.length ? <p className="community-empty">{error}</p> : null}

      {!loading && communities.length && !visible.length ? (
        <div className="community-empty-card surface">
          {hasActiveSearch ? (
            <>
              <p>
                No communities match “{searchQuery.trim()}”. Try another name.
              </p>
              <button
                type="button"
                className="community-join"
                onClick={() => setSearchQuery("")}
              >
                <Search size={16} />
                Clear search
              </button>
            </>
          ) : tabParam === "joined" ? (
            <>
              <p>You have not joined any communities yet.</p>
              <button type="button" className="community-join" onClick={() => setTab("discover")}>
                <Users size={16} />
                Browse communities
              </button>
            </>
          ) : (
            <>
              <p>You have joined every available community.</p>
              <button type="button" className="community-join" onClick={() => setTab("joined")}>
                <MessageCircle size={16} />
                View joined communities
              </button>
            </>
          )}
        </div>
      ) : null}

      {!loading && visible.length ? (
        <>
          <div className="community-board">
            {pagedCommunities.map((community) => {
              const id = String(community.communityId || "")
              const host = hostLabel(community.createdByName)
              const isJoinedTab = tabParam === "joined"
              return (
                <article
                  className={`surface community-card${isJoinedTab ? "" : " is-clickable"}`}
                  key={id}
                  onClick={isJoinedTab ? undefined : () => openPreview(id)}
                  onKeyDown={
                    isJoinedTab
                      ? undefined
                      : (event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault()
                            openPreview(id)
                          }
                        }
                  }
                  role={isJoinedTab ? undefined : "button"}
                  tabIndex={isJoinedTab ? undefined : 0}
                >
                  <div className="community-card__media">
                    {community.image ? (
                      <img src={community.image} alt="" />
                    ) : (
                      <span>{initials(community.name)}</span>
                    )}
                  </div>
                  <div className="community-card__body">
                    <h2 title={community.name || undefined}>{community.name}</h2>
                    <p
                      title={
                        community.description
                          ? String(community.description)
                          : undefined
                      }
                    >
                      {community.description ||
                        "Your care team has not added a description yet."}
                    </p>
                    <span
                      className="community-card__host"
                      title={
                        host === "Care team"
                          ? "From your care team"
                          : `Opened by ${host}`
                      }
                    >
                      <ShieldCheck size={16} />
                      <span>
                        {host === "Care team"
                          ? "From your care team"
                          : `Opened by ${host}`}
                      </span>
                    </span>
                    <div className="community-card__actions">
                      {isJoinedTab ? (
                        <div className="community-card__action-row">
                          <button
                            type="button"
                            className="community-join"
                            onClick={() => openCommunity(id)}
                          >
                            <MessageCircle size={16} />
                            Open
                          </button>
                          <button
                            type="button"
                            className="community-join is-joined"
                            onClick={(event) => {
                              event.preventDefault()
                              event.stopPropagation()
                              requestLeave(id)
                            }}
                          >
                            Leave
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="community-join"
                          onClick={(event) => {
                            event.stopPropagation()
                            openPreview(id)
                          }}
                        >
                          <Users size={16} />
                          View
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>

          {visible.length > PAGE_SIZE ? (
            <div className="community-pagination" aria-label="Community pagination">
              <span>
                Showing {showingFrom}-{showingTo} of {visible.length}{" "}
                {visible.length === 1 ? "community" : "communities"}
              </span>
              <div className="community-pagination__controls">
                <button
                  type="button"
                  className="community-pagination__btn"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  aria-label="Previous page"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                  Prev
                </button>
                {pageNumbers.map((number) => (
                  <button
                    key={number}
                    type="button"
                    className={`community-pagination__btn${
                      number === currentPage ? " is-active" : ""
                    }`}
                    onClick={() => setPage(number)}
                    aria-current={number === currentPage ? "page" : undefined}
                    aria-label={`Page ${number}`}
                  >
                    {number}
                  </button>
                ))}
                <button
                  type="button"
                  className="community-pagination__btn"
                  disabled={currentPage >= totalPages}
                  onClick={() =>
                    setPage((current) => Math.min(totalPages, current + 1))
                  }
                  aria-label="Next page"
                >
                  Next
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
      {leaveDialog}
      <Toast toast={toast} onClose={dismissToast} />
    </>
  )
}
