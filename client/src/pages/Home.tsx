import React, { useEffect, useMemo, useState } from "react";
// Style reminder: Quiet Apothecary Editorial — deep forest green, warm ivory/sand, amber rules, DM Serif + Manrope, asymmetric editorial rhythm.
import { Link } from "wouter";
import { Menu, Search, ShoppingCart, UserRound } from "lucide-react";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { PRODUCT_CATALOG, PRODUCT_BY_ID, defaultPack, formatUsd, medicineSlug, priceForPack, type Product } from "@shared/products";
import { productsForView } from "@shared/catalogViews";
import type { OrderLineItem, TrackingEvent, TrackedOrder } from "@shared/orders";

// The space in the import path above is normalized below by TypeScript's resolver-safe alias.
const AUTH_HOOK = useAuth;
type OrderLine = OrderLineItem;
type TrackingEntry = TrackingEvent;
type OrderRecord = TrackedOrder;

function TrackingPanel({ order }: { order: OrderRecord }) {
  const timeline = Array.isArray(order.statusTimeline) && order.statusTimeline.length ? order.statusTimeline as TrackingEntry[] : [{ status: "placed", label: "Order placed", note: "We received your order.", at: order.placedAt }];
  const currentIndex = TRACKING_STEPS.indexOf(order.status);
  const isCancelled = order.status === "cancelled";
  return <article className="order-card order-card-expanded"><div className="order-card-header"><div><span className={`status-pill status-${order.status}`}>{trackingLabel(order.status)}</span><h3>{order.orderNumber}</h3><p>{order.lineItems.length} line item{order.lineItems.length === 1 ? "" : "s"} · Last updated {new Date(order.lastUpdatedAt ?? order.placedAt).toLocaleString()}</p></div><strong>{money(order.totalAmount)}</strong></div><div className="order-line-items">{order.lineItems.map((item) => <div className="order-line-item" key={`${item.productId}-${item.packSize ?? "default"}`}><span>{item.name}{item.packSize ? ` · ${item.packSize} pills` : ""} × {item.quantity}</span><strong>{money(item.lineTotal)}</strong></div>)}</div><div className="tracking-progress" aria-label={`Delivery status: ${trackingLabel(order.status)}`}>{TRACKING_STEPS.map((step, index) => <div className={`tracking-step ${!isCancelled && index <= currentIndex ? "complete" : ""} ${step === order.status ? "current" : ""}`} key={step}><span className="tracking-dot">{!isCancelled && index < currentIndex ? "✓" : index + 1}</span><span>{trackingLabel(step)}</span></div>)}{isCancelled && <div className="tracking-step cancelled current"><span className="tracking-dot">!</span><span>Cancelled</span></div>}</div><div className="tracking-events">{timeline.slice().sort((a, b) => b.at - a.at).map((event, index) => <div className={`tracking-event ${index === 0 ? "latest" : ""}`} key={`${event.status}-${event.at}-${index}`}><span className="event-dot" /><div><strong>{event.label}</strong><p>{event.note || "Status updated by the fulfilment team."}</p><time dateTime={new Date(event.at).toISOString()}>{new Date(event.at).toLocaleString()}</time></div></div>)}</div>{order.trackingNumber && <div className="tracking-number"><span>Tracking number</span><strong>{order.trackingNumber}</strong>{order.trackingUrl && <a href={order.trackingUrl} target="_blank" rel="noreferrer">Open carrier link ↗</a>}</div>}</article>; 
}
const TRACKING_STEPS = ["placed", "processing", "shipped", "delivered"];
const trackingLabel = (status: string) => ({ placed: "Order placed", processing: "Being prepared", shipped: "On the way", delivered: "Delivered", cancelled: "Cancelled" }[status] || status);

const CART_KEY = "securedelivery-cart-v2";
type CartEntry = { productId: string; quantity: number; packSize?: number };
type ProfileForm = { fullName: string; email: string; phone: string; addressLine: string; city: string; postalCode: string };
type OrderRequestForm = {
  customerName: string;
  paymentMethod: "Bitcoin" | "Zelle" | "Venmo" | "Western Union" | "Credit Card";
  customerEmail: string;
  customerPhone: string;
  addressLine: string;
  city: string;
  postalCode: string;
  shippingAddressLine: string;
  shippingCity: string;
  shippingPostalCode: string;
  shippingEmail: string;
  medicineNumber: string;
  medicineExpiry: string;
  medicineSerialCode: string;
};

const CHRISTMAS_COUPON = "CHRISTMAS10";

