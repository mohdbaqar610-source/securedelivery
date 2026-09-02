import { lazy, Suspense } from "react";
import { Route, Switch } from "wouter";
import ErrorBoundary from "./components/ErrorBoundary";
import { ThemeProvider } from "./contexts/ThemeContext";
import NotFound from "./pages/NotFound";

const Storefront = lazy(() => import("./pages/Home").then((module) => ({ default: module.Storefront })));
const AccountPage = lazy(() => import("./pages/Home").then((module) => ({ default: module.AccountPage })));
const CartPage = lazy(() => import("./pages/Home").then((module) => ({ default: module.CartPage })));
const AboutPage = lazy(() => import("./pages/Info").then((module) => ({ default: module.AboutPage })));
const ContactPage = lazy(() => import("./pages/Contact"));
const ShippingPage = lazy(() => import("./pages/Info").then((module) => ({ default: module.ShippingPage })));
const TestimonialsPage = lazy(() => import("./pages/Info").then((module) => ({ default: module.TestimonialsPage })));
const FAQPage = lazy(() => import("./pages/Info").then((module) => ({ default: module.FAQPage })));
const PrivacyPage = lazy(() => import("./pages/Info").then((module) => ({ default: module.PrivacyPage })));
const TermsPage = lazy(() => import("./pages/Info").then((module) => ({ default: module.TermsPage })));
const AdminOrdersPage = lazy(() => import("./pages/Admin"));
const MedicinePage = lazy(() => import("./pages/Medicine"));

function RouteFallback() {
  return <div className="route-loading"><div className="spinner" /><p>Loading Securedelivery…</p></div>;
}
function Router() {
  // make sure to consider if you need authentication for certain routes
  return <Suspense fallback={<RouteFallback />}><Switch>
    <Route path="/" component={Storefront} />
    <Route path="/shop" component={Storefront} />
    <Route path="/all-products" component={Storefront} />
    <Route path="/medicine/:slug" component={MedicinePage} />
    <Route path="/account" component={AccountPage} />
    <Route path="/cart" component={CartPage} />
    <Route path="/about" component={AboutPage} />
    <Route path="/contact" component={ContactPage} />
    <Route path="/shipping" component={ShippingPage} />
    <Route path="/testimonials" component={TestimonialsPage} />
    <Route path="/faq" component={FAQPage} />
    <Route path="/privacy" component={PrivacyPage} />
    <Route path="/terms" component={TermsPage} />
    <Route path="/admin/orders" component={AdminOrdersPage} />
    <Route path="/404" component={NotFound} />
    <Route component={NotFound} />
  </Switch></Suspense>;
}

function App() {
  return <ErrorBoundary><ThemeProvider defaultTheme="light"><Router /></ThemeProvider></ErrorBoundary>;
}

export default App;
