import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Check, ChevronDown, Search } from "lucide-react"

/**
 * Custom filter dropdown used on Feed / Marketplace.
 * Portal menu: matches trigger width, teal active state, optional search.
 */
export function FilterSelect({
  id,
  label,
  value,
  options = [],
  onChange,
  className = "feed-filter",
  searchable = options.length > 7,
  searchPlaceholder = "Search…",
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [menuStyle, setMenuStyle] = useState(null)
  const rootRef = useRef(null)
  const triggerRef = useRef(null)
  const menuRef = useRef(null)
  const searchRef = useRef(null)
  const reactId = useId()
  const fieldId = id || `filter-${reactId}`
  const listId = `${fieldId}-list`
  const selected = options.find((option) => option.value === value)
  const display = selected?.label || options[0]?.label || "Select"

  const visibleOptions = useMemo(() => {
    const term = String(query || "")
      .trim()
      .toLowerCase()
    if (!term) return options
    return options.filter((option) =>
      String(option.label || "")
        .toLowerCase()
        .includes(term),
    )
  }, [options, query])

  const updateMenuPosition = () => {
    const trigger = triggerRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const width = rect.width
    const left = Math.min(
      Math.max(8, rect.left),
      Math.max(8, window.innerWidth - width - 8),
    )
    const spaceBelow = window.innerHeight - rect.bottom
    const openUp = spaceBelow < 240 && rect.top > spaceBelow
    setMenuStyle({
      position: "fixed",
      left,
      width,
      ...(openUp
        ? { bottom: window.innerHeight - rect.top + 6, top: "auto" }
        : { top: rect.bottom + 6, bottom: "auto" }),
    })
  }

  useLayoutEffect(() => {
    if (!open) {
      setMenuStyle(null)
      return undefined
    }
    updateMenuPosition()
    window.addEventListener("resize", updateMenuPosition)
    window.addEventListener("scroll", updateMenuPosition, true)
    return () => {
      window.removeEventListener("resize", updateMenuPosition)
      window.removeEventListener("scroll", updateMenuPosition, true)
    }
  }, [open, options.length, visibleOptions.length])

  useEffect(() => {
    if (!open) {
      setQuery("")
      return undefined
    }

    if (searchable) {
      window.requestAnimationFrame(() => searchRef.current?.focus())
    }

    const onPointerDown = (event) => {
      const target = event.target
      if (rootRef.current?.contains(target)) return
      if (menuRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false)
    }

    document.addEventListener("mousedown", onPointerDown)
    document.addEventListener("keydown", onKeyDown)
    return () => {
      document.removeEventListener("mousedown", onPointerDown)
      document.removeEventListener("keydown", onKeyDown)
    }
  }, [open, searchable])

  return (
    <div className={`${className}${open ? " is-open" : ""}`} ref={rootRef}>
      {label ? <span id={`${fieldId}-label`}>{label}</span> : null}
      <button
        type="button"
        id={fieldId}
        ref={triggerRef}
        className={`${className}__trigger${open ? " is-open" : ""}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={label ? `${fieldId}-label` : undefined}
        aria-controls={open ? listId : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={`${className}__value`}>{display}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>

      {open && menuStyle
        ? createPortal(
            <div
              ref={menuRef}
              className={`${className}__menu ${className}__menu--portal`}
              style={menuStyle}
            >
              {searchable ? (
                <label className={`${className}__search`}>
                  <Search size={14} aria-hidden="true" />
                  <input
                    ref={searchRef}
                    type="search"
                    value={query}
                    placeholder={searchPlaceholder}
                    aria-label={`Search ${label || "options"}`}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
              ) : null}
              <ul id={listId} role="listbox" aria-label={label || "Filter options"}>
                {visibleOptions.length ? (
                  visibleOptions.map((option) => {
                    const isActive = option.value === value
                    return (
                      <li key={`${option.value}-${option.label}`}>
                        <button
                          type="button"
                          role="option"
                          aria-selected={isActive}
                          className={`${className}__option${isActive ? " is-active" : ""}`}
                          onClick={() => {
                            onChange(option.value)
                            setOpen(false)
                          }}
                        >
                          <span>{option.label}</span>
                          {isActive ? (
                            <Check size={14} aria-hidden="true" />
                          ) : null}
                        </button>
                      </li>
                    )
                  })
                ) : (
                  <li className={`${className}__empty`}>No matches</li>
                )}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </div>
  )
}
