import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useSearchParams } from "react-router-dom"
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Download,
  FileHeart,
  FileText,
  FolderOpen,
  LockKeyhole,
  Search,
  Shield,
  UserRound,
  X,
} from "lucide-react"
import { usePatient } from "../../context/PatientContext"
import {
  downloadPatientDocument,
  getPatientDocuments,
  viewPatientDocument,
} from "../../services/documentService"
import { PatientSelector } from "../shared/PatientSelector"
import { Button } from "../ui/Button"
import { FilterSelect } from "../ui/FilterSelect"
import { Loader } from "../ui/Loader"
import { PageHeading } from "../ui/PageHeading"
import { Status } from "../ui/Status"
import { Tabs } from "../ui/Tabs"
import { Toast } from "../ui/Toast"

const TAB_LABELS = [
  "All",
  "Medical Record",
  "Consent Form",
  "ID Proof",
  "Insurance",
  "Discharge Summary",
  "Other",
]

const PAGE_SIZE = 8

const parsePageParam = (raw) => {
  const value = Number.parseInt(String(raw || ""), 10)
  return Number.isFinite(value) && value > 0 ? value : 1
}

/** Local calendar YYYY-MM-DD (upload dates cannot be in the future). */
const localDateValue = (date = new Date()) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

const isFutureDate = (value, today = localDateValue()) => {
  const next = String(value || "").trim()
  return Boolean(next) && next > today
}

const formatDocumentDate = (value) => {
  if (!value) return "—"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return "—"
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  })
}

const formatFileMeta = (doc) => {
  const type = String(doc.file_type || "")
    .trim()
    .toUpperCase()
  return type || "File"
}

const matchesTab = (doc, tabLabel) => {
  if (tabLabel === "All") return true
  const type = String(doc.document_type || "").trim()
  if (tabLabel === "Other") {
    return !type || !TAB_LABELS.slice(1, -1).includes(type)
  }
  return type === tabLabel
}

const matchesSearch = (doc, query) => {
  const needle = String(query || "").trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    doc.document_name,
    doc.document_type,
    doc.file_type,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
  return haystack.includes(needle)
}

const parseDayBound = (isoDate, endOfDay = false) => {
  const value = String(isoDate || "").trim()
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return null
  return endOfDay
    ? new Date(year, month - 1, day, 23, 59, 59, 999)
    : new Date(year, month - 1, day, 0, 0, 0, 0)
}

const matchesDateRange = (doc, fromDate, toDate) => {
  let from = String(fromDate || "").trim()
  let to = String(toDate || "").trim()
  if (!from && !to) return true

  if (from && to && from > to) {
    const swap = from
    from = to
    to = swap
  }

  const uploaded = new Date(doc.created_at)
  if (Number.isNaN(uploaded.getTime())) return false

  const start = parseDayBound(from, false)
  const end = parseDayBound(to, true)
  if (start && uploaded < start) return false
  if (end && uploaded > end) return false
  return true
}

/** Authenticated uploader only — never the patient account owner. */
const uploaderId = (doc) => String(doc?.uploaded_by_user_id || "").trim()

const uploaderLabel = (doc) => {
  const name = String(doc?.uploaded_by || "").trim()
  if (name) return name
  const id = uploaderId(doc)
  return id ? `User ${id}` : "Unknown user"
}

const matchesUploader = (doc, selectedUserId) => {
  const selected = String(selectedUserId || "").trim()
  if (!selected) return true
  return uploaderId(doc) === selected
}