const readCart = (): CartEntry[] => {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is CartEntry => Boolean(item && typeof item.productId === "string" && PRODUCT_BY_ID[item.productId] && Number.isInteger(item.quantity) && item.quantity > 0 && (!item.packSize || PRODUCT_BY_ID[item.productId].variants?.some((variant) => variant.pills === item.packSize)))) : [];
  } catch {
    return [];
  }
};
const writeCart = (cart: CartEntry[]) => localStorage.setItem(CART_KEY, JSON.stringify(cart.filter((item) => PRODUCT_BY_ID[item.productId] && item.quantity > 0)));
const money = formatUsd;
const priceLabel = (product: Product, packSize?: number) => money(priceForPack(product, packSize));
const totalItems = (cart: CartEntry[]) => cart.reduce((sum, item) => sum + item.quantity, 0);
const formatMedicineExpiry = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 4);
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
};
export function orderRequestErrorMessage(error: unknown) {
  const fallback = "We couldn't send your order request. Please check your details and try again.";
  const raw = error instanceof Error ? error.message : "";
  try {
    const issues = JSON.parse(raw) as Array<{ path?: string[]; message?: string }>;
    const phoneIssue = Array.isArray(issues) && issues.find((issue) => issue.path?.includes("customerPhone"));
    if (phoneIssue) return "Enter a valid phone number with 7–15 digits, for example +1 (555) 123-4567.";
  } catch { /* keep the friendly fallback below */ }
  if (/customerPhone|phone number|valid phone/i.test(raw)) return "Enter a valid phone number with 7–15 digits, for example +1 (555) 123-4567.";
  return fallback;
}

function FooterLink({ href, children, className, ariaLabel }: { href: string; children: React.ReactNode; className?: string; ariaLabel?: string }) {
  const navigate = (event: React.MouseEvent<HTMLAnchorElement>) => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.history.pushState({}, "", href);
    window.dispatchEvent(new Event("popstate"));
  };
  return <Link href={href} className={className} aria-label={ariaLabel} onClick={navigate}>{children}</Link>;
}

function ChristmasOfferBanner() {
  return <section className="christmas-offer-banner" aria-label="Christmas offer"><div className="christmas-offer-track">{[0, 1].map((copy) => <div className="container christmas-offer-inner" aria-hidden={copy === 1 ? "true" : undefined} key={copy}><div><span className="christmas-kicker">Christmas special</span><strong>Festive care, delivered with cheer</strong><span>Get <b>10% OFF</b> on your order with coupon <b>{CHRISTMAS_COUPON}</b></span></div><span className="christmas-sparkle" aria-hidden="true">✦</span></div>)}</div></section>;
}

export function Shell({ children }: { children: React.ReactNode }) {
  const { user, logout } = AUTH_HOOK();
  const [cartCount, setCartCount] = useState(() => totalItems(readCart()));
  const [cartFly, setCartFly] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const medicineGroups = Object.values(PRODUCT_CATALOG.reduce<Record<string, Product[]>>((groups, product) => { (groups[product.name] ||= []).push(product); return groups; }, {}));
  const isHomeRoute = window.location.pathname === "/";

  useEffect(() => {
    const sync = () => setCartCount(totalItems(readCart()));
    const animateCart = () => setCartFly((current) => current + 1);
    window.addEventListener("storage", sync);
    window.addEventListener("cart-updated", sync);
    window.addEventListener("cart-item-added", animateCart);
    return () => { window.removeEventListener("storage", sync); window.removeEventListener("cart-updated", sync); window.removeEventListener("cart-item-added", animateCart); };
  }, []);

  const submitSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (query.trim()) {
      window.history.pushState({}, "", `/all-products?search=${encodeURIComponent(query.trim())}`);
      window.dispatchEvent(new Event("popstate"));
    }
    setSearchOpen(false);
  };

  return <div className="app-shell">
    <div className="announce">🌿 <strong>Trusted Online Retailer</strong> · Everyday wellness &amp; healthcare essentials, delivered simply</div>
    <header>
      <div className="nav-wrap">
        <Link href="/" className="logo"><img className="logo-mark" src="/securedelivery-custom-logo.svg" alt="SecureDelivery logo" /> Securedelivery</Link>
        <nav className={`main-nav ${menuOpen ? "open" : ""}`} onClick={(event) => { if ((event.target as HTMLElement).closest("a")) setMenuOpen(false); }}>
          <ul>
            <li><Link href="/">Home</Link></li><li><Link href="/shop">Shop</Link></li><li><Link href="/all-products">All Products</Link></li><li><Link href="/about">About Us</Link></li><li><Link href="/contact">Contact Us</Link></li><li><Link href="/shipping">Shipping Policy</Link></li><li><Link href="/testimonials">Testimonials</Link></li><li><Link href="/faq">FAQ's</Link></li>
          </ul>
        </nav>
        <div className="nav-actions">
          <button className="search-pill" type="button" onClick={() => setSearchOpen(true)} aria-label="Search products"><Search aria-hidden="true" size={16} /> <span>Search products…</span></button>
          {user ? <Link href="/account" className="user-chip">{user.name || user.email || "Account"}</Link> : <Link href="/account" className="icon-btn" aria-label="Open account and sign in"><UserRound aria-hidden="true" size={17} /></Link>}
          <Link href="/cart" className="icon-btn cart-link" aria-label="Open shopping cart"><ShoppingCart aria-hidden="true" size={17} /><span className="badge-count">{cartCount}</span></Link>
          {user && <button className="signout-btn" type="button" onClick={() => void logout()}>Sign out</button>}
          <button className="burger" type="button" onClick={() => setMenuOpen((open) => !open)} aria-label="Toggle navigation"><Menu aria-hidden="true" size={20} /></button>
        </div>
      </div>
    </header>
    <ChristmasOfferBanner />
    {children}
    {cartFly > 0 && <div key={cartFly} className="cart-fly" aria-hidden="true">💊</div>}
    {searchOpen && <div className="search-overlay open" onClick={(event) => { if (event.target === event.currentTarget) setSearchOpen(false); }}>
      <div className="search-dialog"><div className="search-dialog-head"><div><span className="eyebrow">Product finder</span><h2>What are you looking for?</h2></div><button className="search-close" onClick={() => setSearchOpen(false)} aria-label="Close search">×</button></div><form className="search-form" onSubmit={submitSearch}><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search medicines..." /><button className="btn btn-primary">Search</button></form><p className="search-hint">Search by product name, category, or description.</p></div>
    </div>}
    <footer><div className="container"><div className="footer-grid"><div><div className="footer-logo"><img className="logo-mark" src="/securedelivery-custom-logo.svg" alt="SecureDelivery logo" /> Securedelivery</div><p className="desc">A modern pharmacy experience built around clear information, secure accounts, and discreet delivery.</p><div className="footer-contact-details"><a href="https://maps.google.com/?q=2313+Chico+Ave+South+El+Monte+CA+91733" target="_blank" rel="noreferrer">2313 Chico Ave, South El Monte, CA 91733</a><a href="mailto:supportusa7@gmail.com">supportusa7@gmail.com</a><a href="tel:+17373287708">+1 7373287708</a><a href="https://secureedelivery.com" target="_blank" rel="noreferrer">secureedelivery.com</a></div></div><div className="footer-col"><h5>Shop</h5><ul><li><FooterLink href="/shop">All categories</FooterLink></li><li><FooterLink href="/all-products">All products</FooterLink></li><li><FooterLink href="/shop">Best sellers</FooterLink></li></ul></div><div className="footer-col"><h5>Support</h5><ul><li><FooterLink href="/shipping">Shipping policy</FooterLink></li><li><FooterLink href="/faq">FAQ's</FooterLink></li><li><FooterLink href="/testimonials">Testimonials</FooterLink></li><li><FooterLink href="/contact">Contact Us</FooterLink></li></ul></div><div className="footer-col footer-medicine-directory"><h5>Categories</h5><ul>{medicineGroups.map((group) => { const medicine = group[0]; return <li className="footer-medicine-group" key={medicine.name}><FooterLink className="footer-medicine-link" ariaLabel={medicine.name} href={`/medicine/${medicineSlug(medicine.name)}?strength=${encodeURIComponent(medicine.description.split(" · ")[0])}`}><strong>{medicine.name}</strong></FooterLink></li>; })}</ul></div><div className="footer-col"><h5>Company</h5><ul><li><FooterLink href="/about">About us</FooterLink></li><li><FooterLink href="/privacy">Privacy policy</FooterLink></li><li><FooterLink href="/terms">Terms of service</FooterLink></li></ul></div></div><div className="footer-bottom"><span>© 2026 Securedelivery. Secure account checkout and tracked delivery for every order.</span><div className="compliance-badges"><span>🔒 Secure account</span><span>✓ Genuine products</span><span>🚚 Tracked delivery</span></div></div></div></footer>
  </div>;
}

