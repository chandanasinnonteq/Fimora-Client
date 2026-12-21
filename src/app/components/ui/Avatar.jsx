export function Avatar({ patient, size = "md" }) {
  const color = patient?.color || "mint"
  const initials = patient?.initials || "P"
  return (
    <span className={`avatar avatar--${size} avatar--${color}`}>
      {initials}
    </span>
  )
}
