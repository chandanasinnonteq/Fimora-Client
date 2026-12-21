import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import {
  Activity,
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Heart,
  Hospital,
  Moon,
  RotateCcw,
  Search,
  Sparkles,
  Stethoscope,
} from "lucide-react"
import {
  getClientHealthFeeds,
  mapFeedToArticle,
} from "../../services/healthFeedService"
import { FilterSelect } from "../ui/FilterSelect"
import { PageHeading } from "../ui/PageHeading"

const PAGE_SIZE = 6

const SORT_OPTIONS = [
  { value: "latest", label: "Latest feeds" },
  { value: "oldest", label: "Oldest first" },
  { value: "title-asc", label: "Title: A to Z" },
]

const DISPLAY_OPTIONS = [
  { value: "all", label: "All formats" },
  { value: "featured", label: "Featured" },
  { value: "standard", label: "Standard" },
  { value: "small", label: "Quick reads" },
]

const DEFAULT_FILTERS = {
  sort: "latest",
  doctor: "all",
  category: "all",
  displayType: "all",
}

const CARD_ICON_MAP = {
  BookOpen,
  Heart,
  Activity,
  Moon,
  Hospital,
  Stethoscope,
  ClipboardList,
  Sparkles,
}

const CardIcon = ({ name, size = 28 }) => {
  const Icon = CARD_ICON_MAP[name] || BookOpen
  return <Icon size={size} />
}

const byNewest = (a, b) => {
  const aTime = Date.parse(a.createdAt || "") || 0
  const bTime = Date.parse(b.createdAt || "") || 0
  if (bTime !== aTime) return bTime - aTime
  return String(a.title || "").localeCompare(String(b.title || ""))
}

const byOldest = (a, b) => -byNewest(a, b)

const byTitle = (a, b) =>
  String(a.title || "").localeCompare(String(b.title || ""), undefined, {
    sensitivity: "base",
  })

const doctorKey = (article) =>
  String(article?.author || article?.designation || "")
    .trim()
    .toLowerCase()

/** Skip junk / role / single-letter author labels in the Doctor filter. */
const isMeaningfulDoctorLabel = (label = "") => {
  const name = String(label || "").trim()
  if (name.length < 3) return false
  if (
    /^(provider|superadmin|service_provider_user|service_provider_admin|doctor|nurse|patient|client|admin|fimora care team|care team)$/i.test(
      name,
    )
  ) {
    return false
  }
  // Reject pure initials or 1–2 character noise like "a", "b", "d"
  if (/^[a-z0-9]{1,2}$/i.test(name)) return false
  return true
}

const matchesFeedSearch = (article, query) => {
  const needle = String(query || "").trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    article.title,
    article.summary,
    article.category,
    article.author,
    article.designation,
    article.reviewedBy,
    article.lead,
    article.body,
    article.id,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
  return haystack.includes(needle)
}

const sortArticles = (list, sort) => {
  const next = [...list]
  if (sort === "oldest") next.sort(byOldest)
  else if (sort === "title-asc") next.sort(byTitle)
  else next.sort(byNewest)
  return next
}

