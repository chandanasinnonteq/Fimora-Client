import { useCallback, useEffect, useState } from "react"
import { useNavigate, useParams } from "react-router-dom"
import { ArrowLeft, Heart, ShoppingBag } from "lucide-react"
import {
  addToCart,
  getMarketplaceProducts,
  getWishlist,
  toggleWishlist,
} from "../../services/marketplaceService"
import { usePatient } from "../../context/PatientContext"
import { getMarketplacePatientScopeId } from "../../utils/patientCard"
import { PATHS } from "../../paths"
import { Button } from "../ui/Button"
import { Loader } from "../ui/Loader"
import { PageHeading } from "../ui/PageHeading"
import { Toast } from "../ui/Toast"
import { EmptyCopy, ProductImage, ProductRating, isOutOfStock, money } from "./marketShared"

export function ProductDetail() {
  const { productId } = useParams()
  const navigate = useNavigate()
  const { patient } = usePatient()
  const patientId = getMarketplacePatientScopeId(patient)
  const [product, setProduct] = useState(null)
  const [wished, setWished] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState("")
  const [error, setError] = useState("")
  const [toast, setToast] = useState(null)
  const dismissToast = useCallback(() => setToast(null), [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    Promise.all([getMarketplaceProducts(), getWishlist(patientId)])
      .then(([productResult, wishlistResult]) => {
        if (!active) return
        const products = Array.isArray(productResult.data) ? productResult.data : []
        const match = products.find((item) => item.productId === productId) || null
        const wishlist = wishlistResult.data?.[0] || {}
        setProduct(match)
        setWished((wishlist.productIds || []).includes(productId))
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.message || "Could not load this product")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [productId, patientId])

  async function runAction(key, action) {
    try {
      setBusy(key)
      setError("")
      return await action()
    } catch (requestError) {
      setError(requestError.message || "Something went wrong")
      return null
    } finally {
      setBusy("")
    }
  }

  function handleWishlist() {
    if (!product) return
    runAction("wish", async () => {
      const result = await toggleWishlist(product.productId, patientId)
      const next = result.data?.[0]
      if (next) setWished((next.productIds || []).includes(product.productId))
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

  function handleAddToCart() {
    if (!product) return
    if (isOutOfStock(product)) {
      setError("This product is out of stock")
      return
    }
    runAction("cart", async () => {
      await addToCart(product.productId, 1, patientId)
      setToast({
        id: Date.now(),
        message: `${product.productName || "Product"} added to cart`,
        tone: "success",
      })
    })
  }

  const outOfStock = product ? isOutOfStock(product) : false

  const facts = product
    ? [
        product.brand ? ["Brand", product.brand] : null,
        product.genericName ? ["Generic name", product.genericName] : null,
        product.manufacturer ? ["Manufacturer", product.manufacturer] : null,
        product.subcategory ? ["Type", product.subcategory] : null,
        product.strength ? ["Strength", product.strength] : null,
        product.dosageForm ? ["Form", product.dosageForm] : null,
        product.unit ? ["Unit", product.unit] : null,
      ].filter(Boolean)
    : []

  return (
    <>
      <PageHeading
        title={product?.productName || "Product"}
        description="Review this product, then buy it or save it for later."
        action={
          <Button variant="secondary" onClick={() => navigate(PATHS.marketplace)}>
            <ArrowLeft size={17} /> Marketplace
          </Button>
        }
      />

      {error ? <p className="market-note market-note--error" role="alert">{error}</p> : null}
      <Toast toast={toast} onClose={dismissToast} />
      {loading ? <Loader compact label="Loading product" /> : null}

      {!loading && !product ? (
        <EmptyCopy text="This product is not available in the marketplace." />
      ) : null}

      {!loading && product ? (
        <section className="product-detail">
          <div className="product-detail__media">
            <ProductImage product={product} />
          </div>
          <div className="product-detail__body">
            {product.category ? <span>{product.category}</span> : null}
            <h2>{product.productName}</h2>
            {product.brand ? <p className="product-detail__brand">{product.brand}</p> : null}
            <ProductRating product={product} />
            <strong className="product-detail__price">{money(product.price)}</strong>
            {outOfStock ? (
              <p className="market-note market-note--error" role="status">Out of stock</p>
            ) : (
              <p className="market-note" role="status">
                {product.stock === 1 ? "1 unit in stock" : `${product.stock} units in stock`}
              </p>
            )}
            {product.description ? <p>{product.description}</p> : null}
            {product.prescriptionRequired ? (
              <p className="market-note">A prescription may be required for this product.</p>
            ) : null}
            {facts.length ? (
              <ul className="product-detail__facts">
                {facts.map(([label, value]) => (
                  <li key={label}>
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="product-detail__actions">
              <Button
                onClick={() => navigate(`${PATHS.buy}/${product.productId}`)}
                disabled={outOfStock}
              >
                <ShoppingBag size={17} /> {outOfStock ? "Out of stock" : "Buy"}
              </Button>
              <Button
                variant="secondary"
                onClick={handleAddToCart}
                disabled={outOfStock || busy === "cart"}
              >
                {busy === "cart" ? "Adding…" : outOfStock ? "Out of stock" : "Add to cart"}
              </Button>
              <Button variant="secondary" onClick={handleWishlist} disabled={busy === "wish"}>
                <Heart size={17} fill={wished ? "currentColor" : "none"} />
                {wished ? "Saved" : "Wishlist"}
              </Button>
            </div>
          </div>
        </section>
      ) : null}
    </>
  )
}
