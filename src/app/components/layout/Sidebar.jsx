import { NavLink } from "react-router-dom"
import { ShieldCheck, X } from "lucide-react"
import { nav, utilityNav } from "../../data/nav"
import { Brand } from "./Brand"

function NavItem({ item, onClose, end }) {
  return (
    <NavLink
      to={item.path}
      end={end}
      onClick={onClose}
      className={({ isActive }) =>
        `sidebar__link${isActive ? " is-active" : ""}`
      }
    >
      <span className="sidebar__icon" aria-hidden="true">
        <item.icon size={18} strokeWidth={2.1} />
      </span>
      <span className="sidebar__link-label">{item.label}</span>
      {item.count ? <b className="sidebar__badge">{item.count}</b> : null}
    </NavLink>
  )
}

export function Sidebar({ open, onClose }) {
  return (
    <>
      <aside className={`sidebar ${open ? "is-open" : ""}`}>
        <div className="sidebar__head">
          <Brand />
          <button
            className="icon-button sidebar__close"
            onClick={onClose}
            aria-label="Close menu"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar__nav" aria-label="Main navigation">
          <div className="sidebar__group">
            <span className="sidebar__label">My health</span>
            {nav.map((item) => (
              <NavItem
                key={item.label}
                item={item}
                onClose={onClose}
                end={item.path === "/"}
              />
            ))}
          </div>

          <div className="sidebar__group">
            <span className="sidebar__label">Account</span>
            {utilityNav.map((item) => (
              <NavItem key={item.label} item={item} onClose={onClose} />
            ))}
          </div>
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__secure">
            <span className="sidebar__secure-icon" aria-hidden="true">
              <ShieldCheck size={18} strokeWidth={2.2} />
            </span>
            <span>
              <strong>Protected health data</strong>
              <small>Private and encrypted</small>
            </span>
          </div>
        </div>
      </aside>
      {open && (
        <button
          className="drawer-scrim"
          onClick={onClose}
          aria-label="Close menu overlay"
        />
      )}
    </>
  )
}
