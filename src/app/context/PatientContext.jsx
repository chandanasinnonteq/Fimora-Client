import { createContext, useContext } from "react"

export const PatientContext = createContext({
  patient: null,
  setPatient: () => undefined,
  patients: [],
  setPatients: () => undefined,
  isLoadingPatients: false,
})

export function usePatient() {
  return useContext(PatientContext)
}
