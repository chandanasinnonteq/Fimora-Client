import { useCallback, useEffect, useState } from "react"
import { Outlet } from "react-router-dom"
import { PatientContext } from "../../context/PatientContext"
import { getMyClientProfile } from "../../services/authService"
import {
  getStoredActivePatientId,
  setStoredActivePatientId,
} from "../../utils/activePatientStorage"
import { patientsFromClientProfile } from "../../utils/patientCard"
import { Loader } from "../ui/Loader"
import { BottomNav } from "./BottomNav"
import { Sidebar } from "./Sidebar"

function pickActivePatient(cards, preferredId) {
  if (!cards.length) return null
  if (preferredId) {
    const match = cards.find((item) => String(item.id) === String(preferredId))
    if (match) return match
  }
  return cards[0]
}

export function PortalLayout() {
  const [patient, setPatientState] = useState(null)
  const [patients, setPatients] = useState([])
  const [isLoadingPatients, setIsLoadingPatients] = useState(true)

  const setPatient = useCallback((next) => {
    setPatientState((current) => {
      const resolved =
        typeof next === "function" ? next(current) : next
      setStoredActivePatientId(resolved?.id || "")
      return resolved
    })
  }, [])

  useEffect(() => {
    let cancelled = false

    const loadPatients = async () => {
      setIsLoadingPatients(true)
      try {
        const profile = await getMyClientProfile()
        if (cancelled) return
        const cards = patientsFromClientProfile(profile)
        const storedId = getStoredActivePatientId()
        const active = pickActivePatient(cards, storedId)
        setPatients(cards)
        setPatientState(active)
        if (active?.id) setStoredActivePatientId(active.id)
      } catch {
        if (!cancelled) {
          setPatients([])
          setPatientState(null)
        }
      } finally {
        if (!cancelled) setIsLoadingPatients(false)
      }
    }

    loadPatients()
    return () => {
      cancelled = true
    }
  }, [])

  return (
    <PatientContext.Provider
      value={{
        patient,
        setPatient,
        patients,
        setPatients,
        isLoadingPatients,
      }}
    >
      <div className="portal">
        <Sidebar open={false} onClose={() => {}} />
        <div className="portal__body">
          <main className="page-container">
            {isLoadingPatients ? (
              <Loader label="Loading your care space…" />
            ) : (
              <Outlet />
            )}
          </main>
        </div>
        <BottomNav />
      </div>
    </PatientContext.Provider>
  )
}
