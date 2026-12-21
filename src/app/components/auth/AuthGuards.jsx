import { Navigate, Outlet } from "react-router-dom"
import { useAuth } from "../../context/AuthContext"
import { PATHS } from "../../paths"
import { Loader } from "../ui/Loader"

export function RequireAuth() {
  const { isAuthenticated, isCheckingAuth } = useAuth()

  if (isCheckingAuth) return <Loader screen label="Opening Fimora…" />
  if (!isAuthenticated) return <Navigate to={PATHS.login} replace />
  return <Outlet />
}

export function PublicOnly() {
  const { isAuthenticated, isCheckingAuth } = useAuth()

  if (isCheckingAuth) return <Loader screen label="Opening Fimora…" />
  if (isAuthenticated) return <Navigate to={PATHS.home} replace />
  return <Outlet />
}
