/// <reference types="vite/client" />

interface Window {
  alezPOS?: {
    printReceipt: () => Promise<{ ok: boolean }>;
    loadDatabase: () => Promise<unknown | null>;
    saveDatabase: (data: unknown) => Promise<{ ok: boolean; path: string }>;
    saveBusinessProfile: (profile: {
      businessName: string;
      legalName: string;
      ownerName: string;
      email: string;
      phone: string;
      address: string;
      city: string;
      stateRegion: string;
      country: string;
    }) => Promise<{
      ok: boolean;
      path: string;
      profile: {
        businessName: string;
        legalName: string;
        ownerName: string;
        email: string;
        phone: string;
        address: string;
        city: string;
        stateRegion: string;
        country: string;
      } | null;
    }>;
    getDatabasePath: () => Promise<string>;
    getSyncStatus: () => Promise<{
      databasePath: string;
      cloudConfigured: boolean;
      pending: number;
      failed: number;
      lastSynced: string | null;
    }>;
    pushSyncQueue: () => Promise<{
      ok: boolean;
      pushed: number;
      message?: string;
      status: {
        databasePath: string;
        cloudConfigured: boolean;
        pending: number;
        failed: number;
        lastSynced: string | null;
      };
    }>;
    getLicenseStatus: () => Promise<{
      device: {
        id: string;
        name: string;
        platform: string;
        status: "active" | "disabled";
        activatedAt: string;
        lastSeenAt: string;
        deactivatedAt: string | null;
      };
      license: null | {
        deviceId: string;
        businessName: string;
        plan: "starter" | "growth" | "pro";
        source: "stripe" | "offline_code" | "manual";
        sourceRef: string | null;
        status: "active" | "grace" | "expired" | "disabled" | "missing";
        validUntil: string;
        graceUntil: string;
        lastCheckedAt: string;
      };
      status: "active" | "grace" | "expired" | "disabled" | "missing";
    }>;
    issueLocalLicense: (payload: {
      plan: "starter" | "growth" | "pro";
      businessName: string;
      source: "stripe" | "offline_code" | "manual";
      sourceRef?: string | null;
    }) => Promise<{ ok: boolean }>;
    listDevices: () => Promise<
      Array<{
        id: string;
        name: string;
        platform: string;
        status: "active" | "disabled";
        activatedAt: string;
        lastSeenAt: string;
        deactivatedAt: string | null;
      }>
    >;
    disableCurrentDevice: () => Promise<{ ok: boolean }>;
    disableDevice: (deviceId: string) => Promise<{ ok: boolean; message?: string }>;
    pullEntitlements: () => Promise<{
      ok: boolean;
      message?: string;
      devices: Array<{
        id: string;
        name: string;
        platform: string;
        status: "active" | "disabled";
        activatedAt: string;
        lastSeenAt: string;
        deactivatedAt: string | null;
      }>;
      status: {
        device: {
          id: string;
          name: string;
          platform: string;
          status: "active" | "disabled";
          activatedAt: string;
          lastSeenAt: string;
          deactivatedAt: string | null;
        };
        license: null | {
          deviceId: string;
          businessName: string;
          plan: "starter" | "growth" | "pro";
          source: "stripe" | "offline_code" | "manual";
          sourceRef: string | null;
          status: "active" | "grace" | "expired" | "disabled" | "missing";
          validUntil: string;
          graceUntil: string;
          lastCheckedAt: string;
        };
        status: "active" | "grace" | "expired" | "disabled" | "missing";
      };
    }>;
    openStripeCheckout: (payload: {
      plan: "starter" | "growth" | "pro";
      interval?: "monthly" | "yearly";
      businessId?: string;
      businessName: string;
      legalName: string;
      ownerName: string;
      email: string;
      phone: string;
      address: string;
      city: string;
      stateRegion: string;
      country: string;
      deviceId?: string;
    }) => Promise<{ ok: boolean; message?: string }>;
    linkCloudBusiness: (payload: {
      email: string;
      businessName: string;
      legalName?: string;
      ownerName?: string;
      phone?: string;
      address?: string;
      city?: string;
      stateRegion?: string;
      country?: string;
      productCode?: string;
      allowCreate?: boolean;
    }) => Promise<{
      ok: boolean;
      businessId?: string;
      businessName?: string | null;
      email?: string | null;
      status?: string | null;
      planCode?: "starter" | "growth" | "pro";
      validUntil?: string;
      graceUntil?: string;
      message?: string;
    }>;
    startEmailVerification: (payload: {
      email: string;
      businessName?: string;
      ownerName?: string;
      language?: "fr" | "en" | "es";
    }) => Promise<{
      ok: boolean;
      sent?: boolean;
      expiresAt?: string;
      devCode?: string;
      message?: string;
    }>;
    verifyEmailCode: (payload: {
      email: string;
      code: string;
      businessName?: string;
      ownerName?: string;
      language?: "fr" | "en" | "es";
    }) => Promise<{
      ok: boolean;
      message?: string;
    }>;
    sendUserPinEmail: (payload: {
      email: string;
      userName: string;
      businessName?: string;
      pin: string;
      language?: "fr" | "en" | "es";
    }) => Promise<{
      ok: boolean;
      sent?: boolean;
      message?: string;
    }>;
    getQuickBooksStatus: () => Promise<{
      configured: boolean;
      connected: boolean;
      status: "connected" | "disconnected" | "error" | "not_configured" | "missing_business";
      realmId?: string | null;
      environment?: "sandbox" | "production";
      connectedAt?: string | null;
      disconnectedAt?: string | null;
      lastError?: string | null;
      message?: string;
    }>;
    connectQuickBooks: () => Promise<{ ok: boolean; message?: string }>;
    disconnectQuickBooks: () => Promise<{
      configured: boolean;
      connected: boolean;
      status: "connected" | "disconnected" | "error" | "not_configured" | "missing_business";
      realmId?: string | null;
      environment?: "sandbox" | "production";
      connectedAt?: string | null;
      disconnectedAt?: string | null;
      lastError?: string | null;
      message?: string;
    }>;
    syncQuickBooksSale: (sale: unknown) => Promise<{
      ok: boolean;
      quickBooksId?: string;
      syncedAt?: string;
      message?: string;
    }>;
  };
}
