import React, { useState } from "react";
import { Mail, MapPin, Phone, Globe2 } from "lucide-react";
import { PageBanner, Shell } from "./Home";

const contactDetails = [
  {
    icon: MapPin,
    label: "Address",
    value: "2313 Chico Ave, South El Monte, CA 91733",
    href: "https://maps.google.com/?q=2313+Chico+Ave+South+El+Monte+CA+91733",
  },
  { icon: Mail, label: "Email", value: "supportusa7@gmail.com", href: "mailto:supportusa7@gmail.com" },
  { icon: Phone, label: "Phone", value: "+1 7373287708", href: "tel:+17373287708" },
  { icon: Globe2, label: "Website", value: "secureedelivery.com", href: "https://secureedelivery.com" },
];

export default function ContactPage() {
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    event.currentTarget.reset();
  };

  return (
    <Shell>
      <PageBanner eyebrow="We are here to help" title="Contact Us" text="Have a question about an order or our products? Send us a message and our team will get back to you." />
      <section className="contact-page-section">
        <div className="container contact-layout">
          <div className="contact-details-panel">
            <span className="eyebrow">Get in touch</span>
            <h2>Let’s talk</h2>
            <p className="prose-copy">Reach out using the form or contact us directly through any of the details below. We are happy to help with product, delivery, and order questions.</p>
            <div className="contact-details-list">
              {contactDetails.map(({ icon: Icon, label, value, href }) => (
                <a className="contact-detail" href={href} key={`${label}-${value}`} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noreferrer" : undefined}>
                  <span className="contact-detail-icon"><Icon aria-hidden="true" size={18} /></span>
                  <span><small>{label}</small><strong>{value}</strong></span>
                </a>
              ))}
            </div>
          </div>

          <div className="contact-form-card">
            <span className="eyebrow">Send a message</span>
            <h2>How can we help?</h2>
            <form className="contact-form" onSubmit={handleSubmit}>
              <label>Full name<input name="name" required placeholder="Your name" autoComplete="name" /></label>
              <label>Email address<input name="email" required type="email" placeholder="you@example.com" autoComplete="email" /></label>
              <label>Phone number<input name="phone" type="tel" placeholder="+1 555 123 4567" autoComplete="tel" /></label>
              <label>Message<textarea name="message" required rows={6} placeholder="Tell us how we can help..." /></label>
              <button className="btn btn-primary" type="submit">Send message</button>
              {submitted && <p className="success-note" role="status">Thanks for reaching out. We received your message and will contact you soon.</p>}
            </form>
          </div>
        </div>
      </section>
    </Shell>
  );
}

export { ContactPage };
