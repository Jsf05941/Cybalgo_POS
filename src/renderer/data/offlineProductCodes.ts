export type OfflinePlanCode = {
  code: string;
  plan: "starter" | "growth" | "pro";
  label: string;
  maxUses: number;
  expiresAt?: string;
};

export type OfflineCodeValidation =
  | { ok: true; code: OfflinePlanCode }
  | { ok: false; reason: "empty" | "invalid" | "expired" | "used" };

export const offlineProductCodes: OfflinePlanCode[] = [
  {
    code: "CYBALGO-FOUNDERS",
    plan: "pro",
    label: "Founders offline activation",
    maxUses: 1,
    expiresAt: "2027-12-31"
  },
  {
    code: "CYBALGO-PARTNER",
    plan: "growth",
    label: "Partner offline activation",
    maxUses: 1,
    expiresAt: "2027-12-31"
  },
  {
    code: "POS-DEMO",
    plan: "starter",
    label: "Demo offline activation",
    maxUses: 3,
    expiresAt: "2027-12-31"
  }
];

export const validateOfflineProductCode = (rawCode: string, usedCodes: string[] = []): OfflineCodeValidation => {
  const normalizedCode = rawCode.trim().toUpperCase();
  if (!normalizedCode) return { ok: false, reason: "empty" };

  const code = offlineProductCodes.find((item) => item.code === normalizedCode);
  if (!code) return { ok: false, reason: "invalid" };

  if (code.expiresAt) {
    const expirationDate = new Date(`${code.expiresAt}T23:59:59`);
    if (expirationDate < new Date()) return { ok: false, reason: "expired" };
  }

  const usageCount = usedCodes.filter((item) => item === normalizedCode).length;
  if (usageCount >= code.maxUses) return { ok: false, reason: "used" };

  return { ok: true, code };
};
