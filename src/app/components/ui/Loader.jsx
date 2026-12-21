export function Loader({ label = "Loading…", compact = false, screen = false }) {
  const className = [
    "page-loader",
    compact ? "is-compact" : "",
    screen ? "is-screen" : "",
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <div className={className} role="status" aria-live="polite">
      <div className="care-loader" aria-hidden="true">
        <span className="care-loader__glow" />
        <svg className="care-loader__ring" viewBox="0 0 80 80">
          <circle className="care-loader__track" cx="40" cy="40" r="28" />
          <circle className="care-loader__arc" cx="40" cy="40" r="28" />
        </svg>
        <span className="care-loader__orbit">
          <i />
          <i />
          <i />
        </span>
        <span className="care-loader__mark" />
      </div>
      <p>{label}</p>
    </div>
  )
}
