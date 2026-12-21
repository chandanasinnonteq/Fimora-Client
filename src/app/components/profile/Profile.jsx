import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  Building2,
  CalendarDays,
  Droplets,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Plus,
  UserRound,
} from "lucide-react"
import { useAuth } from "../../context/AuthContext"
import { usePatient } from "../../context/PatientContext"
import {
  addMyClientProfile,
  getMyClientProfile,
  updateMyClientProfile,
} from "../../services/authService"
import { PATHS } from "../../paths"
import {
  getStoredActivePatientId,
  setStoredActivePatientId,
} from "../../utils/activePatientStorage"
import {
  initialsFromName,
  toPatientCard,
} from "../../utils/patientCard"
import { Avatar } from "../ui/Avatar"
import { Button } from "../ui/Button"
import { Loader } from "../ui/Loader"
import { PageHeading } from "../ui/PageHeading"
import { Status } from "../ui/Status"
import { Toast } from "../ui/Toast"
import { AddFamilyMemberModal } from "./AddFamilyMemberModal"
import { EditProfileModal } from "./EditProfileModal"

function formatPhone(value) {
  if (!value) return "Not added yet"
  const digits = String(value).replace(/\D/g, "")
  const local = digits.length > 10 ? digits.slice(-10) : digits
  if (local.length === 10) {
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`
  }
  return `+91 ${value}`
}

function formatDob(value) {
  if (!value) return "Not added yet"
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })
}

function displayOrFallback(value, fallback = "Not added yet") {
  if (value === null || value === undefined || value === "") return fallback
  return value
}

/** Build location text from one health profile only (no account-level fallbacks). */
function formatProfileAddress(profile) {
  if (!profile) return ""
  const combined = String(profile.address_display || "").trim()
  if (combined) return combined
  return [
    profile.house_name,
    profile.building,
    profile.road_street,
    profile.address,
    profile.landmark,
    profile.city,
    profile.pin_code,
  ]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(", ")
}

export function Profile() {
  const { patient, setPatient, setPatients } = usePatient()
  const { currentUser, login, logout } = useAuth()
  const navigate = useNavigate()
  const [clientProfile, setClientProfile] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const [isEditOpen, setIsEditOpen] = useState(false)
  const [isAddFamilyOpen, setIsAddFamilyOpen] = useState(false)
  const [toast, setToast] = useState(null)
  const dismissToast = useCallback(() => setToast(null), [])
  const activePatientIdRef = useRef(
    patient?.id || getStoredActivePatientId() || null,
  )

  useEffect(() => {
    const selectedId = patient?.id || getStoredActivePatientId() || null
    if (!selectedId) return
    activePatientIdRef.current = selectedId
    setStoredActivePatientId(selectedId)
  }, [patient?.id])

  /** Always follow the patient selected in the top nav / Family Care switcher. */
  const activeProfile = useMemo(() => {
    const profiles = clientProfile?.health_profiles || []
    const selectedId = String(
      patient?.id || activePatientIdRef.current || getStoredActivePatientId() || "",
    ).trim()

    if (selectedId && profiles.length) {
      const match = profiles.find(
        (item) => String(item.patient_id) === selectedId,
      )
      if (match) return match
    }

    return (
      patient?.healthProfile ||
      clientProfile?.health_profile ||
      profiles[0] ||
      null
    )
  }, [clientProfile, patient])

  const applyProfile = useCallback(
    (profile, preferredPatientId) => {
      setClientProfile(profile)

      const profiles = profile?.health_profiles || []
      const keepId =
        preferredPatientId ||
        activePatientIdRef.current ||
        getStoredActivePatientId()
      const preferred =
        (keepId &&
          profiles.find((item) => String(item.patient_id) === String(keepId))) ||
        null
      const nextActive =
        preferred || profiles[0] || profile?.health_profile || null

      activePatientIdRef.current = nextActive?.patient_id || keepId || null
      if (nextActive?.patient_id) {
        setStoredActivePatientId(nextActive.patient_id)
      }

      const cards = profiles.map((item, index) => toPatientCard(item, index))
      if (typeof setPatients === "function") {
        setPatients(
          cards.length
            ? cards
            : profile?.full_name || profile?.user_id
              ? [
                  {
                    name: profile.full_name || "Patient",
                    relation: "Self",
                    id: String(profile.patient_id || profile.user_id || ""),
                    initials: initialsFromName(profile.full_name),
                    color: "mint",
                  },
                ]
              : [],
        )
      }

      if (nextActive) {
        const index = Math.max(
          0,
          profiles.findIndex(
            (item) =>
              String(item.patient_id) === String(nextActive.patient_id),
          ),
        )
        setPatient(toPatientCard(nextActive, index))
      } else if (!keepId && (profile?.full_name || profile?.user_id)) {
        setPatient({
          name: profile.full_name || "Patient",
          relation: "Self",
          id: String(profile.patient_id || profile.user_id || ""),
          initials: initialsFromName(profile.full_name),
          color: "mint",
        })
      }
    },
    [setPatient, setPatients],
  )

  useEffect(() => {
    let cancelled = false

    async function loadProfile() {
      try {
        setIsLoading(true)
        setLoadError("")
        const profile = await getMyClientProfile()
        if (!cancelled) {
          applyProfile(profile, activePatientIdRef.current || getStoredActivePatientId())
        }
      } catch (err) {
        if (!cancelled) setLoadError(err.message || "Failed to load profile")
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    loadProfile()
    return () => {
      cancelled = true
    }
  }, [applyProfile])

  async function handleLogout() {
    await logout()
    navigate(PATHS.login, { replace: true })
  }

  function handleSwitchProfile(item) {
    const nextId = item.healthProfile?.patient_id || item.id
    activePatientIdRef.current = nextId
    setStoredActivePatientId(nextId)
    setPatient(item)
  }

  async function handleSaveProfile(payload) {
    try {
      await updateMyClientProfile(payload)
      const refreshed = await getMyClientProfile()
      applyProfile(refreshed, payload.patient_id)

      if (currentUser) {
        login({
          ...currentUser,
          full_name: payload.name || currentUser.full_name,
          email: payload.email ?? currentUser.email,
        })
      }

      setToast({
        id: Date.now(),
        message: "Profile updated successfully",
        tone: "success",
      })
    } catch (err) {
      setToast({
        id: Date.now(),
        message: err?.message || "Failed to update profile",
        tone: "error",
      })
      throw err
    }
  }

  async function handleAddFamilyMember(payload) {
    try {
      const created = await addMyClientProfile(payload)
      const refreshed = await getMyClientProfile()
      const newPatientId =
        created?.patient_id || created?.health_profile?.patient_id || null
      applyProfile(refreshed, newPatientId)

      setToast({
        id: Date.now(),
        message: `${payload.name || "Family member"} added to Family Care`,
        tone: "success",
      })
    } catch (err) {
      setToast({
        id: Date.now(),
        message: err?.message || "Failed to add family member",
        tone: "error",
      })
      throw err
    }
  }

  const linkedProfiles = useMemo(() => {
    const profiles = clientProfile?.health_profiles || []
    return profiles.map((item, index) => toPatientCard(item, index))
  }, [clientProfile?.health_profiles])

  const patientId = String(
    activeProfile?.patient_id ||
      patient?.id ||
      clientProfile?.patient_id ||
      currentUser?.user_id ||
      "",
  )

  const selectedCard =
    linkedProfiles.find((item) => String(item.id) === String(patientId)) ||
    patient ||
    null

  const selectedRelation =
    selectedCard?.relation ||
    activeProfile?.relation ||
    patient?.relation ||
    "Self"

  const displayName =
    activeProfile?.name ||
    selectedCard?.name ||
    patient?.name ||
    clientProfile?.full_name ||
    currentUser?.full_name ||
    currentUser?.user_name

  const mobile = formatPhone(
    clientProfile?.phone_number ||
      currentUser?.phone_number ||
      currentUser?.mobile,
  )
  const email = displayOrFallback(
    activeProfile?.email ||
      clientProfile?.email ||
      currentUser?.email,
  )
  // Use only the selected patient's location. Do not fall back to the account
  // primary profile or description — those keep stale city/address after clear.
  const address = displayOrFallback(
    formatProfileAddress(activeProfile || patient?.healthProfile),
  )
  const dob = formatDob(activeProfile?.dob || patient?.healthProfile?.dob)
  const gender = displayOrFallback(
    activeProfile?.gender || patient?.healthProfile?.gender,
  )
  const bloodGroup = displayOrFallback(
    activeProfile?.blood_group || patient?.healthProfile?.blood_group,
  )

  const organizations = useMemo(() => {
    const rows = Array.isArray(clientProfile?.organizations)
      ? clientProfile.organizations
      : []
    return rows
      .map((row) => ({
        id: String(row.org_id || row.orgId || "").trim(),
        name: String(row.org_name || row.name || row.org_id || "").trim(),
      }))
      .filter((row) => row.id || row.name)
  }, [clientProfile?.organizations])

  const organizationLabel =
    organizations.length > 0
      ? organizations.map((org) => org.name || org.id).join(", ")
      : clientProfile?.org_name || clientProfile?.org_id || ""

  const details = [
    { label: "Full name", value: displayName, icon: UserRound },
    { label: "Date of birth", value: dob, icon: CalendarDays },
    { label: "Gender", value: gender, icon: UserRound },
    { label: "Blood group", value: bloodGroup, icon: Droplets },
    { label: "Mobile", value: mobile, icon: Phone },
    { label: "Email", value: email, icon: Mail },
    {
      label: organizations.length > 1 ? "Organizations" : "Organization",
      value: displayOrFallback(organizationLabel),
      icon: Building2,
      wide: true,
    },
    { label: "Address", value: address, icon: MapPin, wide: true },
  ]

  return (
    <>
      <PageHeading
        className="page-heading--profile"
        eyebrow="Care account"
        title="Your profile"
        description="Keep your details up to date, and switch between the patient profiles linked to this number."
      />

      {isLoading ? (
        <Loader label="Loading your patient profile…" />
      ) : null}
      {loadError && !isLoading && (
        <p className="profile-load-status is-error">{loadError}</p>
      )}

      {!isLoading && <div className="profile-layout">
        <section className="surface profile-hero">
          <div className="profile-hero__identity">
            <Avatar
              patient={{
                ...patient,
                name: displayName,
                initials: initialsFromName(displayName),
                id: patientId,
              }}
              size="lg"
            />
            <div>
              <div className="profile-hero__meta">
                <Status>
                  {clientProfile?.has_health_profile
                    ? "Profile linked"
                    : "Account only"}
                </Status>
                <span>{patientId || "—"}</span>
              </div>
              <h2>{displayName}</h2>
              <p>
                {clientProfile?.has_health_profile
                  ? `${selectedRelation} · Active care profile`
                  : "Signed in — ask your care provider to complete your health profile"}
              </p>
              {organizationLabel ? (
                <p className="profile-hero__org">
                  <Building2 size={14} aria-hidden="true" />
                  {organizationLabel}
                </p>
              ) : null}
            </div>
          </div>

          <div className="profile-hero__contacts">
            <div>
              <Phone size={16} />
              <div>
                <small>Mobile</small>
                <strong>{mobile}</strong>
              </div>
            </div>
            <div>
              <Mail size={16} />
              <div>
                <small>Email</small>
                <strong>{email}</strong>
              </div>
            </div>
          </div>

          <div className="profile-hero__actions">
            <Button onClick={() => setIsEditOpen(true)}>Edit profile</Button>
            <Button variant="secondary">Share profile</Button>
          </div>
        </section>

        <section className="surface detail-section">
          <div className="section-heading">
            <div>
              <span>About you</span>
              <h2>Personal information</h2>
            </div>
            <Button variant="ghost" onClick={() => setIsEditOpen(true)}>
              Edit
            </Button>
          </div>
          <div className="profile-details">
            {details.map(({ label, value, icon: Icon, wide }) => (
              <article
                key={label}
                className={`profile-detail${wide ? " is-wide" : ""}`}
              >
                <span className="profile-detail__icon" aria-hidden="true">
                  <Icon size={16} />
                </span>
                <div>
                  <small>{label}</small>
                  <strong>{value}</strong>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="surface linked-profiles">
          <div className="section-heading">
            <div>
              <span>Family care</span>
              <h2>Linked patient profiles</h2>
            </div>
            <Button variant="ghost" onClick={() => setIsAddFamilyOpen(true)}>
              <Plus size={15} /> Add
            </Button>
          </div>
          <div className="linked-profiles__grid">
            {linkedProfiles.length === 0 ? (
              <p className="profile-load-status">
                No provider-linked health profile yet for this number.
              </p>
            ) : (
              linkedProfiles.map((item) => {
                const isActive = String(item.id) === String(patientId)
                const companyName =
                  item.orgName ||
                  item.healthProfile?.org_name ||
                  organizationLabel ||
                  ""
                return (
                  <article
                    key={item.id}
                    className={`linked-profile-card${isActive ? " is-active" : ""}`}
                  >
                    <Avatar patient={item} size="md" />
                    <div>
                      <strong>{item.name}</strong>
                      <small>
                        {item.relation} · {item.id}
                      </small>
                      {companyName ? (
                        <span className="linked-profile-card__org">
                          <Building2 size={12} aria-hidden="true" />
                          {companyName}
                        </span>
                      ) : null}
                    </div>
                    {isActive ? (
                      <Status>Active</Status>
                    ) : (
                      <Button
                        variant="secondary"
                        onClick={() => handleSwitchProfile(item)}
                      >
                        Switch
                      </Button>
                    )}
                  </article>
                )
              })
            )}
          </div>
        </section>

        <section className="surface profile-logout">
          <div>
            <strong>Sign out of Fimora</strong>
            <p>
              You’ll need to verify your mobile number again to sign back in.
            </p>
          </div>
          <button className="logout-button" type="button" onClick={handleLogout}>
            <LogOut size={16} />
            Log out
          </button>
        </section>
      </div>}

      <Toast toast={toast} onClose={dismissToast} />
      <EditProfileModal
        open={isEditOpen}
        onClose={() => setIsEditOpen(false)}
        account={clientProfile}
        healthProfile={activeProfile}
        onSave={handleSaveProfile}
      />
      <AddFamilyMemberModal
        open={isAddFamilyOpen}
        onClose={() => setIsAddFamilyOpen(false)}
        account={clientProfile}
        onSave={handleAddFamilyMember}
      />
    </>
  )
}
