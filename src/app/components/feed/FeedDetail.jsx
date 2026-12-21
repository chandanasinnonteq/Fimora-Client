import { useEffect, useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { ArrowLeft, ArrowRight, BookOpen, ShieldCheck, Sparkles } from "lucide-react"
import {
  getClientHealthFeedById,
  getClientHealthFeeds,
  isRichHtml,
  mapFeedToArticle,
  pickRelatedArticles,
  sanitizeClientHtml,
} from "../../services/healthFeedService"
import { Loader } from "../ui/Loader"

const ARTICLE_SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "guidance", label: "Guidance" },
  { id: "next-steps", label: "Next steps" },
]

const splitBody = (text = "") =>
  String(text || "")
    .split(/\n+/)
    .map((part) => part.trim())
    .filter(Boolean)

const splitHtmlBlocks = (html = "") => {
  if (typeof DOMParser === "undefined") {
    const parts = String(html || "")
      .split(/(?=<p\b|<h[1-6]\b|<ul\b|<ol\b|<blockquote\b)/i)
      .map((part) => part.trim())
      .filter(Boolean)
    return parts.length ? parts : [String(html || "").trim()].filter(Boolean)
  }
  const doc = new DOMParser().parseFromString(
    `<div id="feed-root">${html}</div>`,
    "text/html",
  )
  const root = doc.getElementById("feed-root")
  if (!root) return [String(html || "").trim()].filter(Boolean)
  const blocks = [...root.children]
    .map((node) => node.outerHTML?.trim())
    .filter(Boolean)
  if (blocks.length) return blocks
  const text = root.textContent?.trim()
  return text ? [`<p>${text}</p>`] : []
}

const partitionIntoThree = (items = []) => {
  const list = Array.isArray(items) ? items.filter(Boolean) : []
  if (!list.length) return [[], [], []]
  if (list.length === 1) return [list, [], []]
  if (list.length === 2) return [[list[0]], [list[1]], []]
  const size = Math.ceil(list.length / 3)
  return [list.slice(0, size), list.slice(size, size * 2), list.slice(size * 2)]
}

const scrollToSection = (event, sectionId) => {
  event.preventDefault()
  event.stopPropagation()
  const target = document.getElementById(sectionId)
  if (!target) return

  const topOffset = 104
  const top = target.getBoundingClientRect().top + window.scrollY - topOffset
  window.scrollTo({ top: Math.max(0, top), behavior: "smooth" })
  target.classList.remove("is-targeted")
  // Force reflow so the highlight can replay on repeated clicks.
  void target.offsetWidth
  target.classList.add("is-targeted")
  window.setTimeout(() => target.classList.remove("is-targeted"), 1600)

  if (typeof target.focus === "function") {
    try {
      target.focus({ preventScroll: true })
    } catch {
      target.focus()
    }
  }
  if (typeof window !== "undefined" && window.history?.replaceState) {
    window.history.replaceState(null, "", `#${sectionId}`)
  }
}

