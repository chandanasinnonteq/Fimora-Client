import { API_BASE_URL, getClientInfo } from "../config/api"

export const getClientHealthFeeds = async () => {
  const token = localStorage.getItem("token")
  const response = await fetch(`${API_BASE_URL}/health-feed/client/get-all`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(getClientInfo()),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Could not load health feeds")
  }
  return data
}

export const getClientHealthFeedById = async (feedId) => {
  const token = localStorage.getItem("token")
  const response = await fetch(`${API_BASE_URL}/health-feed/client/get-by-id`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      ...getClientInfo(),
      feedId,
    }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Could not load health feed")
  }
  return data
}

const friendlyName = (value = "") => {
  const name = String(value || "").trim()
  if (!name) return "Fimora Care Team"
  if (
    /^(provider|superadmin|service_provider_user|service_provider_admin|doctor|nurse|patient|client|admin)$/i.test(
      name
    )
  ) {
    return "Fimora Care Team"
  }
  return name
}

const stripHtml = (text = "") =>
  String(text || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()

export const estimateReadTime = (text = "", minutesOverride) => {
  const parsed = Number(minutesOverride)
  if (Number.isFinite(parsed) && parsed > 0) {
    return `${Math.max(1, Math.round(parsed))} min read`
  }
  const words = stripHtml(text)
    .split(/\s+/)
    .filter(Boolean).length
  const minutes = Math.max(1, Math.ceil(words / 180) || 1)
  return `${minutes} min read`
}

export const isRichHtml = (value = "") =>
  /<\/?(p|h[1-6]|ul|ol|li|strong|em|u|a|br|b|i)\b/i.test(String(value || ""))

export const sanitizeClientHtml = (value = "") => {
  let html = String(value || "")
  html = html.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
  html = html.replace(/<\/?(iframe|object|embed|form|input|button)[^>]*>/gi, "")
  html = html.replace(/\son\w+\s*=\s*(['"]).*?\1/gi, "")
  html = html.replace(/\son\w+\s*=\s*[^\s>]+/gi, "")
  html = html.replace(/javascript:/gi, "")
  return html.trim()
}

const normalizeDisplayType = (value = "") => {
  const raw = String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[_-]+/g, " ")
  if (raw === "featured") return "featured"
  if (raw === "standard") return "standard"
  // Default / primary layout: small banner cards
  return "small"
}

/** Prefer same-category active articles for Related health guidance. */
export const pickRelatedArticles = (articles = [], current, limit = 3) => {
  const currentId = String(current?.id || "")
  const category = String(current?.category || "")
    .trim()
    .toLowerCase()
  const others = (articles || []).filter((item) => item.id && item.id !== currentId)
  const sameCategory = others.filter(
    (item) => String(item.category || "").trim().toLowerCase() === category
  )
  const rest = others.filter(
    (item) => String(item.category || "").trim().toLowerCase() !== category
  )
  return [...sameCategory, ...rest].slice(0, limit)
}

/**
 * Map provider Health Feed fields to the client feed / detail UI.
 */
export const mapFeedToArticle = (feed = {}) => {
  const author = String(feed.author || feed.designation || "").trim()
  const blogDetails = String(feed.blogDetails || "").trim()
  const details = String(feed.details || "").trim()
  const fullDescription = String(feed.fullDescription || "").trim()
  const title = String(feed.title || "Untitled article").trim()
  const category =
    String(feed.category || feed.Category || "").trim() || "Health guidance"

  return {
    id: String(feed.feedId || feed.id || "").trim(),
    category,
    title,
    summary: details,
    author: author || friendlyName(feed.createdByName),
    authorId: String(feed.createdBy || feed.authorId || "").trim(),
    designation: author,
    reviewedBy: String(feed.reviewedBy || "").trim(),
    displayType: normalizeDisplayType(feed.displayType),
    createdAt: feed.createdAt || feed.updatedAt || "",
    cardIcon: String(feed.cardIcon || "BookOpen").trim() || "BookOpen",
    cardBackgroundColor:
      String(feed.cardBackgroundColor || "#e7f3ee").trim() || "#e7f3ee",
    readTime: estimateReadTime(
      `${details} ${fullDescription}`,
      feed.readingTimeMinutes
    ),
    image: String(feed.image || "").trim(),
    lead: blogDetails || details,
    body: fullDescription || details,
  }
}
