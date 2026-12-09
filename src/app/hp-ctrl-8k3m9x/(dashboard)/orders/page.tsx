/**
 * HeyPsych Admin — Blueprint orders. Read-only list with a retry for paid
 * orders whose report did not generate. Protected by the dashboard layout's
 * admin session check; the retry route checks the session again.
 */

import { getCommerceStatus, TERMS_REQUIRE_FOUNDER_APPROVAL } from "@/lib/commerce/products";
import { listRecentOrders, type Order } from "@/lib/commerce/store";
import { reportUrl } from "@/lib/commerce/access";

export const metadata = {
  title: "Orders",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const STATUS_TONE: Record<Order["status"], string> = {
  pending: "bg-fill-quaternary text-label-secondary",
  paid: "bg-amber-50 text-amber-900",
  fulfilled: "bg-emerald-50 text-emerald-900",
  refunded: "bg-fill-quaternary text-label-secondary",
  failed: "bg-negative/10 text-negative",
  expired: "bg-fill-quaternary text-label-tertiary",
};

const when = (iso: string | null) => (iso ? new Date(iso).toISOString().replace("T", " ").slice(0, 16) : "–");

function safeReportUrl(id: string): string | null {
  try {
    return reportUrl(id);
  } catch {
    return null;
  }
}

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ retried?: string; result?: string }>;
}) {
  const { retried, result } = await searchParams;
  const status = getCommerceStatus();
  let orders: Order[] = [];
  let loadError: string | null = null;
  try {
    orders = await listRecentOrders(100);
  } catch (error) {
    loadError = error instanceof Error ? error.message : "Could not load orders";
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-label-primary">Orders</h1>
        <p className="mt-1 text-sm text-label-secondary">
          Practice Launch Blueprint purchases. Checkout is{" "}
          <strong>{status.enabled ? `open (${status.mode} mode)` : "closed"}</strong>
          {!status.enabled && status.reason ? `: ${status.reason}` : "."}
          {TERMS_REQUIRE_FOUNDER_APPROVAL && " Refund terms are still a draft awaiting founder approval."}
        </p>
      </div>

      {retried && (
        <p role="status" className="rounded-lg bg-accent-tint px-4 py-2 text-sm text-label-primary">
          Retry for {retried.slice(0, 8)}: {result === "ok" ? "report generated" : result}.
        </p>
      )}
      {loadError && (
        <p role="alert" className="rounded-lg bg-negative/5 px-4 py-2 text-sm text-negative">
          {loadError}
        </p>
      )}

      <div className="overflow-x-auto rounded-xl border border-separator bg-surface">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-separator text-xs uppercase tracking-wide text-label-tertiary">
            <tr>
              <th className="px-3 py-2">Order</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2">Email</th>
              <th className="px-3 py-2">Created</th>
              <th className="px-3 py-2">Paid</th>
              <th className="px-3 py-2">Fulfilled</th>
              <th className="px-3 py-2 text-right">Attempts</th>
              <th className="px-3 py-2">Last error</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {orders.length === 0 && !loadError && (
              <tr>
                <td colSpan={10} className="px-3 py-6 text-center text-label-tertiary">
                  No orders yet.
                </td>
              </tr>
            )}
            {orders.map((o) => {
              const link = o.status === "fulfilled" ? safeReportUrl(o.id) : null;
              return (
                <tr key={o.id} className="border-b border-separator last:border-0">
                  <td className="px-3 py-2 font-mono text-xs">{o.id.slice(0, 8)}</td>
                  <td className="px-3 py-2">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STATUS_TONE[o.status]}`}>{o.status}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    ${(o.amountCents / 100).toFixed(2)} {o.currency.toUpperCase()}
                  </td>
                  <td className="px-3 py-2">{o.customerEmail ?? "–"}</td>
                  <td className="px-3 py-2 tabular-nums">{when(o.createdAt)}</td>
                  <td className="px-3 py-2 tabular-nums">{when(o.paidAt)}</td>
                  <td className="px-3 py-2 tabular-nums">{when(o.fulfilledAt)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{o.fulfillmentAttempts}</td>
                  <td className="max-w-[16rem] truncate px-3 py-2 text-xs text-label-secondary" title={o.lastError ?? undefined}>
                    {o.lastError ?? "–"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {o.status === "paid" && (
                      <form method="post" action="/api/hp-ctrl-8k3m9x/orders">
                        <input type="hidden" name="action" value="retry" />
                        <input type="hidden" name="orderId" value={o.id} />
                        <button type="submit" className="rounded-md border border-separator px-2 py-1 text-xs font-medium hover:bg-fill-quaternary">
                          Retry report
                        </button>
                      </form>
                    )}
                    {link && (
                      <a href={link} className="text-xs font-medium text-accent underline" target="_blank" rel="noreferrer">
                        Open report
                      </a>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
