import { createContext, useContext, useEffect, useMemo, useState } from "react"
import { API_BASE_URL } from "../config/api"
import { getMyClientProfile, logoutApi } from "../services/authService"
import { clearStoredActivePatientId } from "../utils/activePatientStorage"

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null)
  const [isCheckingAuth, setIsCheckingAuth] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem("token")

    if (!token) {
      setIsCheckingAuth(false)
      return
    }

    const fetchProfile = async () => {
      try {
        const response = await fetch(`${API_BASE_URL}/users/me`, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({}),
        })

        const data = await response.json()
        const user = data.data?.[0]

        if (!response.ok || !user) {
          clearStoredActivePatientId()
          localStorage.removeItem("token")
          localStorage.removeItem("user")
          setCurrentUser(null)
          return
        }

        const clientProfile = await getMyClientProfile(token)
        if (!clientProfile?.has_health_profile) {
          clearStoredActivePatientId()
          localStorage.removeItem("token")
          localStorage.removeItem("user")
          setCurrentUser(null)
          return
        }

        setCurrentUser(user)
        localStorage.setItem("user", JSON.stringify(user))
      } catch {
        clearStoredActivePatientId()
        localStorage.removeItem("token")
        localStorage.removeItem("user")
        setCurrentUser(null)
      } finally {
        setIsCheckingAuth(false)
      }
    }

    fetchProfile()
  }, [])

  const login = (user) => {
    setCurrentUser(user || null)
    if (user) {
      localStorage.setItem("user", JSON.stringify(user))
    }
  }

  const logout = async () => {
    const token = localStorage.getItem("token")
    try {
      await logoutApi(token)
    } finally {
      clearStoredActivePatientId()
      localStorage.removeItem("token")
      localStorage.removeItem("user")
      sessionStorage.removeItem("otp_mobile")
      setCurrentUser(null)
    }
  }

  const value = useMemo(
    () => ({
      currentUser,
      isCheckingAuth,
      isAuthenticated: Boolean(currentUser),
      login,
      logout,
    }),
    [currentUser, isCheckingAuth],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error("useAuth must be used within AuthProvider")
  }
  return context
}
