import { useEffect, useId, useMemo, useRef, useState } from "react"
import { Link } from "react-router-dom"
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HeartHandshake,
  Search,
  Stethoscope,
} from "lucide-react"
import { usePatient } from "../../context/PatientContext"
import { getAllCarePrograms } from "../../services/careProgramService"
import { Loader } from "../ui/Loader"
import { PageHeading } from "../ui/PageHeading"
import { Status } from "../ui/Status"
import { careStatus, mapCareProgram } from "./mapCareProgram"

const FILTERS = [
  ["in-progress", "In progress"],
  ["to-start", "To start"],
  ["completed", "Completed"],
]

const PAGE_SIZE = 6

const matchesFilter = (program, filter) => {
  if (filter === "all") return true
  if (filter === "in-progress") {
    return program.status === "in-progress" || program.status === "paused"
  }
  return program.status === filter
}

const matchesSearch = (program, query) => {
  const needle = String(query || "").trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    program.title,
    program.description,
    program.category,
    program.doctor,
    program.programId,
    program.id,
    program.nextStep,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
  return haystack.includes(needle)
}

const matchesDoctor = (program, doctorKey) => {
  if (!doctorKey || doctorKey === "all") return true
  return String(program.doctorKey || program.doctor || "") === doctorKey
}

