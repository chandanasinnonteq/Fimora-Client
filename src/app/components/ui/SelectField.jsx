import { useEffect, useId, useRef, useState } from "react"
import { Check, ChevronDown } from "lucide-react"

export function SelectField({
  label,
  value,
  options,
  placeholder = "Select",
  onChange,
  name,
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)
  const listId = useId()
  const selected = options.find((option) => option.value === value)
  const display = selected?.label || placeholder

  useEffect(() => {
    if (!open) return undefined

    function onPointerDown(event) {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false)
      }
    }

    function onKeyDown(event) {
      if (event.key !== "Escape") return
      event.stopPropagation()
      setOpen(false)
    }

    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  function choose(nextValue) {
    onChange({ target: { name, value: nextValue } })
    setOpen(false)
  }

  return (
    <label className="ui-select" ref={rootRef}>
      {label ? <span>{label}</span> : null}
      <button
        type="button"
        className={`ui-select__trigger${open ? " is-open" : ""}${
          selected ? "" : " is-placeholder"
        }`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span>{display}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>

      {open ? (
        <ul
          id={listId}
          className="ui-select__menu"
          role="listbox"
          aria-label={label || placeholder}
        >
          {options.map((option) => {
            const isActive = option.value === value
            return (
              <li key={`${option.value || "empty"}-${option.label}`}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  className={`ui-select__option${isActive ? " is-active" : ""}`}
                  onClick={() => choose(option.value)}
                >
                  <span>{option.label}</span>
                  {isActive ? <Check size={14} aria-hidden="true" /> : null}
                </button>
              </li>
            )
          })}
        </ul>
      ) : null}
    </label>
  )
}
