import { useCallback, useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowLeft } from "lucide-react"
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
import { EmptyCopy, ProductGrid, isOutOfStock } from "./marketShared"

export function Wishlist() {
  const navigate = useNavigate()
  const { patient } = usePatient()
  const patientId = getMarketplacePatientScopeId(patient)
  const [products, setProducts] = useState([])
  const [wishlistIds, setWishlistIds] = useState([])
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState("")
  const [error, setError] = useState("")
  const [toast, setToast] = useState(null)
  const dismissToast = useCallback(() => setToast(null), [])

  useEffect(() => {
    let active = true
    setLoading(true)
    setWishlistIds([])
    Promise.all([getMarketplaceProducts(), getWishlist(patientId)])
      .then(([productResult, wishlistResult]) => {
        if (!active) return
        const wishlist = wishlistResult.data?.[0] || {}
        setProducts(Array.isArray(productResult.data) ? productResult.data : [])
        setWishlistIds(wishlist.productIds || [])
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.message || "Could not load the wishlist")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [patientId])

  const wishlistProducts = useMemo(
    () => products.filter((product) => wishlistIds.includes(product.productId)),
    [products, wishlistIds],
  )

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
      await addToCart(product.productId, 1, patientId)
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

  return (
    <>
      <PageHeading
        title="Wishlist"
        description="Products you saved from the marketplace."
        action={
          <Button variant="secondary" onClick={() => navigate(PATHS.marketplace)}>
            <ArrowLeft size={17} /> Marketplace
          </Button>
        }
      />

      {error ? <p className="market-note market-note--error" role="alert">{error}</p> : null}
      <Toast toast={toast} onClose={dismissToast} />
      {loading ? <Loader compact label="Loading wishlist" /> : null}

      {!loading ? (
        wishlistProducts.length ? (
          <ProductGrid
            products={wishlistProducts}
            wishlistIds={wishlistIds}
            busyKey={busyKey}
            onWishlist={handleToggleWishlist}
            onAdd={handleAddToCart}
            onBuy={handleBuyNow}
            onOpen={handleOpen}
          />
        ) : (
          <EmptyCopy text="Your wishlist is empty. Tap the heart on a product to save it." />
        )
      ) : null}
    </>
  )
}
