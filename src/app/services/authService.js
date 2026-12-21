import { API_BASE_URL, getClientInfo } from "../config/api"
import { encryptRequestBody } from "../utils/encryption"

async function postAuth(path, payload) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        encryptRequestBody({
          ...getClientInfo(),
          ...payload,
        }),
      ),
    })
  } catch {
    throw new Error(
      "Cannot reach the server. Make sure fimora_backend is running on port 3000.",
    )
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Request failed")
  }
  return { data, response }
}

/** POST /auth/send-otp — called when Continue is clicked on the login page */
export async function sendOtp(phoneNumber) {
  const { data } = await postAuth("/auth/send-otp", {
    phone_number: String(phoneNumber || "").trim(),
  })
  const row = Array.isArray(data?.data) ? data.data[0] : null
  const otp = String(row?.otp || data?.otp || "").trim()
  return { ...data, otp }
}

/** POST /auth/verify-otp — returns JWT token in data[0].token */
export async function verifyOtp(phoneNumber, otp) {
  const { data } = await postAuth("/auth/verify-otp", {
    phone_number: String(phoneNumber || "").trim(),
    otp: String(otp || "").trim(),
  })

  const token = data.data?.[0]?.token
  if (!token) {
    throw new Error("Login succeeded but no auth token was returned")
  }

  return { ...data, token }
}

/** POST /users/me — load profile after OTP verify */
export async function getMyProfile(token) {
  let response
  try {
    response = await fetch(`${API_BASE_URL}/users/me`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...getClientInfo() }),
    })
  } catch {
    throw new Error("Cannot reach the server to load your profile")
  }

  const data = await response.json().catch(() => ({}))
  const user = data.data?.[0]
  if (!response.ok || !user) {
    throw new Error(data.description || "Failed to load profile")
  }
  return user
}

/**
 * POST /users/me/client-profile
 * User account + provider-created health profile (linked by phone → user_id).
 */
export async function getMyClientProfile(token) {
  const authToken = token || localStorage.getItem("token")
  if (!authToken) {
    throw new Error("Not signed in")
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}/users/me/client-profile`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${authToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ ...getClientInfo() }),
    })
  } catch {
    throw new Error("Cannot reach the server to load your patient profile")
  }

  const data = await response.json().catch(() => ({}))
  const profile = data.data?.[0]
  if (!response.ok || !profile) {
    throw new Error(data.description || "Failed to load patient profile")
  }
  return profile
}

/**
 * POST /users/me/client-profile/add
 * Add a Family Care linked patient under the signed-in account.
 */
export async function addMyClientProfile(payload, token) {
  const authToken = token || localStorage.getItem("token")
  if (!authToken) {
    throw new Error("Not signed in")
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}/users/me/client-profile/add`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${authToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...getClientInfo(),
        ...payload,
      }),
    })
  } catch {
    throw new Error("Cannot reach the server to add a family member")
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Failed to add family member")
  }
  return data.data?.[0] || data
}

/**
 * POST /users/me/client-profile/update
 * Update active patient health profile (+ account email/name).
 */
export async function updateMyClientProfile(payload, token) {
  const authToken = token || localStorage.getItem("token")
  if (!authToken) {
    throw new Error("Not signed in")
  }

  let response
  try {
    response = await fetch(`${API_BASE_URL}/users/me/client-profile/update`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${authToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...getClientInfo(),
        ...payload,
      }),
    })
  } catch {
    throw new Error("Cannot reach the server to update your profile")
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Failed to update profile")
  }
  return data.data?.[0] || data
}

/** POST /auth/logout — JWT token is sent in the request body */
export async function logoutApi(token) {
  if (!token) return { status: true, description: "Logged out successfully" }

  let response
  try {
    response = await fetch(`${API_BASE_URL}/auth/logout`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        ...getClientInfo(),
        token,
      }),
    })
  } catch {
    // Local logout should still proceed if the network is down
    return { status: true, description: "Logged out locally" }
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    // Still allow client logout even if server rejects a stale token
    return { status: true, description: data.description || "Logged out locally" }
  }
  return data
}