export function FeedDetail() {
  const { articleId } = useParams()
  const [article, setArticle] = useState(null)
  const [related, setRelated] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      setLoading(true)
      setError("")
      try {
        const [detailRes, listRes] = await Promise.all([
          getClientHealthFeedById(articleId),
          getClientHealthFeeds().catch(() => ({ data: [] })),
        ])
        if (cancelled) return

        const detail = Array.isArray(detailRes?.data) ? detailRes.data[0] : null
        const list = (Array.isArray(listRes?.data) ? listRes.data : [])
          .map(mapFeedToArticle)
          .filter((item) => item.id)

        if (!detail) {
          throw new Error("Health feed not found")
        }

        const mapped = mapFeedToArticle(detail)
        setArticle(mapped)
        setRelated(pickRelatedArticles(list, mapped, 3))
      } catch (err) {
        if (cancelled) return
        setError(err.message || "Could not load article")
        setArticle(null)
        setRelated([])
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => {
      cancelled = true
    }
  }, [articleId])

  const richBody = useMemo(() => {
    if (!article?.body || !isRichHtml(article.body)) return ""
    return sanitizeClientHtml(article.body)
  }, [article])

  const paragraphs = useMemo(
    () => (richBody ? [] : splitBody(article?.body || article?.summary || "")),
    [article, richBody],
  )

  // Show the short description once in the header — never again below the banner.
  const headerDescription = String(
    article?.summary || article?.lead || (!richBody && paragraphs[0]) || "",
  ).trim()

  const bodyParagraphs =
    headerDescription && paragraphs[0] === headerDescription
      ? paragraphs.slice(1)
      : paragraphs

  const contentSections = useMemo(() => {
    if (richBody) {
      const [overview, guidance, nextSteps] = partitionIntoThree(
        splitHtmlBlocks(richBody),
      )
      return {
        mode: "rich",
        overview,
        guidance,
        nextSteps,
      }
    }
    const [overview, guidance, nextSteps] = partitionIntoThree(bodyParagraphs)
    return {
      mode: "text",
      overview,
      guidance,
      nextSteps,
    }
  }, [richBody, bodyParagraphs])

  const formatAuthorName = (value = "") =>
    String(value || "")
      .trim()
      .replace(/\s+/g, " ")
      .replace(/\b(Dr|Mr|Mrs|Ms|Prof)\.?\s*/gi, (_, title) => `${title}. `)
      .replace(/\s+/g, " ")
      .trim()

  const authorName = formatAuthorName(article?.author || "Fimora Care Team")
  const authorInitials = authorName
    .replace(/\b(Dr|Mr|Mrs|Ms|Prof)\.?\s*/gi, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("")

  if (loading) {
    return (
      <article className="feed-detail">
        <Link className="feed-detail__back" to="/feed">
          <ArrowLeft size={16} /> Back to health feed
        </Link>
        <Loader label="Loading article…" />
      </article>
    )
  }

  if (!article) {
    return (
      <article className="feed-detail">
        <Link className="feed-detail__back" to="/feed">
          <ArrowLeft size={16} /> Back to health feed
        </Link>
        <p>{error || "Article not found."}</p>
      </article>
    )
  }

  const hasArticleBody =
    contentSections.overview.length ||
    contentSections.guidance.length ||
    contentSections.nextSteps.length

  return (
    <article className="feed-detail">
      <Link className="feed-detail__back" to="/feed">
        <ArrowLeft size={16} /> Back to health feed
      </Link>
      <header className="feed-detail__header">
        <span className="eyebrow-label">{article.category}</span>
        <h1>{article.title}</h1>
        {headerDescription ? <p>{headerDescription}</p> : null}
        <div className="feed-detail__author">
          <span className="avatar avatar--sm avatar--mint" aria-hidden="true">
            {authorInitials || "FH"}
          </span>
          <div className="feed-detail__author-meta">
            <strong>{authorName}</strong>
            <span>
              {`Reviewed by ${
                article.reviewedBy || "Fimora Health"
              } · ${article.readTime}`}
            </span>
          </div>
        </div>
      </header>
      {article.image ? (
        <figure className="feed-detail__media">
          <img
            className="feed-detail__image"
            src={article.image}
            alt={article.title}
          />
        </figure>
      ) : (
        <div
          className="feed-detail__media feed-detail__media--empty"
          aria-hidden="true"
        >
          <BookOpen size={48} />
        </div>
      )}
      <div className="feed-detail__layout">
        <div className="feed-detail__body">
          <section
            id="overview"
            className="feed-detail__section"
            tabIndex={-1}
          >
            <h2>Overview</h2>
            {hasArticleBody ? (
              contentSections.mode === "rich" ? (
                <div
                  className="feed-detail__rich"
                  dangerouslySetInnerHTML={{
                    __html: contentSections.overview.join("") || "<p></p>",
                  }}
                />
              ) : contentSections.overview.length ? (
                contentSections.overview.map((paragraph, index) => (
                  <p key={`${article.id}-overview-${index}`}>{paragraph}</p>
                ))
              ) : (
                <p>
                  {headerDescription ||
                    "This article introduces key points from your care team."}
                </p>
              )
            ) : (
              <p>
                Full article content will appear here once published by your care
                team.
              </p>
            )}
          </section>

          <div className="feed-detail__tip">
            <Sparkles size={20} />
            <div>
              <strong>A practical first step</strong>
              <p>
                Save this article and discuss any questions with your care team
                in Messages.
              </p>
            </div>
          </div>

          <section
            id="guidance"
            className="feed-detail__section"
            tabIndex={-1}
          >
            <h2>Guidance</h2>
            {contentSections.mode === "rich" && contentSections.guidance.length ? (
              <div
                className="feed-detail__rich"
                dangerouslySetInnerHTML={{
                  __html: contentSections.guidance.join(""),
                }}
              />
            ) : contentSections.mode === "text" &&
              contentSections.guidance.length ? (
              contentSections.guidance.map((paragraph, index) => (
                <p key={`${article.id}-guidance-${index}`}>{paragraph}</p>
              ))
            ) : (
              <p>
                Use the recommendations in this article with guidance from your
                doctor or care team, especially if your symptoms change.
              </p>
            )}
          </section>

          <section
            id="next-steps"
            className="feed-detail__section"
            tabIndex={-1}
          >
            <h2>Next steps</h2>
            {contentSections.mode === "rich" &&
            contentSections.nextSteps.length ? (
              <div
                className="feed-detail__rich"
                dangerouslySetInnerHTML={{
                  __html: contentSections.nextSteps.join(""),
                }}
              />
            ) : contentSections.mode === "text" &&
              contentSections.nextSteps.length ? (
              contentSections.nextSteps.map((paragraph, index) => (
                <p key={`${article.id}-next-${index}`}>{paragraph}</p>
              ))
            ) : (
              <p>
                Review this guidance with your care team and ask about the next
                actions that fit your care plan.
              </p>
            )}
            <div className="feed-detail__notice">
              <ShieldCheck size={18} />
              <p>
                This article is for general education and does not replace
                personalized medical advice. Contact your doctor if you have
                symptoms or concerns.
              </p>
            </div>
          </section>
        </div>
        <aside className="feed-detail__aside">
          <span className="section-kicker">In this article</span>
          <nav className="feed-detail__toc" aria-label="Article sections">
            {ARTICLE_SECTIONS.map((section) => (
              <a
                key={section.id}
                className="feed-detail__toc-link"
                href={`#${section.id}`}
                onClick={(event) => scrollToSection(event, section.id)}
              >
                {section.label}
              </a>
            ))}
          </nav>
          <hr />
          <strong>Have a health question?</strong>
          <p>
            {article.authorId
              ? `Send a private message to ${article.author}.`
              : "Send a private message to your care team."}
          </p>
          <Link
            className="feed-detail__aside-cta"
            to={
              article.authorId
                ? `/messages?contact=1&doctor=${encodeURIComponent(article.authorId)}&doctorName=${encodeURIComponent(article.author || "")}&from=${encodeURIComponent(`/feed/${article.id}`)}`
                : `/messages?contact=1&from=${encodeURIComponent(`/feed/${article.id}`)}`
            }
          >
            {article.authorId
              ? `Message ${article.author}`
              : "Contact care team"}{" "}
            <ArrowRight size={14} />
          </Link>
        </aside>
      </div>
      {related.length ? (
        <section className="feed-detail__related">
          <div className="section-heading">
            <div>
              <span>Continue learning</span>
              <h2>Related health guidance</h2>
            </div>
          </div>
          <div>
            {related.map((item, index) => (
              <Link to={`/feed/${item.id}`} key={item.id}>
                <span className={`article-card__art art-${index % 4}`}>
                  {item.image ? (
                    <img
                      src={item.image}
                      alt=""
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                        borderRadius: 12,
                      }}
                    />
                  ) : (
                    <BookOpen size={23} />
                  )}
                </span>
                <small>{item.category}</small>
                <strong>{item.title}</strong>
                <p>{item.readTime}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}
    </article>
  )
}
