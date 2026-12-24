"use client";

import { useState } from "react";
import { ShoppingBag, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { useCart } from "@/lib/cart-context";
import type { Product, ProductVariant } from "@/types/database";
import { BackInStockForm } from "./back-in-stock-form";

export function AddToCart({ product, variants }: { product: Product; variants: ProductVariant[] }) {
  const { addItem } = useCart();
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [quantity, setQuantity] = useState(1);

  const sizes = ["6-9", "10-13"] as const;

  function getVariant(size: string) {
    return variants.find((v) => v.size === size);
  }

  const selectedVariant = selectedSize ? getVariant(selectedSize) : null;
  const selectedOutOfStock = selectedVariant ? selectedVariant.stock_quantity < 1 : false;
  const allSoldOut = variants.length > 0 && variants.every((v) => v.stock_quantity < 1);

  function handleAdd() {
    if (!selectedSize) { toast.error("Please select a size"); return; }
    if (!selectedVariant || selectedVariant.stock_quantity < 1) { toast.error("This size is out of stock"); return; }
    addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      productName: product.name,
      size: selectedSize,
      price: product.price,
      compareAtPrice: product.compare_at_price,
      imageUrl: product.image_urls?.[0] ?? null,
      quantity,
    });
    toast.success(`${product.name} (Size ${selectedSize}) added to cart`);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <style>{`
        @media (max-width: 640px) {
          .qty-stepper { width: 100% !important; }
          .qty-stepper .qty-btn { flex: 1; }
          .qty-stepper .qty-num { flex: 1; }
        }
      `}</style>

      {allSoldOut && (
        <div style={{ background: "#fff", color: "#06150C", borderRadius: 10, padding: "14px 16px" }}>
          <p style={{ fontWeight: 700, fontSize: 18, margin: 0 }}>SOLD OUT</p>
          <p style={{ fontSize: 15, margin: "4px 0 0", color: "#35503a" }}>Pick a size below and we will email you when it is back.</p>
        </div>
      )}

      {/* Size selector */}
      <div>
        <p style={{ fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)", marginBottom: 12 }}>
          Size
        </p>
        <div style={{ display: "flex", gap: 10 }}>
          {sizes.map((size) => {
            const variant = getVariant(size);
            const outOfStock = !variant || variant.stock_quantity < 1;
            const selected = selectedSize === size;
            return (
              <button
                key={size}
                onClick={() => setSelectedSize(size)}
                style={{
                  flex: 1, minHeight: 48, borderRadius: 10,
                  border: `1px solid ${selected ? "#1f6b2a" : outOfStock ? "rgba(10,42,21,0.13)" : "rgba(10,42,21,0.16)"}`,
                  background: selected ? "rgba(31,107,42,0.12)" : "transparent",
                  color: outOfStock ? "rgba(10,42,21,0.72)" : selected ? "#1f6b2a" : "#0a2a15",
                  fontSize: 15, fontWeight: 700,
                  cursor: outOfStock ? "not-allowed" : "pointer",
                  position: "relative", transition: "all 0.15s",
                }}
              >
                {size}
                {outOfStock && (
                  <span style={{ display: "block", fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.8)", marginTop: 1 }}>
                    SOLD OUT
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div style={{ marginTop: 10 }}>
          <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", marginBottom: 4 }}>US shoe sizes</p>
          <p style={{ fontSize: 14, color: "rgba(10,42,21,0.72)", lineHeight: 1.5 }}>
            6-9 fits US 6 to 10.5. 10-13 fits US 11 to 14.
          </p>
        </div>
      </div>

      {/* Back in stock form if out of stock */}
      {selectedSize && selectedOutOfStock && selectedVariant && (
        <BackInStockForm productId={product.id} variantId={selectedVariant.id} size={selectedSize} />
      )}

      {/* Quantity + Add button */}
      {(!selectedSize || !selectedOutOfStock) && (
        <>
          {/* Quantity */}
          <div>
            <p style={{ fontSize: 14, fontWeight: 700, color: "rgba(10,42,21,0.72)", marginBottom: 12 }}>
              Quantity
            </p>
            <div className="qty-stepper" style={{ display: "flex", alignItems: "center", gap: 0, width: "fit-content", border: "1px solid rgba(10,42,21,0.13)", borderRadius: 10 }}>
              <button
                className="qty-btn"
                onClick={() => setQuantity(Math.max(1, quantity - 1))}
                style={{
                  width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center",
                  background: "transparent", border: "none", cursor: "pointer",
                  color: quantity <= 1 ? "rgba(10,42,21,0.72)" : "#0a2a15", borderRadius: "9px 0 0 9px",
                }}
              >
                <Minus style={{ width: 14, height: 14 }} />
              </button>
              <span className="qty-num" style={{ width: 36, textAlign: "center", fontSize: 15, fontWeight: 700, color: "#0a2a15", userSelect: "none" }}>
                {quantity}
              </span>
              <button
                className="qty-btn"
                onClick={() => setQuantity(Math.min(10, quantity + 1))}
                style={{
                  width: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "center",
                  background: "transparent", border: "none", cursor: "pointer",
                  color: "#0a2a15", borderRadius: "0 9px 9px 0",
                }}
              >
                <Plus style={{ width: 14, height: 14 }} />
              </button>
            </div>
          </div>

          {/* Add to cart button */}
          <button
            onClick={handleAdd}
            disabled={!selectedSize}
            style={{
              width: "100%", height: 58,
              background: selectedSize ? "#0a2a15" : "rgba(10,42,21,0.12)",
              color: selectedSize ? "#ffffff" : "rgba(10,42,21,0.72)",
              border: "none", borderRadius: 999,
              fontSize: 15, fontWeight: 700,
              cursor: selectedSize ? "pointer" : "not-allowed",
              display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
              transition: "background 0.2s",
            }}
            onMouseEnter={(e) => { if (selectedSize) e.currentTarget.style.background = "#1f6b2a"; }}
            onMouseLeave={(e) => { if (selectedSize) e.currentTarget.style.background = "#0a2a15"; }}
          >
            <ShoppingBag style={{ width: 18, height: 18 }} />
            {selectedSize
              ? `Add to cart: $${((product.price * quantity) / 100).toFixed(2)} NZD`
              : "Pick a size"}
          </button>
        </>
      )}
    </div>
  );
}
