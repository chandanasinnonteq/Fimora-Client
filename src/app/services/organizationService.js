import { API_BASE_URL, getClientInfo } from "../config/api"

export const getClientOrganizations = async () => {
  const token = localStorage.getItem("token")
  const response = await fetch(`${API_BASE_URL}/organization/client/get-all`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(getClientInfo()),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok || data.status === false) {
    throw new Error(data.description || "Could not load organizations")
  }
  return data
}
