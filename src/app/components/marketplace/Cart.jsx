import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { ArrowLeft, Minus, Plus, Trash2 } from "lucide-react"
import { getCart, updateCartItem } from "../../services/marketplaceService"
import { usePatient } from "../../context/PatientContext"
import { getMarketplacePatientScopeId } from "../../utils/patientCard"
import { PATHS } from "../../paths"
import { Button } from "../ui/Button"
import { Loader } from "../ui/Loader"
import { PageHeading } from "../ui/PageHeading"
import { EmptyCopy, ProductImage, isOutOfStock, money } from "./marketShared"

const emptyCart = { items: [], total: 0, count: 0 }

export function Cart() {
  const navigate = useNavigate()
  const { patient } = usePatient()
  const patientId = getMarketplacePatientScopeId(patient)
  const [cart, setCart] = useState(emptyCart)
  const [loading, setLoading] = useState(true)
  const [busyKey, setBusyKey] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    setLoading(true)
    setError("")
    setCart(emptyCart)
    if (!patientId) {
      setLoading(false)
      return () => {
        active = false
      }
    }
    getCart(patientId)
      .then((result) => {
        if (!active) return
        const next = result.data?.[0] || emptyCart
        if (next.patientId && next.patientId !== patientId) return
        setCart(next)
      })
      .catch((requestError) => {
        if (!active) return
        setError(requestError.message || "Could not load the cart")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [patientId])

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

  function handleQuantity(productId, quantity) {
    const item = cart.items.find((entry) => entry.productId === productId)
    if (item && quantity > Number(item.stock || 0)) {
      setError(
        Number(item.stock || 0) <= 0
          ? "This product is out of stock"
          : `Only ${item.stock} units are available in stock`,
      )
      return
    }
    runAction(`qty-${productId}`, async () => {
      const result = await updateCartItem(productId, quantity, patientId)
      const next = result.data?.[0]
      if (next) setCart(next)
    })
  }

  const hasOutOfStock = cart.items.some(
    (item) => isOutOfStock(item) || Number(item.quantity || 0) > Number(item.stock || 0),
  )

  return (
    <>
      <PageHeading
        title="Cart"
        description="Products you are ready to buy."
        action={
          <Button variant="secondary" onClick={() => navigate(PATHS.marketplace)}>
            <ArrowLeft size={17} /> Marketplace
          </Button>
        }
      />

      {error ? <p className="market-note market-note--error" role="alert">{error}</p> : null}
      {loading ? <Loader compact label="Loading cart" /> : null}

      {!loading ? (
        <section className="market-cart">
          {cart.items.length ? (
            <>
              <ul>
                {cart.items.map((item) => {
                  const outOfStock = isOutOfStock(item)
                  const maxQty = Math.max(0, Math.min(20, Number(item.stock || 0)))
                  return (
                  <li key={item.productId}>
                    <ProductImage product={item} />
                    <div>
                      <h3>{item.productName}</h3>
                      <p>{money(item.price)}</p>
                      {outOfStock || item.quantity > maxQty ? (
                        <p className="market-note market-note--error">
                          {outOfStock ? "Out of stock" : `Only ${item.stock} in stock`}
                        </p>
                      ) : null}
                    </div>
                    <div className="market-qty">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.productName}`}
                        disabled={busyKey === `qty-${item.productId}`}
                        onClick={() => handleQuantity(item.productId, item.quantity - 1)}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.productName}`}
                        disabled={
                          busyKey === `qty-${item.productId}` ||
                          outOfStock ||
                          item.quantity >= maxQty
                        }
                        onClick={() => handleQuantity(item.productId, item.quantity + 1)}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    <strong>{money(item.lineTotal)}</strong>
                    <button
                      type="button"
                      aria-label={`Remove ${item.productName}`}
                      disabled={busyKey === `qty-${item.productId}`}
                      onClick={() => handleQuantity(item.productId, 0)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </li>
                  )
                })}
              </ul>
              <footer>
                <div>
                  <span>Total</span>
                  <strong>{money(cart.total)}</strong>
                </div>
                <Button
                  onClick={() => navigate(PATHS.buy)}
                  disabled={hasOutOfStock}
                >
                  {hasOutOfStock ? "Out of stock" : "Buy"}
                </Button>
              </footer>
            </>
          ) : (
            <EmptyCopy text="Your cart is empty. Add a product to buy it." />
          )}
        </section>
      ) : null}
    </>
  )
}