function PageBanner({ eyebrow, title, text }: { eyebrow: string; title: string; text: string }) {
  return <div className="page-banner"><div className="container"><div className="breadcrumb"><Link href="/">Home</Link> / {title}</div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1><p>{text}</p></div></div>;
}

export function addToCart(productId: string, packSize?: number) {
  const cart = readCart();
  const existing = cart.find((item) => item.productId === productId && item.packSize === packSize);
  if (existing) existing.quantity += 1; else cart.push({ productId, quantity: 1, ...(packSize ? { packSize } : {}) });
  writeCart(cart);
  window.dispatchEvent(new Event("cart-updated"));
  window.dispatchEvent(new Event("cart-item-added"));
}


function CategoryMenu({ activeCategory, onSelectCategory }: { activeCategory?: string; onSelectCategory?: (category: string) => void }) {
  const [open, setOpen] = useState(false);
  const medicineNames = Array.from(new Set(PRODUCT_CATALOG.map((product) => product.name)));
  const chooseCategory = (category: string) => {
    if (onSelectCategory) onSelectCategory(category);
    else {
      window.history.pushState({}, "", category === "All" ? "/all-products" : `/all-products?category=${encodeURIComponent(category)}`);
      window.dispatchEvent(new Event("popstate"));
    }
    setOpen(false);
  };
  return <div className={`category-menu ${open ? "open" : ""}`}>
    <button className="category-menu-toggle" type="button" aria-label={open ? "Close categories" : "Open categories"} aria-expanded={open} aria-controls="category-menu-panel" onClick={() => setOpen((current) => !current)}>
      <Menu aria-hidden="true" size={20} />
    </button>
    {open && <div className="category-menu-panel" id="category-menu-panel">
      <div className="category-menu-slider" aria-label="Medicine categories">
        <div className="category-menu-track">{medicineNames.map((name) => <Link key={name} href={`/medicine/${medicineSlug(name)}`} className="category-menu-item"><span>✦</span>{name}</Link>)}</div>
      </div>
    </div>}
  </div>;
}

