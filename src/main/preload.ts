import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("alezPOS", {
  printReceipt: () => ipcRenderer.invoke("receipt:print"),
  loadDatabase: () => ipcRenderer.invoke("db:load"),
  saveDatabase: (data: unknown) => ipcRenderer.invoke("db:save", data),
  saveBusinessProfile: (profile: unknown) => ipcRenderer.invoke("business-profile:save", profile),
  getDatabasePath: () => ipcRenderer.invoke("db:path"),
  getSyncStatus: () => ipcRenderer.invoke("sync:status"),
  pushSyncQueue: () => ipcRenderer.invoke("sync:push"),
  getLicenseStatus: () => ipcRenderer.invoke("license:status"),
  issueLocalLicense: (payload: unknown) => ipcRenderer.invoke("license:issue-local", payload),
  listDevices: () => ipcRenderer.invoke("devices:list"),
  disableCurrentDevice: () => ipcRenderer.invoke("devices:disable-current"),
  disableDevice: (deviceId: string) => ipcRenderer.invoke("devices:disable", deviceId),
  pullEntitlements: () => ipcRenderer.invoke("entitlements:pull"),
  openStripeCheckout: (payload: unknown) => ipcRenderer.invoke("billing:stripe-checkout", payload),
  linkCloudBusiness: (payload: unknown) => ipcRenderer.invoke("cloud:link", payload),
  startEmailVerification: (payload: unknown) => ipcRenderer.invoke("email-verification:start", payload),
  verifyEmailCode: (payload: unknown) => ipcRenderer.invoke("email-verification:verify", payload),
  sendUserPinEmail: (payload: unknown) => ipcRenderer.invoke("user-pin:email", payload),
  getQuickBooksStatus: () => ipcRenderer.invoke("quickbooks:status"),
  connectQuickBooks: () => ipcRenderer.invoke("quickbooks:connect"),
  disconnectQuickBooks: () => ipcRenderer.invoke("quickbooks:disconnect"),
  syncQuickBooksSale: (sale: unknown) => ipcRenderer.invoke("quickbooks:sync-sale", sale)
});
