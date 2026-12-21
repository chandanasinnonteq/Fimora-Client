const PROFILE_COLORS = ["mint", "lilac", "peach"]

export function initialsFromName(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return "P"
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
}

/** Map a health-profile row into the patient card used across the portal. */
export function toPatientCard(profile, index = 0) {
  const name = profile?.name || profile?.profile_name || "Patient"
  const patientId = String(profile?.patient_id || "").trim()
  const profileId = String(profile?.client_health_profile_id || "").trim()
  const organizations = Array.isArray(profile?.organizations)
    ? profile.organizations
        .map((row) => ({
          id: String(row.org_id || row.orgId || "").trim(),
          name: String(row.org_name || row.name || row.org_id || "").trim(),
        }))
        .filter((row) => row.id || row.name)
    : []
  const orgName =
    String(profile?.org_name || "").trim() ||
    organizations.map((org) => org.name || org.id).filter(Boolean).join(", ") ||
    String(profile?.org_id || "").trim()
  return {
    name,
    relation:
      String(profile?.relation || "").trim() ||
      (index === 0 ? "Self" : "Linked"),
    // Care APIs key off patient_id.
    id: patientId || profileId,
    // Marketplace cart/wishlist must key off the unique health-profile row.
    profileId: profileId || patientId,
    initials: initialsFromName(name),
    color: PROFILE_COLORS[index % PROFILE_COLORS.length],
    orgId: String(profile?.org_id || organizations[0]?.id || "").trim() || null,
    orgName: orgName || null,
    organizations,
    healthProfile: profile,
  }
}

/** Stable per-profile scope for marketplace cart/wishlist isolation. */
export function getMarketplacePatientScopeId(patient) {
  if (!patient) return ""
  return String(
    patient.profileId ||
      patient.healthProfile?.client_health_profile_id ||
      patient.healthProfile?.patient_id ||
      patient.id ||
      "",
  ).trim()
}

export function patientsFromClientProfile(profile) {
  const profiles = Array.isArray(profile?.health_profiles)
    ? profile.health_profiles
    : profile?.health_profile
      ? [profile.health_profile]
      : []

  if (profiles.length) {
    return profiles.map((item, index) => toPatientCard(item, index))
  }

  if (profile?.full_name || profile?.user_id || profile?.patient_id) {
    const patientId = String(profile.patient_id || "").trim()
    const profileId = String(
      profile.health_profile?.client_health_profile_id || profile.user_id || "",
    ).trim()
    return [
      {
        name: profile.full_name || "Patient",
        relation: "Self",
        id: patientId || profileId,
        profileId: profileId || patientId,
        initials: initialsFromName(profile.full_name),
        color: "mint",
        healthProfile: profile.health_profile || null,
      },
    ]
  }

  return []
}
