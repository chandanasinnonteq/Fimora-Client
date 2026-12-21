import { useState } from "react"
import {
  Activity,
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  LockKeyhole,
} from "lucide-react"
import { patients } from "../../data/patients"
import { Avatar } from "../ui/Avatar"
import { Button } from "../ui/Button"
import { PageHeading } from "../ui/PageHeading"

export function Bookings() {
  const [step, setStep] = useState(0)
  const steps = ["Patient", "Department", "Doctor", "Date", "Time", "Confirm"]
  return (
    <>
      <PageHeading
        title="Book a consultation"
        description="Choose the right care at a time that works for you."
      />
      <div className="booking-layout">
        <section className="surface booking-wizard">
          <div className="stepper">
            {steps.map((label, index) => (
              <button
                className={
                  step === index ? "is-active" : step > index ? "is-done" : ""
                }
                onClick={() => setStep(index)}
                key={label}
              >
                <span>{step > index ? <Check size={14} /> : index + 1}</span>
                <small>{label}</small>
              </button>
            ))}
          </div>
          <div className="booking-content">
            <span className="eyebrow-label">Step {step + 1} of 6</span>
            <h2>
              {step === 0
                ? "Who is this appointment for?"
                : step === 1
                  ? "Choose a department"
                  : step === 2
                    ? "Choose your doctor"
                    : step === 3
                      ? "Select a date"
                      : step === 4
                        ? "Choose a time"
                        : "Review your booking"}
            </h2>
            {step === 0 ? (
              <div className="select-grid">
                {patients.map((item, index) => (
                  <button
                    className={index === 0 ? "is-selected" : ""}
                    key={item.id}
                  >
                    <Avatar patient={item} />
                    <span>
                      <strong>{item.name}</strong>
                      <small>
                        {item.relation} · {item.id}
                      </small>
                    </span>
                    {index === 0 && <Check size={17} />}
                  </button>
                ))}
              </div>
            ) : step === 1 ? (
              <div className="department-grid">
                {[
                  "Cardiology",
                  "General Medicine",
                  "Dermatology",
                  "Ayurveda",
                  "Orthopedics",
                  "Women's Wellness",
                ].map((name, index) => (
                  <button
                    className={index === 0 ? "is-selected" : ""}
                    key={name}
                  >
                    <span>
                      <Activity size={20} />
                    </span>
                    <strong>{name}</strong>
                  </button>
                ))}
              </div>
            ) : (
              <div className="booking-placeholder">
                <CalendarDays size={32} />
                <h3>Your preferences are ready</h3>
                <p>
                  Continue through the guided steps to confirm your appointment.
                </p>
              </div>
            )}
            <div className="wizard-actions">
              <Button
                variant="secondary"
                onClick={() => setStep(Math.max(0, step - 1))}
              >
                <ArrowLeft size={16} /> Back
              </Button>
              <Button onClick={() => setStep(Math.min(5, step + 1))}>
                Continue <ArrowRight size={16} />
              </Button>
            </div>
          </div>
        </section>
        <aside className="booking-summary">
          <span className="section-kicker">Booking summary</span>
          <h3>New consultation</h3>
          <dl>
            <div>
              <dt>Patient</dt>
              <dd>John Mathew</dd>
            </div>
            <div>
              <dt>Department</dt>
              <dd>Cardiology</dd>
            </div>
            <div>
              <dt>Visit type</dt>
              <dd>Follow-up</dd>
            </div>
          </dl>
          <div className="secure-note">
            <LockKeyhole size={16} /> Your information is protected.
          </div>
        </aside>
      </div>
    </>
  )
}
