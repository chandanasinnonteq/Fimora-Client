import {
  BookOpen,
  CalendarDays,
  CircleHelp,
  FileText,
  HeartHandshake,
  Home,
  MessageCircle,
  Settings,
  Stethoscope,
  Store,
  User,
  Users,
} from "lucide-react"

export const nav = [
  { label: "Dashboard", path: "/", icon: Home },
  { label: "Consultations", path: "/consultations", icon: Stethoscope },
  { label: "Bookings", path: "/bookings", icon: CalendarDays },
  { label: "Care Procedures", path: "/care", icon: HeartHandshake },
  { label: "Messages", path: "/messages", icon: MessageCircle },
  { label: "Community", path: "/community", icon: Users },
  { label: "Marketplace", path: "/marketplace", icon: Store },
  { label: "Health Feed", path: "/feed", icon: BookOpen },
  { label: "Documents", path: "/documents", icon: FileText },
]

export const utilityNav = [
  { label: "Profile", path: "/profile", icon: User },
  { label: "Settings", path: "/settings", icon: Settings },
  { label: "Help & support", path: "/support", icon: CircleHelp },
]
