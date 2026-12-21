import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  RotateCcw,
  Search,
  ShoppingBag,
} from "lucide-react"
import {
  addToCart,
  getCart,
  getMarketplaceProducts,
  getWishlist,
  toggleWishlist,
} from "../../services/marketplaceService"
import { usePatient } from "../../context/PatientContext"
import { getMarketplacePatientScopeId } from "../../utils/patientCard"
import { PATHS } from "../../paths"
import { Button } from "../ui/Button"
import { FilterSelect } from "../ui/FilterSelect"
import { Loader } from "../ui/Loader"
import { PageHeading } from "../ui/PageHeading"
import { Toast } from "../ui/Toast"
import { EmptyCopy, ProductGrid, isOutOfStock } from "./marketShared"

const SORT_OPTIONS = [
  { value: "featured", label: "Featured" },
  { value: "price-asc", label: "Price: Low to High" },
  { value: "price-desc", label: "Price: High to Low" },
  { value: "rating-desc", label: "Top rated" },
  { value: "reviews-desc", label: "Most reviewed" },
  { value: "name-asc", label: "Name: A to Z" },
]

const AVAILABILITY_OPTIONS = [
  { value: "all", label: "All availability" },
  { value: "in-stock", label: "In stock only" },
]

const PRESCRIPTION_OPTIONS = [
  { value: "all", label: "Any prescription" },
  { value: "otc", label: "No prescription" },
  { value: "rx", label: "Prescription required" },
]

const RATING_OPTIONS = [
  { value: "all", label: "Any rating" },
  { value: "4", label: "4★ & up" },
  { value: "3", label: "3★ & up" },
  { value: "2", label: "2★ & up" },
]

const PRICE_OPTIONS = [
  { value: "all", label: "Any price" },
  { value: "0-199", label: "Under ₹200" },
  { value: "200-499", label: "₹200 – ₹499" },
  { value: "500-999", label: "₹500 – ₹999" },
  { value: "1000+", label: "₹1000 & above" },
]

const DEFAULT_FILTERS = {
  sort: "featured",
  availability: "all",
  prescription: "all",
  brand: "all",
  form: "all",
  rating: "all",
  price: "all",
}

const PAGE_SIZE = 8

