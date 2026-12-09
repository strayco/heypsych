/**
 * HeyPsych Admin — accounts. Recent accounts, what each is entitled to and
 * why, and audited grants (design partners, support). Protected by the
 * dashboard layout; each action re-checks the admin session.
 */

import { listAccounts } from "@/lib/account/store";
import { GRANTABLE, getAccountEntitlements, listAccountGrants } from "@/lib/commerce/entitlements";
import { listAccountSubscriptions } from "@/lib/commerce/subscriptions";
import { grantAction, revokeAction } from "./actions";

export const metadata = { title: "Accounts", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const when = (iso: string | null) => (iso ? new Date(iso).toISOString().replace("T", " ").slice(0, 16) : "–");

export default async function AccountsAdminPage() {
  let accounts: Awaited<ReturnType<typeof listAccounts>> = [];
  try {
    accounts = await listAccounts(100);
  } catch (error) {
    return <p className="text-sm text-negative">Accounts database unavailable: {error instanceof Error ? error.message : "unknown error"}</p>;
  }
  const rows = await Promise.all(
    accounts.map(async (a) => ({
      account: a,
      entitlements: await getAccountEntitlements(a.id),
      grants: await listAccountGrants(a.id),
      subscriptions: await listAccountSubscriptions(a.id),
    }))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-label-primary">Accounts</h1>
        <p className="mt-1 text-sm text-label-secondary">
          {accounts.length} most recent. Professional access comes from a subscription or an audited grant here; every grant and revoke is logged.
        </p>
      </div>
      <div className="overflow-x-auto rounded-xl border border-separator bg-surface">
        <table className="w-full min-w-[56rem] text-left text-sm">
          <thead>
            <tr className="border-b border-separator text-xs uppercase tracking-wide text-label-tertiary">
              <th className="px-3 py-2 font-medium">Email</th>
              <th className="px-3 py-2 font-medium">Created</th>
              <th className="px-3 py-2 font-medium">Subscription</th>
              <th className="px-3 py-2 font-medium">Entitlements</th>
              <th className="px-3 py-2 font-medium">Grants</th>
              <th className="px-3 py-2 font-medium">Grant</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-separator">
            {rows.map(({ account, entitlements, grants, subscriptions }) => (
              <tr key={account.id} className="align-top">
                <td className="px-3 py-2 font-medium text-label-primary">{account.email}</td>
                <td className="px-3 py-2 text-label-secondary">{when(account.createdAt)}</td>
                <td className="px-3 py-2 text-label-secondary">
                  {subscriptions.length === 0 ? "–" : subscriptions.map((s) => `${s.status}${s.cancelAtPeriodEnd ? " (ends " + when(s.currentPeriodEnd) + ")" : ""}`).join(", ")}
                </td>
                <td className="px-3 py-2 text-label-secondary">{entitlements.join(", ")}</td>
                <td className="px-3 py-2">
                  {grants.length === 0
                    ? "–"
                    : grants.map((g) => (
                        <form key={g.id} action={revokeAction} className="flex items-center gap-2">
                          <input type="hidden" name="grantId" value={g.id} />
                          <span className={g.revokedAt ? "text-label-tertiary line-through" : "text-label-primary"}>
                            {g.entitlementKey}
                            {g.note ? ` · ${g.note}` : ""}
                          </span>
                          {!g.revokedAt && <button className="text-xs text-negative underline">Revoke</button>}
                        </form>
                      ))}
                </td>
                <td className="px-3 py-2">
                  <form action={grantAction} className="flex flex-wrap items-center gap-2">
                    <input type="hidden" name="accountId" value={account.id} />
                    <select name="key" className="rounded border border-separator bg-surface px-2 py-1 text-xs">
                      {GRANTABLE.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                    <input name="note" placeholder="Reason" maxLength={500} className="w-28 rounded border border-separator px-2 py-1 text-xs" />
                    <button className="rounded bg-label-primary px-2 py-1 text-xs text-white">Grant</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
