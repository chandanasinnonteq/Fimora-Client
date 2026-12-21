import { createBrowserRouter, Navigate } from "react-router-dom"
import { Auth } from "./components/auth/Auth"
import { PublicOnly, RequireAuth } from "./components/auth/AuthGuards"
import { PatientSelection } from "./components/auth/PatientSelection"
import { Bookings } from "./components/bookings/Bookings"
import { CareProgramDetail } from "./components/care/CareProgramDetail"
import { CarePrograms } from "./components/care/CarePrograms"
import { Community } from "./components/community/Community"
import { Consultations } from "./components/consultations/Consultations"
import { Dashboard } from "./components/dashboard/Dashboard"
import { Documents } from "./components/documents/Documents"
import { Feed } from "./components/feed/Feed"
import { FeedDetail } from "./components/feed/FeedDetail"
import { PortalLayout } from "./components/layout/PortalLayout"
import { Marketplace } from "./components/marketplace/Marketplace"
import { ProductDetail } from "./components/marketplace/ProductDetail"
import { Wishlist } from "./components/marketplace/Wishlist"
import { Cart } from "./components/marketplace/Cart"
import { Buy } from "./components/marketplace/Buy"
import { HelpSupport } from "./components/messages/HelpSupport"
import { Messages } from "./components/messages/Messages"
import { Notifications } from "./components/notifications/Notifications"
import { Profile } from "./components/profile/Profile"
import { Settings } from "./components/settings/Settings"
import { PATHS } from "./paths"

export { PATHS }

export const router = createBrowserRouter([
  {
    Component: RequireAuth,
    children: [
      {
        path: "/",
        Component: PortalLayout,
        children: [
          { index: true, Component: Dashboard },
          { path: "consultations", Component: Consultations },
          { path: "bookings", Component: Bookings },
          { path: "care", Component: CarePrograms },
          { path: "care/:programId", Component: CareProgramDetail },
          { path: "messages", Component: Messages },
          { path: "support", Component: HelpSupport },
          { path: "community", Component: Community },
          { path: "marketplace", Component: Marketplace },
          { path: "marketplace/product/:productId", Component: ProductDetail },
          { path: "marketplace/wishlist", Component: Wishlist },
          { path: "marketplace/cart", Component: Cart },
          { path: "marketplace/buy", Component: Buy },
          { path: "marketplace/buy/:productId", Component: Buy },
          { path: "feed", Component: Feed },
          { path: "feed/:articleId", Component: FeedDetail },
          { path: "documents", Component: Documents },
          { path: "profile", Component: Profile },
          { path: "settings", Component: Settings },
          { path: "notifications", Component: Notifications },
        ],
      },
      { path: PATHS.selectPatient, Component: PatientSelection },
    ],
  },
  {
    Component: PublicOnly,
    children: [
      { path: PATHS.login, Component: Auth },
      { path: PATHS.verify, Component: Auth },
    ],
  },
  { path: "*", element: <Navigate to={PATHS.home} replace /> },
])
