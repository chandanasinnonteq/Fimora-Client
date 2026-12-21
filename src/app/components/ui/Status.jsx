export function Status({ children, tone = "success" }) {
  return (
    <span className={`status status--${tone}`}>
      <span />
      {children}
    </span>
  )
}
