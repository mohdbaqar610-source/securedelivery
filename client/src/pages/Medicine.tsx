import React, { useMemo, useState } from "react";
import { Link } from "wouter";
import { addToCart, PageBanner, Shell } from "./Home";
import { PRODUCT_CATALOG, defaultPack, formatUsd, medicineSlug, type Product } from "@shared/products";

export default function MedicinePage() {
  const slug = window.location.pathname.split("/").filter(Boolean).at(-1) || "";
  const products = useMemo(() => PRODUCT_CATALOG.filter((product) => medicineSlug(product.name) === slug), [slug]);
  const requestedStrength = new URLSearchParams(window.location.search).get("strength") || "";
  const [selectedStrength, setSelectedStrength] = useState(requestedStrength);
  const [selectedPills, setSelectedPills] = useState<number>();
  const [toast, setToast] = useState("");

  if (!products.length) return <Shell><PageBanner eyebrow="Categories" title="Medicine not found" text="That medicine link is no longer available in the current catalog." /><section><div className="container state-card"><h2>Product unavailable</h2><Link className="btn btn-primary" href="/all-products">Back to categories →</Link></div></section></Shell>;

  const selectedProduct = products.find((product) => product.description.split(" · ")[0] === selectedStrength) || products[0];
  const selectedVariant = selectedProduct.variants?.find((variant) => variant.pills === selectedPills) || selectedProduct.variants?.[0];
  const activePills = selectedVariant?.pills;
  const strengthLabel = selectedProduct.description.split(" · ")[0];

  const chooseStrength = (strength: string) => {
    const nextProduct = products.find((product) => product.description.split(" · ")[0] === strength);
    if (!nextProduct) return;
    setSelectedStrength(strength);
    setSelectedPills(defaultPack(nextProduct));
  };

  const addPack = (product: Product, pills?: number) => {
    if (!pills) return;
    addToCart(product.id, pills);
    setToast(`${product.name} · ${product.description.split(" · ")[0]} · ${pills} pills added to cart`);
    window.setTimeout(() => setToast(""), 1800);
  };

  return <Shell><PageBanner eyebrow="Categories" title={`${products[0].name} — Select Your Strength`} text="Choose the MG option and pill pack below. The selected USD price is shown before you add the medicine to your cart." /><main className="medicine-detail"><div className="container"><div className="medicine-family-intro"><div><span className="eyebrow">{products.length} strength option{products.length === 1 ? "" : "s"}</span><h2>{products[0].name} pharmacy details</h2><p>Select the exact strength and pill quantity you need. Each option uses the price list amounts shown in USD.</p></div><img src={products[0].imageUrl} alt={`${products[0].name} pharmacy bottle`} /></div><section className="medicine-selector-card"><div className="medicine-selector-heading"><div><span className="eyebrow">Configure your medicine</span><h2>Choose strength and pill pack</h2></div><span className="medicine-selector-count">{products.length} MG option{products.length === 1 ? "" : "s"}</span></div><label className="medicine-strength-field" htmlFor="medicine-strength">Strength / MG<select id="medicine-strength" value={strengthLabel} onChange={(event) => chooseStrength(event.target.value)}>{products.map((product) => { const label = product.description.split(" · ")[0]; return <option key={product.id} value={label}>{label}</option>; })}</select></label><div className="medicine-pack-field"><span className="medicine-field-label">Pill pack</span><div className="medicine-pack-options">{selectedProduct.variants?.map((variant) => <button key={variant.pills} type="button" className={`medicine-pack-option ${variant.pills === activePills ? "selected" : ""}`} aria-pressed={variant.pills === activePills} onClick={() => setSelectedPills(variant.pills)}><span>{variant.pills} pills</span><strong>{formatUsd(variant.price)}</strong></button>)}</div></div><div className="medicine-selection-summary"><div><span>Selected pack</span><strong>{selectedProduct.name} · {strengthLabel} · {activePills} pills</strong></div><strong className="medicine-selection-price">{selectedVariant ? formatUsd(selectedVariant.price) : "—"}</strong><div className="medicine-selection-actions"><button type="button" className="btn btn-primary" disabled={!selectedVariant} onClick={() => addPack(selectedProduct, activePills)}>Add to Cart</button><Link href="/cart" className="btn btn-outline medicine-checkout-link">Proceed to checkout</Link></div></div></section><div className="medicine-detail-note"><span>✓</span><p>Choose another MG option above to see its available pill packs and matching USD price.</p></div></div></main>{toast && <div className="site-toast visible">{toast}</div>}</Shell>;
}
