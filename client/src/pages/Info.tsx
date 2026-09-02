import React, { useState } from "react";
// Style reminder: Quiet Apothecary Editorial — warm ivory/sand panels, forest typography, amber rules, and image-led editorial pacing.
import { Link } from "wouter";
import { PageBanner, Shell } from "./Home";

const faqItems = [
  ["Can I add these products directly to my cart?", "Yes. Every catalog item can be added directly to your cart, reviewed in the checkout summary, and placed as a normal authenticated order."],
  ["How long will my order take to arrive?", "Most orders arrive within 2–4 business days depending on your location. Metro cities typically see 1–2 day delivery."],
  ["Are the products genuine?", "Yes. We source exclusively from verified suppliers and manufacturers, and every product is checked before it is listed on our site."],
  ["What is your return policy?", "Unopened, sealed products can be returned within 7 days of delivery. For hygiene reasons, opened personal care items cannot be returned unless defective."],
  ["How can I track my order?", "Once shipped, you will receive a tracking link via email and SMS. You can also view live status from your account dashboard."],
];

function InfoLayout({ eyebrow, title, text, children }: { eyebrow: string; title: string; text: string; children: React.ReactNode }) {
  return <Shell><PageBanner eyebrow={eyebrow} title={title} text={text} />{children}</Shell>;
}

export function AboutPage() {
  return <InfoLayout eyebrow="Our story" title="Wellness, made straightforward" text="We built Securedelivery to make everyday healthcare simple, honest, and easy to trust."><section><div className="container about-hero"><div><span className="eyebrow">Who we are</span><h2>A careful retailer for what goes in your cart</h2><p className="prose-copy">Securedelivery stocks wellness products presented with plainspoken information and a straightforward cart experience. We believe everyday wellness should feel calm, clear, and dependable.</p><div className="stat-row"><div className="stat-card"><div className="num">120+</div><div className="label">Everyday products</div></div><div className="stat-card"><div className="num">2–4</div><div className="label">Delivery days</div></div><div className="stat-card"><div className="num">100%</div><div className="label">Cart-ready catalog</div></div></div></div></div></section><section style={{ background: "var(--white)" }}><div className="container"><div className="section-head center"><span className="eyebrow">What we stand for</span><h2>Our values</h2></div><div className="value-grid"><div className="value-card"><div className="ico">✓</div><h4>Genuine products only</h4><p>Every item is sourced from verified suppliers and checked before listing.</p></div><div className="value-card"><div className="ico">◌</div><h4>Honest pricing</h4><p>No inflated before-prices — what you see is a clear, fair cost.</p></div><div className="value-card"><div className="ico">🚚</div><h4>Reliable delivery</h4><p>Sealed packaging and clear order status from checkout to doorstep.</p></div></div></div></section></InfoLayout>;
}

export function ShippingPage() {
  return <InfoLayout eyebrow="Delivery details" title="Shipping policy" text="Clear delivery expectations for every Securedelivery order."><section><div className="container policy-content"><div className="policy-editorial-visual"><img src="/manus-storage/securedelivery-delivery-still-life_75dd7ae3.png" alt="Discreet pharmacy delivery parcel on a warm tabletop" loading="lazy" /></div><div className="policy-icons"><div className="policy-icon-card"><div className="ico">🚚</div><h4>Tracked delivery</h4><p>Follow your shipment after it leaves our fulfilment partner.</p></div><div className="policy-icon-card"><div className="ico">⏱</div><h4>2–4 business days</h4><p>Metro locations may receive orders sooner.</p></div><div className="policy-icon-card"><div className="ico">🔒</div><h4>Sealed packaging</h4><p>Products are packed carefully for a clean handover.</p></div></div><h3>Processing and delivery</h3><p>Orders are prepared on business days and are generally delivered within 2–4 business days. Remote locations may require additional time.</p><h3>Delivery updates</h3><p>After dispatch, tracking information is shared through the contact details associated with your account. Check your account page to review completed orders.</p><h3>Address changes</h3><p>Update your saved delivery profile before checkout. Once an order has been placed, contact support from the About Us page as soon as possible.</p></div></section></InfoLayout>;
}

export function TestimonialsPage() {
  return <InfoLayout eyebrow="Our promise" title="A calmer way to shop wellness" text="We are building a retailer experience around clarity, authenticity, and dependable delivery."><section><div className="container"><div className="state-card"><div className="profile-avatar">✓</div><h2>Trust is earned over time</h2><p>Customer reviews will appear here once they are collected from real, verified orders. We do not publish placeholder testimonials.</p><Link href="/" className="btn btn-primary">Browse the storefront →</Link></div></div></section></InfoLayout>;
}

export function FAQPage() {
  const [open, setOpen] = useState(0);
  return <InfoLayout eyebrow="Help center" title="Frequently asked questions" text="Find clear answers about orders, delivery, products, and accounts."><section><div className="container"><div className="faq-list">{faqItems.map(([question, answer], index) => <div className={`faq-item ${open === index ? "open" : ""}`} key={question}><button className="faq-q" onClick={() => setOpen(open === index ? -1 : index)} aria-expanded={open === index}><span>{question}</span><span className="plus">+</span></button><div className="faq-a">{answer}</div></div>)}</div></div></section></InfoLayout>;
}

export function PrivacyPage() {
  return <InfoLayout eyebrow="Your privacy" title="Privacy policy" text="How this full-stack storefront handles your account and order information."><section><div className="container policy-content"><h3>Account and order data</h3><p>Your account identity, saved delivery profile, and order history are stored in the application database and scoped to your authenticated account. Order history is only returned for the current signed-in user.</p><h3>Security</h3><p>Sessions use signed JWTs stored in secure HttpOnly cookies and are checked by protected server procedures. The checkout server recalculates totals from the authoritative catalog rather than trusting client-supplied prices.</p><h3>Retention</h3><p>Order records are retained to support account history and fulfilment workflows. Contact the store owner if you need an account-data review or deletion request.</p></div></section></InfoLayout>;
}

export function TermsPage() {
  return <InfoLayout eyebrow="Please read" title="Terms of service" text="The basic terms for using Securedelivery’s storefront and account features."><section><div className="container policy-content"><h3>Storefront use</h3><p>Securedelivery is intended for browsing and purchasing wellness essentials. Product information does not replace advice from a qualified healthcare professional.</p><h3>Accounts</h3><p>Keep your account password secure and do not share it with anyone. Account pages and order history are private and may only be used by the authenticated account holder.</p><h3>Orders</h3><p>Orders are created only after a signed-in user confirms checkout with a saved delivery profile. Prices and line items are validated by the server against the store catalog.</p></div></section></InfoLayout>;
}
