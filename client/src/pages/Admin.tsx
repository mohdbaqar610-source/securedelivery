import { Shell, PageBanner } from "./Home";

export default function AdminOrdersPage() {
  return <Shell><PageBanner eyebrow="Operations" title="Order desk" text="Order management is available in the connected pharmacy workspace." /><section><div className="container state-card"><h2>Order desk</h2><p>Sign in through the connected workspace to review and manage incoming order requests.</p></div></section></Shell>;
}
