import { useEffect, useState } from "react"
import { Mail, MapPin, Phone, UserRound, X } from "lucide-react"
import { Button } from "../ui/Button"
import { SelectField } from "../ui/SelectField"

const GENDER_OPTIONS = [
  { value: "", label: "Select" },
  { value: "Male", label: "Male" },
  { value: "Female", label: "Female" },
  { value: "Other", label: "Other" },
]

const BLOOD_GROUP_OPTIONS = [
  { value: "", label: "Select" },
  { value: "A+", label: "A+" },
  { value: "A-", label: "A-" },
  { value: "B+", label: "B+" },
  { value: "B-", label: "B-" },
  { value: "AB+", label: "AB+" },
  { value: "AB-", label: "AB-" },
  { value: "O+", label: "O+" },
  { value: "O-", label: "O-" },
]

function toDateInput(value) {
  if (!value) return ""
  const raw = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ""
  // Prefer local calendar date so timezone shifts do not move DOB by a day.
  return localDateValue(date)
}

function formatPhone(value) {
  const digits = String(value || "").replace(/\D/g, "")
  const local = digits.length > 10 ? digits.slice(-10) : digits
  if (local.length === 10) {
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`
  }
  return value || "—"
}

/** Local calendar YYYY-MM-DD without locale string formatting. */
function localDateValue(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

/** Latest selectable DOB: yesterday — today and future dates are invalid. */
function maxDobInputValue() {
  const date = new Date()
  date.setFullYear(date.getFullYear(), date.getMonth(), date.getDate() - 1)
  return localDateValue(date)
}

function isInvalidDob(value) {
  const dob = String(value || "").trim().slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return false
  return dob >= localDateValue()
}

const FULL_NAME_MIN_LENGTH = 4
const FULL_NAME_MAX_LENGTH = 30
const CITY_MAX_LENGTH = 30
const ADDRESS_MAX_LENGTH = 60
const PIN_CODE_LENGTH = 6
const PIN_CODE_PATTERN = /^[1-9][0-9]{5}$/
const ADDRESS_PATTERN = /^[\p{L}\p{N}\s,.\-/'#]+$/u

/** Structured delivery address parts (all optional, stored separately). */
const ADDRESS_PART_FIELDS = {
  house_name: { label: "House name / number", max: 50 },
  building: { label: "Building / apartment", max: 50 },
  road_street: { label: "Road / street", max: 80 },
  landmark: { label: "Landmark", max: 60 },
}
const ADDRESS_PART_PATTERN = /^[\p{L}\p{N}\s,.\-/'#&]+$/u

function sanitizeAddressPart(value, maxLength) {
  return String(value || "")
    .replace(/[^\p{L}\p{N}\s,.\-/'#&]/gu, "")
    .replace(/\s{2,}/g, " ")
    .slice(0, maxLength)
}

function invalidAddressPartValue(key, value) {
  const { label, max } = ADDRESS_PART_FIELDS[key]
  const trimmed = String(value || "").trim()
  if (!trimmed) return null
  if (trimmed.length > max) return `${label} can be at most ${max} characters`
  if (!ADDRESS_PART_PATTERN.test(trimmed)) {
    return `${label} can only contain letters, numbers, spaces, and , . - / ' # &`
  }
  if (!/[\p{L}\p{N}]/u.test(trimmed)) {
    return `${label} cannot contain only special characters`
  }
  const compact = trimmed.replace(/[\s,.\-/'#&]/gu, "")
  const noSpace = trimmed.replace(/\s+/g, "")
  // House / building / road must not be digits alone (e.g. 111).
  if (
    (key === "house_name" || key === "building" || key === "road_street") &&
    /^\d+$/.test(trimmed)
  ) {
    if (key === "house_name") {
      return "Enter a valid house name / number (e.g. Sreeragam, 12/45)"
    }
    if (key === "building") {
      return "Enter a valid building / apartment (e.g. B-302, Flat 12)"
    }
    return "Enter a valid road / street (e.g. MG Road, 1st Cross)"
  }
  // Reject spam like 1111111111111111111##& or #####################################F.
  const mostlySymbols =
    compact.length > 0 &&
    noSpace.length >= 5 &&
    compact.length / noSpace.length < 0.4
  if (
    !compact ||
    /^(.)\1{3,}$/u.test(compact) ||
    (/^\d+$/.test(compact) && compact.length > 10) ||
    /(.)\1{4,}/u.test(compact) ||
    /(.)\1{3,}/u.test(noSpace) ||
    mostlySymbols
  ) {
    return `Enter a valid ${label.toLowerCase()}`
  }
  return null
}

function invalidPinCodeValue(value) {
  const trimmed = String(value || "").trim()
  if (!trimmed) return null
  if (!PIN_CODE_PATTERN.test(trimmed)) {
    return "PIN code must be a valid 6-digit number"
  }
  return null
}

/** Letters + spaces only (cities). */
function sanitizePlainText(value, maxLength) {
  return String(value || "")
    .replace(/[^\p{L}\s]/gu, "")
    .replace(/\s+/g, " ")
    .slice(0, maxLength)
}

/**
 * Full names may include periods/hyphens/apostrophes between parts
 * (e.g. Name.N, Mary-Jane, O'Brien).
 */
function sanitizeFullName(value, maxLength) {
  return String(value || "")
    .replace(/[^\p{L}\s'.\-]/gu, "")
    .replace(/\s+/g, " ")
    .slice(0, maxLength)
}

function normalizeFullNameInput(value) {
  let cleaned = sanitizeFullName(value, FULL_NAME_MAX_LENGTH).trim()
  cleaned = cleaned.replace(/[\s'.\-]+/g, (separator, offset, source) => {
    const before = source[offset - 1]
    const after = source[offset + separator.length]
    if (
      before &&
      after &&
      /\p{L}/u.test(before) &&
      /\p{L}/u.test(after)
    ) {
      return separator[0]
    }
    return ""
  })
  return cleaned
}

function invalidFullNameValue(value) {
  const normalized = normalizeFullNameInput(value)
  if (!normalized) return "Full name is required"
  if (normalized.length < FULL_NAME_MIN_LENGTH) {
    return `Full name must be at least ${FULL_NAME_MIN_LENGTH} characters`
  }
  if (normalized.length > FULL_NAME_MAX_LENGTH) {
    return `Full name can be at most ${FULL_NAME_MAX_LENGTH} characters`
  }
  if (!/^\p{L}+(?:[\s'.\-]\p{L}+)*$/u.test(normalized)) {
    return "Full name can only contain letters, with spaces, hyphens, apostrophes, or periods between name parts"
  }
  const letterCount = (normalized.match(/\p{L}/gu) || []).length
  if (letterCount < FULL_NAME_MIN_LENGTH) {
    return `Full name must contain at least ${FULL_NAME_MIN_LENGTH} letters`
  }
  return null
}

/** Reject empty-looking or repeated-character city values (e.g. aaaaaaaaaa). */
function invalidCityName(value) {
  const trimmed = String(value || "").trim()
  if (!trimmed) return null
  if (trimmed.length > CITY_MAX_LENGTH) {
    return `City can be at most ${CITY_MAX_LENGTH} characters`
  }
  if (/[^\p{L}\s]/u.test(trimmed)) {
    return "City can only contain letters and spaces"
  }
  const letters = trimmed.match(/\p{L}/gu) || []
  if (letters.length < 2) {
    return "City must include at least 2 letters"
  }
  const uniqueLetters = new Set(letters.map((letter) => letter.toLowerCase()))
  if (uniqueLetters.size < 2) {
    return "City cannot be the same letter repeated"
  }
  if (/(.)\1{3,}/u.test(trimmed.replace(/\s+/g, ""))) {
    return "Enter a valid city name"
  }
  return null
}

/** Reject symbol-only or otherwise invalid address values. */
function invalidAddressValue(value) {
  const trimmed = String(value || "").trim()
  if (!trimmed) return null
  if (trimmed.length > ADDRESS_MAX_LENGTH) {
    return `Address can be at most ${ADDRESS_MAX_LENGTH} characters`
  }
  if (!/[\p{L}\p{N}]/u.test(trimmed)) {
    return "Address cannot contain only special characters"
  }
  if (!ADDRESS_PATTERN.test(trimmed)) {
    return "Address can only contain letters, numbers, spaces, and , . - / ' #"
  }
  const letters = trimmed.match(/\p{L}/gu) || []
  if (letters.length < 3) {
    return "Address must include at least 3 letters"
  }
  if (/^[\p{N}\s,.\-/'#]+$/u.test(trimmed)) {
    return "Address cannot be numbers only"
  }
  return null
}

function buildForm(profile, account) {
  return {
    name: sanitizeFullName(
      profile?.name || account?.full_name || "",
      FULL_NAME_MAX_LENGTH,
    ),
    email: account?.email || "",
    phone_number: account?.phone_number || "",
    dob: toDateInput(profile?.dob),
    gender: profile?.gender || "",
    blood_group: profile?.blood_group || "",
    city: sanitizePlainText(profile?.city || "", CITY_MAX_LENGTH),
    address: String(profile?.address || "").slice(0, ADDRESS_MAX_LENGTH),
    house_name: sanitizeAddressPart(profile?.house_name, ADDRESS_PART_FIELDS.house_name.max),
    building: sanitizeAddressPart(profile?.building, ADDRESS_PART_FIELDS.building.max),
    road_street: sanitizeAddressPart(profile?.road_street, ADDRESS_PART_FIELDS.road_street.max),
    landmark: sanitizeAddressPart(profile?.landmark, ADDRESS_PART_FIELDS.landmark.max),
    pin_code: String(profile?.pin_code || "").replace(/\D/g, "").slice(0, PIN_CODE_LENGTH),
  }
}

export function EditProfileModal({
  open,
  onClose,
  account,
  healthProfile,
  onSave,
}) {
  const [form, setForm] = useState(() => buildForm(healthProfile, account))
  const [error, setError] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(buildForm(healthProfile, account))
    setError("")
    setIsSaving(false)
  }, [open, healthProfile, account])

  useEffect(() => {
    if (!open) return undefined
    function onKeyDown(event) {
      if (event.key === "Escape") onClose()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open, onClose])

  if (!open) return null

  function handleChange(event) {
    const { name, value } = event.target
    let nextValue = value

    if (name === "name") {
      nextValue = sanitizeFullName(value, FULL_NAME_MAX_LENGTH)
    } else if (name === "city") {
      nextValue = sanitizePlainText(value, CITY_MAX_LENGTH)
    } else if (name === "address") {
      nextValue = String(value).slice(0, ADDRESS_MAX_LENGTH)
    } else if (ADDRESS_PART_FIELDS[name]) {
      nextValue = sanitizeAddressPart(value, ADDRESS_PART_FIELDS[name].max)
    } else if (name === "pin_code") {
      nextValue = String(value).replace(/\D/g, "").slice(0, PIN_CODE_LENGTH)
    } else if (name === "dob") {
      if (value && isInvalidDob(value)) {
        setError("Date of birth cannot be today or a future date")
        setForm((prev) => ({ ...prev, dob: "" }))
        return
      }
    }

    setForm((prev) => ({ ...prev, [name]: nextValue }))
    setError("")
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const name = normalizeFullNameInput(form.name)
    const city = form.city.trim()
    const address = form.address.trim()

    const nameError = invalidFullNameValue(name)
    if (nameError) {
      setError(nameError)
      return
    }
    const cityError = invalidCityName(city)
    if (cityError) {
      setError(cityError)
      return
    }
    const addressError = invalidAddressValue(address)
    if (addressError) {
      setError(addressError)
      return
    }
    for (const key of Object.keys(ADDRESS_PART_FIELDS)) {
      const partError = invalidAddressPartValue(key, form[key])
      if (partError) {
        setError(partError)
        return
      }
    }
    const pinError = invalidPinCodeValue(form.pin_code)
    if (pinError) {
      setError(pinError)
      return
    }
    if (isInvalidDob(form.dob)) {
      setError("Date of birth cannot be today or a future date")
      return
    }

    try {
      setIsSaving(true)
      setError("")
      await onSave({
        patient_id: healthProfile?.patient_id || undefined,
        name,
        email: form.email.trim(),
        dob: form.dob || null,
        gender: form.gender || null,
        blood_group: form.blood_group || null,
        city: city || null,
        address: address || null,
        house_name: form.house_name.trim() || null,
        building: form.building.trim() || null,
        road_street: form.road_street.trim() || null,
        landmark: form.landmark.trim() || null,
        pin_code: form.pin_code.trim() || null,
      })
      onClose()
    } catch (err) {
      setError(err.message || "Failed to save profile")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      className="modal-layer profile-edit-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-profile-title"
    >
      <button
        type="button"
        className="modal-layer__scrim"
        aria-label="Close edit profile"
        onClick={onClose}
      />

      <div className="profile-edit-dialog">
        <header className="profile-edit-dialog__header">
          <div>
            <span>Your care profile</span>
            <h3 id="edit-profile-title">Edit details</h3>
          </div>
          <button
            type="button"
            className="profile-edit-dialog__close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>

        <form className="profile-edit-dialog__form" onSubmit={handleSubmit}>
          <div className="profile-edit-dialog__body">
            <div className="profile-edit-dialog__phone">
              <Phone size={15} aria-hidden="true" />
              <div>
                <strong>{formatPhone(form.phone_number)}</strong>
                <small>Login number · locked</small>
              </div>
            </div>

            <section className="profile-edit-dialog__section">
              <div className="profile-edit-dialog__section-head">
                <UserRound size={14} aria-hidden="true" />
                <h4>Identity</h4>
              </div>
              <div className="profile-edit-dialog__stack">
                <label className="profile-edit-dialog__field">
                  <span className="profile-edit-dialog__field-label">
                    Full name
                  </span>
                  <input
                    name="name"
                    value={form.name}
                    onChange={handleChange}
                    placeholder="Your full name"
                    maxLength={FULL_NAME_MAX_LENGTH}
                    minLength={FULL_NAME_MIN_LENGTH}
                    required
                    autoFocus
                  />
                  <small className="profile-edit-dialog__hint">
                    {form.name.length}/{FULL_NAME_MAX_LENGTH} · min{" "}
                    {FULL_NAME_MIN_LENGTH}
                  </small>
                </label>
                <label className="profile-edit-dialog__field">
                  <span className="profile-edit-dialog__field-label">Email</span>
                  <div className="profile-edit-dialog__input-icon">
                    <Mail size={15} aria-hidden="true" />
                    <input
                      type="email"
                      name="email"
                      value={form.email}
                      onChange={handleChange}
                      placeholder="you@example.com"
                    />
                  </div>
                  <small className="profile-edit-dialog__hint is-empty" aria-hidden="true">
                    &nbsp;
                  </small>
                </label>
              </div>
            </section>

            <section className="profile-edit-dialog__section">
              <div className="profile-edit-dialog__section-head">
                <UserRound size={14} aria-hidden="true" />
                <h4>Demographics</h4>
              </div>
              <div className="profile-edit-dialog__grid profile-edit-dialog__grid--3">
                <label>
                  <span>Date of birth</span>
                  <input
                    type="date"
                    name="dob"
                    value={form.dob}
                    max={maxDobInputValue()}
                    onChange={handleChange}
                    onInput={handleChange}
                    onBlur={() => {
                      if (isInvalidDob(form.dob)) {
                        setForm((prev) => ({ ...prev, dob: "" }))
                        setError(
                          "Date of birth cannot be today or a future date",
                        )
                      }
                    }}
                  />
                </label>
                <SelectField
                  label="Gender"
                  name="gender"
                  value={form.gender}
                  options={GENDER_OPTIONS}
                  onChange={handleChange}
                />
                <SelectField
                  label="Blood group"
                  name="blood_group"
                  value={form.blood_group}
                  options={BLOOD_GROUP_OPTIONS}
                  onChange={handleChange}
                />
              </div>
            </section>

            <section className="profile-edit-dialog__section">
              <div className="profile-edit-dialog__section-head">
                <MapPin size={14} aria-hidden="true" />
                <h4>Location</h4>
              </div>
              <div className="profile-edit-dialog__grid">
                <label>
                  <span>House name / number</span>
                  <input
                    name="house_name"
                    value={form.house_name}
                    onChange={handleChange}
                    placeholder="e.g. Sreeragam, 12/45"
                    maxLength={ADDRESS_PART_FIELDS.house_name.max}
                    autoComplete="address-line1"
                  />
                  <small className="profile-edit-dialog__hint">
                    {form.house_name.length}/{ADDRESS_PART_FIELDS.house_name.max}
                  </small>
                </label>
                <label>
                  <span>Building / apartment</span>
                  <input
                    name="building"
                    value={form.building}
                    onChange={handleChange}
                    placeholder="Building, flat / floor"
                    maxLength={ADDRESS_PART_FIELDS.building.max}
                    autoComplete="address-line2"
                  />
                  <small className="profile-edit-dialog__hint">
                    {form.building.length}/{ADDRESS_PART_FIELDS.building.max}
                  </small>
                </label>
                <label>
                  <span>Road / street</span>
                  <input
                    name="road_street"
                    value={form.road_street}
                    onChange={handleChange}
                    placeholder="Road / street name"
                    maxLength={ADDRESS_PART_FIELDS.road_street.max}
                    autoComplete="address-line3"
                  />
                  <small className="profile-edit-dialog__hint">
                    {form.road_street.length}/{ADDRESS_PART_FIELDS.road_street.max}
                  </small>
                </label>
                <label>
                  <span>Area / locality</span>
                  <input
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Area / locality"
                    maxLength={ADDRESS_MAX_LENGTH}
                  />
                  <small className="profile-edit-dialog__hint">
                    {form.address.length}/{ADDRESS_MAX_LENGTH}
                  </small>
                </label>
                <label>
                  <span>City</span>
                  <input
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="City / state"
                    maxLength={CITY_MAX_LENGTH}
                    autoComplete="address-level2"
                  />
                  <small className="profile-edit-dialog__hint">
                    {form.city.length}/{CITY_MAX_LENGTH}
                  </small>
                </label>
                <label>
                  <span>PIN code</span>
                  <input
                    name="pin_code"
                    value={form.pin_code}
                    onChange={handleChange}
                    placeholder="6-digit PIN code"
                    inputMode="numeric"
                    maxLength={PIN_CODE_LENGTH}
                    autoComplete="postal-code"
                  />
                  <small className="profile-edit-dialog__hint">
                    {form.pin_code.length}/{PIN_CODE_LENGTH}
                  </small>
                </label>
                <label style={{ gridColumn: "1 / -1" }}>
                  <span>Landmark (optional)</span>
                  <input
                    name="landmark"
                    value={form.landmark}
                    onChange={handleChange}
                    placeholder="Near temple, school, shop…"
                    maxLength={ADDRESS_PART_FIELDS.landmark.max}
                  />
                  <small className="profile-edit-dialog__hint">
                    {form.landmark.length}/{ADDRESS_PART_FIELDS.landmark.max}
                  </small>
                </label>
              </div>            </section>

            {error ? (
              <p className="profile-edit-dialog__error">{error}</p>
            ) : null}
          </div>

          <div className="profile-edit-dialog__actions">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
