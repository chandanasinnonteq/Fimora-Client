import { NavLink } from "react-router-dom"
import {
  HeartHandshake,
  Home,
  MessageCircle,
  ShoppingBag,
  Users,
} from "lucide-react"

export function BottomNav() {
  const mobileItems = [
    { label: "Home", path: "/", icon: Home },
    { label: "Care", path: "/care", icon: HeartHandshake },
    { label: "Chat", path: "/messages", icon: MessageCircle },
    { label: "Shop", path: "/marketplace", icon: ShoppingBag },
    { label: "Profile", path: "/profile", icon: Users },
  ]
  return (
    <nav className="bottom-nav" aria-label="Mobile navigation">
      {mobileItems.map((item) => (
        <NavLink key={item.label} to={item.path} end={item.path === "/"}>
          <item.icon size={20} />
          <span>{item.label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
