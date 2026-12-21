import { useEffect, useRef, useState } from "react"
import { FileText, Image as ImageIcon, Paperclip, Send, Video, X } from "lucide-react"
import {
  createChatMessage,
  getChatMessagesByRoom,
  uploadChatAttachment,
} from "../../services/chatService"
import { Loader } from "../ui/Loader"
import {
  appendLiveMessages,
  connectChatSocket,
  disconnectChatSocket,
  emitChatMessage,
  joinChatRoom,
  subscribeLiveMessages,
} from "../../services/socket"

const MAX_PENDING_ATTACHMENTS = 10

const formatTime = (value) => {
  if (!value) return ""
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })
}

const FILE_ACCEPT =
  ".pdf,.jpg,.jpeg,.png,.webp,.mp4,.mov,.webm,.m4v,application/pdf,image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
const VIDEO_NAME = /\.(mp4|m4v|mov|webm|ogg|ogv|3gp|3g2)$/i

const attachmentKind = (fileType, fileName) => {
  const type = String(fileType || "").toLowerCase()
  const name = String(fileName || "")
  if (type.includes("pdf") || /\.pdf$/i.test(name)) return "pdf"
  if (type.startsWith("image") || /\.(png|jpe?g|gif|webp)$/i.test(name)) return "image"
  if (type.startsWith("video") || VIDEO_NAME.test(name)) return "video"
  return "file"
}

const classifyFile = (file) => {
  const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name)
  const isImage =
    ["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(file.type) ||
    (!file.type && /\.(png|jpe?g|webp)$/i.test(file.name))
  const isVideo =
    String(file.type || "").toLowerCase().startsWith("video/") || VIDEO_NAME.test(file.name)
  if (isPdf) return "pdf"
  if (isImage) return "image"
  if (isVideo) return "video"
  return ""
}

const kindLabel = (kind) => {
  if (kind === "pdf") return "PDF"
  if (kind === "image") return "Image"
  if (kind === "video") return "Video"
  return "File"
}

const formatFileSize = (bytes) => {
  const size = Number(bytes) || 0
  if (size <= 0) return ""
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

const mediaFileKey = (name, size) =>
  `${String(name || "")
    .trim()
    .toLowerCase()}::${Number(size) || 0}`

const resolveMessageType = (attachments = []) => {
  if (!attachments.length) return "text"
  const kinds = [
    ...new Set(
      attachments.map((item) => attachmentKind(item.fileType, item.fileName)),
    ),
  ]
  if (kinds.length === 1) {
    if (kinds[0] === "image") return "image"
    if (kinds[0] === "video") return "video"
  }
  return "file"
}

const AttachmentIcon = ({ kind, size = 16 }) => {
  if (kind === "pdf") return <FileText size={size} aria-hidden="true" />
  if (kind === "video") return <Video size={size} aria-hidden="true" />
  return <ImageIcon size={size} aria-hidden="true" />
}

const dayLabel = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  const today = new Date()
  const key = (item) =>
    `${item.getFullYear()}-${item.getMonth()}-${item.getDate()}`
  if (key(date) === key(today)) return "Today"
  const yesterday = new Date(today)
  yesterday.setDate(today.getDate() - 1)
  if (key(date) === key(yesterday)) return "Yesterday"
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  })
}

