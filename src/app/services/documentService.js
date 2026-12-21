import { API_BASE_URL } from "../config/api"

const authHeaders = (extra = {}) => {
  const token = localStorage.getItem("token")
  return {
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...extra,
  }
}

const parseJsonSafe = async (response) => {
  try {
    return await response.json()
  } catch {
    return {}
  }
}

export const getPatientDocuments = async (patientId) => {
  const id = String(patientId || "").trim()
  if (!id) {
    throw new Error("patient_id is required")
  }

  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/documents/patient/${encodeURIComponent(id)}`,
      {
        method: "GET",
        headers: authHeaders({ "Content-Type": "application/json" }),
      },
    )
  } catch {
    throw new Error(
      "Cannot reach the server. Make sure fimora_backend is running on port 3000.",
    )
  }

  const data = await parseJsonSafe(response)
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Failed to load documents")
  }

  return Array.isArray(data.data) ? data.data : []
}

const fetchDocumentBlob = async (documentId, mode) => {
  const id = String(documentId || "").trim()
  if (!id) {
    throw new Error("document_id is required")
  }

  let response
  try {
    response = await fetch(
      `${API_BASE_URL}/documents/${encodeURIComponent(id)}/${mode}`,
      {
        method: "GET",
        headers: authHeaders(),
      },
    )
  } catch {
    throw new Error(
      "Cannot reach the server. Make sure fimora_backend is running on port 3000.",
    )
  }

  const contentType = String(response.headers.get("content-type") || "")
  if (!response.ok || contentType.includes("application/json")) {
    const data = await parseJsonSafe(response)
    throw new Error(
      data.description ||
        (mode === "view"
          ? "Failed to view document"
          : "Failed to download document"),
    )
  }

  return response.blob()
}

export const viewPatientDocument = (documentId) =>
  fetchDocumentBlob(documentId, "view")

export const downloadPatientDocument = (documentId) =>
  fetchDocumentBlob(documentId, "download")
