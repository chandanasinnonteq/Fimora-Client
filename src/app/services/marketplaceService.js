import { API_BASE_URL, getClientInfo } from "../config/api"
import { getStoredActivePatientId } from "../utils/activePatientStorage"

const authHeaders = () => {
  const token = localStorage.getItem("token")
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }
}

const resolvePatientId = (patientId) =>
  String(patientId || getStoredActivePatientId() || "").trim()

const withPatient = (patientId) => {
  const id = resolvePatientId(patientId)
  return id ? { patientId: id } : {}
}

async function request(path, { method = "GET", body } = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: authHeaders(),
    body: body ? JSON.stringify({ ...getClientInfo(), ...body }) : undefined,
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || data.message || "Request failed")
  }
  return data
}

export const getMarketplaceProducts = () => request("/products/marketplace")

export const getWishlist = (patientId) => {
  const id = resolvePatientId(patientId)
  const qs = id ? `?patientId=${encodeURIComponent(id)}` : ""
  return request(`/marketplace/wishlist${qs}`)
}

export const toggleWishlist = (productId, patientId) =>
  request("/marketplace/wishlist/toggle", {
    method: "POST",
    body: {
      productId,
      ...withPatient(patientId),
    },
  })

export const getCart = (patientId) => {
  const id = resolvePatientId(patientId)
  const qs = id ? `?patientId=${encodeURIComponent(id)}` : ""
  return request(`/marketplace/cart${qs}`)
}

export const addToCart = (productId, quantity = 1, patientId) =>
  request("/marketplace/cart/add", {
    method: "POST",
    body: {
      productId,
      quantity,
      ...withPatient(patientId),
    },
  })

export const updateCartItem = (productId, quantity, patientId) =>
  request("/marketplace/cart/update", {
    method: "POST",
    body: {
      productId,
      quantity,
      ...withPatient(patientId),
    },
  })

export const placeOrder = (payload = {}, patientId) => {
  const id = resolvePatientId(patientId || payload.patientId)
  const { patientId: _ignored, ...rest } = payload
  return request("/marketplace/orders/create", {
    method: "POST",
    body: {
      ...rest,
      ...(id ? { patientId: id } : {}),
    },
  })
}