export function ChatThread({
  roomId = "",
  title = "Conversation",
  subtitle = "Private conversation",
  careProgramId = "",
  patientId = "",
  loadingRoom = false,
  roomError = "",
}) {
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState("")
  const [pendingItems, setPendingItems] = useState([])
  const [loading, setLoading] = useState(false)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState("")
  const threadRef = useRef(null)
  const fileRef = useRef(null)
  const inputRef = useRef(null)
  const pendingIdRef = useRef(0)
  const previewUrlsRef = useRef(new Set())

  const uploading = pendingItems.some((item) => item.uploading)
  const readyAttachments = pendingItems
    .filter((item) => item.attachment?.url && !item.uploading)
    .map((item) => item.attachment)
  const hasPending = pendingItems.length > 0

  const trackPreviewUrl = (url) => {
    if (!url) return
    previewUrlsRef.current.add(url)
  }

  const revokePreviewUrl = (url) => {
    if (!url) return
    URL.revokeObjectURL(url)
    previewUrlsRef.current.delete(url)
  }

  const clearPending = () => {
    pendingItems.forEach((item) => {
      if (item.previewUrl) revokePreviewUrl(item.previewUrl)
    })
    setPendingItems([])
    if (fileRef.current) fileRef.current.value = ""
  }

  const removePendingItem = (localId) => {
    setPendingItems((prev) => {
      const target = prev.find((item) => item.localId === localId)
      if (target?.previewUrl) revokePreviewUrl(target.previewUrl)
      return prev.filter((item) => item.localId !== localId)
    })
  }

  useEffect(() => {
    connectChatSocket()
    return () => {
      disconnectChatSocket()
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url))
      previewUrlsRef.current.clear()
    }
  }, [])

  useEffect(() => {
    const id = String(roomId || "").trim()
    if (!id) {
      setMessages([])
      return undefined
    }

    let cancelled = false
    setLoading(true)
    setError("")
    clearPending()
    setDraft("")

    const load = async () => {
      try {
        const history = await getChatMessagesByRoom(id)
        if (cancelled) return
        appendLiveMessages(id, history)
        joinChatRoom(id)
      } catch (err) {
        if (!cancelled) setError(err.message || "Failed to load messages")
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    const unsubscribe = subscribeLiveMessages(id, setMessages)
    return () => {
      cancelled = true
      unsubscribe()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId])

  useEffect(() => {
    const node = threadRef.current
    if (!node) return
    const frame = window.requestAnimationFrame(() => {
      node.scrollTop = node.scrollHeight
    })
    return () => window.cancelAnimationFrame(frame)
  }, [messages.length, loading, pendingItems.length])

  const pickFile = () => {
    if (!roomId || sending || loadingRoom) return
    if (pendingItems.length >= MAX_PENDING_ATTACHMENTS) {
      setError(`You can attach up to ${MAX_PENDING_ATTACHMENTS} files per message.`)
      return
    }
    fileRef.current?.click()
  }

  const onFileSelected = async (event) => {
    const selected = Array.from(event.target.files || [])
    event.target.value = ""
    if (!selected.length) return

    const remainingSlots = MAX_PENDING_ATTACHMENTS - pendingItems.length
    if (remainingSlots <= 0) {
      setError(`You can attach up to ${MAX_PENDING_ATTACHMENTS} files per message.`)
      return
    }

    const files = selected.slice(0, remainingSlots)
    if (selected.length > remainingSlots) {
      setError(
        `Only ${remainingSlots} more file${remainingSlots === 1 ? "" : "s"} can be added (max ${MAX_PENDING_ATTACHMENTS}).`,
      )
    } else {
      setError("")
    }

    const knownKeys = new Set(
      pendingItems.map((item) =>
        mediaFileKey(
          item.file?.name || item.attachment?.fileName,
          item.file?.size || item.attachment?.fileSize,
        ),
      ),
    )

    const staged = []
    const rejected = []

    for (const file of files) {
      const kind = classifyFile(file)
      if (!kind) {
        rejected.push(`${file.name || "File"}: unsupported type`)
        continue
      }
      const maxBytes = kind === "video" ? 50 * 1024 * 1024 : 10 * 1024 * 1024
      if (file.size > maxBytes) {
        rejected.push(
          `${file.name || "File"}: ${
            kind === "video" ? "video must be 50MB or smaller" : "must be 10MB or smaller"
          }`,
        )
        continue
      }

      const key = mediaFileKey(file.name, file.size)
      if (knownKeys.has(key)) {
        rejected.push(`${file.name || "File"}: already selected`)
        continue
      }
      knownKeys.add(key)

      const localId = `pending-${Date.now()}-${(pendingIdRef.current += 1)}`
      const previewUrl = kind === "pdf" ? "" : URL.createObjectURL(file)
      if (previewUrl) trackPreviewUrl(previewUrl)

      staged.push({
        localId,
        file,
        kind,
        previewUrl,
        uploading: true,
        attachment: null,
      })
    }

    if (rejected.length) {
      setError(
        rejected.length === 1
          ? rejected[0]
          : `Some files were skipped. ${rejected[0]}`,
      )
    }
    if (!staged.length) return

    setPendingItems((prev) => [...prev, ...staged])

    await Promise.all(
      staged.map(async (item) => {
        try {
          const uploaded = await uploadChatAttachment(item.file, { roomId })
          if (!uploaded?.url) {
            throw new Error("Upload did not return a file URL.")
          }
          setPendingItems((prev) =>
            prev.map((entry) =>
              entry.localId === item.localId
                ? {
                    ...entry,
                    uploading: false,
                    attachment: uploaded,
                  }
                : entry,
            ),
          )
        } catch (err) {
          setPendingItems((prev) => {
            const target = prev.find((entry) => entry.localId === item.localId)
            if (target?.previewUrl) revokePreviewUrl(target.previewUrl)
            return prev.filter((entry) => entry.localId !== item.localId)
          })
          setError(err.message || "Failed to upload attachment")
        }
      }),
    )
  }

  const send = async () => {
    const text = draft.trim()
    const id = String(roomId || "").trim()
    if ((!text && !readyAttachments.length) || !id || sending || uploading) return
    if (hasPending && readyAttachments.length !== pendingItems.length) return

    setSending(true)
    setError("")
    setDraft("")
    try {
      // One bubble per attachment (and a text-only bubble when there is copy).
      const payloads = []
      if (text && !readyAttachments.length) {
        payloads.push({
          message: text,
          messageType: "text",
          attachments: [],
        })
      } else if (text && readyAttachments.length) {
        payloads.push({
          message: text,
          messageType: "text",
          attachments: [],
        })
        readyAttachments.forEach((attachment) => {
          payloads.push({
            message: "",
            messageType: resolveMessageType([attachment]),
            attachments: [attachment],
          })
        })
      } else {
        readyAttachments.forEach((attachment) => {
          payloads.push({
            message: "",
            messageType: resolveMessageType([attachment]),
            attachments: [attachment],
          })
        })
      }

      const rows = []
      for (const payload of payloads) {
        const result = await createChatMessage({
          roomId: id,
          senderId: patientId,
          senderRole: "patient",
          message: payload.message,
          messageType: payload.messageType,
          attachments: payload.attachments,
        })
        const batch =
          Array.isArray(result.messages) && result.messages.length
            ? result.messages
            : result.message
              ? [result.message]
              : []
        rows.push(...batch)
      }
      if (!rows.length) throw new Error("Message was not saved.")
      appendLiveMessages(id, rows)
      clearPending()
      try {
        await emitChatMessage({
          roomId: id,
          ...(careProgramId ? { careProgramId } : {}),
          messages: rows,
        })
      } catch (err) {
        setError(err.message || "Message saved, but live delivery failed")
      }
    } catch (err) {
      setError(err.message || "Failed to send message")
      setDraft(text)
    } finally {
      setSending(false)
      window.requestAnimationFrame(() => {
        inputRef.current?.focus()
      })
    }
  }

  let currentDay = ""
  const visibleError = roomError || error

  return (
    <section className="conversation">
      <header>
        <span className="avatar avatar--sm avatar--mint">
          {String(title || "C").slice(0, 2).toUpperCase()}
        </span>
        <div>
          <strong>{title}</strong>
          <small>
            <span /> {subtitle}
          </small>
        </div>
      </header>
      <div className="conversation__messages" ref={threadRef}>
        {loadingRoom || loading ? <Loader compact label="Loading messages…" /> : null}
        {!loadingRoom && !roomId && !visibleError ? (
          <time>Choose a conversation to begin.</time>
        ) : null}
        {visibleError ? <p className="chat-thread__error">{visibleError}</p> : null}
        {messages.map((message) => {
          const label = dayLabel(message.createdAt)
          const showDay = label && label !== currentDay
          if (showDay) currentDay = label
          const outgoing =
            String(message.senderRole || "").toLowerCase() === "patient"
          const attachments = Array.isArray(message.attachments)
            ? message.attachments
            : []
          const messageKey = message.messageId || message._id
          const hasText = Boolean(String(message.message || "").trim())
          const mediaAttachments = attachments.filter((attachment) => {
            const kind = attachmentKind(attachment.fileType, attachment.fileName)
            return (
              (kind === "image" || kind === "video") && Boolean(attachment.url)
            )
          })
          const fileAttachments = attachments.filter((attachment) => {
            const kind = attachmentKind(attachment.fileType, attachment.fileName)
            return !(
              (kind === "image" || kind === "video") && Boolean(attachment.url)
            )
          })

          // Split stacked images/videos into one bubble each (including older
          // multi-attachment messages that were saved together).
          const bubbles = []
          if (hasText || fileAttachments.length) {
            bubbles.push({
              key: `${messageKey}-body`,
              text: hasText ? message.message : "",
              attachments: fileAttachments,
            })
          }
          mediaAttachments.forEach((attachment, index) => {
            bubbles.push({
              key: `${messageKey}-media-${attachment.url || index}`,
              text: "",
              attachments: [attachment],
            })
          })
          if (!bubbles.length) {
            bubbles.push({
              key: `${messageKey}-empty`,
              text: "",
              attachments: [],
            })
          }

          return (
            <div key={messageKey} className="conversation__entry">
              {showDay ? <time>{label}</time> : null}
              <div className="conversation__bubble-stack">
                {bubbles.map((bubble) => (
                  <div
                    key={bubble.key}
                    className={`bubble ${outgoing ? "bubble--outgoing" : "bubble--incoming"}`}
                  >
                    {bubble.text ? (
                      <span className="bubble__text">{bubble.text}</span>
                    ) : null}
                    {bubble.attachments.map((attachment) => {
                      const kind = attachmentKind(
                        attachment.fileType,
                        attachment.fileName,
                      )
                      const name = attachment.fileName || "Attachment"
                      if (kind === "image" && attachment.url) {
                        return (
                          <a
                            key={attachment.url}
                            href={attachment.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <img
                              className="bubble__image"
                              src={attachment.url}
                              alt={name}
                            />
                          </a>
                        )
                      }
                      if (kind === "video" && attachment.url) {
                        return (
                          <video
                            key={attachment.url}
                            className="bubble__image"
                            src={attachment.url}
                            controls
                            preload="metadata"
                          />
                        )
                      }
                      return (
                        <a
                          key={attachment.url || name}
                          className="bubble__file"
                          href={attachment.url || undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <AttachmentIcon kind={kind} />
                          <span>{name}</span>
                        </a>
                      )
                    })}
                    <small>
                      {formatTime(message.createdAt)}
                      {outgoing ? " · Sent" : ""}
                    </small>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <footer className="chat-composer">
        <input
          ref={fileRef}
          className="chat-file-input"
          type="file"
          accept={FILE_ACCEPT}
          multiple
          onChange={onFileSelected}
        />
        {pendingItems.length ? (
          <div className="chat-pending-list">
            {pendingItems.map((item) => (
              <div className="chat-pending" key={item.localId}>
                {item.kind === "image" && item.previewUrl ? (
                  <img src={item.previewUrl} alt="" />
                ) : (
                  <AttachmentIcon kind={item.kind} size={18} />
                )}
                <div>
                  <strong>
                    {item.attachment?.fileName || item.file?.name || "Selected file"}
                  </strong>
                  <small>
                    {item.uploading
                      ? "Uploading…"
                      : `${kindLabel(item.kind)}${
                          item.attachment?.fileSize || item.file?.size
                            ? ` · ${formatFileSize(
                                item.attachment?.fileSize || item.file?.size,
                              )}`
                            : ""
                        }`}
                  </small>
                </div>
                <button
                  type="button"
                  aria-label="Remove attachment"
                  onClick={() => removePendingItem(item.localId)}
                  disabled={sending}
                >
                  <X size={14} />
                </button>
              </div>
            ))}
          </div>
        ) : null}
        <div className="chat-composer__row">
          <button
            className="chat-attach"
            type="button"
            aria-label="Attach files"
            title="Attach files"
            disabled={
              !roomId ||
              sending ||
              loadingRoom ||
              pendingItems.length >= MAX_PENDING_ATTACHMENTS
            }
            onClick={pickFile}
          >
            <Paperclip size={18} />
          </button>
          <input
            ref={inputRef}
            value={draft}
            placeholder={roomId ? "Write a private message..." : "Open a conversation first"}
            aria-label="Message"
            disabled={!roomId || loadingRoom}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault()
                send()
              }
            }}
          />
          <button
            className="send-button"
            type="button"
            aria-label="Send message"
            disabled={
              !roomId ||
              sending ||
              uploading ||
              (!draft.trim() && !readyAttachments.length) ||
              (hasPending && readyAttachments.length !== pendingItems.length)
            }
            onClick={send}
          >
            <Send size={18} />
          </button>
        </div>
      </footer>
    </section>
  )
}
