import { Link } from "react-router-dom"

export function Brand({ compact = false }) {
  return (
    <Link to="/" className={`portal-brand ${compact ? "is-compact" : ""}`}>
      <span className="portal-brand__mark" aria-hidden="true">
        <span />
        <span />
      </span>
      {!compact && (
        <span className="portal-brand__text">
          <strong>Fimora</strong>
          <small>Health Network</small>
          <span className="portal-brand__version">v1.02.09</span>
        </span>
      )}
    </Link>
  )
}
