import { useState } from "react"

export function Tabs({
  labels,
  activeIndex,
  onChange,
  counts,
}) {
  const isControlled = typeof activeIndex === "number"
  const [internalActive, setInternalActive] = useState(0)
  const active = isControlled ? activeIndex : internalActive

  const select = (index) => {
    if (!isControlled) setInternalActive(index)
    onChange?.(index)
  }

  return (
    <div className="tabs">
      {labels.map((label, index) => {
        const count = Array.isArray(counts) ? counts[index] : undefined
        return (
          <button
            type="button"
            className={active === index ? "is-active" : ""}
            onClick={() => select(index)}
            key={label}
          >
            {label}
            {count != null ? <b>{count}</b> : null}
          </button>
        )
      })}
    </div>
  )
}
