import { useId, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { Link } from "react-router-dom"
import { Check, ChevronDown, Plus, X } from "lucide-react"
import { usePatient } from "../../context/PatientContext"
import { Avatar } from "../ui/Avatar"

export function PatientSelector({ compact = false }) {
  const { patient, setPatient, patients, isLoadingPatients } = usePatient()
  const [open, setOpen] = useState(false)
  const [menuStyle, setMenuStyle] = useState(null)
  const rootRef = useRef(null)
  const menuId = useId()
  const list = patients?.length ? patients : patient ? [patient] : []

  const closeMenu = () => setOpen(false)
  const openMenu = () => setOpen(true)

  const updateMenuPosition = () => {
    const trigger = rootRef.current
    if (!trigger) return
    const rect = trigger.getBoundingClientRect()
    const width = 300
    const left = Math.min(
      Math.max(12, rect.right - width),
      window.innerWidth - width - 12,
    )
    setMenuStyle({
      position: "fixed",
      top: rect.bottom + 10,
      left,
      width,
    })
  }

  useLayoutEffect(() => {
    if (!open) {
      setMenuStyle(null)
      return undefined
    }

    updateMenuPosition()
    const onKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false)
    }
    window.addEventListener("resize", updateMenuPosition)
    window.addEventListener("scroll", updateMenuPosition, true)
    window.addEventListener("keydown", onKeyDown)
    return () => {
      window.removeEventListener("resize", updateMenuPosition)
      window.removeEventListener("scroll", updateMenuPosition, true)
      window.removeEventListener("keydown", onKeyDown)
    }
  }, [open])

  return (
    <div
      ref={rootRef}
      className={`patient-selector ${compact ? "is-compact" : ""}`}
    >
      <button
        type="button"
        className="patient-selector__trigger"
        onClick={() => {
          if (open) closeMenu()
          else openMenu()
        }}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={open ? menuId : undefined}
        disabled={isLoadingPatients || !patient}
      >
        <Avatar
          patient={
            patient || {
              name: "Patient",
              initials: "P",
              color: "mint",
            }
          }
          size="sm"
        />
        <span>
          <small>Viewing as</small>
          <strong>
            {isLoadingPatients
              ? "Loading…"
              : patient?.name || "No patient selected"}
          </strong>
        </span>
        <ChevronDown size={16} />
      </button>

      {open && menuStyle
        ? createPortal(
            <>
              {/* Clicking anywhere outside the menu closes it. */}
              <div
                className="patient-menu-backdrop"
                aria-hidden="true"
                onClick={closeMenu}
                onContextMenu={closeMenu}
              />
              <div
                id={menuId}
                className="patient-menu patient-menu--portal"
                role="listbox"
                aria-label="Choose patient"
                style={menuStyle}
              >
                <div className="patient-menu__heading">
                  <span>Switch patient</span>
                  <button
                    type="button"
                    onClick={closeMenu}
                    aria-label="Close patient menu"
                  >
                    <X size={16} />
                  </button>
                </div>
                {list.map((item) => (
                  <button
                    type="button"
                    className={item.id === patient?.id ? "is-selected" : ""}
                    key={item.id}
                    onClick={() => {
                      setPatient(item)
                      closeMenu()
                    }}
                    role="option"
                    aria-selected={item.id === patient?.id}
                  >
                    <Avatar patient={item} size="sm" />
                    <span>
                      <strong>{item.name}</strong>
                      <small>
                        {item.relation} · {item.id}
                      </small>
                    </span>
                    {item.id === patient?.id && <Check size={16} />}
                  </button>
                ))}
                <Link to="/profile" onClick={closeMenu}>
                  <Plus size={16} /> Manage profiles
                </Link>
              </div>
            </>,
            document.body,
          )
        : null}
    </div>
  )
}
