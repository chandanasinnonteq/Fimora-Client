import { useEffect, useMemo, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, MapPin, Minus, Plus } from "lucide-react"
import { getCart, getMarketplaceProducts, placeOrder } from "../../services/marketplaceService"
import { usePatient } from "../../context/PatientContext"
import { useAuth } from "../../context/AuthContext"
import { getMarketplacePatientScopeId } from "../../utils/patientCard"
import { PATHS } from "../../paths"
import { Button } from "../ui/Button"
import { Loader } from "../ui/Loader"
import { PageHeading } from "../ui/PageHeading"
import { EmptyCopy, ProductImage, isOutOfStock, money } from "./marketShared"

const RECIPIENT_NAME_MIN_LETTERS = 4
const RECIPIENT_NAME_MAX = 30
const PIN_CODE_LENGTH = 6
const PHONE_LENGTH = 10
/** Pure numeric spam for optional address lines (building / road / etc.). */
const ADDRESS_NUMBER_DIGITS_MAX = 10
/** Longest Indian state/UT name fits in 40 (e.g. Dadra and Nagar Haveli and Daman and Diu). */
const STATE_MAX_LENGTH = 40
const CITY_MAX_LENGTH = 40
const ADDRESS_TEXT_PATTERN = /^[\p{L}\p{N}\s,.\-/'#&]+$/u
/** Letters with optional spaces / . - ' only between name parts (e.g. New Delhi, St. Louis). */
const PLACE_NAME_PATTERN = /^\p{L}+(?:[\s.\-']+\p{L}+)*$/u
const PLACE_MIN_LETTERS = 2
/** Digits only — rejected for house name / number (use 12/45, 12A, or a name). */
const PURE_NUMERIC_PATTERN = /^\d+$/

/** Delivery form fields (order = display order). */
const SHIPPING_FIELDS = [
  { key: "phone", label: "Phone number", placeholder: "10-digit mobile number", inputMode: "tel", autoComplete: "tel-national", required: true },
  { key: "houseName", label: "House name / number", placeholder: "e.g. Sreeragam, 12/45", max: 50, autoComplete: "address-line1", required: true },
  { key: "building", label: "Building / apartment", placeholder: "Building, flat / floor", max: 50, autoComplete: "address-line2" },
  { key: "roadStreet", label: "Road / street", placeholder: "Road / street name", max: 80, autoComplete: "address-line3" },
  { key: "area", label: "Area / locality", placeholder: "Area / locality", max: 60 },
  { key: "city", label: "City", placeholder: "City", max: CITY_MAX_LENGTH, autoComplete: "address-level2", required: true },
  { key: "state", label: "State", placeholder: "State", max: STATE_MAX_LENGTH, autoComplete: "address-level1", required: true },
  { key: "pinCode", label: "PIN code", placeholder: "6-digit PIN code", max: PIN_CODE_LENGTH, inputMode: "numeric", autoComplete: "postal-code", required: true },
  { key: "landmark", label: "Landmark (optional)", placeholder: "Near temple, school, shop…", max: 60, wide: true },
]

const EMPTY_SHIPPING = {
  phone: "",
  houseName: "",
  building: "",
  roadStreet: "",
  area: "",
  landmark: "",
  city: "",
  state: "",
  pinCode: "",
}

const FIELD_BY_KEY = Object.fromEntries(
  SHIPPING_FIELDS.map((field) => [field.key, field]),
)

const digitsOnly = (value) => String(value || "").replace(/\D/g, "")

const sanitizeShippingValue = (key, value) => {
  const raw = String(value || "")
  if (key === "phone") {
    const digits = digitsOnly(raw)
    return (digits.length > PHONE_LENGTH ? digits.slice(-PHONE_LENGTH) : digits)
  }
  if (key === "pinCode") return digitsOnly(raw).slice(0, PIN_CODE_LENGTH)
  const max = FIELD_BY_KEY[key]?.max || 80
  if (key === "city" || key === "state") {
    return raw.replace(/[^\p{L}\s.\-']/gu, "").replace(/\s{2,}/g, " ").slice(0, max)
  }
  return raw.replace(/[^\p{L}\p{N}\s,.\-/'#&]/gu, "").replace(/\s{2,}/g, " ").slice(0, max)
}

const invalidShippingField = (key, value) => {
  const field = FIELD_BY_KEY[key]
  const label = field.label.replace(" (optional)", "")
  const trimmed = String(value || "").trim()
  if (!trimmed) return field.required ? `${label} is required` : ""

  if (key === "phone") {
    if (!/^[6-9]\d{9}$/.test(trimmed) || /^(\d)\1+$/.test(trimmed)) {
      return "Enter a valid 10-digit phone number"
    }
    return ""
  }
  if (key === "pinCode") {
    return /^[1-9]\d{5}$/.test(trimmed) ? "" : "PIN code must be a valid 6-digit number"
  }
  if (key === "city" || key === "state") {
    const maxLength = key === "state" ? STATE_MAX_LENGTH : CITY_MAX_LENGTH
    if (trimmed.length > maxLength) {
      return `${label} cannot exceed ${maxLength} characters`
    }
    const letters = trimmed.match(/\p{L}/gu) || []
    const uniqueLetters = new Set(letters.map((letter) => letter.toLowerCase()))
    const compact = trimmed.replace(/[\s.\-']/gu, "")
    if (!PLACE_NAME_PATTERN.test(trimmed) || letters.length < PLACE_MIN_LETTERS) {
      return `Enter a valid ${label.toLowerCase()}`
    }
    if (uniqueLetters.size < 2) {
      return `${label} cannot be the same letter repeated`
    }
    // Reject long runs like aaaaaaaaa while still allowing normal names.
    if (/(.)\1{3,}/u.test(compact)) {
      return `${label} looks invalid. Enter a real ${label.toLowerCase()} name`
    }
    return ""
  }
  if (!ADDRESS_TEXT_PATTERN.test(trimmed) || !/[\p{L}\p{N}]/u.test(trimmed)) {
    return `${label} can only contain letters, numbers, spaces, and , . - / ' # &`
  }
  if (
    key === "houseName" ||
    key === "building" ||
    key === "roadStreet" ||
    key === "area" ||
    key === "landmark"
  ) {
    const compact = trimmed.replace(/[\s,.\-/'#&]/gu, "")
    const noSpace = trimmed.replace(/\s+/g, "")
    const letters = trimmed.match(/\p{L}/gu) || []
    const digits = trimmed.match(/\p{N}/gu) || []
    // House / building / road must not be digits alone (e.g. 111).
    if (
      (key === "houseName" || key === "building" || key === "roadStreet") &&
      PURE_NUMERIC_PATTERN.test(trimmed)
    ) {
      if (key === "houseName") {
        return "Enter a valid house name / number (e.g. Sreeragam, 12/45)"
      }
      if (key === "building") {
        return "Enter a valid building / apartment (e.g. B-302, Flat 12)"
      }
      return "Enter a valid road / street (e.g. MG Road, 1st Cross)"
    }
    // Reject spam like 1111111111111111111##&, aaaaaaaaa, or #####################################F.
    // Check raw (incl. punctuation) so runs of # are not hidden by stripping.
    const mostlySymbols =
      compact.length > 0 &&
      noSpace.length >= 5 &&
      compact.length / noSpace.length < 0.4
    if (
      !compact ||
      /^(.)\1{3,}$/u.test(compact) ||
      (/^\d+$/.test(compact) && compact.length > ADDRESS_NUMBER_DIGITS_MAX) ||
      /(.)\1{4,}/u.test(compact) ||
      /(.)\1{3,}/u.test(noSpace) ||
      mostlySymbols
    ) {
      return `Enter a valid ${label.toLowerCase()}`
    }
    // Landmark / area need real text — not digits and symbols alone.
    if (
      (key === "landmark" || key === "area") &&
      (letters.length < PLACE_MIN_LETTERS || digits.length > letters.length * 2)
    ) {
      return `Enter a valid ${label.toLowerCase()}`
    }
  }
  return ""
}

const validateShipping = (values) => {
  const errors = {}
  for (const field of SHIPPING_FIELDS) {
    const message = invalidShippingField(field.key, values[field.key])
    if (message) errors[field.key] = message
  }
  return errors
}

const profileToShipping = (profile, phone = "") => ({
  phone: sanitizeShippingValue("phone", phone),
  houseName: sanitizeShippingValue("houseName", profile?.house_name),
  building: sanitizeShippingValue("building", profile?.building),
  roadStreet: sanitizeShippingValue("roadStreet", profile?.road_street),
  area: sanitizeShippingValue("area", profile?.address),
  landmark: sanitizeShippingValue("landmark", profile?.landmark),
  city: sanitizeShippingValue("city", profile?.city),
  state: "",
  pinCode: sanitizeShippingValue("pinCode", profile?.pin_code),
})

const hasProfileAddress = (profile) =>
  Boolean(
    profile &&
      [profile.house_name, profile.building, profile.road_street, profile.address, profile.city, profile.pin_code]
        .some((part) => String(part || "").trim()),
  )

const formatShippingAddress = (values) =>
  [
    values.houseName,
    values.building,
    values.roadStreet,
    values.area,
    values.landmark,
    values.city,
    [values.state, values.pinCode].filter(Boolean).join(" - "),
  ]
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(", ")

const sanitizeRecipientName = (value) =>
  String(value || "")
    .replace(/[^\p{L}\s'.\-]/gu, "")
    .replace(/\s+/g, " ")
    .slice(0, RECIPIENT_NAME_MAX)

const normalizeRecipientName = (value) => {
  let cleaned = sanitizeRecipientName(value).trim()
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

const invalidRecipientName = (value) => {
  const raw = String(value || "").trim()
  if (!raw) return "Recipient name is required"
  if (!/[\p{L}]/u.test(raw)) {
    return "Recipient name cannot contain only special characters"
  }
  const normalized = normalizeRecipientName(raw)
  if (!normalized) {
    return "Recipient name cannot contain only special characters"
  }
  if (!/^\p{L}+(?:[\s'.\-]\p{L}+)*$/u.test(normalized)) {
    return "Recipient name can only contain letters, with spaces, hyphens, apostrophes, or periods between name parts"
  }
  const letters = normalized.match(/\p{L}/gu) || []
  if (letters.length < RECIPIENT_NAME_MIN_LETTERS) {
    return `Recipient name must contain at least ${RECIPIENT_NAME_MIN_LETTERS} letters`
  }
  if (normalized.length > RECIPIENT_NAME_MAX) {
    return `Recipient name can be at most ${RECIPIENT_NAME_MAX} characters`
  }
  const uniqueLetters = new Set(letters.map((letter) => letter.toLowerCase()))
  if (uniqueLetters.size < 2) {
    return "Recipient name cannot be the same letter repeated"
  }
  // Reject long runs like aaaaa while still allowing names such as Anna / Hannah.
  if (/(.)\1{3,}/u.test(letters.join("").toLowerCase())) {
    return "Recipient name looks invalid. Enter a real name"
  }
  return null
}

export function Buy() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const { patient } = usePatient()
  const patientId = getMarketplacePatientScopeId(patient)
  const fromCart = !productId
  const [lines, setLines] = useState([])
  const [quantity, setQuantity] = useState(1)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const [order, setOrder] = useState(null)
  const [fulfilment, setFulfilment] = useState("Delivery")
  const { currentUser } = useAuth()
  const [addressSource, setAddressSource] = useState("custom")
  const [shipping, setShipping] = useState(EMPTY_SHIPPING)
  const [shippingErrors, setShippingErrors] = useState({})
  const [recipientName, setRecipientName] = useState("")
  const [recipientNameError, setRecipientNameError] = useState("")

  const profileHasAddress = hasProfileAddress(patient?.healthProfile)
  const profilePhone = useMemo(
    () =>
      sanitizeShippingValue(
        "phone",
        patient?.healthProfile?.phone_number || currentUser?.phone_number || "",
      ),
    [patient?.healthProfile?.phone_number, currentUser?.phone_number],
  )
  const profileShipping = useMemo(
    () => profileToShipping(patient?.healthProfile, profilePhone),
    [patient?.healthProfile, profilePhone],
  )
  const defaultRecipientName = useMemo(
    () => normalizeRecipientName(patient?.name || patient?.full_name || ""),
    [patient?.name, patient?.full_name],
  )

  useEffect(() => {
    setShippingErrors({})
    if (!profileHasAddress) {
      setAddressSource("custom")
      setShipping({ ...EMPTY_SHIPPING, phone: profilePhone })
      return
    }
    setAddressSource("profile")
    setShipping(profileShipping)
  }, [profileHasAddress, profileShipping, profilePhone, patientId])

  useEffect(() => {
    if (!defaultRecipientName) return
    setRecipientName((current) =>
      current.trim() ? current : defaultRecipientName,
    )
  }, [defaultRecipientName, patientId])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    const load = fromCart
      ? getCart(patientId).then((result) => result.data?.[0]?.items || [])
      : getMarketplaceProducts().then((result) => {
          const products = Array.isArray(result.data) ? result.data : []
          const product = products.find((item) => item.productId === productId)
          return product ? [{ ...product, quantity: 1 }] : []
        })

    load
      .then((nextLines) => {
        if (!active) return
        setLines(nextLines)
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.message || "Could not load this purchase")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [fromCart, productId, patientId])

  const reviewLines = fromCart
    ? lines
    : lines.map((line) => ({
        ...line,
        quantity,
        lineTotal: Number((line.price * quantity).toFixed(2)),
      }))
  const total = reviewLines.reduce((sum, line) => sum + Number(line.lineTotal || line.price * line.quantity || 0), 0)
  const hasOutOfStock = reviewLines.some(
    (line) => isOutOfStock(line) || Number(line.quantity || 0) > Number(line.stock || 0),
  )
  const maxBuyQuantity = Math.max(1, Math.min(20, Number(lines[0]?.stock || 20)))
  const trimmedShipping = Object.fromEntries(
    Object.entries(shipping).map(([key, value]) => [key, String(value || "").trim()]),
  )
  const trimmedAddress = formatShippingAddress(trimmedShipping)
  const trimmedRecipientName = recipientName.trim()
  const needsShippingAddress = fulfilment === "Delivery"
  const shippingIncomplete =
    needsShippingAddress &&
    Boolean(
      invalidRecipientName(trimmedRecipientName) ||
        Object.keys(validateShipping(trimmedShipping)).length,
    )

  async function refreshPurchaseLines(requestedQuantity = quantity) {
    if (fromCart) {
      const result = await getCart(patientId)
      const nextLines = result.data?.[0]?.items || []
      setLines(nextLines)
      return { lines: nextLines, quantity: requestedQuantity }
    }
    const result = await getMarketplaceProducts()
    const products = Array.isArray(result.data) ? result.data : []
    const product = products.find((item) => item.productId === productId)
    if (!product) {
      setLines([])
      return { lines: [], quantity: requestedQuantity }
    }
    const available = Math.max(0, Number(product.stock || 0))
    const nextQuantity =
      available <= 0
        ? requestedQuantity
        : Math.min(Math.max(1, requestedQuantity), Math.min(20, available))
    const nextLines = [{ ...product, quantity: nextQuantity }]
    setLines(nextLines)
    setQuantity(nextQuantity)
    return { lines: nextLines, quantity: nextQuantity }
  }

  function handleAddressSourceChange(nextSource) {
    setAddressSource(nextSource)
    setShippingErrors({})
    if (nextSource === "profile" && profileHasAddress) {
      setShipping((current) => ({ ...profileShipping, state: current.state }))
    } else {
      setShipping((current) => ({ ...EMPTY_SHIPPING, phone: current.phone }))
    }
  }

  function handleRecipientNameChange(value) {
    const raw = String(value || "").slice(0, RECIPIENT_NAME_MAX)
    // Keep symbol-only input visible so validation can explain why it's rejected.
    if (raw.trim() && !/[\p{L}]/u.test(raw)) {
      setRecipientName(raw)
      setRecipientNameError("Recipient name cannot contain only special characters")
      return
    }
    const next = sanitizeRecipientName(raw)
    setRecipientName(next)
    setRecipientNameError(next.trim() ? invalidRecipientName(next) || "" : "")
  }

  function handleShippingFieldChange(key, value) {
    const next = sanitizeShippingValue(key, value)
    if (key !== "phone" && key !== "state") setAddressSource("custom")
    setShipping((current) => ({ ...current, [key]: next }))
    setShippingErrors((current) => {
      // Validate address / place fields live so invalid values are rejected immediately.
      if (
        key === "houseName" ||
        key === "building" ||
        key === "roadStreet" ||
        key === "area" ||
        key === "landmark" ||
        key === "city" ||
        key === "state"
      ) {
        const message = next.trim() ? invalidShippingField(key, next) : ""
        return { ...current, [key]: message }
      }
      if (!current[key]) return current
      const message = next.trim() ? invalidShippingField(key, next) : ""
      return { ...current, [key]: message }
    })
  }

  function handleShippingFieldBlur(key) {
    const message = invalidShippingField(key, shipping[key])
    setShippingErrors((current) => ({ ...current, [key]: message }))
  }

  async function handlePlaceOrder() {
    try {
      setBusy(true)
      setError("")
      setRecipientNameError("")
      setShippingErrors({})

      if (needsShippingAddress) {
        const nameError = invalidRecipientName(trimmedRecipientName)
        const fieldErrors = validateShipping(trimmedShipping)
        const firstFieldError = Object.values(fieldErrors)[0] || ""
        if (nameError || firstFieldError) {
          setRecipientNameError(nameError || "")
          setShippingErrors(fieldErrors)
          setError(nameError || firstFieldError)
          return
        }
      }

      // Re-check live stock immediately before checkout.
      const latest = await refreshPurchaseLines(quantity)
      const review = fromCart
        ? latest.lines
        : latest.lines.map((line) => ({
            ...line,
            quantity: latest.quantity,
            lineTotal: Number((line.price * latest.quantity).toFixed(2)),
          }))
      const blocked = review.some(
        (line) => isOutOfStock(line) || Number(line.quantity || 0) > Number(line.stock || 0),
      )
      if (blocked || !review.length) {
        setError(
          !review.length
            ? "This product is not available to buy."
            : "One or more products are out of stock and cannot be purchased",
        )
        return
      }

      const normalizedName = normalizeRecipientName(trimmedRecipientName)
      const result = await placeOrder(
        {
          ...(fromCart
            ? { fromCart: true }
            : { productId, quantity: latest.quantity }),
          fulfilment,
          recipientName: fulfilment === "Delivery" ? normalizedName : "",
          address:
            fulfilment === "Delivery"
              ? trimmedAddress
              : "Pharmacy counter pickup",
          ...(fulfilment === "Delivery" ? { shipping: trimmedShipping } : {}),
        },
        patientId,
      )
      setOrder(result.data?.[0] || null)
    } catch (requestError) {
      // Stock may have changed after another purchase — refresh lines for the next attempt.
      try {
        await refreshPurchaseLines(quantity)
      } catch {
        /* keep original error */
      }
      setError(requestError.message || "Could not place the order")
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeading
        title="Buy"
        description={order ? "Your order is placed." : "Review this purchase before you place the order."}
        action={
          <Button variant="secondary" onClick={() => navigate(fromCart ? PATHS.cart : PATHS.marketplace)}>
            <ArrowLeft size={17} /> {fromCart ? "Cart" : "Marketplace"}
          </Button>
        }
      />

      {error ? <p className="market-note market-note--error" role="alert">{error}</p> : null}
      {loading ? <Loader compact label="Loading purchase" /> : null}

      {!loading && order ? (
        <section className="market-order">
          <span>Order {order.orderId}</span>
          <h2>Your order is placed.</h2>
          <ul>
            {order.items.map((item) => (
              <li key={item.productId}>
                <span>{item.productName} × {item.quantity}</span>
                <strong>{money(item.unitPrice * item.quantity)}</strong>
              </li>
            ))}
          </ul>
          <p>Total {money(order.total)}</p>
          <div className="market-order__shipping">
            <strong>{order.fulfilment || fulfilment}</strong>
            {order.recipientName || trimmedRecipientName ? (
              <span>{order.recipientName || trimmedRecipientName}</span>
            ) : null}
            <span>{order.address || trimmedAddress || "—"}</span>
            {order.shipping?.phone || trimmedShipping.phone ? (
              <span>Phone: {order.shipping?.phone || trimmedShipping.phone}</span>
            ) : null}
          </div>
          <Button onClick={() => navigate(PATHS.marketplace)}>Back to products</Button>
        </section>
      ) : null}

      {!loading && !order ? (
        reviewLines.length ? (
          <section className="market-cart">
            <ul>
              {reviewLines.map((item) => (
                <li key={item.productId}>
                  <ProductImage product={item} />
                  <div>
                    <h3>{item.productName}</h3>
                    <p>{money(item.price)}</p>
                  </div>
                  {fromCart ? (
                    <span className="market-qty">{item.quantity}</span>
                  ) : (
                    <div className="market-qty">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.productName}`}
                        disabled={quantity <= 1 || isOutOfStock(item)}
                        onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.productName}`}
                        disabled={isOutOfStock(item) || quantity >= maxBuyQuantity}
                        onClick={() => setQuantity((current) => Math.min(maxBuyQuantity, current + 1))}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  )}
                  <strong>{money(item.lineTotal || item.price * item.quantity)}</strong>
                  {isOutOfStock(item) || Number(item.quantity || 0) > Number(item.stock || 0) ? (
                    <p className="market-note market-note--error">
                      {isOutOfStock(item) ? "Out of stock" : `Only ${item.stock} in stock`}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>

            <div className="market-shipping" aria-label="Shipping details">
              <div className="market-shipping__head">
                <MapPin size={16} aria-hidden="true" />
                <h3>Shipping</h3>
              </div>

              <div className="market-shipping__options" role="radiogroup" aria-label="Fulfilment method">
                <label className={`market-shipping__option${fulfilment === "Delivery" ? " is-active" : ""}`}>
                  <input
                    type="radio"
                    name="fulfilment"
                    value="Delivery"
                    checked={fulfilment === "Delivery"}
                    onChange={() => setFulfilment("Delivery")}
                  />
                  <span>Delivery</span>
                </label>
                <label className={`market-shipping__option${fulfilment === "Pickup" ? " is-active" : ""}`}>
                  <input
                    type="radio"
                    name="fulfilment"
                    value="Pickup"
                    checked={fulfilment === "Pickup"}
                    onChange={() => setFulfilment("Pickup")}
                  />
                  <span>Pickup</span>
                </label>
              </div>

              {fulfilment === "Delivery" ? (
                <>
                  <label className="market-shipping__field">
                    <span>Recipient name</span>
                    <input
                      type="text"
                      value={recipientName}
                      maxLength={RECIPIENT_NAME_MAX}
                      placeholder="Full name of the person receiving the order"
                      aria-label="Recipient name"
                      aria-invalid={Boolean(recipientNameError)}
                      onChange={(event) => handleRecipientNameChange(event.target.value)}
                      onBlur={() =>
                        setRecipientNameError(
                          invalidRecipientName(recipientName) || "",
                        )
                      }
                    />
                    <small className={recipientNameError ? "is-error" : undefined}>
                      {normalizeRecipientName(recipientName).length}/{RECIPIENT_NAME_MAX}
                      {recipientNameError
                        ? ` · ${recipientNameError}`
                        : " · enter a real name"}
                    </small>
                  </label>

                  {profileHasAddress ? (
                    <label className="market-shipping__field">
                      <span>Address</span>
                      <select
                        value={addressSource}
                        aria-label="Choose shipping address"
                        onChange={(event) => handleAddressSourceChange(event.target.value)}
                      >
                        <option value="profile">Use profile address</option>
                        <option value="custom">Enter a different address</option>
                      </select>
                    </label>
                  ) : null}

                  <div className="market-shipping__grid">
                    {SHIPPING_FIELDS.map((field) => (
                      <label
                        key={field.key}
                        className={`market-shipping__field${field.wide ? " market-shipping__field--wide" : ""}`}
                      >
                        <span>{field.label}</span>
                        <input
                          type="text"
                          name={field.key}
                          value={shipping[field.key]}
                          maxLength={field.key === "phone" ? PHONE_LENGTH : field.max}
                          placeholder={field.placeholder}
                          inputMode={field.inputMode}
                          autoComplete={field.autoComplete}
                          aria-label={field.label}
                          aria-invalid={Boolean(shippingErrors[field.key])}
                          onChange={(event) => handleShippingFieldChange(field.key, event.target.value)}
                          onBlur={() => handleShippingFieldBlur(field.key)}
                        />
                        {shippingErrors[field.key] ? (
                          <small className="is-error">{shippingErrors[field.key]}</small>
                        ) : null}
                      </label>
                    ))}
                  </div>
                </>
              ) : (
                <p className="market-shipping__pickup">
                  Collect from the pharmacy counter. No shipping address needed.
                </p>
              )}
            </div>

            <footer>
              <div>
                <span>Total</span>
                <strong>{money(total)}</strong>
              </div>
              <Button
                onClick={handlePlaceOrder}
                disabled={busy || hasOutOfStock || shippingIncomplete}
              >
                {busy
                  ? "Placing order…"
                  : hasOutOfStock
                    ? "Out of stock"
                    : shippingIncomplete
                      ? "Complete shipping details"
                      : "Buy"}
              </Button>
            </footer>
          </section>
        ) : (
          <EmptyCopy text={fromCart ? "Your cart is empty. Add a product to buy it." : "This product is not available to buy."} />
        )
      ) : null}
    </>
  )
}
