import { useEffect, useMemo, useState } from "react"
import { Check, ChevronRight, Clock3, MessageCircle, Pill, X } from "lucide-react"
import { Status } from "../ui/Status"
import {
  activityStatusMeta,
  getActivitiesForDay,
  isCareDayComplete,
} from "./mapCareProgram"

function NoteSection({ label, items, emptyText }) {
  const entries = Array.isArray(items) ? items : []
  return (
    <div className="activity-detail__section">
      <span className="activity-detail__label">
        {label} <b>{entries.length}</b>
      </span>
      {entries.length ? (
        <div className="activity-notes">
          {entries.map((note, index) => (
            <article
              className="activity-notes__card"
              key={`${label}-${note.name}-${note.time}-${index}`}
            >
              <header>
                <div>
                  <strong>{note.name || "Care team"}</strong>
                  {(note.role || note.time) && (
                    <small>
                      {[note.role, note.time].filter(Boolean).join(" · ")}
                    </small>
                  )}
                </div>
              </header>
              <p>{note.text}</p>
            </article>
          ))}
        </div>
      ) : (
        <p className="activity-detail__empty">{emptyText}</p>
      )}
    </div>
  )
}

export function DailyCarePlan({ program, onOpenMessages }) {
  const dayNumbers = useMemo(() => {
    const fromPlans = (program.dailyPlans || [])
      .map((plan) => Number(plan.dayNumber))
      .filter((day) => Number.isFinite(day) && day > 0)
    if (fromPlans.length) return [...new Set(fromPlans)].sort((a, b) => a - b)
    return Array.from({ length: program.totalDays || 0 }, (_, index) => index + 1)
  }, [program.dailyPlans, program.totalDays])

  const initialDay = useMemo(() => {
    if (!dayNumbers.length) return 1
    if (program.status === "to-start") return dayNumbers[0]
    if (dayNumbers.includes(program.currentDay)) return program.currentDay
    return dayNumbers[0]
  }, [dayNumbers, program.currentDay, program.status])

  const [selectedDay, setSelectedDay] = useState(initialDay)
  const activities = useMemo(
    () => getActivitiesForDay(program, selectedDay),
    [program, selectedDay],
  )
  const [selectedActivity, setSelectedActivity] = useState(
    activities[0]?.id || null,
  )

  useEffect(() => {
    setSelectedDay(initialDay)
  }, [initialDay, program.id])

  useEffect(() => {
    setSelectedActivity(activities[0]?.id || null)
  }, [activities])

  const getActivityStatus = (activity) =>
    activityStatusMeta(activity?.executionStatus)

  const activeActivity = activities.find(
    (activity) => activity.id === selectedActivity,
  )
  const activeStatus = activeActivity
    ? getActivityStatus(activeActivity)
    : null
  const completedCount = activities.filter(
    (activity) => getActivityStatus(activity).label === "Completed",
  ).length

  const openCareChat = (event) => {
    event.preventDefault()
    if (typeof onOpenMessages === "function") {
      onOpenMessages()
      return
    }
    document.getElementById("care-chat")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    })
    window.setTimeout(() => {
      document.querySelector("#care-chat input")?.focus()
    }, 350)
  }

  if (!dayNumbers.length) {
    return (
      <section className="daily-plan">
        <div className="daily-plan__heading">
          <div>
            <span className="eyebrow-label">Daily plan</span>
            <h2>Activities and instructions</h2>
            <p>Your care team has not added daily plans for this program yet.</p>
          </div>
          <span className="daily-plan__range">{program.dates}</span>
        </div>
        <div className="surface care-program-missing">
          <p>No daily activities are available right now.</p>
          <a href="#care-chat" className="ui-button ui-button--primary" onClick={openCareChat}>
            <MessageCircle size={16} /> Message your care team
          </a>
        </div>
      </section>
    )
  }

  return (
    <section className="daily-plan">
      <div className="daily-plan__heading">
        <div>
          <span className="eyebrow-label">Daily plan</span>
          <h2>Activities and instructions</h2>
          <p>Select a day, then choose an activity to view its full care details.</p>
        </div>
        <span className="daily-plan__range">{program.dates}</span>
      </div>
      <div className="day-picker" aria-label="Choose a program day">
        {dayNumbers.map((day) => {
          const isDone = isCareDayComplete(program, day)
          return (
            <button
              className={`${selectedDay === day ? "is-selected" : ""} ${isDone ? "is-done" : ""}`}
              key={day}
              type="button"
              onClick={() => setSelectedDay(day)}
            >
              <span>{isDone ? <Check size={13} /> : day}</span>
              <small>Day {day}</small>
            </button>
          )
        })}
      </div>
      <div className="daily-plan__layout">
        <div className="day-activities surface">
          <header>
            <span>
              <strong>Day {selectedDay}</strong>
              <small>
                {completedCount} of {activities.length} activities completed
              </small>
            </span>
            <Status
              tone={
                activities.length > 0 && completedCount === activities.length
                  ? "success"
                  : "warning"
              }
            >
              {activities.length > 0 && completedCount === activities.length
                ? "Completed"
                : program.status === "to-start"
                  ? "To start"
                  : "In progress"}
            </Status>
          </header>
          <div className="day-activities__list">
            {activities.length === 0 && (
              <p className="activity-detail__empty">
                No activities scheduled for this day.
              </p>
            )}
            {activities.map((activity, index) => {
              const activityStatus = getActivityStatus(activity)
              return (
                <button
                  className={`${selectedActivity === activity.id ? "is-selected" : ""} ${activityStatus.className}`}
                  key={activity.id}
                  type="button"
                  onClick={() => setSelectedActivity(activity.id)}
                >
                  <span className="activity-order">
                    {activityStatus.className === "done" ? (
                      <Check size={14} />
                    ) : (
                      index + 1
                    )}
                  </span>
                  <span className="activity-copy">
                    <small>{activity.time}</small>
                    <strong>{activity.title}</strong>
                    <span>
                      {activity.clinician} · {activity.team}
                    </span>
                  </span>
                  <Status tone={activityStatus.tone}>
                    {activityStatus.label}
                  </Status>
                  <ChevronRight size={17} />
                </button>
              )
            })}
          </div>
        </div>
        {activeActivity && activeStatus && (
          <aside className="activity-detail surface">
            <header>
              <span>
                <small>
                  Day {selectedDay} · {activeActivity.time}
                </small>
                <h2>{activeActivity.title}</h2>
              </span>
              <button
                className="icon-button"
                type="button"
                onClick={() => setSelectedActivity(null)}
                aria-label="Close activity details"
              >
                <X size={17} />
              </button>
            </header>
            <div className="activity-detail__status">
              <Status tone={activeStatus.tone}>{activeStatus.label}</Status>
              <span>
                <Clock3 size={14} /> {activeActivity.time}
              </span>
            </div>
            <dl className="activity-care-team">
              <div>
                <dt>Program doctor</dt>
                <dd>{activeActivity.clinician}</dd>
              </div>
              <div>
                <dt>Care team</dt>
                <dd>{activeActivity.team}</dd>
              </div>
            </dl>
            <div className="activity-detail__section">
              <span className="activity-detail__label">Instructions</span>
              <p>{activeActivity.instructions}</p>
            </div>
            <div className="activity-detail__section">
              <span className="activity-detail__label">
                Medicines <b>{activeActivity.medicines.length}</b>
              </span>
              {activeActivity.medicines.length ? (
                <div className="activity-medicines">
                  {activeActivity.medicines.map((medicine) => (
                    <div key={`${medicine.name}-${medicine.dose}`}>
                      <span>
                        <Pill size={16} />
                      </span>
                      <div>
                        <strong>{medicine.name}</strong>
                        <small>{medicine.dose}</small>
                        <em>{medicine.guidance}</em>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="activity-detail__empty">
                  No medicines are required for this activity.
                </p>
              )}
            </div>
            <div className="activity-detail__section">
              <span className="activity-detail__label">
                Medical parameters <b>{activeActivity.parameters.length}</b>
              </span>
              {activeActivity.parameters.length ? (
                <div className="activity-parameters">
                  {activeActivity.parameters.map((parameter, index) => (
                    <span key={`${parameter.label}-${parameter.value}-${index}`}>
                      <small>{String(parameter.label || "Reading")}</small>
                      <strong>{String(parameter.value || "")}</strong>
                    </span>
                  ))}
                </div>
              ) : (
                <p className="activity-detail__empty">
                  No readings are required for this activity.
                </p>
              )}
            </div>
            <NoteSection
              label="Clinical Observation"
              items={activeActivity.observations}
              emptyText="No clinical observations recorded for this activity."
            />
            <NoteSection
              label="Client Remarks"
              items={activeActivity.clientRemarks}
              emptyText="No client remarks recorded for this activity."
            />
            <NoteSection
              label="Notes"
              items={activeActivity.notes}
              emptyText="Your care team will update notes for this activity."
            />
            <a href="#care-chat" className="activity-detail__message" onClick={openCareChat}>
              <MessageCircle size={16} /> Ask your care team about this activity
            </a>
          </aside>
        )}
      </div>
    </section>
  )
}
