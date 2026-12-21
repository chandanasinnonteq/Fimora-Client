import { API_BASE_URL, getClientInfo } from "../config/api"

export const JOINED_COMMUNITIES_KEY = "fimora_joined_communities"

export const joinedCommunitiesStorageKey = (patientScopeId = "") => {
  const scope = String(patientScopeId || "").trim()
  return scope ? `${JOINED_COMMUNITIES_KEY}:${scope}` : JOINED_COMMUNITIES_KEY
}

export const getClientCommunities = async () => {
  const token = localStorage.getItem("token")
  const response = await fetch(`${API_BASE_URL}/community/client/get-all`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(getClientInfo()),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Could not load communities")
  }
  return data
}

export const readJoinedCommunityIds = (patientScopeId = "") => {
  try {
    const raw = localStorage.getItem(joinedCommunitiesStorageKey(patientScopeId))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.map(String) : []
  } catch {
    return []
  }
}

export const writeJoinedCommunityIds = (ids, patientScopeId = "") => {
  const next = Array.isArray(ids) ? ids.map(String) : []
  localStorage.setItem(
    joinedCommunitiesStorageKey(patientScopeId),
    JSON.stringify(next),
  )
  return next
}

export const toggleJoinedCommunity = (communityId, patientScopeId = "") => {
  const id = String(communityId || "").trim()
  if (!id) return readJoinedCommunityIds(patientScopeId)
  const current = readJoinedCommunityIds(patientScopeId)
  const next = current.includes(id)
    ? current.filter((value) => value !== id)
    : [...current, id]
  return writeJoinedCommunityIds(next, patientScopeId)
}

const authHeaders = () => {
  const token = localStorage.getItem("token")
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

export const getMyJoinedCommunities = async ({ patientId = "" } = {}) => {
  const response = await fetch(`${API_BASE_URL}/community/joined/get`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      ...(patientId ? { patientId } : {}),
      ...getClientInfo(),
    }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Could not load joined communities")
  }
  return data
}

export const joinCommunity = async (communityId, { patientId = "", senderName = "" } = {}) => {
  const response = await fetch(`${API_BASE_URL}/community/join`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      communityId,
      ...(patientId ? { patientId } : {}),
      ...(senderName ? { senderName } : {}),
      ...getClientInfo(),
    }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Could not join community")
  }
  return data
}

export const leaveCommunity = async (communityId, { patientId = "" } = {}) => {
  const response = await fetch(`${API_BASE_URL}/community/leave`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      communityId,
      ...(patientId ? { patientId } : {}),
      ...getClientInfo(),
    }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Could not leave community")
  }
  return data
}

export const getCommunityMessages = async (communityId, { limit = 200 } = {}) => {
  const response = await fetch(`${API_BASE_URL}/community/messages/get`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      communityId,
      limit,
      ...getClientInfo(),
    }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Could not load community messages")
  }
  return data
}

export const sendCommunityMessage = async (
  communityId,
  message,
  { senderName = "", patientId = "", attachments = [] } = {},
) => {
  const response = await fetch(`${API_BASE_URL}/community/messages/send`, {
    method: "POST",
    headers: authHeaders(),
    body: JSON.stringify({
      communityId,
      message,
      attachments,
      ...(senderName ? { senderName } : {}),
      ...(patientId ? { patientId } : {}),
      ...getClientInfo(),
    }),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Could not send message")
  }
  return data
}
