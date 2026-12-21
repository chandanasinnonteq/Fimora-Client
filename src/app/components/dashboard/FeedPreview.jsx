import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { BookOpen } from "lucide-react"
import {
  getClientHealthFeeds,
  mapFeedToArticle,
} from "../../services/healthFeedService"

const newestFirst = (a, b) =>
  (Date.parse(b.createdAt || "") || 0) - (Date.parse(a.createdAt || "") || 0)

export function FeedPreview() {
  const [article, setArticle] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      try {
        const response = await getClientHealthFeeds()
        const rows = Array.isArray(response?.data) ? response.data : []
        if (cancelled) return
        const latest = rows
          .map(mapFeedToArticle)
          .filter((item) => item.id)
          .sort(newestFirst)[0]
        setArticle(latest || null)
      } catch {
        if (!cancelled) setArticle(null)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [])

  // Nothing to recommend yet — don't show placeholder content.
  if (loading || !article) return null

  const byline = [article.author, article.readTime].filter(Boolean).join(" · ")

  return (
    <Link
      to={`/feed/${article.id}`}
      className="surface feed-preview"
      aria-label={`Open ${article.title}`}
    >
      {article.image ? (
        <img src={article.image} alt="" />
      ) : (
        <span
          className="feed-preview__art"
          style={{ background: article.cardBackgroundColor }}
          aria-hidden="true"
        >
          <BookOpen size={40} />
        </span>
      )}
      <div>
        <span className="eyebrow-label">
          {article.category || "Recommended for you"}
        </span>
        <h2>{article.title}</h2>
        {article.summary ? <p>{article.summary}</p> : null}
        {byline ? <small>{byline}</small> : null}
      </div>
    </Link>
  )
}