const matchesProductSearch = (product, query) => {
  const needle = String(query || "").trim().toLowerCase()
  if (!needle) return true
  const haystack = [
    product.productName,
    product.brand,
    product.genericName,
    product.manufacturer,
    product.category,
    product.subcategory,
    product.description,
    product.strength,
    product.dosageForm,
    product.productId,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
  return haystack.includes(needle)
}

const matchesPriceBand = (product, band) => {
  if (!band || band === "all") return true
  const price = Number(product.price || 0)
  if (band === "0-199") return price < 200
  if (band === "200-499") return price >= 200 && price <= 499
  if (band === "500-999") return price >= 500 && price <= 999
  if (band === "1000+") return price >= 1000
  return true
}

const sortProducts = (list, sort) => {
  const next = [...list]
  if (sort === "price-asc") {
    next.sort((a, b) => Number(a.price || 0) - Number(b.price || 0))
  } else if (sort === "price-desc") {
    next.sort((a, b) => Number(b.price || 0) - Number(a.price || 0))
  } else if (sort === "rating-desc") {
    next.sort((a, b) => {
      const ratingDiff = Number(b.rating || 0) - Number(a.rating || 0)
      if (ratingDiff) return ratingDiff
      return Number(b.reviewCount || 0) - Number(a.reviewCount || 0)
    })
  } else if (sort === "reviews-desc") {
    next.sort((a, b) => {
      const reviewDiff = Number(b.reviewCount || 0) - Number(a.reviewCount || 0)
      if (reviewDiff) return reviewDiff
      return Number(b.rating || 0) - Number(a.rating || 0)
    })
  } else if (sort === "name-asc") {
    next.sort((a, b) =>
      String(a.productName || "").localeCompare(String(b.productName || ""), undefined, {
        sensitivity: "base",
      }),
    )
  }
  return next
}

export function Marketplace() {
  const navigate = useNavigate()
  const { patient } = usePatient()
  const patientId = getMarketplacePatientScopeId(patient)
  const productsSectionRef = useRef(null)
  const searchInputRef = useRef(null)
  const [products, setProducts] = useState([])
  const [wishlistIds, setWishlistIds] = useState([])
  const [cart, setCart] = useState({ items: [], total: 0, count: 0 })
  const [category, setCategory] = useState("All")
  const [searchQuery, setSearchQuery] = useState("")
  const [filters, setFilters] = useState(DEFAULT_FILTERS)
  const [page, setPage] = useState(1)
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState("")
  const [error, setError] = useState("")
  const [toast, setToast] = useState(null)
  const dismissToast = useCallback(() => setToast(null), [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setWishlistIds([])
    setCart({ items: [], total: 0, count: 0 })
    Promise.all([getMarketplaceProducts(), getWishlist(patientId), getCart(patientId)])
      .then(([productResult, wishlistResult, cartResult]) => {
        if (!active) return
        const wishlist = wishlistResult.data?.[0] || {}
        const nextCart = cartResult.data?.[0] || { items: [], total: 0, count: 0 }
        setProducts(Array.isArray(productResult.data) ? productResult.data : [])
        setWishlistIds(wishlist.productIds || [])
        if (nextCart.patientId && patientId && nextCart.patientId !== patientId) return
        setCart(nextCart)
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.message || "Could not load the marketplace")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [patientId])

  const categories = useMemo(() => {
    const names = products.map((product) => product.category).filter(Boolean)
    return ["All", ...new Set(names)]
  }, [products])

  const brandOptions = useMemo(() => {
    const brands = [
      ...new Set(products.map((product) => String(product.brand || "").trim()).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
    return [{ value: "all", label: "All brands" }, ...brands.map((brand) => ({ value: brand, label: brand }))]
  }, [products])

  const formOptions = useMemo(() => {
    const forms = [
      ...new Set(
        products.map((product) => String(product.dosageForm || "").trim()).filter(Boolean),
      ),
    ].sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }))
    return [{ value: "all", label: "All forms" }, ...forms.map((form) => ({ value: form, label: form }))]
  }, [products])

  const filteredProducts = useMemo(() => {
    const minRating =
      filters.rating === "all" ? 0 : Number(filters.rating) || 0

    const filtered = products.filter((product) => {
      if (category !== "All" && product.category !== category) return false
      if (!matchesProductSearch(product, searchQuery)) return false
      if (filters.availability === "in-stock" && isOutOfStock(product)) return false
      if (filters.prescription === "rx" && !product.prescriptionRequired) return false
      if (filters.prescription === "otc" && product.prescriptionRequired) return false
      if (filters.brand !== "all" && String(product.brand || "").trim() !== filters.brand) {
        return false
      }
      if (
        filters.form !== "all" &&
        String(product.dosageForm || "").trim() !== filters.form
      ) {
        return false
      }
      if (minRating > 0 && Number(product.rating || 0) < minRating) return false
      if (!matchesPriceBand(product, filters.price)) return false
      return true
    })

    return sortProducts(filtered, filters.sort)
  }, [products, category, searchQuery, filters])

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)

  useEffect(() => {
    setPage(1)
  }, [category, searchQuery, filters])

  useEffect(() => {
    if (page > totalPages) setPage(totalPages)
  }, [page, totalPages])

  const pagedProducts = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE
    return filteredProducts.slice(start, start + PAGE_SIZE)
  }, [filteredProducts, currentPage])

  const pageNumbers = useMemo(() => {
    const windowSize = Math.min(5, totalPages)
    const start = Math.max(1, Math.min(currentPage - 2, totalPages - windowSize + 1))
    return Array.from({ length: windowSize }, (_, index) => start + index)
  }, [currentPage, totalPages])

  const showingFrom =
    filteredProducts.length === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1
  const showingTo = Math.min(currentPage * PAGE_SIZE, filteredProducts.length)

  const hasActiveSearch = Boolean(String(searchQuery || "").trim())
  const hasActiveFilters =
    hasActiveSearch ||
    category !== "All" ||
    filters.sort !== DEFAULT_FILTERS.sort ||
    filters.availability !== DEFAULT_FILTERS.availability ||
    filters.prescription !== DEFAULT_FILTERS.prescription ||
    filters.brand !== DEFAULT_FILTERS.brand ||
    filters.form !== DEFAULT_FILTERS.form ||
    filters.rating !== DEFAULT_FILTERS.rating ||
    filters.price !== DEFAULT_FILTERS.price

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value }))
  }

  function clearFilters() {
    setSearchQuery("")
    setCategory("All")
    setFilters(DEFAULT_FILTERS)
    setPage(1)
  }

  function handleBrowseProducts() {
    clearFilters()
    const scrollToProducts = () => {
      const target = productsSectionRef.current
      if (!target) return
      target.scrollIntoView({ behavior: "smooth", block: "start" })
      searchInputRef.current?.focus({ preventScroll: true })
    }
    // Products section mounts after loading; retry once if still loading.
    if (loading) {
      window.setTimeout(scrollToProducts, 120)
      return
    }
    scrollToProducts()
  }

  async function runAction(key, action) {
    try {
      setBusyKey(key)
      setError("")
      return await action()
    } catch (requestError) {
      setError(requestError.message || "Something went wrong")
      return null
    } finally {
      setBusyKey("")
    }
  }

  function handleToggleWishlist(product) {
    runAction(`wish-${product.productId}`, async () => {
      const result = await toggleWishlist(product.productId, patientId)
      const next = result.data?.[0]
      if (next) setWishlistIds(next.productIds || [])
      const added = result.description === "Added to wishlist"
      setToast({
        id: Date.now(),
        message: added
          ? `${product.productName || "Product"} added to wishlist`
          : `${product.productName || "Product"} removed from wishlist`,
        tone: "success",
      })
    })
  }

  function handleAddToCart(product) {
    if (isOutOfStock(product)) {
      setError("This product is out of stock")
      return
    }
    runAction(`cart-${product.productId}`, async () => {
      const result = await addToCart(product.productId, 1, patientId)
      const next = result.data?.[0]
      if (next) setCart(next)
      setToast({
        id: Date.now(),
        message: `${product.productName || "Product"} added to cart`,
        tone: "success",
      })
    })
  }

  function handleBuyNow(product) {
    if (isOutOfStock(product)) {
      setError("This product is out of stock")
      return
    }
    navigate(`${PATHS.buy}/${product.productId}`)
  }

  function handleOpen(product) {
    navigate(`${PATHS.productDetail}/${product.productId}`)
  }

  const heroImage = products.find((product) => product.image)?.image || ""

  return (
    <>
      <PageHeading
        title="Marketplace"
        description="Products your care team has made available to buy."
        action={
          <>
            <Button variant="secondary" onClick={() => navigate(PATHS.wishlist)}>
              <Heart size={17} /> Wishlist · {wishlistIds.length}
            </Button>
            <Button variant="secondary" onClick={() => navigate(PATHS.cart)}>
              <ShoppingBag size={17} /> Cart · {cart.count || 0}
            </Button>
          </>
        }
      />

      <section className="market-hero">
        <div>
          <span>From your care provider</span>
          <h2>Shop what is listed for the marketplace.</h2>
          <p>
            Only products marked Marketplace or Both appear here. Save them,
            add them to your cart, or buy them now.
          </p>
          <Button onClick={handleBrowseProducts}>
            Browse products <ArrowRight size={17} />
          </Button>
        </div>
        {heroImage ? <img src={heroImage} alt="" /> : <div className="market-hero__fallback" />}
      </section>

      {error ? <p className="market-note market-note--error" role="alert">{error}</p> : null}
      <Toast toast={toast} onClose={dismissToast} />

      {loading ? <Loader compact label="Loading marketplace" /> : null}

      {!loading ? (
        <div
          id="marketplace-products"
          className="market-products"
          ref={productsSectionRef}
          tabIndex={-1}
        >
          <div className="market-search">
            <label className="market-search__field">
              <Search size={18} aria-hidden="true" />
              <input
                ref={searchInputRef}
                type="search"
                value={searchQuery}
                placeholder="Search products or medicines by name, brand, or type..."
                aria-label="Search marketplace products"
                onChange={(event) => setSearchQuery(event.target.value)}
              />
            </label>
            {hasActiveFilters ? (
              <button
                type="button"
                className="market-search__clear"
                onClick={clearFilters}
              >
                <RotateCcw size={15} aria-hidden="true" />
                Clear filters
              </button>
            ) : null}
          </div>

          <div className="market-filters" aria-label="Marketplace filters">
            <FilterSelect
              id="market-sort"
              className="market-filter"
              label="Sort"
              value={filters.sort}
              options={SORT_OPTIONS}
              onChange={(value) => updateFilter("sort", value)}
            />
            <FilterSelect
              id="market-price"
              className="market-filter"
              label="Price"
              value={filters.price}
              options={PRICE_OPTIONS}
              onChange={(value) => updateFilter("price", value)}
            />
            <FilterSelect
              id="market-rating"
              className="market-filter"
              label="Rating"
              value={filters.rating}
              options={RATING_OPTIONS}
              onChange={(value) => updateFilter("rating", value)}
            />
            <FilterSelect
              id="market-availability"
              className="market-filter"
              label="Availability"
              value={filters.availability}
              options={AVAILABILITY_OPTIONS}
              onChange={(value) => updateFilter("availability", value)}
            />
            <FilterSelect
              id="market-prescription"
              className="market-filter"
              label="Prescription"
              value={filters.prescription}
              options={PRESCRIPTION_OPTIONS}
              onChange={(value) => updateFilter("prescription", value)}
            />
            {brandOptions.length > 1 ? (
              <FilterSelect
                id="market-brand"
                className="market-filter"
                label="Brand"
                value={filters.brand}
                options={brandOptions}
                onChange={(value) => updateFilter("brand", value)}
              />
            ) : null}
            {formOptions.length > 1 ? (
              <FilterSelect
                id="market-form"
                className="market-filter"
                label="Form"
                value={filters.form}
                options={formOptions}
                onChange={(value) => updateFilter("form", value)}
              />
            ) : null}
          </div>

          <div className="category-pills">
            {categories.map((item) => (
              <button
                key={item}
                type="button"
                className={item === category ? "is-active" : ""}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <div className="section-heading">
            <div>
              <span>Marketplace</span>
              <h2>Products for you</h2>
            </div>
            <small className="market-result-count">
              {filteredProducts.length}{" "}
              {filteredProducts.length === 1 ? "product" : "products"}
            </small>
          </div>
          {filteredProducts.length ? (
            <>
              <ProductGrid
                products={pagedProducts}
                wishlistIds={wishlistIds}
                busyKey={busyKey}
                onWishlist={handleToggleWishlist}
                onAdd={handleAddToCart}
                onBuy={handleBuyNow}
                onOpen={handleOpen}
              />
              <div className="market-pagination" aria-label="Marketplace pagination">
                <span>
                  Showing {showingFrom}-{showingTo} of {filteredProducts.length}{" "}
                  {filteredProducts.length === 1 ? "product" : "products"}
                </span>
                <div className="market-pagination__controls">
                  <button
                    type="button"
                    className="market-pagination__btn"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                    aria-label="Previous page"
                  >
                    <ChevronLeft size={16} aria-hidden="true" />
                    Prev
                  </button>
                  {pageNumbers.map((number) => (
                    <button
                      key={number}
                      type="button"
                      className={`market-pagination__btn${
                        number === currentPage ? " is-active" : ""
                      }`}
                      onClick={() => setPage(number)}
                      aria-current={number === currentPage ? "page" : undefined}
                      aria-label={`Page ${number}`}
                    >
                      {number}
                    </button>
                  ))}
                  <button
                    type="button"
                    className="market-pagination__btn"
                    disabled={currentPage >= totalPages}
                    onClick={() =>
                      setPage((current) => Math.min(totalPages, current + 1))
                    }
                    aria-label="Next page"
                  >
                    Next
                    <ChevronRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <EmptyCopy
              text={
                hasActiveFilters
                  ? "No products match your filters. Try adjusting search, price, rating, or category."
                  : "No marketplace products are available yet."
              }
            />
          )}
        </div>
      ) : null}
    </>
  )
}