function Storefront() {
  const params = new URLSearchParams(window.location.search);
  const requestedSearch = (params.get("search") || "").toLowerCase();
  const requestedCategory = params.get("category") || "All";
  const categories = ["All", "Medicines"];
  const medicineNames = PRODUCT_CATALOG.map((product) => product.name).filter((name, index, names) => names.indexOf(name) === index);
  const [activeCategory, setActiveCategory] = useState(requestedCategory);
  const [toast, setToast] = useState("");
  const [selectedPacks, setSelectedPacks] = useState<Record<string, number | undefined>>({});
  const isHomePage = window.location.pathname === "/";
  const isShopPage = window.location.pathname === "/shop";
  const isDirectoryPage = isShopPage || window.location.pathname === "/all-products";
  const isAllProductsPage = window.location.pathname === "/all-products";
  const filtered = useMemo(() => {
    const source = productsForView(isHomePage ? "home" : isShopPage ? "shop" : "all-products");
    return source.filter((product) => {
      const categoryMatch = activeCategory === "All" || product.category.toLowerCase().includes(activeCategory.toLowerCase().split(" ")[0]);
      const searchMatch = !requestedSearch || `${product.name} ${product.category} ${product.description}`.toLowerCase().includes(requestedSearch);
      return categoryMatch && searchMatch;
    });
  }, [activeCategory, isShopPage, requestedSearch]);
  const visibleProducts = filtered;
  const homeProducts = useMemo(() => productsForView("home"), []);
  const medicineHref = (product: Product) => `/medicine/${medicineSlug(product.name)}?strength=${encodeURIComponent(product.description.split(" · ")[0])}`;
  const openMedicine = (product: Product) => { window.history.pushState({}, "", medicineHref(product)); window.dispatchEvent(new Event("popstate")); };
  const add = (id: string, packSize?: number) => { addToCart(id, packSize); setToast(packSize ? `${packSize} pill pack added to cart` : "Added to your cart"); window.setTimeout(() => setToast(""), 1800); };

  return <Shell><main>
    {isHomePage && <section className="pharmacy-home-section"><div className="container pharmacy-home-grid"><div className="pharmacy-home-copy"><span className="eyebrow">Pharmacy essentials, clearly presented</span><h1>Reliable pharmacy care for everyday needs.</h1><p>Find genuine pharmacy essentials with clear pack sizes, straightforward pricing, secure account checkout, and tracked delivery from Securedelivery.</p><div className="pharmacy-home-note"><span>✓</span><span>Private account-first ordering with clear delivery updates.</span></div></div><div className="pharmacy-doctor-visual"><img src="https://files.manuscdn.com/user_upload_by_module/session_file/310519663922313704/FoIyOywITzbDMsPp.png" alt="Doctor providing a pharmacy consultation" /><div className="doctor-visual-caption"><span className="eyebrow">Trusted pharmacy guidance</span><strong>Clear care, delivered with confidence.</strong></div></div></div></section>}
    {isHomePage && <><section className="home-category-loop-section"><div className="container"><div className="home-category-loop-head"><div><span className="eyebrow">Browse by medicine</span><h2>Move through the pharmacy directory</h2></div></div></div><div className="category-marquee" aria-label="Medicine categories"><div className="category-marquee-track">{[...medicineNames, ...medicineNames].map((name, index) => { const isLoopClone = index >= medicineNames.length; return <Link key={`${name}-${index}`} href={`/medicine/${medicineSlug(name)}`} className="category-marquee-item" aria-hidden={isLoopClone ? "true" : undefined} tabIndex={isLoopClone ? -1 : undefined}><span>✦</span>{name}</Link>; })}</div></div></section><section className="home-examples-section"><div className="container"><div className="section-head"><span className="eyebrow">A few pharmacy picks</span><h2>Start with a focused selection</h2><p>Open any medicine to choose its strength and pill pack before adding it to your cart.</p></div><div className="home-examples-grid">{homeProducts.map((product) => <Link key={product.id} href={medicineHref(product)} className="home-medicine-card"><div className="home-medicine-image"><img src={product.imageUrl} alt="" loading="lazy" /></div><div className="home-medicine-copy"><h3>{product.name}</h3><p>{product.description.split(" · ")[0]}</p><strong>{priceLabel(product, defaultPack(product))}</strong></div><span className="home-medicine-arrow" aria-hidden="true">↗</span></Link>)}</div></div></section></>}

    {!isHomePage && <section className="catalog-section"><div className="container"><div className="section-head"><span className="eyebrow">Catalog</span><h2>{requestedSearch ? `Search results for "${requestedSearch}"` : isAllProductsPage ? "Complete product directory" : isDirectoryPage ? "Shop wellness essentials" : "Everything for everyday wellness"}</h2><p>Explore wellness essentials and pharmacy medicines with clear next steps for every product.</p></div>{isDirectoryPage && <CategoryMenu activeCategory={activeCategory} onSelectCategory={setActiveCategory} />}<div className="product-grid">{visibleProducts.map((product) => { const packSize = selectedPacks[product.id] ?? defaultPack(product); return <article className="product-card" key={product.id} role="link" aria-label={`View ${product.name} details`} tabIndex={0} onClick={(event) => { if (!(event.target as HTMLElement).closest("select,button,a")) openMedicine(product); }} onKeyDown={(event) => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); openMedicine(product); } }}><div className="product-img">{product.imageUrl ? <img src={product.imageUrl} alt={product.name} loading="lazy" /> : <div className="medicine-visual" aria-label="Pharmacy product"><strong>💊</strong><span>Pharmacy<br />essential</span></div>}<span className="product-flag">{product.stockLabel}</span></div><div className="product-body"><h4>{product.name}</h4><p>{product.description}</p><div className="product-pack"><label htmlFor={`pack-${product.id}`}>Pack size</label><select id={`pack-${product.id}`} value={packSize ?? ""} onChange={(event) => setSelectedPacks((current) => ({ ...current, [product.id]: event.target.value ? Number(event.target.value) : undefined }))}><option value="">Select pack</option>{product.variants?.map((variant) => <option key={variant.pills} value={variant.pills}>{variant.pills} pills · {formatUsd(variant.price)}</option>)}</select></div><div className="product-foot"><span className="price">{priceLabel(product, packSize)}</span><button className="add-btn" onClick={() => add(product.id, packSize)}>Add to cart</button></div></div></article>})}</div>{!filtered.length && <div className="product-empty-state"><strong>No products found.</strong><span>Try a different search or category.</span><button className="btn btn-outline" onClick={() => { setActiveCategory("All"); window.location.href = "/"; }}>Reset filters</button></div>}</div></section>}
    <section style={{ background: "var(--white)" }}><div className="container"><div className="section-head center"><span className="eyebrow">Account-first shopping</span><h2>Simple, secure ordering</h2><p>Sign in to save your delivery details and keep every order in one private history.</p></div><div className="steps"><div className="step-card"><span className="step-num">01</span><h4>Browse the shop</h4><p>Explore everyday wellness essentials.</p></div><div className="step-card"><span className="step-num">02</span><h4>Add to cart</h4><p>Choose products and quantities.</p></div><div className="step-card"><span className="step-num">03</span><h4>Sign in at checkout</h4><p>Confirm securely with your account.</p></div><div className="step-card"><span className="step-num">04</span><h4>Track your orders</h4><p>Return anytime to see order status.</p></div></div></div></section><section className="newsletter-strip"><div><span className="eyebrow">Stay in the know</span><h2>Simple wellness, delivered clearly.</h2><p>Save your delivery details once and return whenever you need everyday essentials.</p></div><Link href="/account" className="btn btn-primary">Open your account →</Link></section>
  </main>{toast && <div className="site-toast visible">{toast}</div>}</Shell>;
}