export function CarePrograms() {
  const { patient, isLoadingPatients } = usePatient()
  const [filter, setFilter] = useState("all")
  const [doctorFilter, setDoctorFilter] = useState("all")
  const [doctorMenuOpen, setDoctorMenuOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState("")
  const [page, setPage] = useState(1)
  const [programs, setPrograms] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const doctorMenuRef = useRef(null)
  const doctorMenuId = useId()

  useEffect(() => {
    setDoctorFilter("all")
    setDoctorMenuOpen(false)
    setSearchQuery("")
    setFilter("all")
    setPage(1)
  }, [patient?.id])

  useEffect(() => {
    if (!doctorMenuOpen) return undefined

    const onPointerDown = (event) => {
      if (!doctorMenuRef.current?.contains(event.target)) {
        setDoctorMenuOpen(false)
      }
    }
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return
      setDoctorMenuOpen(false)
    }

    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [doctorMenuOpen])

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (isLoadingPatients) return

      if (!patient?.id) {
        setPrograms([])
        setError("")
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setError("")
      try {
        const res = await getAllCarePrograms({
          patientId: patient.id,
          page: 1,
          limit: 100,
        })
        if (cancelled) return
        if (!res?.status) {
          setPrograms([])
          setError(res?.description || "Failed to load care procedures")
          return
        }
        const mapped = (Array.isArray(res.data) ? res.data : [])
          .map(mapCareProgram)
          .filter((program) => program?.id)
          // Drafts are provider-only; API should already exclude them for clients.
          .filter(
            (program) =>
              String(program.apiStatus || "").toLowerCase() !== "draft"
          )
        setPrograms(mapped)
      } catch (err) {
        if (!cancelled) {
          setPrograms([])
          setError(err.message || "Failed to load care procedures")
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [patient?.id, isLoadingPatients])

  const doctorOptions = useMemo(() => {
    const byKey = new Map()
    for (const program of programs) {
      const key = String(program.doctorKey || program.doctor || "").trim()
      const label = String(program.doctor || "").trim()
      if (!key || !label || label === "—") continue
      if (!byKey.has(key)) byKey.set(key, label)
    }
    return [...byKey.entries()]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label))
  }, [programs])

  useEffect(() => {
    if (doctorFilter === "all") return
    const stillAvailable = doctorOptions.some(
      (doctor) => doctor.value === doctorFilter,
    )
    if (!stillAvailable) setDoctorFilter("all")
  }, [doctorOptions, doctorFilter])

  const filteredByStatus = useMemo(
    () =>
      programs
        .filter((program) => matchesFilter(program, filter))
        .filter((program) => matchesDoctor(program, doctorFilter)),
    [programs, filter, doctorFilter],
  )

  const filteredPrograms = useMemo(
    () =>
      filteredByStatus.filter((program) => matchesSearch(program, searchQuery)),
    [filteredByStatus, searchQuery],
  )

  const totalPages = Math.max(1, Math.ceil(filteredPrograms.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  useEffect(() => {
    setPage(1)
  }, [filter, doctorFilter, searchQuery])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const visiblePrograms = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredPrograms.slice(start, start + PAGE_SIZE)
  }, [filteredPrograms, currentPage])

  const pageNumbers = useMemo(() => {
    const windowSize = 5
    const start = Math.max(1, Math.min(currentPage - 2, totalPages - windowSize + 1))
    const end = Math.min(totalPages, Math.max(windowSize, start + windowSize - 1))
    const numbers = []
    for (let i = Math.max(1, start); i <= end; i += 1) numbers.push(i)
    return numbers
  }, [currentPage, totalPages])

  const showingFrom =
    filteredPrograms.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const showingTo = Math.min(currentPage * PAGE_SIZE, filteredPrograms.length)

  const hasActiveSearch = Boolean(String(searchQuery || "").trim())
  const hasDoctorFilter = doctorFilter !== "all"
  const hasActiveFilters = hasActiveSearch || hasDoctorFilter || filter !== "all"
  const doctorFilterLabel =
    doctorOptions.find((doctor) => doctor.value === doctorFilter)?.label ||
    "All doctors"

  const selectDoctor = (value) => {
    setDoctorFilter(value)
    setDoctorMenuOpen(false)
    setPage(1)
  }

  const counts = useMemo(
    () => ({
      "in-progress": programs.filter((program) =>
        matchesFilter(program, "in-progress"),
      ).length,
      "to-start": programs.filter((program) => program.status === "to-start")
        .length,
      completed: programs.filter((program) => program.status === "completed")
        .length,
    }),
    [programs],
  )

  return (
    <>
      <PageHeading
        title="Care programs"
        description="View every treatment journey assigned to you and continue where you left off."
      />
      <div className="care-overview">
        {FILTERS.map(([status, label]) => (
          <button
            key={status}
            className={filter === status ? "is-active" : ""}
            onClick={() => setFilter(status)}
            type="button"
          >
            <span className={`care-overview__icon care-overview__icon--${status}`}>
              {status === "completed" ? (
                <Check size={18} />
              ) : status === "to-start" ? (
                <CalendarDays size={18} />
              ) : (
                <Activity size={18} />
              )}
            </span>
            <span>
              <strong>{counts[status] || 0}</strong>
              <small>{label}</small>
            </span>
            <ChevronRight size={17} />
          </button>
        ))}
      </div>
      <div className="care-program-search">
        <label className="care-program-search__field">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            value={searchQuery}
            placeholder="Search care procedures by name, doctor, or type..."
            aria-label="Search care procedures"
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </label>
        <div className="care-program-doctor-filter" ref={doctorMenuRef}>
          <button
            type="button"
            className={`care-program-doctor-filter__trigger${
              doctorMenuOpen ? " is-open" : ""
            }${hasDoctorFilter ? " is-filtered" : ""}`}
            aria-label="Filter care procedures by doctor"
            aria-haspopup="listbox"
            aria-expanded={doctorMenuOpen}
            aria-controls={doctorMenuId}
            onClick={() => setDoctorMenuOpen((open) => !open)}
          >
            <Stethoscope size={16} aria-hidden="true" />
            <span>{doctorFilterLabel}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          {doctorMenuOpen ? (
            <ul
              id={doctorMenuId}
              className="care-program-doctor-filter__menu"
              role="listbox"
              aria-label="Doctors"
            >
              <li>
                <button
                  type="button"
                  role="option"
                  aria-selected={doctorFilter === "all"}
                  className={`care-program-doctor-filter__option${
                    doctorFilter === "all" ? " is-active" : ""
                  }`}
                  onClick={() => selectDoctor("all")}
                >
                  <span>All doctors</span>
                  {doctorFilter === "all" ? <Check size={14} aria-hidden="true" /> : null}
                </button>
              </li>
              {doctorOptions.map((doctor) => {
                const isActive = doctorFilter === doctor.value
                return (
                  <li key={doctor.value}>
                    <button
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`care-program-doctor-filter__option${
                        isActive ? " is-active" : ""
                      }`}
                      onClick={() => selectDoctor(doctor.value)}
                    >
                      <span>{doctor.label}</span>
                      {isActive ? <Check size={14} aria-hidden="true" /> : null}
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : null}
        </div>
      </div>
      <div className="care-program-toolbar">
        <div className="tabs" role="tablist" aria-label="Filter care procedures">
          {[
            ["all", "All programs"],
            ...FILTERS,
          ].map(([value, label]) => (
            <button
              role="tab"
              aria-selected={filter === value}
              className={filter === value ? "is-active" : ""}
              key={value}
              type="button"
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <span>
          {filteredPrograms.length}{" "}
          {filteredPrograms.length === 1 ? "program" : "programs"}
        </span>
      </div>

      {(isLoadingPatients || isLoading) && (
        <Loader label="Loading care procedures…" />
      )}
      {error && !isLoading && !isLoadingPatients && (
        <section className="surface empty-prompt care-program-empty-state care-program-empty-state--error">
          <span>
            <HeartHandshake size={22} />
          </span>
          <div>
            <h3>Couldn’t load care procedures</h3>
            <p>{error}</p>
          </div>
        </section>
      )}
      {!isLoading &&
        !isLoadingPatients &&
        !error &&
        !patient?.id && (
          <section className="surface empty-prompt care-program-empty-state">
            <span>
              <HeartHandshake size={22} />
            </span>
            <div>
              <h3>Select a patient profile</h3>
              <p>
                Open Profile to complete your care profile, then return here to
                view assigned programs.
              </p>
            </div>
          </section>
        )}
      {!isLoading &&
        !isLoadingPatients &&
        !error &&
        patient?.id &&
        filteredPrograms.length === 0 && (
          <section className="surface empty-prompt care-program-empty-state">
            <span>
              <HeartHandshake size={22} />
            </span>
            <div>
              {hasActiveFilters || filteredByStatus.length > 0 ? (
                <>
                  <h3>No matching care procedures</h3>
                  <p>
                    No programs match
                    {hasActiveSearch
                      ? ` “${searchQuery.trim()}”`
                      : hasDoctorFilter
                        ? " the selected doctor"
                        : " this filter"}
                    . Try a different search, doctor, or status.
                  </p>
                </>
              ) : (
                <>
                  <h3>No care procedures yet</h3>
                  <p>
                    {patient.name} doesn’t have any care procedures yet. When your
                    care team assigns one, it will show up here.
                  </p>
                </>
              )}
            </div>
          </section>
        )}

      <div className="care-program-grid">
        {visiblePrograms.map((program) => {
          const status = careStatus[program.status] || careStatus["to-start"]
          return (
            <Link
              to={`/care/${program.id}`}
              className={`care-program-card care-program-card--${program.status === "paused" ? "in-progress" : program.status}`}
              key={program.id}
            >
              <div className="care-program-card__top">
                <span className="care-program-card__symbol">
                  <HeartHandshake size={22} />
                </span>
                <Status tone={status.tone}>{status.label}</Status>
                <ChevronRight size={19} />
              </div>
              <span className="eyebrow-label">{program.category}</span>
              <h2>{program.title}</h2>
              <p>{program.description}</p>
              <div className="care-program-card__meta">
                <span>
                  <CalendarDays size={15} />
                  {program.dates}
                </span>
                <span>
                  <Stethoscope size={15} />
                  {program.doctor}
                </span>
              </div>
              <div className="care-program-card__progress">
                <span>
                  <strong>{program.progress}%</strong>
                  <small>
                    {program.status === "to-start"
                      ? "Not started"
                      : program.totalSteps
                        ? `${program.completedSteps || 0} of ${program.totalSteps} steps`
                        : "Plan pending"}
                  </small>
                </span>
                <div className="progress-track">
                  <span style={{ width: `${program.progress}%` }} />
                </div>
              </div>
              <footer>
                <span>{program.nextStep}</span>
                <strong>
                  View plan <ArrowRight size={15} />
                </strong>
              </footer>
            </Link>
          )
        })}
      </div>

      {!isLoading &&
        !isLoadingPatients &&
        !error &&
        filteredPrograms.length > 0 && (
          <div className="care-program-pagination" aria-label="Care program pagination">
            <span>
              Showing {showingFrom}-{showingTo} of {filteredPrograms.length}{" "}
              {filteredPrograms.length === 1 ? "program" : "programs"}
            </span>
            <div className="care-program-pagination__controls">
              <button
                type="button"
                className="care-program-pagination__btn"
                disabled={currentPage <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
                aria-label="Previous page"
              >
                <ChevronLeft size={16} aria-hidden="true" />
                Prev
              </button>
              {pageNumbers.map((number) => (
                <button
                  key={number}
                  type="button"
                  className={`care-program-pagination__btn${
                    number === currentPage ? " is-active" : ""
                  }`}
                  onClick={() => setPage(number)}
                  aria-current={number === currentPage ? "page" : undefined}
                  aria-label={`Page ${number}`}
                >
                  {number}
                </button>
              ))}
              <button
                type="button"
                className="care-program-pagination__btn"
                disabled={currentPage >= totalPages}
                onClick={() =>
                  setPage((current) => Math.min(totalPages, current + 1))
                }
                aria-label="Next page"
              >
                Next
                <ChevronRight size={16} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
    </>
  )
}
