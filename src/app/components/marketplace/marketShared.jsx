import { useState } from "react"
import { Heart, Plus, Star } from "lucide-react"

export const money = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`

export const isOutOfStock = (product) => Number(product?.stock || 0) <= 0

export function ProductRating({ product }) {
  const rating = Number(product?.rating || 0)
  const reviewCount = Math.max(0, Math.floor(Number(product?.reviewCount || 0)))
  if (rating <= 0 && reviewCount <= 0) return null
  return (
    <p className="product-card__rating" aria-label={`Rated ${rating.toFixed(1)} from ${reviewCount} reviews`}>
      <Star size={12} fill="currentColor" aria-hidden="true" />
      <strong>{rating > 0 ? rating.toFixed(1) : "—"}</strong>
      {reviewCount > 0 ? <span>({reviewCount})</span> : null}
    </p>
  )
}

export function ProductGrid({ products, wishlistIds, busyKey, onWishlist, onAdd, onBuy, onOpen }) {
  return (
    <div className="product-grid">
      {products.map((product) => {
        const wished = wishlistIds.includes(product.productId)
        const outOfStock = isOutOfStock(product)
        return (
          <article className={`product-card${outOfStock ? " is-out-of-stock" : ""}`} key={product.productId}>
            <div className="product-card__image">
              <button
                type="button"
                className="product-card__open"
                aria-label={`View ${product.productName}`}
                onClick={() => onOpen?.(product)}
              >
                <ProductImage product={product} />
              </button>
              {outOfStock ? <span className="product-card__stock">Out of stock</span> : product.category ? <span>{product.category}</span> : null}
              <button
                type="button"
                className={wished ? "product-card__wish is-wished" : "product-card__wish"}
                aria-label={wished ? `Remove ${product.productName} from wishlist` : `Save ${product.productName} to wishlist`}
                aria-pressed={wished}
                disabled={busyKey === `wish-${product.productId}`}
                onClick={() => onWishlist(product)}
              >
                <Heart size={17} fill={wished ? "currentColor" : "none"} />
              </button>
            </div>
            <button
              type="button"
              className="product-card__open product-card__open--text"
              onClick={() => onOpen?.(product)}
            >
              <small>{product.brand || "Marketplace"}</small>
              <h3>{product.productName}</h3>
              <ProductRating product={product} />
            </button>
            <footer>
              <strong>{money(product.price)}</strong>
              <div className="product-card__actions">
                <button
                  type="button"
                  className="product-card__buy"
                  disabled={outOfStock || busyKey === `buy-${product.productId}`}
                  onClick={() => onBuy(product)}
                >
                  {outOfStock ? "Out of stock" : "Buy"}
                </button>
                <button
                  type="button"
                  aria-label={outOfStock ? `${product.productName} is out of stock` : `Add ${product.productName} to cart`}
                  disabled={outOfStock || busyKey === `cart-${product.productId}`}
                  onClick={() => onAdd(product)}
                >
                  <Plus size={18} />
                </button>
              </div>
            </footer>
          </article>
        )
      })}
    </div>
  )
}

export function ProductImage({ product }) {
  const [failed, setFailed] = useState(false)
  if (!product.image || failed) {
    return <div className="product-card__fallback" aria-hidden="true">{product.productName?.slice(0, 1) || "F"}</div>
  }
  return (
    <img
      src={product.image}
      alt={product.productName || "Product"}
      onError={() => setFailed(true)}
    />
  )
}

export function EmptyCopy({ text }) {
  return <p className="market-empty">{text}</p>
}
