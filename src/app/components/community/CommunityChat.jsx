import { useCallback, useEffect, useRef, useState } from "react"
import { FileText, HeartPulse, Paperclip, Send, Users, X } from "lucide-react"
import { uploadChatAttachment } from "../../services/chatService"
import {
  getCommunityMessages,
  sendCommunityMessage,
} from "../../services/communityService"
import {
  communityInitials,
  communityMemberCount,
  communityTopics,
  formatChatTime,
} from "./communityMeta"

const POLL_MS = 4000
const FILE_ACCEPT = "image/*,video/*,application/pdf,.pdf"
const MAX_ATTACHMENTS = 3

const stableUrl = (url = "") => {
  try {
    const parsed = new URL(String(url))
    return `${parsed.origin}${parsed.pathname}`
  } catch {
    return String(url || "")
  }
}

const messageFingerprint = (messages = []) =>
  messages
    .map((message) =>
      [
        message.id,
        message.text,
        message.senderId,
        message.mine ? "1" : "0",
        (message.attachments || [])
          .map(
            (item) =>
              `${item.fileName || ""}:${item.fileSize || 0}:${stableUrl(item.url)}`,
          )
          .join(","),
      ].join("|"),
    )
    .join("||")

const mergeMessages = (previous = [], next = []) => {
  const prevById = new Map(previous.map((item) => [item.id, item]))
  return next.map((message) => {
    const older = prevById.get(message.id)
    if (!older?.attachments?.length || !message.attachments?.length) {
      return message
    }
    return {
      ...message,
      attachments: message.attachments.map((attachment, index) => {
        const match =
          older.attachments.find(
            (item) =>
              item.fileName === attachment.fileName &&
              Number(item.fileSize || 0) === Number(attachment.fileSize || 0),
          ) || older.attachments[index]
        if (match && stableUrl(match.url) === stableUrl(attachment.url)) {
          return {
            ...attachment,
            url: match.url || attachment.url,
            downloadUrl: match.downloadUrl || attachment.downloadUrl,
          }
        }
        return attachment
      }),
    }
  })
}