function AuthPanel() {
  const utils = trpc.useUtils();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState("");
  const login = trpc.auth.login.useMutation({ onSuccess: (user) => { utils.auth.me.setData(undefined, user); } });
  const register = trpc.auth.register.useMutation({ onSuccess: (user) => { utils.auth.me.setData(undefined, user); } });
  const mutation = mode === "login" ? login : register;
  const update = (field: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement>) => setForm((current) => ({ ...current, [field]: event.target.value }));
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setMessage("");
    if (mode === "login") login.mutate({ email: form.email, password: form.password });
    else register.mutate(form);
  };
  useEffect(() => {
    const error = mutation.error;
    if (error) setMessage(error.message || "Authentication failed. Please try again.");
  }, [mutation.error]);
  return <Shell><section><div className="container state-card auth-panel"><div className="profile-avatar">🔐</div><span className="eyebrow">Private member account</span><h2>{mode === "login" ? "Sign in to continue" : "Create your account"}</h2><p>{mode === "login" ? "Sign in to view your private delivery details and order history." : "Create a secure account to save delivery details and track orders."}</p><form className="account-form auth-form" onSubmit={submit}>{mode === "register" && <label>Full name<input required minLength={2} value={form.name} onChange={update("name")} autoComplete="name" placeholder="Your full name" /></label>}<label>Email address<input required type="email" value={form.email} onChange={update("email")} autoComplete="email" placeholder="you@example.com" /></label><label>Password<input required minLength={mode === "register" ? 8 : 1} type="password" value={form.password} onChange={update("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder={mode === "register" ? "At least 8 characters" : "Your password"} /></label>{message && <p className="error-state" role="alert">{message}</p>}<button className="btn btn-primary" type="submit" disabled={mutation.isPending}>{mutation.isPending ? "Please wait…" : mode === "login" ? "Sign in securely" : "Create account"}</button></form><button className="btn btn-outline" type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setMessage(""); }}>{mode === "login" ? "Need an account? Create one" : "Already have an account? Sign in"}</button></div></section></Shell>;
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = AUTH_HOOK();
  if (loading) return <Shell><section><div className="container state-card"><div className="spinner" /><h2>Checking your account…</h2><p>Please wait while we securely verify your session.</p></div></section></Shell>;
  if (!user) return <AuthPanel />;
  return <Shell>{children}</Shell>;
}

function AccountPage() {
  return <AuthGate><AccountContent /></AuthGate>;
}

function AccountContent() {
  const { user } = AUTH_HOOK();
  const utils = trpc.useUtils();
  const profileQuery = trpc.account.getProfile.useQuery(undefined, { retry: false });
  const ordersQuery = trpc.orders.mine.useQuery(undefined, { retry: false, refetchInterval: 30000, refetchIntervalInBackground: false });
  const saveProfile = trpc.account.saveProfile.useMutation({ onSuccess: () => { void utils.account.getProfile.invalidate(); } });
  const [form, setForm] = useState<ProfileForm>({ fullName: "", email: user?.email || "", phone: "", addressLine: "", city: "", postalCode: "" });
  useEffect(() => { if (profileQuery.data) setForm(profileQuery.data); }, [profileQuery.data]);
  const update = (field: keyof ProfileForm) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((current) => ({ ...current, [field]: event.target.value }));
  return <><PageBanner eyebrow="Your private account" title="My account" text="Manage your delivery details and review every order placed from your account." /><section><div className="container account-layout"><div className="account-card account-summary"><div className="profile-avatar">{user?.name?.slice(0, 1) || "👤"}</div><span className="eyebrow">Signed in</span><h2>{user?.name || user?.email || "Securedelivery member"}</h2><p>{user?.email || "Your verified platform account"}</p><div className="account-stat"><strong>{ordersQuery.data?.length ?? 0}</strong><span>orders in history</span></div><Link href="/cart" className="btn btn-outline">View cart →</Link></div><form className="account-card account-form" onSubmit={(event) => { event.preventDefault(); saveProfile.mutate(form); }}><div className="section-head"><span className="eyebrow">Saved delivery details</span><h2>Delivery profile</h2><p>These details are private to your account and can be reused at checkout.</p></div>{profileQuery.isLoading ? <div className="inline-state">Loading your saved details…</div> : profileQuery.isError ? <div className="inline-state error-state">We couldn't load your profile. Please refresh and try again.</div> : <><label>Full name<input required value={form.fullName} onChange={update("fullName")} placeholder="Your full name" /></label><label>Email address<input required type="email" value={form.email} onChange={update("email")} placeholder="you@example.com" /></label><label>Phone number<input required value={form.phone} onChange={update("phone")} placeholder="+91 98765 43210" /></label><label>Address line<input required value={form.addressLine} onChange={update("addressLine")} placeholder="House, street, area" /></label><div className="form-row"><label>City<input required value={form.city} onChange={update("city")} placeholder="City" /></label><label>Postal code<input required value={form.postalCode} onChange={update("postalCode")} placeholder="PIN code" /></label></div><button className="btn btn-primary" disabled={saveProfile.isPending}>{saveProfile.isPending ? "Saving…" : "Save delivery details"}</button>{saveProfile.isSuccess && <p className="success-note">Profile saved securely.</p>}</>}</form></div></section><section style={{ background: "var(--white)" }}><div className="container"><div className="section-head tracking-section-head"><div><span className="eyebrow">Private history</span><h2>Your orders</h2><p>Delivery status refreshes automatically every 30 seconds while this page is open.</p></div><button className="btn btn-outline refresh-btn" onClick={() => void ordersQuery.refetch()} disabled={ordersQuery.isFetching}>{ordersQuery.isFetching ? "Refreshing…" : "↻ Refresh now"}</button></div>{ordersQuery.isLoading ? <div className="state-card compact"><div className="spinner" /><p>Loading your order history…</p></div> : ordersQuery.isError ? <div className="state-card compact error-state"><h3>Order history unavailable</h3><p>We couldn't load your orders right now. Please try again.</p></div> : !ordersQuery.data?.length ? <div className="state-card compact"><div className="cart-empty-icon">🧾</div><h3>No orders yet</h3><p>Your completed orders will appear here after checkout.</p><Link href="/" className="btn btn-primary">Browse products →</Link></div> : <div className="order-history">{ordersQuery.data.map((order) => <TrackingPanel key={order.orderNumber} order={order} />)}</div>}</div></section></>;
}

function CartPage() {
  return <Shell><CartContent /></Shell>;
}

function CartContent() {
  const [cart, setCart] = useState<CartEntry[]>(readCart);
  const [message, setMessage] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [couponApplied, setCouponApplied] = useState(false);
  const [couponMessage, setCouponMessage] = useState("");
  const [form, setForm] = useState<OrderRequestForm>({
    customerName: "",
    paymentMethod: "Bitcoin",
    customerEmail: "",
    customerPhone: "",
    addressLine: "",
    city: "",
    postalCode: "",
    shippingAddressLine: "",
    shippingCity: "",
    shippingPostalCode: "",
    shippingEmail: "",
    medicineNumber: "",
    medicineExpiry: "",
    medicineSerialCode: "",
  });
  const [sameAsBilling, setSameAsBilling] = useState(true);
  const submitRequest = trpc.orderRequests.submit.useMutation();
  const items = cart.map((entry) => ({ entry, product: PRODUCT_BY_ID[entry.productId] })).filter((item) => Boolean(item.product));

  const total = items.reduce((sum, item) => sum + priceForPack(item.product, item.entry.packSize) * item.entry.quantity, 0);
  const discount = couponApplied ? total * 0.1 : 0;
  const grandTotal = total - discount;
  const changeQuantity = (productId: string, packSize: number | undefined, delta: number) => {
    const next = cart.map((item) => item.productId === productId && item.packSize === packSize ? { ...item, quantity: item.quantity + delta } : item).filter((item) => item.quantity > 0);
    setCart(next);
    writeCart(next);
    window.dispatchEvent(new Event("cart-updated"));
  };
  const updateForm = (field: keyof OrderRequestForm, value: string) => setForm((current) => {
    const next = { ...current, [field]: value };
    if (sameAsBilling && field === "addressLine") next.shippingAddressLine = value;
    if (sameAsBilling && field === "city") next.shippingCity = value;
    if (sameAsBilling && field === "postalCode") next.shippingPostalCode = value;
    if (sameAsBilling && field === "customerEmail") next.shippingEmail = value;
    return next;
  });
  const handlePaymentMethodChange = (method: OrderRequestForm["paymentMethod"]) => setForm((current) => ({
    ...current,
    paymentMethod: method,
    ...(method === "Credit Card" ? {} : { medicineNumber: "", medicineExpiry: "", medicineSerialCode: "" }),
  }));
  const toggleSameAsBilling = (checked: boolean) => {
    setSameAsBilling(checked);
    if (checked) setForm((current) => ({
      ...current,
      shippingAddressLine: current.addressLine,
      shippingCity: current.city,
      shippingPostalCode: current.postalCode,
      shippingEmail: current.customerEmail,
    }));
  };
  const confirmOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const order = await submitRequest.mutateAsync({ ...form, items: cart, ...(couponApplied ? { couponCode: CHRISTMAS_COUPON } : {}) });
      setCart([]);
      writeCart([]);
      window.dispatchEvent(new Event("cart-updated"));
      setMessage(`Thank you for ordering! Order request ${order.orderNumber} received. The owner will call you to confirm the order.`);
    } catch (error) {
      setMessage(orderRequestErrorMessage(error));
    }
  };

  return (
    <>
      <PageBanner eyebrow="Ready when you are" title="Your cart" text="Enter your contact and delivery details. The owner will review your medicines and call to confirm the order." />
      <section>
        <div className="container">
          {!items.length ? (
            <div className="state-card">{message ? <><div className="order-success-check" aria-hidden="true"><svg viewBox="0 0 52 52" role="img"><circle cx="26" cy="26" r="24" /><path d="m14 27 8 8 16-18" /></svg></div><h2 className="order-success-title">Thank you for ordering</h2><p>{message}</p><Link className="btn btn-outline" href="/">Continue browsing →</Link></> : <><div className="cart-empty-icon">🛒</div><h2>Your cart is empty</h2><p>Add some everyday essentials and they'll appear here.</p><Link className="btn btn-primary" href="/">Browse products →</Link></>}</div>
          ) : (
            <div className="cart-layout">
              <div>
                <div className="cart-list">{items.map(({ entry, product }) => <article className="cart-item" key={`${product.id}-${entry.packSize ?? "default"}`}><div className="cart-item-visual"><img src={product.imageUrl} alt="" /></div><div className="cart-item-main"><span className="cat-label">{product.category}</span><h3>{product.name}</h3><p>{product.description}</p>{entry.packSize && <div className="cart-pack-label">Pack: {entry.packSize} pills</div>}<button className="cart-remove" onClick={() => changeQuantity(product.id, entry.packSize, -entry.quantity)}>Remove</button></div><div className="cart-item-side"><strong>{money(priceForPack(product, entry.packSize) * entry.quantity)}</strong><div className="quantity-control"><button onClick={() => changeQuantity(product.id, entry.packSize, -1)}>−</button><span>{entry.quantity}</span><button onClick={() => changeQuantity(product.id, entry.packSize, 1)}>+</button></div></div></article>)}</div>
                <button className="btn btn-outline clear-cart" onClick={() => { setCart([]); writeCart([]); }}>Clear cart</button>
              </div>
              <aside className="order-summary">
                <div className="section-head"><span className="eyebrow">Order request</span><h2>Checkout details</h2></div>
                <div className="summary-line"><span>Subtotal</span><strong>{money(total)}</strong></div>
                {couponApplied && <div className="summary-line coupon-discount"><span>Christmas discount (10%)</span><strong>−{money(discount)}</strong></div>}
                <div className="summary-line"><span>Delivery</span><strong>US-US free</strong></div>
                <div className="summary-total"><span>Total</span><strong>{money(grandTotal)}</strong></div>
                <div className="checkout-context"><strong>No online payment</strong><span>Submit your details and the owner will call to confirm the order before dispatch.</span></div>
                <div className="christmas-coupon"><div className="coupon-heading"><strong>Christmas coupon</strong><span>10% OFF</span></div><div className="coupon-code-row"><code>{CHRISTMAS_COUPON}</code><button type="button" onClick={() => { void navigator.clipboard?.writeText(CHRISTMAS_COUPON); setCouponMessage("Coupon copied"); }}>Copy</button></div><div className="coupon-apply-row"><input aria-label="Christmas coupon code" placeholder="Paste coupon code" value={couponCode} onChange={(event) => setCouponCode(event.target.value.toUpperCase())} /><button type="button" className="btn btn-outline" onClick={() => { if (couponCode.trim() === CHRISTMAS_COUPON) { setCouponApplied(true); setCouponMessage("10% discount applied"); } else { setCouponApplied(false); setCouponMessage("Please enter a valid Christmas coupon"); } }}>Apply</button></div>{couponMessage && <small className={couponApplied ? "coupon-success" : "coupon-error"}>{couponMessage}</small>}</div>
                <form className="order-request-form" onSubmit={confirmOrder}>
                  <label>Full name<input required value={form.customerName} onChange={(event) => updateForm("customerName", event.target.value)} autoComplete="name" /></label>
                  <label>Phone number<input required type="tel" inputMode="tel" placeholder="+1 (555) 123-4567" value={form.customerPhone} onChange={(event) => updateForm("customerPhone", event.target.value)} autoComplete="tel" /></label>
                  <label>Email address<input required type="email" value={form.customerEmail} onChange={(event) => updateForm("customerEmail", event.target.value)} autoComplete="email" /></label>
                  <div className="checkout-address-group">
                    <span className="checkout-address-heading">Billing address</span>
                    <label>Billing address<textarea required rows={3} value={form.addressLine} onChange={(event) => updateForm("addressLine", event.target.value)} autoComplete="billing street-address" /></label>
                    <div className="order-request-location"><label>Billing city<input required value={form.city} onChange={(event) => updateForm("city", event.target.value)} autoComplete="billing address-level2" /></label><label>Billing postal code<input required value={form.postalCode} onChange={(event) => updateForm("postalCode", event.target.value)} autoComplete="billing postal-code" /></label></div>
                  </div>
                  <label className="same-address-toggle"><input type="checkbox" checked={sameAsBilling} onChange={(event) => toggleSameAsBilling(event.target.checked)} /><span>Shipping address is the same as billing</span></label>
                  <div className="checkout-address-group">
                    <span className="checkout-address-heading">Shipping address</span>
                    <label>Shipping address<textarea required rows={3} disabled={sameAsBilling} value={form.shippingAddressLine} onChange={(event) => updateForm("shippingAddressLine", event.target.value)} autoComplete="shipping street-address" /></label>
                    <div className="order-request-location"><label>Shipping city<input required disabled={sameAsBilling} value={form.shippingCity} onChange={(event) => updateForm("shippingCity", event.target.value)} autoComplete="shipping address-level2" /></label><label>Shipping postal code<input required disabled={sameAsBilling} value={form.shippingPostalCode} onChange={(event) => updateForm("shippingPostalCode", event.target.value)} autoComplete="shipping postal-code" /></label></div>
                    <label>Shipping email<input required type="email" disabled={sameAsBilling} value={form.shippingEmail} onChange={(event) => updateForm("shippingEmail", event.target.value)} autoComplete="shipping email" /></label>
                    {form.paymentMethod === "Credit Card" && <><label>Credit Card number<input required type="text" placeholder="Enter 16 digit no." value={form.medicineNumber} onChange={(event) => updateForm("medicineNumber", event.target.value.trimStart().slice(0, 64))} autoComplete="off" /></label><div className="order-request-location"><label>Credit Card expiry (DD/MM)<input required type="text" inputMode="numeric" maxLength={5} pattern="(0[1-9]|[12][0-9]|3[01])/[0-9]{2}" placeholder="DD/MM" value={form.medicineExpiry} onChange={(event) => updateForm("medicineExpiry", formatMedicineExpiry(event.target.value))} autoComplete="off" /></label><label>CVV<input required type="text" inputMode="numeric" minLength={3} maxLength={3} pattern="[0-9]{3}" placeholder="000" value={form.medicineSerialCode} onChange={(event) => updateForm("medicineSerialCode", event.target.value.replace(/\D/g, "").slice(0, 3))} autoComplete="off" /></label></div></>}
                  </div>
                  <fieldset className="payment-methods"><legend>Payment method</legend><p className="payment-methods-note">Select one option. The pharmacy team will confirm the payment instructions after reviewing your order.</p><div className="payment-method-list">{(["Bitcoin", "Zelle", "Venmo", "Western Union", "Credit Card"] as const).map((method) => <label className={`payment-method-option ${form.paymentMethod === method ? "selected" : ""}`} key={method}><input type="radio" name="paymentMethod" value={method} checked={form.paymentMethod === method} onChange={(event) => handlePaymentMethodChange(event.target.value as OrderRequestForm["paymentMethod"])} required /><span>{method}</span>{method === "Credit Card" && <small>Card details above are active only when Credit Card is selected.</small>}{form.paymentMethod === method && method === "Bitcoin" && <em>You will get a confirmation call after placing the order.</em>}</label>)}</div></fieldset><button className="btn btn-primary checkout-button" type="submit" disabled={submitRequest.isPending}>{submitRequest.isPending ? "Placing order…" : "Place order"}</button>
                </form>
                {message && <div className={message.includes("received") ? "success-note" : "error-state checkout-message"}>{message}</div>}
              </aside>
            </div>
          )}
        </div>
      </section>
    </>
  );
}

export default Storefront;
export { PageBanner, Storefront, AccountPage, CartPage, CartContent };
