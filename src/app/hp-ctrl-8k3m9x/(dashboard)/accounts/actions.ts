"use server";

/**
 * Admin actions on accounts: grant or revoke a Professional entitlement.
 * Each action re-checks the admin session (the layout check is not enough
 * for a server action) and is written to the audit log.
 */

import { revalidatePath } from "next/cache";
import { isAdminAuthenticated } from "@/lib/auth/admin-auth";
import { grantAccountEntitlement, revokeAccountEntitlement } from "@/lib/commerce/entitlements";

export async function grantAction(formData: FormData): Promise<void> {
  if (!(await isAdminAuthenticated())) throw new Error("Not authorized");
  await grantAccountEntitlement({
    accountId: String(formData.get("accountId") ?? ""),
    key: String(formData.get("key") ?? ""),
    by: "admin",
    note: String(formData.get("note") ?? "").trim() || undefined,
  });
  revalidatePath("/hp-ctrl-8k3m9x/accounts");
}

export async function revokeAction(formData: FormData): Promise<void> {
  if (!(await isAdminAuthenticated())) throw new Error("Not authorized");
  const grantId = Number(formData.get("grantId"));
  if (Number.isInteger(grantId) && grantId > 0) await revokeAccountEntitlement({ grantId, by: "admin" });
  revalidatePath("/hp-ctrl-8k3m9x/accounts");
}
