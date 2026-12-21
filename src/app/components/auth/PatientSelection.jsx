import { useNavigate } from "react-router-dom"
import { ArrowRight, ShieldCheck } from "lucide-react"
import { patients } from "../../data/patients"
import { PATHS } from "../../paths"
import { Brand } from "../layout/Brand"
import { Avatar } from "../ui/Avatar"
import { Status } from "../ui/Status"

export function PatientSelection() {
  const navigate = useNavigate()
  return (
    <main className="selection-page">
      <Brand />
      <div className="selection-heading">
        <span className="eyebrow-label">One account, connected care</span>
        <h1>Who are you managing today?</h1>
        <p>You can switch patient profiles at any time.</p>
      </div>
      <div className="patient-grid">
        {patients.map((patient, index) => (
          <button onClick={() => navigate(PATHS.home)} key={patient.id}>
            <Avatar patient={patient} size="lg" />
            <div>
              <h2>{patient.name}</h2>
              <p>{patient.relation}</p>
              <small>Patient ID: {patient.id}</small>
            </div>
            <span>
              Select profile <ArrowRight size={16} />
            </span>
            {index === 0 && <Status>Recently viewed</Status>}
          </button>
        ))}
      </div>
      <p className="selection-secure">
        <ShieldCheck size={15} /> Profiles and health data are private and
        protected.
      </p>
    </main>
  )
}
