export function PageHeading({
  eyebrow,
  title,
  description,
  action,
  className = "",
}) {
  return (
    <div className={`page-heading${className ? ` ${className}` : ""}`}>
      <div className="page-heading__main">
        <span className="page-heading__accent" aria-hidden="true" />
        <div className="page-heading__copy">
          {eyebrow ? <span className="eyebrow-label">{eyebrow}</span> : null}
          <h1>{title}</h1>
          {description ? <p>{description}</p> : null}
        </div>
      </div>
      {action ? <div className="page-heading__actions">{action}</div> : null}
    </div>
  )
}