const titleCaseLabel = (value = "") => {
  const raw = String(value || "").trim()
  if (!raw) return ""
  return raw
    .split(/[\s/_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(" ")
}

const FeaturedCard = ({ article }) => (
  <Link
    className="feature-article"
    to={`/feed/${article.id}`}
    aria-label={`Open ${article.title}`}
  >
    {article.image ? (
      <img src={article.image} alt="" />
    ) : (
      <div className="feature-article__placeholder" aria-hidden="true">
        <CardIcon name={article.cardIcon} size={48} />
      </div>
    )}
    <div>
      <span className="eyebrow-label">{article.category}</span>
      <h2>{article.title}</h2>
      {article.summary ? <p>{article.summary}</p> : null}
      <div className="feature-article__meta">
        <small>
          {article.author ? `${article.author} · ${article.readTime}` : article.readTime}
        </small>
        <ArrowRight size={16} aria-hidden="true" />
      </div>
    </div>
  </Link>
)

const SMALL_BANNER_TONES = [
  { color: "#0f766e", background: "#e7f3ee" },
  { color: "#735a88", background: "#f0e9f5" },
  { color: "#397f9d", background: "#e9f3f6" },
  { color: "#99663b", background: "#f8eee4" },
]

const SmallBannerCard = ({ article, index }) => {
  const tone = SMALL_BANNER_TONES[index % SMALL_BANNER_TONES.length]
  return (
    <Link
      className="surface article-card article-card--banner"
      to={`/feed/${article.id}`}
      aria-label={`Open ${article.title}`}
    >
      <span
        className={`article-card__art art-${index % 4}`}
        style={{
          background: article.cardBackgroundColor || tone.background,
          color: tone.color,
        }}
      >
        <CardIcon name={article.cardIcon || "BookOpen"} size={28} />
      </span>
      <div>
        <span className="eyebrow-label article-card__category">
          {article.category}
        </span>
        <h3>{article.title}</h3>
        {article.summary ? <p>{article.summary}</p> : null}
        <span>
          {article.readTime} <ArrowRight size={14} />
        </span>
      </div>
    </Link>
  )
}

export function Feed() {
  const [articles, setArticles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [searchQuery, setSearchQuery] = useState("")
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [page, setPage] = useState(1)

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError("")
      try {
        const response = await getClientHealthFeeds()
        const rows = Array.isArray(response?.data) ? response.data : []
        if (cancelled) return
        const mapped = rows
          .map(mapFeedToArticle)
          .filter((item) => item.id)
          .sort(byNewest)
        setArticles(mapped)
        setPage(1)
      } catch (err) {
        if (cancelled) return
        setError(err.message || "Could not load health feeds")
        setArticles([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [])

  const doctorOptions = useMemo(() => {
    const doctors = [
      ...new Map(
        articles
          .map((article) => {
            const label = String(article.author || article.designation || "").trim()
            if (!isMeaningfulDoctorLabel(label)) return null
            return [doctorKey(article), titleCaseLabel(label)]
          })
          .filter(Boolean),
      ).entries(),
    ]
      .map(([value, label]) => ({ value, label }))
      .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: "base" }))
    return [{ value: "all", label: "All doctors" }, ...doctors]
  }, [articles])

  const categoryOptions = useMemo(() => {
    const categories = [
      ...new Set(
        articles
          .map((article) => String(article.category || "").trim())
          .filter((category) => category.length >= 3),
      ),
    ].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
    return [
      { value: "all", label: "All topics" },
      ...categories.map((category) => ({
        value: category,
        label: titleCaseLabel(category),
      })),
    ]
  }, [articles])

  useEffect(() => {
    if (
      filters.doctor !== "all" &&
      !doctorOptions.some((option) => option.value === filters.doctor)
    ) {
      setFilters((current) => ({ ...current, doctor: "all" }))
    }
  }, [doctorOptions, filters.doctor])

  useEffect(() => {
    if (
      filters.category !== "all" &&
      !categoryOptions.some((option) => option.value === filters.category)
    ) {
      setFilters((current) => ({ ...current, category: "all" }))
    }
  }, [categoryOptions, filters.category])

  const filteredArticles = useMemo(() => {
    const filtered = articles.filter((article) => {
      if (!matchesFeedSearch(article, searchQuery)) return false
      if (filters.doctor !== "all" && doctorKey(article) !== filters.doctor) return false
      if (
        filters.category !== "all" &&
        String(article.category || "").trim() !== filters.category
      ) {
        return false
      }
      if (
        filters.displayType !== "all" &&
        String(article.displayType || "small") !== filters.displayType
      ) {
        return false
      }
      return true
    })
    return sortArticles(filtered, filters.sort)
  }, [articles, searchQuery, filters])

  const hasActiveSearch = Boolean(String(searchQuery || "").trim())
  const hasActiveFilters =
    hasActiveSearch ||
    filters.sort !== DEFAULT_FILTERS.sort ||
    filters.doctor !== DEFAULT_FILTERS.doctor ||
    filters.category !== DEFAULT_FILTERS.category ||
    filters.displayType !== DEFAULT_FILTERS.displayType

  const totalPages = Math.max(1, Math.ceil(filteredArticles.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  useEffect(() => {
    setPage(1)
  }, [searchQuery, filters])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const pageArticles = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredArticles.slice(start, start + PAGE_SIZE)
  }, [filteredArticles, currentPage])

  const pageNumbers = useMemo(() => {
    const windowSize = Math.min(5, totalPages)
    const start = Math.max(1, Math.min(currentPage - 2, totalPages - windowSize + 1))
    return Array.from({ length: windowSize }, (_, index) => start + index)
  }, [currentPage, totalPages])

  const showingFrom =
    filteredArticles.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const showingTo = Math.min(currentPage * PAGE_SIZE, filteredArticles.length)

  const featured = pageArticles[0] || null
  const rest = pageArticles.slice(1)

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  function clearFilters() {
    setSearchQuery("")
    setFilters(DEFAULT_FILTERS)
    setPage(1)
  }

  return (
    <>
      <PageHeading
        title="Health feed"
        description="Personalized guidance, stories, and updates from your care network."
      />

      {!loading ? (
        <>
          <div className="feed-search">
            <label className="feed-search__field">
              <Search size={18} aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                placeholder="Search health feeds by title, topic, or author..."
                aria-label="Search health feeds"
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </label>
            {hasActiveFilters ? (
              <button
                type="button"
                className="feed-search__clear"
                onClick={clearFilters}
              >
                <RotateCcw size={15} aria-hidden="true" />
                Clear filters
              </button>
            ) : null}
          </div>

          <div className="feed-filters" aria-label="Health feed filters">
            <FilterSelect
              id="feed-sort"
              label="Sort"
              value={filters.sort}
              options={SORT_OPTIONS}
              searchable={false}
              onChange={(value) => updateFilter("sort", value)}
            />
            {doctorOptions.length > 1 ? (
              <FilterSelect
                id="feed-doctor"
                label="Doctor"
                value={filters.doctor}
                options={doctorOptions}
                searchPlaceholder="Search doctors…"
                onChange={(value) => updateFilter("doctor", value)}
              />
            ) : null}
            {categoryOptions.length > 1 ? (
              <FilterSelect
                id="feed-category"
                label="Topic"
                value={filters.category}
                options={categoryOptions}
                searchPlaceholder="Search topics…"
                onChange={(value) => updateFilter("category", value)}
              />
            ) : null}
            <FilterSelect
              id="feed-display"
              label="Format"
              value={filters.displayType}
              options={DISPLAY_OPTIONS}
              searchable={false}
              onChange={(value) => updateFilter("displayType", value)}
            />
          </div>
        </>
      ) : null}

      {loading ? (
        <p className="surface" style={{ padding: 16 }}>
          Loading health feed…
        </p>
      ) : null}
      {error ? (
        <p className="surface" style={{ padding: 16 }}>
          {error}
        </p>
      ) : null}

      {!loading && featured ? (
        <>
          <div className="feed-grid">
            <FeaturedCard article={featured} />
            {rest.map((article, index) => (
              <SmallBannerCard
                key={article.id}
                article={article}
                index={index}
              />
            ))}
          </div>
          <div className="feed-pagination" aria-label="Health feed pagination">
            <span>
              Showing {showingFrom}-{showingTo} of {filteredArticles.length}{" "}
              {filteredArticles.length === 1 ? "article" : "articles"}
            </span>
            <div className="feed-pagination__controls">
              <button
                type="button"
                className="feed-pagination__btn"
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
                  className={`feed-pagination__btn${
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
                className="feed-pagination__btn"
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
        </>
      ) : null}

      {!loading && !articles.length ? (
        <p className="surface" style={{ padding: 16 }}>
          No health articles yet. Check back soon for updates from your care
          network.
        </p>
      ) : null}

      {!loading && articles.length > 0 && !filteredArticles.length ? (
        <p className="surface" style={{ padding: 16 }}>
          {hasActiveFilters
            ? "No health feeds match your filters. Try adjusting doctor, topic, or search."
            : "No health articles yet. Check back soon for updates from your care network."}
        </p>
      ) : null}
    </>
  )
}
