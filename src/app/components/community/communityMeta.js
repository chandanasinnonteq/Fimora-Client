const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "and",
  "or",
  "of",
  "for",
  "to",
  "in",
  "on",
  "with",
  "about",
  "from",
  "your",
  "our",
  "this",
  "that",
  "care",
  "team",
  "health",
  "community",
])

export const communityInitials = (name) => {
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

const hostDisplayName = (community) => {
  const host = String(community?.createdByName || "").trim()
  if (!host || /super\s*admin|^admin$/i.test(host)) return "Care team"
  return host
}

/** Staff Department from the community API — shown under Care team / doctor name. */
export const communityAdminDepartment = (community) => {
  const department = String(
    community?.department || community?.createdByDepartment || "",
  ).trim()
  return department || "Care clinician"
}

export const communityCategory = (community) => {
  const text = `${community?.name || ""} ${community?.description || ""}`.toLowerCase()
  if (/heart|cardiac|cardio/.test(text)) return "Cardiac health"
  if (/pregnan|matern|postnatal|mom/.test(text)) return "Maternal health"
  if (/yoga|wellness|mind/.test(text)) return "Wellness"
  if (/nutri|diet|food/.test(text)) return "Nutrition"
  if (String(community?.name || "").trim().length <= 2) return "General"
  return "Health community"
}

export const communityTopics = (community) => {
  const source = `${community?.name || ""} ${community?.description || ""}`.trim()
  const words = source
    .split(/[^A-Za-z0-9]+/)
    .map((word) => word.trim())
    .filter((word) => word.length > 2 && !STOP_WORDS.has(word.toLowerCase()))

  const unique = []
  for (const word of words) {
    const label = word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    if (!unique.some((item) => item.toLowerCase() === label.toLowerCase())) {
      unique.push(label)
    }
    if (unique.length >= 3) break
  }

  if (unique.length) return unique

  const category = communityCategory(community)
  if (category === "Cardiac health") return ["Recovery", "Movement", "Medicines"]
  if (category === "Maternal health") return ["Recovery", "Nutrition", "Support"]
  if (category === "Wellness") return ["Wellness", "Habits", "Support"]
  if (category === "Nutrition") return ["Nutrition", "Meals", "Support"]
  return ["General", "Support"]
}

export const communityMembers = (community, currentUserName = "") => {
  const adminName = hostDisplayName(community)
  const youName = String(currentUserName || "").trim() || "You"
  const members = [
    {
      id: "admin",
      name: adminName,
      role:
        adminName === "Care team"
          ? communityAdminDepartment(community)
          : `Admin · ${communityAdminDepartment(community)}`,
      badge: "Admin",
      tone: "mint",
    },
  ]

  if (youName.toLowerCase() !== adminName.toLowerCase()) {
    members.push({
      id: "you",
      name: youName,
      role: "Member",
      badge: "",
      tone: "lavender",
    })
  }

  return members
}

export const communityMemberCount = (community, currentUserName = "") =>
  communityMembers(community, currentUserName).length

export const communityActivityLabel = (messageCount = 0) => {
  if (messageCount <= 1) return { value: "New", label: "Discussion" }
  if (messageCount < 5) return { value: String(messageCount), label: "Messages" }
  return { value: String(messageCount), label: "Messages" }
}

export const communitySeedMessages = (community) => {
  const name = String(community?.name || "this community").trim() || "this community"
  return [
    {
      id: "sys-joined",
      type: "system",
      text: `You joined ${name}`,
      createdAt: Date.now(),
    },
  ]
}

const isHardcodedWelcome = (message) => {
  if (!message || message.type === "system") return false
  if (String(message.id || "") === "m-welcome") return true
  const text = String(message.text || "")
  return /^Welcome to /i.test(text) && String(message.senderId || "") === "admin"
}

const chatKey = (communityId, version = "v3") =>
  `fimora_community_chat_${version}_${communityId}`

export const readCommunityChat = (communityId) => {
  const id = String(communityId || "").trim()
  if (!id) return []
  try {
    const raw =
      localStorage.getItem(chatKey(id, "v3")) ||
      localStorage.getItem(chatKey(id, "v2"))
    const parsed = raw ? JSON.parse(raw) : null
    if (!Array.isArray(parsed)) return null
    return parsed.filter((message) => !isHardcodedWelcome(message))
  } catch {
    return null
  }
}

export const writeCommunityChat = (communityId, messages) => {
  const id = String(communityId || "").trim()
  if (!id) return
  const cleaned = (Array.isArray(messages) ? messages : []).filter(
    (message) => !isHardcodedWelcome(message),
  )
  localStorage.setItem(chatKey(id, "v3"), JSON.stringify(cleaned))
}

export const formatChatTime = (value) => {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  return date.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  })
}
