import { useEffect, useState } from "react"
import { Phone, UserRound, X } from "lucide-react"
import { Button } from "../ui/Button"
import { SelectField } from "../ui/SelectField"

const RELATION_OPTIONS = [
  { value: "", label: "Select relationship" },
  { value: "Spouse", label: "Spouse" },
  { value: "Parent", label: "Parent" },
  { value: "Mother", label: "Mother" },
  { value: "Father", label: "Father" },
  { value: "Daughter", label: "Daughter" },
  { value: "Son", label: "Son" },
  { value: "Sibling", label: "Sibling" },
  { value: "Other", label: "Other" },
]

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

function formatPhone(value) {
  const digits = String(value || "").replace(/\D/g, "")
  const local = digits.length > 10 ? digits.slice(-10) : digits
  if (local.length === 10) {
    return `+91 ${local.slice(0, 5)} ${local.slice(5)}`
  }
  return value || "—"
}

function localDateValue(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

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
const CITY_MAX_LENGTH = 10
const ADDRESS_MAX_LENGTH = 30
const ADDRESS_PATTERN = /^[\p{L}\p{N}\s,.\-/'#]+$/u

function sanitizePlainText(value, maxLength) {
  return String(value || "")
    .replace(/[^\p{L}\s]/gu, "")
    .replace(/\s+/g, " ")
    .slice(0, maxLength)
}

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

const EMPTY_FORM = {
  name: "",
  relation: "",
  dob: "",
  gender: "",
  blood_group: "",
  city: "",
  address: "",
}

export function AddFamilyMemberModal({ open, onClose, account, onSave }) {
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState("")
  const [isSaving, setIsSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setForm(EMPTY_FORM)
    setError("")
    setIsSaving(false)
  }, [open])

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
    const relation = form.relation.trim()
    const city = form.city.trim()
    const address = form.address.trim()

    const nameError = invalidFullNameValue(name)
    if (nameError) {
      setError(nameError)
      return
    }
    if (!relation) {
      setError("Relationship is required")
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
    if (isInvalidDob(form.dob)) {
      setError("Date of birth cannot be today or a future date")
      return
    }

    try {
      setIsSaving(true)
      setError("")
      await onSave({
        name,
        relation,
        dob: form.dob || null,
        gender: form.gender || null,
        blood_group: form.blood_group || null,
        city: city || null,
        address: address || null,
      })
      onClose()
    } catch (err) {
      setError(err.message || "Failed to add family member")
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div
      className="modal-layer profile-edit-layer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-family-title"
    >
      <button
        type="button"
        className="modal-layer__scrim"
        aria-label="Close add family member"
        onClick={onClose}
      />

      <div className="profile-edit-dialog">
        <header className="profile-edit-dialog__header">
          <div>
            <span>Family care</span>
            <h3 id="add-family-title">Add family member</h3>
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
                <strong>{formatPhone(account?.phone_number)}</strong>
                <small>Linked to this login number</small>
              </div>
            </div>

            <section className="profile-edit-dialog__section">
              <div className="profile-edit-dialog__section-head">
                <UserRound size={14} aria-hidden="true" />
                <h4>Member details</h4>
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
                    placeholder="Family member name"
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
                <SelectField
                  label="Relationship"
                  name="relation"
                  value={form.relation}
                  options={RELATION_OPTIONS}
                  onChange={handleChange}
                />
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
              <div className="profile-edit-dialog__grid">
                <label>
                  <span>City</span>
                  <input
                    name="city"
                    value={form.city}
                    onChange={handleChange}
                    placeholder="City / state"
                    maxLength={CITY_MAX_LENGTH}
                  />
                </label>
                <label>
                  <span>Address</span>
                  <input
                    name="address"
                    value={form.address}
                    onChange={handleChange}
                    placeholder="Street / area"
                    maxLength={ADDRESS_MAX_LENGTH}
                  />
                </label>
              </div>
            </section>

            {error ? (
              <p className="profile-edit-dialog__error" role="alert">
                {error}
              </p>
            ) : null}
          </div>

          <div className="profile-edit-dialog__actions">
            <Button type="button" variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={isSaving}>
              {isSaving ? "Adding…" : "Add member"}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