const formatFileSize = (bytes) => {
  const size = Number(bytes) || 0
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

const isImageAttachment = (item = {}) => {
  const type = String(item.fileType || "").toLowerCase()
  const name = String(item.fileName || "")
  return type.startsWith("image/") || /\.(png|jpe?g|gif|webp)$/i.test(name)
}

const isVideoAttachment = (item = {}) => {
  const type = String(item.fileType || "").toLowerCase()
  const name = String(item.fileName || "")
  return (
    type.startsWith("video/") ||
    /\.(mp4|m4v|mov|webm|ogg|ogv|3gp|3g2)$/i.test(name)
  )
}

const mapApiMessage = (row, currentUser) => {
  const senderId = String(row?.senderId || "").trim()
  const senderName = String(row?.senderName || "").trim()
  const side = String(row?.senderSide || "").toLowerCase()
  const sameId = Boolean(currentUser.id && senderId && senderId === currentUser.id)
  const sameName = Boolean(
    currentUser.name &&
      senderName &&
      senderName.toLowerCase() === currentUser.name.toLowerCase(),
  )
  // Provider posts are never "mine" on the client. Client posts match by id/name.
  const mine = side !== "provider" && (sameId || sameName)

  return {
    id: String(row?.messageId || `${row?.createdAt || Date.now()}`),
    type: "message",
    senderId,
    senderName: senderName || "Member",
    senderRole: String(row?.senderRole || "").trim(),
    senderSide: side,
    text: String(row?.message || ""),
    attachments: Array.isArray(row?.attachments) ? row.attachments : [],
    createdAt: row?.createdAt || Date.now(),
    mine: Boolean(mine),
    tone: side === "provider" ? "mint" : "lavender",
  }
}

const AttachmentBlock = ({ attachments = [], mine = false }) => {
  if (!attachments.length) return null
  return (
    <div
      className={`community-chat__attachments${mine ? " is-mine" : ""}`}
    >
      {attachments.map((item, index) => {
        const key = `${item.url || item.fileName || "file"}-${index}`
        if (isImageAttachment(item) && item.url) {
          return (
            <a
              key={key}
              className="community-chat__attachment-image"
              href={item.url}
              target="_blank"
              rel="noreferrer"
            >
              <img src={item.url} alt={item.fileName || "Image"} />
            </a>
          )
        }
        if (isVideoAttachment(item) && item.url) {
          return (
            <video
              key={key}
              className="community-chat__attachment-video"
              controls
              src={item.url}
            >
              <track kind="captions" />
            </video>
          )
        }
        return (
          <a
            key={key}
            className="community-chat__attachment-file"
            href={item.downloadUrl || item.url}
            target="_blank"
            rel="noreferrer"
          >
            <FileText size={16} />
            <span>
              <strong>{item.fileName || "Attachment"}</strong>
              {item.fileSize ? <small>{formatFileSize(item.fileSize)}</small> : null}
            </span>
          </a>
        )
      })}
    </div>
  )
}

export function CommunityChat({
  community,
  currentUserName = "",
  currentUserId = "",
  onOpenDetails,
}) {
  const threadRef = useRef(null)
  const fileRef = useRef(null)
  const stickToBottomRef = useRef(true)
  const [draft, setDraft] = useState("")
  const [messages, setMessages] = useState([])
  const [pending, setPending] = useState([])
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")

  const communityId = String(community?.communityId || "")
  const topics = communityTopics(community)
  const activeTopic = topics[0] || "General"
  const memberCount = communityMemberCount(community, currentUserName)
  const memberLabel = `${memberCount} member${memberCount === 1 ? "" : "s"}`
  const youName = String(currentUserName || "").trim() || "You"
  const youId = String(currentUserId || "").trim()
  const currentUser = { id: youId, name: youName }

  const applyMessages = useCallback((rows) => {
    const mapped = rows.map((row) => mapApiMessage(row, currentUser))
    setMessages((previous) => {
      const merged = mergeMessages(previous, mapped)
      if (messageFingerprint(previous) === messageFingerprint(merged)) {
        return previous
      }
      return merged
    })
  }, [youId, youName])

  const loadMessages = useCallback(
    async ({ silent = false } = {}) => {
      if (!communityId) {
        setMessages([])
        setLoading(false)
        return
      }
      if (!silent) setLoading(true)
      try {
        const result = await getCommunityMessages(communityId)
        const rows = Array.isArray(result?.data) ? result.data : []
        applyMessages(rows)
        setError("")
      } catch (requestError) {
        if (!silent) {
          setError(requestError.message || "Could not load messages")
          setMessages([])
        }
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [communityId, applyMessages],
  )

  useEffect(() => {
    setDraft("")
    setPending([])
    stickToBottomRef.current = true
  }, [communityId])

  useEffect(() => {
    loadMessages()
  }, [loadMessages])

  useEffect(() => {
    if (!communityId) return undefined
    const timer = window.setInterval(() => {
      loadMessages({ silent: true })
    }, POLL_MS)
    return () => window.clearInterval(timer)
  }, [communityId, loadMessages])

  useEffect(() => {
    const node = threadRef.current
    if (!node || !stickToBottomRef.current) return
    node.scrollTop = node.scrollHeight
  }, [messages, pending.length, loading])

  const onThreadScroll = () => {
    const node = threadRef.current
    if (!node) return
    const distance = node.scrollHeight - node.scrollTop - node.clientHeight
    stickToBottomRef.current = distance < 80
  }

  const onFilesSelected = async (event) => {
    const files = Array.from(event.target.files || [])
    event.target.value = ""
    if (!files.length) return

    const room = MAX_ATTACHMENTS - pending.length
    const limitMessage = `A maximum of ${MAX_ATTACHMENTS} media files can be attached per message.`
    if (room <= 0) {
      setError(limitMessage)
      return
    }

    const selected = files.slice(0, room)
    const truncated = files.length > room
    setUploading(true)
    setError(truncated ? limitMessage : "")
    try {
      const uploaded = []
      for (const file of selected) {
        const attachment = await uploadChatAttachment(file)
        uploaded.push({
          localId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          ...attachment,
        })
      }
      setPending((prev) => [...prev, ...uploaded].slice(0, MAX_ATTACHMENTS))
      if (truncated) setError(limitMessage)
    } catch (requestError) {
      setError(requestError.message || "Could not upload attachment")
    } finally {
      setUploading(false)
    }
  }

  const removePending = (localId) => {
    setPending((prev) => prev.filter((item) => item.localId !== localId))
  }

  const send = async () => {
    const text = draft.trim()
    const attachments = pending.map(({ url, fileName, fileType, fileSize }) => ({
      url,
      fileName,
      fileType,
      fileSize,
    }))
    if ((!text && !attachments.length) || !communityId || sending || uploading) {
      return
    }
    setSending(true)
    setError("")
    stickToBottomRef.current = true
    try {
      const result = await sendCommunityMessage(communityId, text, {
        senderName: youName,
        patientId: youId,
        attachments,
      })
      const created = Array.isArray(result?.data) ? result.data[0] : null
      if (created) {
        setMessages((prev) => {
          const mapped = {
            ...mapApiMessage(created, currentUser),
            mine: true,
          }
          const next = [...prev, mapped]
          const seen = new Set()
          return next.filter((item) => {
            if (seen.has(item.id)) return false
            seen.add(item.id)
            return true
          })
        })
      } else {
        await loadMessages({ silent: true })
      }
      setDraft("")
      setPending([])
    } catch (requestError) {
      setError(requestError.message || "Could not send message")
    } finally {
      setSending(false)
    }
  }

  const canSend =
    Boolean(draft.trim() || pending.length) && !sending && !uploading

  return (
    <div className="conversation community-chat">
      <header className="community-chat__head">
        <div className="community-chat__identity">
          <span className="community-chat__mark">
            {community?.image ? (
              <img src={community.image} alt="" />
            ) : (
              communityInitials(community?.name)
            )}
          </span>
          <span>
            <strong>{community?.name || "Community"}</strong>
            <small>{memberLabel}</small>
          </span>
        </div>
        {typeof onOpenDetails === "function" ? (
          <button
            type="button"
            className="community-chat__details-btn"
            onClick={onOpenDetails}
          >
            Details
          </button>
        ) : null}
      </header>

      <div className="community-chat__topic">
        <div>
          <HeartPulse size={18} />
          <div>
            <span>Today&apos;s discussion</span>
            <strong>{activeTopic}</strong>
          </div>
        </div>
      </div>

      {error ? <p className="community-chat__error">{error}</p> : null}

      <div
        className="community-chat__messages"
        ref={threadRef}
        onScroll={onThreadScroll}
      >
        {loading ? (
          <div className="community-chat__system">
            <Users size={14} />
            <span>Loading messages…</span>
          </div>
        ) : null}
        {!loading && !messages.length ? (
          <div className="community-chat__system">
            <Users size={14} />
            <span>No messages yet. Share an update with the group.</span>
          </div>
        ) : null}
        {!loading && messages.length ? <time>Today</time> : null}
        {messages.map((message) => (
          <article
            className={`community-chat__row${message.mine ? " is-mine" : ""}`}
            key={message.id}
          >
            {!message.mine ? (
              <span
                className={`community-chat__avatar tone-${message.tone || "mint"}`}
              >
                {communityInitials(message.senderName)}
              </span>
            ) : null}
            <div>
              {!message.mine ? (
                <small>
                  {message.senderName}
                  {message.senderRole ? ` · ${message.senderRole}` : ""}
                </small>
              ) : null}
              {message.text ? (
                <div className="community-chat__bubble">{message.text}</div>
              ) : null}
              <AttachmentBlock
                attachments={message.attachments}
                mine={message.mine}
              />
              <time>{formatChatTime(message.createdAt)}</time>
            </div>
          </article>
        ))}
      </div>

      <form
        className="community-chat__composer"
        onSubmit={(event) => {
          event.preventDefault()
          send()
        }}
      >
        <input
          ref={fileRef}
          className="community-chat__file-input"
          type="file"
          accept={FILE_ACCEPT}
          multiple
          onChange={onFilesSelected}
        />
        {pending.length ? (
          <div className="community-chat__pending-list">
            {pending.map((item) => (
              <div className="community-chat__pending" key={item.localId}>
                {isImageAttachment(item) && item.url ? (
                  <img src={item.url} alt="" />
                ) : (
                  <FileText size={16} />
                )}
                <span>
                  <strong>{item.fileName || "Attachment"}</strong>
                  <small>{formatFileSize(item.fileSize)}</small>
                </span>
                <button
                  type="button"
                  aria-label="Remove attachment"
                  onClick={() => removePending(item.localId)}
                  disabled={sending}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <div className="community-chat__composer-row">
          <button
            type="button"
            className="community-chat__icon-btn"
            aria-label="Add attachment"
            disabled={sending || uploading || pending.length >= MAX_ATTACHMENTS}
            onClick={() => fileRef.current?.click()}
          >
            <Paperclip size={18} />
          </button>
          <input
            value={draft}
            placeholder={
              uploading ? "Uploading…" : "Share with the community"
            }
            onChange={(event) => setDraft(event.target.value)}
            disabled={sending || uploading}
          />
          <button
            type="submit"
            className="community-chat__icon-btn is-send"
            aria-label="Send message"
            disabled={!canSend}
          >
            <Send size={18} />
          </button>
        </div>
      </form>
    </div>
  )
}
