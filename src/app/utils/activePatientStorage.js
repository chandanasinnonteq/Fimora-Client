const STORAGE_KEY = "fimora_active_patient_id"

function getUserScope() {
  try {
    const user = JSON.parse(localStorage.getItem("user") || "null")
    return String(user?.user_id || "").trim()
  } catch {
    return ""
  }
}

function scopedKey() {
  const userId = getUserScope()
  return userId ? `${STORAGE_KEY}:${userId}` : STORAGE_KEY
}

/** Remember which linked patient the client is viewing. */
export function getStoredActivePatientId() {
  return String(localStorage.getItem(scopedKey()) || "").trim()
}

export function setStoredActivePatientId(patientId) {
  const id = String(patientId || "").trim()
  if (!id) {
    clearStoredActivePatientId()
    return
  }
  localStorage.setItem(scopedKey(), id)
}

export function clearStoredActivePatientId() {
  const userId = getUserScope()
  if (userId) localStorage.removeItem(`${STORAGE_KEY}:${userId}`)
  localStorage.removeItem(STORAGE_KEY)
}