export function Documents() {
  const { patient, isLoadingPatients } = usePatient()
  const [searchParams, setSearchParams] = useSearchParams()
  const page = parsePageParam(searchParams.get("page"))
  const [documents, setDocuments] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [dateFrom, setDateFrom] = useState("")
  const [dateTo, setDateTo] = useState("")
  const [uploadedByUserId, setUploadedByUserId] = useState("")
  const [activeTab, setActiveTab] = useState(0)
  const [viewingId, setViewingId] = useState("")
  const [downloadingId, setDownloadingId] = useState("")
  const [toast, setToast] = useState(null)
  const previousPatientIdRef = useRef(patient?.id)
  // RR7 recreates setSearchParams when the query string changes — keep a ref
  // so setPage stays stable and effects do not treat URL updates as filter resets.
  const setSearchParamsRef = useRef(setSearchParams)
  setSearchParamsRef.current = setSearchParams

  const dismissToast = useCallback(() => setToast(null), [])
  const todayIso = localDateValue()
  const dateFromMax =
    dateTo && dateTo < todayIso ? dateTo : todayIso
  const hasDateFilter = Boolean(dateFrom || dateTo)
  const hasUploaderFilter = Boolean(uploadedByUserId)

  const writePageParam = (params, nextPage) => {
    const normalized = Math.max(1, Number(nextPage) || 1)
    if (normalized <= 1) params.delete("page")
    else params.set("page", String(normalized))
    return params
  }

  const setPage = useCallback((nextPageOrUpdater) => {
    setSearchParamsRef.current(
      (prev) => {
        const currentPage = parsePageParam(prev.get("page"))
        const nextValue =
          typeof nextPageOrUpdater === "function"
            ? nextPageOrUpdater(currentPage)
            : nextPageOrUpdater
        return writePageParam(new URLSearchParams(prev), nextValue)
      },
      { replace: true },
    )
  }, [])

  const resetToFirstPage = useCallback(() => {
    if (page <= 1) return
    setPage(1)
  }, [page, setPage])

  const clearDateFilter = () => {
    setDateFrom("")
    setDateTo("")
    resetToFirstPage()
  }

  const clearUploaderFilter = () => {
    setUploadedByUserId("")
    resetToFirstPage()
  }

  useEffect(() => {
    const previousId = previousPatientIdRef.current
    previousPatientIdRef.current = patient?.id
    if (previousId === patient?.id) return
    // First patient resolution after load — keep URL page on refresh.
    if (previousId == null && patient?.id) return

    setSearchQuery("")
    setDateFrom("")
    setDateTo("")
    setUploadedByUserId("")
    setActiveTab(0)
    setPage(1)
  }, [patient?.id, setPage])

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (isLoadingPatients) return

      if (!patient?.id) {
        setDocuments([])
        setError("")
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setError("")
      try {
        const rows = await getPatientDocuments(patient.id)
        if (!cancelled) setDocuments(rows)
      } catch (err) {
        if (!cancelled) {
          setDocuments([])
          setError(err.message || "Failed to load documents")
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

  const tabCounts = useMemo(
    () =>
      TAB_LABELS.map((label) =>
        documents.filter((doc) => matchesTab(doc, label)).length,
      ),
    [documents],
  )

  const medicalCount = useMemo(
    () =>
      documents.filter(
        (doc) => String(doc.document_type || "").trim() === "Medical Record",
      ).length,
    [documents],
  )

  const formsCount = useMemo(
    () =>
      documents.filter((doc) =>
        ["Consent Form", "ID Proof", "Insurance", "Discharge Summary"].includes(
          String(doc.document_type || "").trim(),
        ),
      ).length,
    [documents],
  )

  const uploaderOptions = useMemo(() => {
    const byId = new Map()
    documents.forEach((doc) => {
      const id = uploaderId(doc)
      if (!id || byId.has(id)) return
      byId.set(id, uploaderLabel(doc))
    })
    return [...byId.entries()]
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }))
  }, [documents])

  const uploaderFilterOptions = useMemo(() => {
    const people = uploaderOptions.map((option) => ({
      value: option.id,
      label: option.name,
    }))
    return [{ value: "", label: "All uploaders" }, ...people]
  }, [uploaderOptions])

  const filteredDocuments = useMemo(() => {
    const tabLabel = TAB_LABELS[activeTab] || "All"
    return documents.filter(
      (doc) =>
        matchesTab(doc, tabLabel) &&
        matchesSearch(doc, searchQuery) &&
        matchesDateRange(doc, dateFrom, dateTo) &&
        matchesUploader(doc, uploadedByUserId),
    )
  }, [documents, activeTab, searchQuery, dateFrom, dateTo, uploadedByUserId])

  const totalPages = Math.max(1, Math.ceil(filteredDocuments.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  useEffect(() => {
    // Wait until documents are loaded — empty list would otherwise clamp ?page=2 → 1.
    if (isLoading || isLoadingPatients) return
    if (page > totalPages) setPage(totalPages)
  }, [isLoading, isLoadingPatients, page, totalPages, setPage])

  const pagedDocuments = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredDocuments.slice(start, start + PAGE_SIZE)
  }, [filteredDocuments, currentPage])

  const pageNumbers = useMemo(() => {
    const windowSize = Math.min(5, totalPages)
    const start = Math.max(
      1,
      Math.min(currentPage - 2, totalPages - windowSize + 1),
    )
    return Array.from({ length: windowSize }, (_, index) => start + index)
  }, [currentPage, totalPages])

  const showingFrom =
    filteredDocuments.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const showingTo = Math.min(
    currentPage * PAGE_SIZE,
    filteredDocuments.length,
  )

  const handleView = async (doc) => {
    if (!doc?.document_id || viewingId) return
    const tab = window.open("about:blank", "_blank")
    try {
      setViewingId(doc.document_id)
      const blob = await viewPatientDocument(doc.document_id)
      if (!blob || String(blob.type || "").includes("application/json")) {
        tab?.close()
        setToast({
          tone: "error",
          message: "This document has no file to view.",
        })
        return
      }
      const url = window.URL.createObjectURL(blob)
      if (tab) tab.location.href = url
      else window.open(url, "_blank", "noopener,noreferrer")
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60000)
    } catch (err) {
      tab?.close()
      setToast({
        tone: "error",
        message: err.message || "Failed to view document.",
      })
    } finally {
      setViewingId("")
    }
  }

  const handleDownload = async (doc) => {
    if (!doc?.document_id || downloadingId) return
    try {
      setDownloadingId(doc.document_id)
      const blob = await downloadPatientDocument(doc.document_id)
      if (!blob || String(blob.type || "").includes("application/json")) {
        setToast({
          tone: "error",
          message: "This document has no file to download.",
        })
        return
      }
      const ext = String(doc.file_type || "pdf").toLowerCase()
      const baseName = doc.document_name || "document"
      const filename = baseName.toLowerCase().endsWith(`.${ext}`)
        ? baseName
        : `${baseName}.${ext}`
      const url = window.URL.createObjectURL(blob)
      const link = window.document.createElement("a")
      link.href = url
      link.download = filename
      window.document.body.appendChild(link)
      link.click()
      link.remove()
      window.URL.revokeObjectURL(url)
    } catch (err) {
      setToast({
        tone: "error",
        message: err.message || "Failed to download document.",
      })
    } finally {
      setDownloadingId("")
    }
  }

  const showLoader = isLoadingPatients || isLoading

  return (
    <>
      <PageHeading
        title="Documents & Records"
        description="Your secure healthcare documents, organized in one place."
        action={<PatientSelector compact />}
      />

      <div className="document-stats">
        <div>
          <span>
            <FileHeart size={20} />
          </span>
          <p>
            <strong>{documents.length}</strong>
            <small>All documents</small>
          </p>
        </div>
        <div>
          <span>
            <FolderOpen size={20} />
          </span>
          <p>
            <strong>{medicalCount}</strong>
            <small>Medical records</small>
          </p>
        </div>
        <div>
          <span>
            <Shield size={20} />
          </span>
          <p>
            <strong>{formsCount}</strong>
            <small>Forms & IDs</small>
          </p>
        </div>
      </div>

      <div className="document-list">
        <div className="document-list__head">
          <Tabs
            labels={TAB_LABELS}
            activeIndex={activeTab}
            onChange={(index) => {
              setActiveTab(index)
              resetToFirstPage()
            }}
            counts={tabCounts}
          />
          <div className="mini-search">
            <Search size={16} />
            <input
              type="search"
              value={searchQuery}
              placeholder="Search records"
              aria-label="Search documents"
              onChange={(event) => {
                setSearchQuery(event.target.value)
                resetToFirstPage()
              }}
            />
          </div>
        </div>

        <div className="document-date-filter" aria-label="Document filters">
          <span className="document-date-filter__label">
            <CalendarDays size={16} aria-hidden="true" />
            Upload date
          </span>
          <label className="document-date-filter__field">
            <span>From</span>
            <input
              type="date"
              value={dateFrom}
              max={dateFromMax}
              aria-label="Uploaded from date"
              onChange={(event) => {
                const next = event.target.value
                if (isFutureDate(next, todayIso)) return
                if (next && dateTo && next > dateTo) return
                setDateFrom(next)
                resetToFirstPage()
              }}
            />
          </label>
          <label className="document-date-filter__field">
            <span>To</span>
            <input
              type="date"
              value={dateTo}
              min={dateFrom || undefined}
              max={todayIso}
              aria-label="Uploaded to date"
              onChange={(event) => {
                const next = event.target.value
                if (isFutureDate(next, todayIso)) return
                if (next && dateFrom && next < dateFrom) return
                setDateTo(next)
                resetToFirstPage()
              }}
            />
          </label>
          {hasDateFilter ? (
            <button
              type="button"
              className="document-date-filter__clear"
              onClick={clearDateFilter}
            >
              <X size={14} aria-hidden="true" />
              Clear dates
            </button>
          ) : null}

          <span className="document-date-filter__label">
            <UserRound size={16} aria-hidden="true" />
            Uploaded by
          </span>
          <FilterSelect
            id="document-uploader"
            className="document-filter"
            label="Uploaded by"
            value={uploadedByUserId}
            options={uploaderFilterOptions}
            searchable={uploaderFilterOptions.length > 8}
            searchPlaceholder="Search uploaders…"
            onChange={(value) => {
              setUploadedByUserId(value)
              resetToFirstPage()
            }}
          />
          {hasUploaderFilter ? (
            <button
              type="button"
              className="document-date-filter__clear"
              onClick={clearUploaderFilter}
            >
              <X size={14} aria-hidden="true" />
              Clear uploader
            </button>
          ) : null}
        </div>

        {showLoader ? (
          <Loader label="Loading documents…" compact />
        ) : !patient?.id ? (
          <div className="document-list__empty">
            <p>Select a patient to view their documents.</p>
          </div>
        ) : error ? (
          <div className="document-list__empty document-list__empty--error">
            <p>{error}</p>
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="document-list__empty">
            <p>
              {documents.length === 0
                ? "No documents uploaded for this patient yet."
                : "No documents match your filters."}
            </p>
          </div>
        ) : (
          pagedDocuments.map((doc) => {
            const isViewing = viewingId === doc.document_id
            const isDownloading = downloadingId === doc.document_id
            return (
              <article key={doc.document_id}>
                <span>
                  <FileText size={21} />
                </span>
                <div>
                  <small>{doc.document_type || "Document"}</small>
                  <h3>{doc.document_name || "Untitled document"}</h3>
                  <p>
                    {formatDocumentDate(doc.created_at)} · {formatFileMeta(doc)}
                    {" · "}
                    Uploaded by {uploaderLabel(doc)}
                  </p>
                </div>
                <Status tone="success">
                  <LockKeyhole size={11} /> Secure
                </Status>
                <Button
                  variant="secondary"
                  disabled={isViewing || isDownloading}
                  onClick={() => handleView(doc)}
                >
                  {isViewing ? "Opening…" : "View"}
                </Button>
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Download ${doc.document_name || "document"}`}
                  disabled={isViewing || isDownloading}
                  onClick={() => handleDownload(doc)}
                >
                  <Download size={18} />
                </button>
              </article>
            )
          })
        )}
      </div>

      {!showLoader &&
      patient?.id &&
      !error &&
      filteredDocuments.length > PAGE_SIZE ? (
        <div className="document-pagination" aria-label="Document pagination">
          <span>
            Showing {showingFrom}-{showingTo} of {filteredDocuments.length}{" "}
            {filteredDocuments.length === 1 ? "document" : "documents"}
          </span>
          <div className="document-pagination__controls">
            <button
              type="button"
              className="document-pagination__btn"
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
                className={`document-pagination__btn${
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
              className="document-pagination__btn"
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
      ) : null}

      <Toast toast={toast} onClose={dismissToast} />
    </>
  )
}
