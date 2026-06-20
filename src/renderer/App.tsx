import { CreditCard, LogOut, Minus, Plus, Printer, ReceiptText, Search, ShieldCheck, Trash2 } from "lucide-react";
import { City, Country, State } from "country-state-city";
import { useEffect, useMemo, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import brandLogo from "./assets/brand/cybalgo-pos-logo.svg";
import brandLogoInverse from "./assets/brand/cybalgo-pos-logo-inverse.svg";
import { Product, products } from "./data/products";

type CartLine = Product & {
  quantity: number;
};

type Sale = {
  id: string;
  createdAt: string;
  method: "Cash" | "Card";
  total: number;
  status?: "completed" | "edited" | "voided";
  voidedAt?: string;
  cashReceived?: number;
  changeDue?: number;
  quickBooksStatus?: "pending" | "synced" | "failed";
  quickBooksId?: string;
  quickBooksSyncedAt?: string;
  quickBooksError?: string;
  items: CartLine[];
  customer?: Customer;
};

type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  notes: string;
  active: boolean;
};

type UserAccount = {
  id: string;
  name: string;
  email: string;
  role: "Admin" | "Manager" | "Cashier";
  pin: string;
  active: boolean;
};

type CatalogCategory = {
  id: string;
  name: string;
  kind: "product" | "service";
  active: boolean;
  createdAt: string;
};

type ProductForm = {
  name: string;
  sku: string;
  category: string;
  price: string;
  stock: string;
};

type CatalogImportRow = {
  name?: string;
  sku?: string;
  category?: string;
  price?: string | number;
  stock?: string | number;
  itemType?: string;
  itemtype?: string;
  type?: string;
};

type CategoryForm = {
  name: string;
  kind: CatalogCategory["kind"];
};

type UserForm = {
  name: string;
  email: string;
  role: UserAccount["role"];
  pin: string;
};

type CustomerForm = {
  name: string;
  phone: string;
  email: string;
  notes: string;
};

type LoginForm = {
  email: string;
  pin: string;
};

type SignupForm = {
  businessName: string;
  legalName: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  stateRegion: string;
  city: string;
  country: string;
  plan: "starter" | "growth" | "pro";
  productCode: string;
  pin: string;
};

type BusinessProfile = {
  businessName: string;
  legalName: string;
  ownerName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  stateRegion: string;
  country: string;
  currencyCode: string;
};

type TransactionFilter = "day" | "week" | "month" | "year" | "custom";
type InsightFilter = "day" | "week" | "month" | "year";
type AdminSection =
  | "overview"
  | "insights"
  | "system"
  | "business"
  | "products"
  | "categories"
  | "inventory"
  | "customers"
  | "users"
  | "devices"
  | "quickbooks"
  | "transactions";
type Language = "fr" | "en" | "es";
type SignupStep = "business" | "email" | "activation";
type ActivationMode = "code" | "stripe";

type DatabaseSnapshot = {
  version: 1;
  businessProfile?: BusinessProfile;
  catalog: Product[];
  categories?: CatalogCategory[];
  customers: Customer[];
  users: UserAccount[];
  sales: Sale[];
  offlineActivations?: OfflineActivation[];
};

type SyncStatus = {
  databasePath: string;
  cloudConfigured: boolean;
  pending: number;
  failed: number;
  lastSynced: string | null;
};

type SyncLogEntry = {
  id: string;
  status: "running" | "completed" | "blocked";
  source: "auto" | "manual";
  message: string;
  startedAt: string;
  finishedAt?: string;
  pushed?: number;
};

type OfflineActivation = {
  code: string;
  plan: "starter" | "growth" | "pro";
  activatedAt: string;
  businessName: string;
};

type DeviceRecord = {
  id: string;
  name: string;
  platform: string;
  status: "active" | "disabled";
  activatedAt: string;
  lastSeenAt: string;
  deactivatedAt: string | null;
};

type LicenseStatus = {
  device: DeviceRecord;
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

type QuickBooksStatus = {
  configured: boolean;
  connected: boolean;
  status: "connected" | "disconnected" | "error" | "not_configured" | "missing_business";
  realmId?: string | null;
  environment?: "sandbox" | "production";
  connectedAt?: string | null;
  disconnectedAt?: string | null;
  lastError?: string | null;
  message?: string;
};

type CloudLinkResult = {
  ok: boolean;
  businessId?: string;
  businessName?: string | null;
  email?: string | null;
  status?: string | null;
  planCode?: "starter" | "growth" | "pro";
  validUntil?: string;
  graceUntil?: string;
  message?: string;
};

const taxRate = 0.07;
const currencyOptions = [
  { code: "HTG", label: "HTG - Gourde haitienne" },
  { code: "USD", label: "USD - US Dollar" },
  { code: "CAD", label: "CAD - Canadian Dollar" },
  { code: "EUR", label: "EUR - Euro" },
  { code: "DOP", label: "DOP - Dominican Peso" }
];
const defaultCatalogCategories: CatalogCategory[] = [
  { id: "cat-food", name: "Food", kind: "product", active: true, createdAt: "2026-01-01T00:00:00.000Z" },
  { id: "cat-drinks", name: "Drinks", kind: "product", active: true, createdAt: "2026-01-01T00:00:00.000Z" },
  { id: "cat-retail", name: "Retail", kind: "product", active: true, createdAt: "2026-01-01T00:00:00.000Z" },
  { id: "cat-services", name: "Services", kind: "service", active: true, createdAt: "2026-01-01T00:00:00.000Z" }
];
const defaultBusinessProfile: BusinessProfile = {
  businessName: "Cybalgo POS",
  legalName: "",
  ownerName: "",
  email: "",
  phone: "",
  address: "",
  city: "",
  stateRegion: "",
  country: "",
  currencyCode: "USD"
};
const signupPlans = [
  { code: "starter", name: "Starter", price: "$29/mo", detail: "1 register, 3 users" },
  { code: "growth", name: "Growth", price: "$79/mo", detail: "3 registers, 10 users" },
  { code: "pro", name: "Pro", price: "$149/mo", detail: "10 registers, 30 users" }
] as const;


const translations = {
  fr: {
    addCustomer: "Ajouter client",
    addProduct: "Ajouter produit",
    addService: "Ajouter service",
    address: "Adresse",
    admin: "Admin",
    adminConsole: "Console admin",
    back: "Retour",
    businessName: "Nom entreprise",
    businessProfile: "Entreprise",
    saveBusinessProfile: "Sauvegarder entreprise",
    savedBusinessProfile: "Entreprise sauvegardee dans SQLite.",
    card: "Carte",
    cash: "Espèces",
    cashier: "Caissier",
    city: "Ville",
    codeActivation: "J'ai un code produit",
    configurePos: "Créer le compte et configurer le POS",
    createAccount: "Créer compte",
    createBusiness: "Créer entreprise",
    country: "Pays",
    customer: "Client",
    customers: "Clients",
    currencyLabel: "Devise",
    dashboard: "Tableau de bord",
    deactivateDevice: "Désactiver cet appareil",
    devices: "Appareils",
    deviceAccess: "Acces appareils",
    quickBooks: "QuickBooks",
    quickBooksConnected: "QuickBooks connecte",
    quickBooksDisconnected: "QuickBooks deconnecte",
    quickBooksHelp: "Connectez le compte QuickBooks de l'entreprise pour preparer la synchronisation comptable.",
    quickBooksOpened: "Autorisation QuickBooks ouverte dans le navigateur.",
    quickBooksNeedsCloud: "Impossible d'ouvrir QuickBooks: cette installation n'est pas encore liee a l'entreprise cloud Supabase.",
    linkCloudBusiness: "Lier cette installation au cloud",
    cloudBusinessLinked: "Installation liee au cloud.",
    cloudLinkTitle: "Lier cette installation",
    cloudLinkText: "Associez cet ordinateur a l'entreprise creee apres paiement ou activation.",
    quickBooksConnectTitle: "Connecter QuickBooks",
    quickBooksConnectText: "Ouvrez QuickBooks, connectez-vous, puis autorisez Cybalgo POS.",
    quickBooksSyncTitle: "Synchroniser les ventes",
    quickBooksSyncText: "Apres connexion, envoyez les ventes depuis l'historique des transactions.",
    completed: "Termine",
    todo: "A faire",
    quickBooksWorking: "Action en cours...",
    restartRequired: "Veuillez fermer et relancer Cybalgo POS pour activer cette nouvelle action.",
    connectQuickBooks: "Connecter QuickBooks",
    disconnectQuickBooks: "Deconnecter QuickBooks",
    syncToQuickBooks: "Envoyer a QuickBooks",
    refreshStatus: "Actualiser statut",
    email: "Email",
    emailCode: "Code de confirmation",
    emailCodeHelp: "Entrez le code a 6 chiffres envoye a votre adresse email.",
    emailCodeSent: "Code envoye. Verifiez votre boite email.",
    emailVerificationTitle: "Confirmez votre email",
    emailVerificationText: "Nous devons confirmer cette adresse avant de creer l'entreprise dans Supabase.",
    resendCode: "Renvoyer le code",
    verifyEmail: "Confirmer email",
    fullName: "Nom complet",
    getStarted: "Démarrer",
    inventory: "Inventaire",
    insights: "Insights",
    insightsPeriod: "Periode du tableau de bord",
    systemStatus: "Systeme",
    day: "Jour",
    week: "Semaine",
    month: "Mois",
    year: "Annee",
    salesProgress: "Progression des ventes",
    topItems: "Meilleurs articles",
    paymentMix: "Modes de paiement",
    productServiceMix: "Produits vs services",
    topCustomers: "Meilleurs clients",
    noChartData: "Pas encore assez de donnees.",
    importCatalog: "Importer produits/services",
    importCatalogHelp: "Telechargez le modele, remplissez-le dans Excel, puis importez le fichier CSV.",
    importedCatalog: "articles importes.",
    downloadExcelTemplate: "Telecharger modele Excel",
    landingTitle: "Lancez et gérez votre point de vente depuis un espace clair.",
    landingSubtitle:
      "Inscrivez votre entreprise, choisissez un plan, invitez votre équipe, gérez le stock et suivez les transactions en temps réel.",
    legalName: "Nom légal",
    login: "Connexion",
    logout: "Déconnexion",
    cloudBackup: "Sauvegarde cloud",
    cloudInactive: "Cloud inactif",
    localStorage: "Stockage local",
    license: "Licence",
    licenseMissing: "Licence absente",
    lowStock: "Stock faible",
    name: "Nom",
    noTransactions: "Aucune transaction trouvée pour cette période.",
    ownerName: "Nom propriétaire",
    phone: "Téléphone",
    pin: "PIN",
    forgotPin: "PIN oublie ?",
    resetPinEmail: "Email admin",
    sendNewPin: "Envoyer un nouveau PIN",
    backToLogin: "Retour connexion",
    adminPinResetSent: "Si cet email correspond a un admin actif, un nouveau PIN vient d'etre envoye.",
    adminOnlyPinReset: "La reinitialisation du PIN est reservee aux comptes Admin actifs.",
    plans: "Plans",
    pointOfSale: "Point de vente",
    productCode: "Code produit / coupon",
    productCodeHelp: "Si le code est valide, le plan sera activé sans paiement Stripe.",
    productCodeQuestion: "Avez-vous un code produit ?",
    products: "Produits",
    register: "Caisse",
    registerCompany: "Inscrire votre entreprise",
    revenue: "Revenu",
    refreshCloud: "Actualiser cloud",
    role: "Rôle",
    resetPin: "Regenerer PIN",
    sendingPin: "Envoi du PIN...",
    pinEmailSent: "Nouveau PIN enregistre et envoye par email.",
    pinEmailFailed: "PIN enregistre, mais l'email n'a pas pu etre envoye.",
    searchProduct: "Rechercher produit, SKU ou code-barres",
    barcodeReady: "Scannez un code-barres pour ajouter l'article au panier.",
    barcodeAdded: "Article ajoute par scan.",
    barcodeNotFound: "Aucun article trouve pour ce code-barres.",
    skuBarcode: "SKU / code-barres",
    signIn: "Se connecter",
    signInTitle: "Connectez-vous à votre POS",
    startConfiguration: "Commencer la configuration",
    stripeCheckout: "Continuer avec Stripe",
    stripePayment: "Payer avec Stripe",
    stock: "Stock",
    stockControl: "Contrôle stock",
    syncFailed: "Échecs sync",
    syncLog: "Journal sync",
    syncRunning: "Synchronisation en cours",
    syncCompleted: "Synchronisation terminee",
    syncBlocked: "Synchronisation bloquee",
    noSyncLog: "Aucune synchronisation lancee pour le moment.",
    syncNow: "Synchroniser",
    syncPending: "En attente sync",
    syncNotConfigured: "Connexion cloud non configurée",
    stateRegion: "État / région",
    subtotal: "Sous-total",
    tax: "Taxe",
    total: "Total",
    transactions: "Transactions",
    users: "Utilisateurs",
    categories: "Categories",
    categoryName: "Nom categorie",
    categoryType: "Type categorie",
    createCategory: "Creer categorie",
    productCategory: "Produit",
    serviceCategory: "Service",
    welcomeBack: "Bon retour"
  },
  en: {
    addCustomer: "Add Customer",
    addProduct: "Add Product",
    addService: "Add Service",
    address: "Address",
    admin: "Admin",
    adminConsole: "Admin Console",
    back: "Back",
    businessName: "Business name",
    businessProfile: "Business",
    saveBusinessProfile: "Save business",
    savedBusinessProfile: "Business saved to SQLite.",
    card: "Card",
    cash: "Cash",
    cashier: "Cashier",
    city: "City",
    codeActivation: "I have a product code",
    configurePos: "Create account and configure POS",
    createAccount: "Create Account",
    createBusiness: "Create business",
    country: "Country",
    customer: "Customer",
    customers: "Customers",
    currencyLabel: "Currency",
    dashboard: "Dashboard",
    deactivateDevice: "Deactivate this device",
    devices: "Devices",
    deviceAccess: "Device access",
    quickBooks: "QuickBooks",
    quickBooksConnected: "QuickBooks connected",
    quickBooksDisconnected: "QuickBooks disconnected",
    quickBooksHelp: "Connect the company's QuickBooks account to prepare accounting sync.",
    quickBooksOpened: "QuickBooks authorization opened in your browser.",
    quickBooksNeedsCloud: "QuickBooks cannot open: this installation is not linked to the Supabase cloud business yet.",
    linkCloudBusiness: "Link this installation to cloud",
    cloudBusinessLinked: "Installation linked to cloud.",
    cloudLinkTitle: "Link this installation",
    cloudLinkText: "Associate this computer with the business created after payment or activation.",
    quickBooksConnectTitle: "Connect QuickBooks",
    quickBooksConnectText: "Open QuickBooks, sign in, then authorize Cybalgo POS.",
    quickBooksSyncTitle: "Sync sales",
    quickBooksSyncText: "After connection, send sales from the transaction history.",
    completed: "Done",
    todo: "To do",
    quickBooksWorking: "Working...",
    restartRequired: "Please close and restart Cybalgo POS to enable this new action.",
    connectQuickBooks: "Connect QuickBooks",
    disconnectQuickBooks: "Disconnect QuickBooks",
    syncToQuickBooks: "Send to QuickBooks",
    refreshStatus: "Refresh status",
    email: "Email",
    emailCode: "Confirmation code",
    emailCodeHelp: "Enter the 6-digit code sent to your email address.",
    emailCodeSent: "Code sent. Check your email inbox.",
    emailVerificationTitle: "Confirm your email",
    emailVerificationText: "We need to confirm this address before creating the business in Supabase.",
    resendCode: "Resend code",
    verifyEmail: "Confirm email",
    fullName: "Full name",
    getStarted: "Get started",
    inventory: "Inventory",
    insights: "Insights",
    insightsPeriod: "Dashboard period",
    systemStatus: "System",
    day: "Day",
    week: "Week",
    month: "Month",
    year: "Year",
    salesProgress: "Sales progress",
    topItems: "Top items",
    paymentMix: "Payment mix",
    productServiceMix: "Products vs services",
    topCustomers: "Top customers",
    noChartData: "Not enough data yet.",
    importCatalog: "Import products/services",
    importCatalogHelp: "Download the template, fill it in Excel, then import the CSV file.",
    importedCatalog: "items imported.",
    downloadExcelTemplate: "Download Excel template",
    landingTitle: "Launch and manage your point of sale from one clean workspace.",
    landingSubtitle:
      "Register your business, choose a plan, invite your team, track stock, and watch transactions appear in real time.",
    legalName: "Legal name",
    login: "Login",
    logout: "Logout",
    cloudBackup: "Cloud backup",
    cloudInactive: "Cloud inactive",
    localStorage: "Local storage",
    license: "License",
    licenseMissing: "Missing license",
    lowStock: "Low stock",
    name: "Name",
    noTransactions: "No transactions found for this period.",
    ownerName: "Owner name",
    phone: "Phone",
    pin: "PIN",
    forgotPin: "Forgot PIN?",
    resetPinEmail: "Admin email",
    sendNewPin: "Send new PIN",
    backToLogin: "Back to login",
    adminPinResetSent: "If this email belongs to an active admin, a new PIN has been sent.",
    adminOnlyPinReset: "PIN reset is only available for active Admin accounts.",
    plans: "Plans",
    pointOfSale: "Point of Sale",
    productCode: "Product / coupon code",
    productCodeHelp: "If the code is valid, the plan is activated without Stripe payment.",
    productCodeQuestion: "Do you have a product code?",
    products: "Products",
    register: "Register",
    registerCompany: "Register your company",
    revenue: "Revenue",
    refreshCloud: "Refresh cloud",
    role: "Role",
    resetPin: "Regenerate PIN",
    sendingPin: "Sending PIN...",
    pinEmailSent: "New PIN saved and sent by email.",
    pinEmailFailed: "PIN saved, but the email could not be sent.",
    searchProduct: "Search product, SKU, or barcode",
    barcodeReady: "Scan a barcode to add the item to the cart.",
    barcodeAdded: "Item added by scan.",
    barcodeNotFound: "No item found for this barcode.",
    skuBarcode: "SKU / barcode",
    signIn: "Sign in",
    signInTitle: "Sign in to your POS",
    startConfiguration: "Start configuration",
    stripeCheckout: "Continue with Stripe",
    stripePayment: "Pay with Stripe",
    stock: "Stock",
    stockControl: "Stock control",
    syncFailed: "Sync failed",
    syncLog: "Sync log",
    syncRunning: "Sync running",
    syncCompleted: "Sync completed",
    syncBlocked: "Sync blocked",
    noSyncLog: "No synchronization has run yet.",
    syncNow: "Sync now",
    syncPending: "Sync pending",
    syncNotConfigured: "Cloud connection is not configured",
    stateRegion: "State / Region",
    subtotal: "Subtotal",
    tax: "Tax",
    total: "Total",
    transactions: "Transactions",
    users: "Users",
    categories: "Categories",
    categoryName: "Category name",
    categoryType: "Category type",
    createCategory: "Create Category",
    productCategory: "Product",
    serviceCategory: "Service",
    welcomeBack: "Welcome back"
  },
  es: {
    addCustomer: "Agregar cliente",
    addProduct: "Agregar producto",
    addService: "Agregar servicio",
    address: "Dirección",
    admin: "Admin",
    adminConsole: "Panel admin",
    back: "Atrás",
    businessName: "Nombre empresa",
    businessProfile: "Empresa",
    saveBusinessProfile: "Guardar empresa",
    savedBusinessProfile: "Empresa guardada en SQLite.",
    card: "Tarjeta",
    cash: "Efectivo",
    cashier: "Cajero",
    city: "Ciudad",
    codeActivation: "Tengo un código producto",
    configurePos: "Crear cuenta y configurar POS",
    createAccount: "Crear cuenta",
    createBusiness: "Crear empresa",
    country: "País",
    customer: "Cliente",
    customers: "Clientes",
    currencyLabel: "Moneda",
    dashboard: "Panel",
    deactivateDevice: "Desactivar este dispositivo",
    devices: "Dispositivos",
    deviceAccess: "Acceso dispositivos",
    quickBooks: "QuickBooks",
    quickBooksConnected: "QuickBooks conectado",
    quickBooksDisconnected: "QuickBooks desconectado",
    quickBooksHelp: "Conecta la cuenta QuickBooks de la empresa para preparar la sincronizacion contable.",
    quickBooksOpened: "Autorizacion QuickBooks abierta en el navegador.",
    quickBooksNeedsCloud: "No se puede abrir QuickBooks: esta instalacion aun no esta vinculada a la empresa cloud Supabase.",
    linkCloudBusiness: "Vincular esta instalacion al cloud",
    cloudBusinessLinked: "Instalacion vinculada al cloud.",
    cloudLinkTitle: "Vincular esta instalacion",
    cloudLinkText: "Asocia este computador con la empresa creada despues del pago o activacion.",
    quickBooksConnectTitle: "Conectar QuickBooks",
    quickBooksConnectText: "Abre QuickBooks, inicia sesion y autoriza Cybalgo POS.",
    quickBooksSyncTitle: "Sincronizar ventas",
    quickBooksSyncText: "Despues de conectar, envia ventas desde el historial de transacciones.",
    completed: "Listo",
    todo: "Por hacer",
    quickBooksWorking: "Accion en curso...",
    restartRequired: "Cierra y reinicia Cybalgo POS para activar esta nueva accion.",
    connectQuickBooks: "Conectar QuickBooks",
    disconnectQuickBooks: "Desconectar QuickBooks",
    syncToQuickBooks: "Enviar a QuickBooks",
    refreshStatus: "Actualizar estado",
    email: "Email",
    emailCode: "Codigo de confirmacion",
    emailCodeHelp: "Ingresa el codigo de 6 digitos enviado a tu email.",
    emailCodeSent: "Codigo enviado. Revisa tu correo.",
    emailVerificationTitle: "Confirma tu email",
    emailVerificationText: "Debemos confirmar esta direccion antes de crear la empresa en Supabase.",
    resendCode: "Reenviar codigo",
    verifyEmail: "Confirmar email",
    fullName: "Nombre completo",
    getStarted: "Empezar",
    inventory: "Inventario",
    insights: "Insights",
    insightsPeriod: "Periodo del panel",
    systemStatus: "Sistema",
    day: "Dia",
    week: "Semana",
    month: "Mes",
    year: "Ano",
    salesProgress: "Progreso de ventas",
    topItems: "Mejores articulos",
    paymentMix: "Metodos de pago",
    productServiceMix: "Productos vs servicios",
    topCustomers: "Mejores clientes",
    noChartData: "Todavia no hay suficientes datos.",
    importCatalog: "Importar productos/servicios",
    importCatalogHelp: "Descarga el modelo, completalo en Excel y luego importa el CSV.",
    importedCatalog: "articulos importados.",
    downloadExcelTemplate: "Descargar modelo Excel",
    landingTitle: "Lanza y administra tu punto de venta desde un espacio claro.",
    landingSubtitle:
      "Registra tu empresa, elige un plan, invita a tu equipo, controla el stock y ve las transacciones en tiempo real.",
    legalName: "Razón social",
    login: "Entrar",
    logout: "Salir",
    cloudBackup: "Copia cloud",
    cloudInactive: "Cloud inactivo",
    localStorage: "Almacenamiento local",
    license: "Licencia",
    licenseMissing: "Licencia ausente",
    lowStock: "Stock bajo",
    name: "Nombre",
    noTransactions: "No hay transacciones para este período.",
    ownerName: "Nombre propietario",
    phone: "Teléfono",
    pin: "PIN",
    forgotPin: "Olvidaste el PIN?",
    resetPinEmail: "Email admin",
    sendNewPin: "Enviar nuevo PIN",
    backToLogin: "Volver al login",
    adminPinResetSent: "Si este email pertenece a un admin activo, se envio un nuevo PIN.",
    adminOnlyPinReset: "La recuperacion de PIN solo esta disponible para cuentas Admin activas.",
    plans: "Planes",
    pointOfSale: "Punto de venta",
    productCode: "Código producto / cupón",
    productCodeHelp: "Si el código es válido, el plan se activa sin pagar con Stripe.",
    productCodeQuestion: "¿Tienes un código producto?",
    products: "Productos",
    register: "Caja",
    registerCompany: "Registrar empresa",
    revenue: "Ingresos",
    refreshCloud: "Actualizar cloud",
    role: "Rol",
    resetPin: "Regenerar PIN",
    sendingPin: "Enviando PIN...",
    pinEmailSent: "Nuevo PIN guardado y enviado por email.",
    pinEmailFailed: "PIN guardado, pero no se pudo enviar el email.",
    searchProduct: "Buscar producto, SKU o codigo de barras",
    barcodeReady: "Escanea un codigo de barras para agregar el articulo al carrito.",
    barcodeAdded: "Articulo agregado por escaneo.",
    barcodeNotFound: "No se encontro ningun articulo para este codigo.",
    skuBarcode: "SKU / codigo de barras",
    signIn: "Iniciar sesión",
    signInTitle: "Inicia sesión en tu POS",
    startConfiguration: "Comenzar configuración",
    stripeCheckout: "Continuar con Stripe",
    stripePayment: "Pagar con Stripe",
    stock: "Stock",
    stockControl: "Control de stock",
    syncFailed: "Errores sync",
    syncLog: "Registro sync",
    syncRunning: "Sincronizacion en curso",
    syncCompleted: "Sincronizacion terminada",
    syncBlocked: "Sincronizacion bloqueada",
    noSyncLog: "Todavia no se ejecuto ninguna sincronizacion.",
    syncNow: "Sincronizar",
    syncPending: "Sync pendiente",
    syncNotConfigured: "Conexión cloud no configurada",
    stateRegion: "Estado / región",
    subtotal: "Subtotal",
    tax: "Impuesto",
    total: "Total",
    transactions: "Transacciones",
    users: "Usuarios",
    categories: "Categorias",
    categoryName: "Nombre categoria",
    categoryType: "Tipo categoria",
    createCategory: "Crear categoria",
    productCategory: "Producto",
    serviceCategory: "Servicio",
    welcomeBack: "Bienvenido"
  }
} satisfies Record<Language, Record<string, string>>;

const toDateInputValue = (date: Date) => date.toISOString().slice(0, 10);

const shortDateLabel = (date: Date) =>
  date.toLocaleDateString(undefined, { month: "short", day: "numeric" });

const chartColors = ["#213d37", "#b9892d", "#6f8f86", "#9d2d22", "#d8c5a5"];

const getPieGradient = (items: { value: number }[]) => {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) return "conic-gradient(#eee6da 0deg 360deg)";
  let current = 0;
  const segments = items.map((item, index) => {
    const start = current;
    const end = current + (item.value / total) * 360;
    current = end;
    const color = chartColors[index % chartColors.length];
    return `${color} ${start}deg ${end}deg`;
  });
  return `conic-gradient(${segments.join(", ")})`;
};

const getFilterRange = (filter: TransactionFilter, customStart: string, customEnd: string) => {
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  const end = new Date(now);
  end.setHours(23, 59, 59, 999);

  if (filter === "week") {
    const day = start.getDay();
    const mondayOffset = day === 0 ? -6 : 1 - day;
    start.setDate(start.getDate() + mondayOffset);
  }

  if (filter === "month") {
    start.setDate(1);
  }

  if (filter === "year") {
    start.setMonth(0, 1);
  }

  if (filter === "custom") {
    const customRangeStart = customStart ? new Date(`${customStart}T00:00:00`) : start;
    const customRangeEnd = customEnd ? new Date(`${customEnd}T23:59:59.999`) : end;
    return { start: customRangeStart, end: customRangeEnd };
  }

  return { start, end };
};

const buildSku = (name: string, category: string, existingProducts: Product[]) => {
  const categoryPrefix = category.slice(0, 3).toUpperCase();
  const namePrefix =
    name
      .replace(/[^a-z0-9]/gi, "")
      .slice(0, 3)
      .toUpperCase() || "NEW";
  const nextNumber = existingProducts.length + 1;

  return `${categoryPrefix}-${namePrefix}-${String(nextNumber).padStart(4, "0")}`;
};

const parseCsvLine = (line: string) => {
  const values: string[] = [];
  let current = "";
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const nextChar = line[index + 1];

    if (char === '"' && quoted && nextChar === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      quoted = !quoted;
      continue;
    }

    if (char === "," && !quoted) {
      values.push(current.trim());
      current = "";
      continue;
    }

    current += char;
  }

  values.push(current.trim());
  return values;
};

const parseCatalogImport = (contents: string, fileName: string): CatalogImportRow[] => {
  if (fileName.toLowerCase().endsWith(".json")) {
    const parsed = JSON.parse(contents) as unknown;
    return Array.isArray(parsed) ? (parsed as CatalogImportRow[]) : [];
  }

  const lines = contents.split(/\r?\n/).filter((line) => line.trim());
  if (lines.length < 2) return [];
  const headers = parseCsvLine(lines[0]).map((header) => header.trim().toLowerCase());

  return lines.slice(1).map((line) => {
    const values = parseCsvLine(line);
    return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])) as CatalogImportRow;
  });
};

const uniqueSku = (sku: string, existingProducts: Product[]) => {
  const normalized = sku.trim().toUpperCase();
  if (!existingProducts.some((product) => product.sku === normalized)) return normalized;

  let suffix = 2;
  let candidate = `${normalized}-${suffix}`;
  while (existingProducts.some((product) => product.sku === candidate)) {
    suffix += 1;
    candidate = `${normalized}-${suffix}`;
  }
  return candidate;
};

const downloadCatalogTemplate = () => {
  const rows = [
    ["name", "sku", "category", "price", "stock", "itemType"],
    ["Phone Case", "PHN-CASE", "Retail", "14.99", "20", "product"],
    ["Consultation", "SRV-CONS", "Services", "25.00", "", "service"]
  ];
  const csv = rows
    .map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(","))
    .join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "cybalgo-catalog-template.csv";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const normalizeProduct = (product: Product): Product => ({
  ...product,
  itemType: product.itemType ?? (product.category.toLowerCase().includes("service") ? "service" : "product")
});

const canUseLicense = (status?: LicenseStatus | null) => status?.status === "active" || status?.status === "grace";

const generatePin = () => {
  const cryptoSource = globalThis.crypto;
  if (cryptoSource?.getRandomValues) {
    return String(cryptoSource.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, "0");
  }
  return String(Math.floor(Math.random() * 1000000)).padStart(6, "0");
};

const businessProfileFromSignup = (form: SignupForm): BusinessProfile => ({
  businessName: form.businessName.trim(),
  legalName: form.legalName.trim(),
  ownerName: form.ownerName.trim(),
  email: form.email.trim().toLowerCase(),
  phone: form.phone.trim(),
  address: form.address.trim(),
  city: form.city,
  stateRegion: form.stateRegion,
  country: form.country,
  currencyCode: defaultBusinessProfile.currencyCode
});

const isDatabaseSnapshot = (value: unknown): value is DatabaseSnapshot => {
  if (!value || typeof value !== "object") return false;
  const snapshot = value as Partial<DatabaseSnapshot>;
  return (
    Array.isArray(snapshot.catalog) &&
    Array.isArray(snapshot.customers) &&
    Array.isArray(snapshot.users) &&
    Array.isArray(snapshot.sales)
  );
};

function App() {
  const [language, setLanguage] = useState<Language>("fr");
  const [view, setView] = useState<"register" | "admin" | "transactions">("register");
  const [adminSection, setAdminSection] = useState<AdminSection>("overview");
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile>(defaultBusinessProfile);
  const [catalog, setCatalog] = useState<Product[]>(products);
  const [catalogCategories, setCatalogCategories] = useState<CatalogCategory[]>(defaultCatalogCategories);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string | "All">("All");
  const [discount, setDiscount] = useState(0);
  const [cashReceived, setCashReceived] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [activeSale, setActiveSale] = useState<Sale | null>(null);
  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);
  const [selectedCustomerId, setSelectedCustomerId] = useState("walk-in");
  const [barcodeMessage, setBarcodeMessage] = useState("");
  const [productForm, setProductForm] = useState<ProductForm>({
    name: "",
    sku: "",
    category: "Retail",
    price: "",
    stock: ""
  });
  const [categoryForm, setCategoryForm] = useState<CategoryForm>({
    name: "",
    kind: "product"
  });
  const [userForm, setUserForm] = useState<UserForm>({
    name: "",
    email: "",
    role: "Cashier",
    pin: ""
  });
  const [customerForm, setCustomerForm] = useState<CustomerForm>({
    name: "",
    phone: "",
    email: "",
    notes: ""
  });
  const [customers, setCustomers] = useState<Customer[]>([
    {
      id: "c-001",
      name: "Walk-in Customer",
      phone: "",
      email: "",
      notes: "Default customer for anonymous sales.",
      active: true
    }
  ]);
  const [users, setUsers] = useState<UserAccount[]>([
    { id: "u-001", name: "Store Owner", email: "owner@alez.local", role: "Admin", pin: "0000", active: true },
    { id: "u-002", name: "Front Cashier", email: "cashier@alez.local", role: "Cashier", pin: "1234", active: true }
  ]);
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authMode, setAuthMode] = useState<"signup" | "login">("signup");
  const [signupStep, setSignupStep] = useState<SignupStep>("business");
  const [activationMode, setActivationMode] = useState<ActivationMode>("code");
  const [signupBusy, setSignupBusy] = useState(false);
  const [cloudBusiness, setCloudBusiness] = useState<CloudLinkResult | null>(null);
  const [emailVerificationCode, setEmailVerificationCode] = useState("");
  const [emailVerificationMessage, setEmailVerificationMessage] = useState("");
  const [loginForm, setLoginForm] = useState<LoginForm>({ email: "owner@alez.local", pin: "0000" });
  const [loginError, setLoginError] = useState("");
  const [showForgotPin, setShowForgotPin] = useState(false);
  const [forgotPinEmail, setForgotPinEmail] = useState("");
  const [forgotPinBusy, setForgotPinBusy] = useState(false);
  const [signupError, setSignupError] = useState("");
  const [signupForm, setSignupForm] = useState<SignupForm>({
    businessName: "",
    legalName: "",
    ownerName: "",
    email: "",
    phone: "",
    address: "",
    stateRegion: "FL",
    city: "Miami",
    country: "US",
    plan: "starter",
    productCode: "",
    pin: ""
  });
  const [transactionFilter, setTransactionFilter] = useState<TransactionFilter>("day");
  const [insightFilter, setInsightFilter] = useState<InsightFilter>("week");
  const [customStart, setCustomStart] = useState(toDateInputValue(new Date()));
  const [customEnd, setCustomEnd] = useState(toDateInputValue(new Date()));
  const [databaseReady, setDatabaseReady] = useState(false);
  const [databasePath, setDatabasePath] = useState("");
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);
  const [syncMessage, setSyncMessage] = useState("");
  const [syncLog, setSyncLog] = useState<SyncLogEntry[]>([]);
  const [userPinMessage, setUserPinMessage] = useState("");
  const [pinEmailBusyUserId, setPinEmailBusyUserId] = useState<string | null>(null);
  const [businessSaveMessage, setBusinessSaveMessage] = useState("");
  const [catalogImportMessage, setCatalogImportMessage] = useState("");
  const [offlineActivations, setOfflineActivations] = useState<OfflineActivation[]>([]);
  const [licenseStatus, setLicenseStatus] = useState<LicenseStatus | null>(null);
  const [devices, setDevices] = useState<DeviceRecord[]>([]);
  const [quickBooksStatus, setQuickBooksStatus] = useState<QuickBooksStatus | null>(null);
  const [quickBooksMessage, setQuickBooksMessage] = useState("");
  const [quickBooksBusy, setQuickBooksBusy] = useState<"link" | "connect" | "refresh" | "disconnect" | null>(null);
  const autoSyncInFlightRef = useRef(false);
  const quickBooksSyncInFlightRef = useRef(false);
  const t = (key: keyof (typeof translations)["en"]) => translations[language][key] ?? translations.en[key];
  const currency = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: businessProfile.currencyCode || "USD"
      }),
    [businessProfile.currencyCode]
  );

  const canAccessAdmin = currentUser?.role === "Admin" || currentUser?.role === "Manager";
  const transactionRange = useMemo(
    () => getFilterRange(transactionFilter, customStart, customEnd),
    [customEnd, customStart, transactionFilter]
  );
  const filteredSales = useMemo(
    () =>
      sales.filter((sale) => {
        const saleDate = new Date(sale.createdAt);
        return saleDate >= transactionRange.start && saleDate <= transactionRange.end;
      }),
    [sales, transactionRange]
  );
  const postedFilteredSales = filteredSales.filter((sale) => sale.status !== "voided");
  const filteredRevenue = postedFilteredSales.reduce((sum, sale) => sum + sale.total, 0);
  const postedSales = useMemo(() => sales.filter((sale) => sale.status !== "voided"), [sales]);
  const insightRange = useMemo(
    () => getFilterRange(insightFilter, customStart, customEnd),
    [customEnd, customStart, insightFilter]
  );
  const postedInsightSales = useMemo(
    () =>
      postedSales.filter((sale) => {
        const saleDate = new Date(sale.createdAt);
        return saleDate >= insightRange.start && saleDate <= insightRange.end;
      }),
    [insightRange, postedSales]
  );
  const insightRevenue = postedInsightSales.reduce((sum, sale) => sum + sale.total, 0);
  const insightProductUnits = postedInsightSales.reduce(
    (sum, sale) =>
      sum + sale.items.filter((item) => item.itemType !== "service").reduce((lineSum, item) => lineSum + item.quantity, 0),
    0
  );
  const insightServiceUnits = postedInsightSales.reduce(
    (sum, sale) =>
      sum + sale.items.filter((item) => item.itemType === "service").reduce((lineSum, item) => lineSum + item.quantity, 0),
    0
  );
  const insightCustomerCount = new Set(postedInsightSales.map((sale) => sale.customer?.id ?? "walk-in")).size;
  const salesProgressData = useMemo(() => {
    const buckets: { key: string; label: string; start: Date; end: Date; value: number }[] = [];
    if (insightFilter === "day") {
      for (let hour = 0; hour < 24; hour += 4) {
        const start = new Date(insightRange.start);
        start.setHours(hour, 0, 0, 0);
        const end = new Date(start);
        end.setHours(hour + 3, 59, 59, 999);
        buckets.push({ key: `h-${hour}`, label: `${String(hour).padStart(2, "0")}h`, start, end, value: 0 });
      }
    } else if (insightFilter === "week") {
      for (let index = 0; index < 7; index += 1) {
        const start = new Date(insightRange.start);
        start.setDate(start.getDate() + index);
        const end = new Date(start);
        end.setHours(23, 59, 59, 999);
        buckets.push({ key: start.toISOString().slice(0, 10), label: shortDateLabel(start), start, end, value: 0 });
      }
    } else if (insightFilter === "month") {
      let weekIndex = 1;
      const cursor = new Date(insightRange.start);
      while (cursor <= insightRange.end) {
        const start = new Date(cursor);
        const end = new Date(start);
        end.setDate(end.getDate() + 6);
        if (end > insightRange.end) end.setTime(insightRange.end.getTime());
        buckets.push({ key: `w-${weekIndex}`, label: `S${weekIndex}`, start, end, value: 0 });
        cursor.setDate(cursor.getDate() + 7);
        weekIndex += 1;
      }
    } else {
      for (let month = 0; month < 12; month += 1) {
        const start = new Date(insightRange.start);
        start.setMonth(month, 1);
        start.setHours(0, 0, 0, 0);
        const end = new Date(start);
        end.setMonth(month + 1, 0);
        end.setHours(23, 59, 59, 999);
        buckets.push({ key: `m-${month}`, label: start.toLocaleDateString(undefined, { month: "short" }), start, end, value: 0 });
      }
    }
    postedInsightSales.forEach((sale) => {
      const date = new Date(sale.createdAt);
      if (Number.isNaN(date.getTime())) return;
      const item = buckets.find((bucket) => date >= bucket.start && date <= bucket.end);
      if (item) item.value += sale.total;
    });
    return buckets;
  }, [insightFilter, insightRange, postedInsightSales]);
  const topItemData = useMemo(() => {
    const totals = new Map<string, { label: string; value: number; revenue: number }>();
    postedInsightSales.forEach((sale) => {
      sale.items.forEach((item) => {
        const existing = totals.get(item.id) ?? { label: item.name, value: 0, revenue: 0 };
        existing.value += item.quantity;
        existing.revenue += item.quantity * item.price;
        totals.set(item.id, existing);
      });
    });
    return [...totals.values()].sort((left, right) => right.revenue - left.revenue).slice(0, 5);
  }, [postedInsightSales]);
  const paymentMixData = useMemo(
    () =>
      ["Cash", "Card"].map((method) => ({
        label: method,
        value: postedInsightSales.filter((sale) => sale.method === method).reduce((sum, sale) => sum + sale.total, 0)
      })),
    [postedInsightSales]
  );
  const itemTypeRevenueData = useMemo(() => {
    const totals = { product: 0, service: 0 };
    postedInsightSales.forEach((sale) => {
      sale.items.forEach((item) => {
        totals[item.itemType === "service" ? "service" : "product"] += item.quantity * item.price;
      });
    });
    return [
      { label: t("productCategory"), value: totals.product },
      { label: t("serviceCategory"), value: totals.service }
    ];
  }, [postedInsightSales, language]);
  const topCustomerData = useMemo(() => {
    const totals = new Map<string, { label: string; value: number }>();
    postedInsightSales.forEach((sale) => {
      const key = sale.customer?.id ?? "walk-in";
      const label = sale.customer?.name ?? "Walk-in Customer";
      const existing = totals.get(key) ?? { label, value: 0 };
      existing.value += sale.total;
      totals.set(key, existing);
    });
    return [...totals.values()].sort((left, right) => right.value - left.value).slice(0, 5);
  }, [postedInsightSales]);

  const activeCatalogCategories = useMemo(
    () => catalogCategories.filter((item) => item.active),
    [catalogCategories]
  );
  const productFilterCategories = useMemo(
    () => ["All", ...new Set(catalog.map((product) => product.category))],
    [catalog]
  );
  const productFormCategories = useMemo(() => {
    const activeNames = activeCatalogCategories.map((item) => item.name);
    const productNames = catalog.map((product) => product.category);
    return [...new Set([...activeNames, ...productNames])];
  }, [activeCatalogCategories, catalog]);
  const categoryKindByName = useMemo(
    () => new Map(catalogCategories.map((item) => [item.name, item.kind])),
    [catalogCategories]
  );
  const selectedProductFormKind = categoryKindByName.get(productForm.category) ?? "product";
  const productFormActionLabel = selectedProductFormKind === "service" ? t("addService") : t("addProduct");
  const productFormTypeLabel = selectedProductFormKind === "service" ? t("serviceCategory") : t("productCategory");

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return catalog.filter((product) => {
      const matchesCategory = category === "All" || product.category === category;
      const matchesQuery =
        !normalizedQuery ||
        product.name.toLowerCase().includes(normalizedQuery) ||
        product.sku.toLowerCase().includes(normalizedQuery);

      return matchesCategory && matchesQuery;
    });
  }, [catalog, category, query]);

  const subtotal = cart.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const discountAmount = subtotal * (discount / 100);
  const taxable = Math.max(subtotal - discountAmount, 0);
  const tax = taxable * taxRate;
  const total = taxable + tax;
  const cashReceivedAmount = Number(cashReceived);
  const hasCashReceived = cashReceived.trim() !== "" && Number.isFinite(cashReceivedAmount);
  const cashChangeDue = Math.max((hasCashReceived ? cashReceivedAmount : 0) - total, 0);
  const canCompleteCashSale = cart.length > 0 && hasCashReceived && cashReceivedAmount >= total;
  const selectedCustomer = customers.find((customer) => customer.id === selectedCustomerId && customer.active);
  const countryOptions = useMemo(() => Country.getAllCountries(), []);
  const stateOptions = useMemo(() => State.getStatesOfCountry(signupForm.country), [signupForm.country]);
  const cityOptions = useMemo(
    () => City.getCitiesOfState(signupForm.country, signupForm.stateRegion),
    [signupForm.country, signupForm.stateRegion]
  );
  const profileStateOptions = useMemo(
    () => (businessProfile.country ? State.getStatesOfCountry(businessProfile.country) : []),
    [businessProfile.country]
  );
  const profileCityOptions = useMemo(
    () =>
      businessProfile.country && businessProfile.stateRegion
        ? City.getCitiesOfState(businessProfile.country, businessProfile.stateRegion)
        : [],
    [businessProfile.country, businessProfile.stateRegion]
  );
  const receiptCountryName =
    countryOptions.find((country) => country.isoCode === businessProfile.country)?.name || businessProfile.country;
  const receiptStateName =
    profileStateOptions.find((state) => state.isoCode === businessProfile.stateRegion)?.name ||
    businessProfile.stateRegion;
  const receiptAddressLines = [
    businessProfile.address,
    [businessProfile.city, receiptStateName, receiptCountryName].filter(Boolean).join(", "),
    businessProfile.phone,
    businessProfile.email
  ].filter(Boolean);

  useEffect(() => {
    const loadDatabase = async () => {
      const [storedData, storedPath] = await Promise.all([
        window.alezPOS?.loadDatabase(),
        window.alezPOS?.getDatabasePath()
      ]);

      if (storedPath) setDatabasePath(storedPath);
      if (isDatabaseSnapshot(storedData)) {
        if (storedData.businessProfile) setBusinessProfile({ ...defaultBusinessProfile, ...storedData.businessProfile });
        if (storedData.catalog.length > 0) setCatalog(storedData.catalog.map(normalizeProduct));
        if (storedData.categories && storedData.categories.length > 0) setCatalogCategories(storedData.categories);
        if (storedData.customers.length > 0) setCustomers(storedData.customers);
        if (storedData.users.length > 0) setUsers(storedData.users);
        setSales(storedData.sales);
        setOfflineActivations(storedData.offlineActivations ?? []);
      }

      const status = await window.alezPOS?.getSyncStatus();
      if (status) setSyncStatus(status);
      const license = await window.alezPOS?.getLicenseStatus();
      if (license) setLicenseStatus(license);
      const deviceList = await window.alezPOS?.listDevices();
      if (deviceList) setDevices(deviceList);
      const qbStatus = await window.alezPOS?.getQuickBooksStatus();
      if (qbStatus) setQuickBooksStatus(qbStatus);

      setDatabaseReady(true);
    };

    void loadDatabase();
  }, []);

  useEffect(() => {
    if (!databaseReady) return;

    const snapshot: DatabaseSnapshot = {
      version: 1,
      businessProfile,
      catalog,
      categories: catalogCategories,
      customers,
      users,
      sales,
      offlineActivations
    };

    const saveSnapshot = async () => {
      await window.alezPOS?.saveDatabase(snapshot);
      const status = await window.alezPOS?.getSyncStatus();
      if (status) setSyncStatus(status);
    };

    void saveSnapshot();
  }, [businessProfile, catalog, catalogCategories, customers, databaseReady, offlineActivations, sales, users]);

  useEffect(() => {
    if (productFormCategories.length === 0) return;
    if (!productFormCategories.includes(productForm.category)) {
      setProductForm((current) => ({ ...current, category: productFormCategories[0] }));
    }
  }, [productForm.category, productFormCategories]);

  useEffect(() => {
    if (!databaseReady || !syncStatus?.cloudConfigured) return;
    const hasQueuedWork = syncStatus.pending > 0 || syncStatus.failed > 0;
    if (!hasQueuedWork) return;

    const syncIfOnline = () => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      void runCloudSync("auto");
    };

    window.addEventListener("online", syncIfOnline);
    const intervalId = window.setInterval(syncIfOnline, 60_000);
    syncIfOnline();

    return () => {
      window.removeEventListener("online", syncIfOnline);
      window.clearInterval(intervalId);
    };
  }, [databaseReady, syncStatus?.cloudConfigured, syncStatus?.failed, syncStatus?.pending]);

  useEffect(() => {
    if (!databaseReady || !quickBooksStatus?.connected) return;
    const hasQuickBooksWork = sales.some((sale) => sale.status !== "voided" && sale.quickBooksStatus !== "synced");
    if (!hasQuickBooksWork) return;

    const syncQuickBooksIfOnline = () => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) return;
      void runQuickBooksAutoSync("auto");
    };

    window.addEventListener("online", syncQuickBooksIfOnline);
    const intervalId = window.setInterval(syncQuickBooksIfOnline, 60_000);
    syncQuickBooksIfOnline();

    return () => {
      window.removeEventListener("online", syncQuickBooksIfOnline);
      window.clearInterval(intervalId);
    };
  }, [databaseReady, quickBooksStatus?.connected, sales]);

  useEffect(() => {
    if (view !== "register") return;
    let buffer = "";
    let lastKeyAt = 0;

    const handleScanKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const targetTag = target?.tagName?.toLowerCase();
      const isTypingField = targetTag === "input" || targetTag === "textarea" || targetTag === "select";
      if (isTypingField) return;

      const now = Date.now();
      if (now - lastKeyAt > 120) buffer = "";
      lastKeyAt = now;

      if (event.key === "Enter") {
        if (buffer.length >= 4) {
          event.preventDefault();
          addScannedCode(buffer);
        }
        buffer = "";
        return;
      }

      if (event.key.length === 1) buffer += event.key;
    };

    window.addEventListener("keydown", handleScanKey);
    return () => window.removeEventListener("keydown", handleScanKey);
  }, [catalog, view]);

  const saveBusinessProfile = async () => {
    if (!databaseReady) return;
    const result = await window.alezPOS?.saveBusinessProfile(businessProfile);
    if (result?.ok) {
      if (result.profile) setBusinessProfile({ ...defaultBusinessProfile, ...result.profile });
      setBusinessSaveMessage(t("savedBusinessProfile"));
      const status = await window.alezPOS?.getSyncStatus();
      if (status) setSyncStatus(status);
    }
  };

  const updateSyncLogEntry = (entry: SyncLogEntry) => {
    setSyncLog((current) => [entry, ...current.filter((item) => item.id !== entry.id)].slice(0, 20));
  };

  const runCloudSync = async (mode: "manual" | "auto") => {
    if (autoSyncInFlightRef.current) return;
    autoSyncInFlightRef.current = true;
    if (mode === "manual") setSyncMessage("");
    const startedAt = new Date().toLocaleString();
    const logId = `sync-${Date.now()}`;
    updateSyncLogEntry({
      id: logId,
      status: "running",
      source: mode,
      message: t("syncRunning"),
      startedAt
    });
    try {
      const result = await window.alezPOS?.pushSyncQueue();
      if (!result) {
        updateSyncLogEntry({
          id: logId,
          status: "blocked",
          source: mode,
          message: `${t("syncBlocked")} · ${t("syncNotConfigured")}`,
          startedAt,
          finishedAt: new Date().toLocaleString()
        });
        return;
      }

      setSyncStatus(result.status);
      if (mode === "manual" || result.pushed > 0 || !result.ok) {
        setSyncMessage(result.ok ? `${result.pushed} event(s) synchronized.` : result.message ?? t("syncNotConfigured"));
      }
      if (result.ok) {
        const entitlements = await window.alezPOS?.pullEntitlements();
        if (entitlements) {
          setLicenseStatus(entitlements.status);
          setDevices(entitlements.devices);
        }
      }
      updateSyncLogEntry({
        id: logId,
        status: result.ok ? "completed" : "blocked",
        source: mode,
        message: result.ok
          ? `${t("syncCompleted")} · ${result.pushed} event(s)`
          : `${t("syncBlocked")} · ${result.message ?? t("syncNotConfigured")}`,
        startedAt,
        finishedAt: new Date().toLocaleString(),
        pushed: result.pushed
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (mode === "manual") setSyncMessage(message);
      updateSyncLogEntry({
        id: logId,
        status: "blocked",
        source: mode,
        message: `${t("syncBlocked")} · ${message}`,
        startedAt,
        finishedAt: new Date().toLocaleString()
      });
    } finally {
      autoSyncInFlightRef.current = false;
    }
  };

  const pushSyncQueue = async () => {
    await runCloudSync("manual");
  };

  const refreshEntitlements = async () => {
    setSyncMessage("");
    const result = await window.alezPOS?.pullEntitlements();
    if (!result) return;
    setLicenseStatus(result.status);
    setDevices(result.devices);
    setSyncMessage(result.ok ? "" : result.message ?? t("syncNotConfigured"));
  };

  const refreshQuickBooksStatus = async () => {
    if (!window.alezPOS?.getQuickBooksStatus) {
      setQuickBooksMessage(t("restartRequired"));
      return;
    }
    setQuickBooksBusy("refresh");
    setQuickBooksMessage(t("quickBooksWorking"));
    try {
      const result = await window.alezPOS.getQuickBooksStatus();
      setQuickBooksStatus(result);
      setQuickBooksMessage(result.message ?? "");
    } catch (error) {
      setQuickBooksMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setQuickBooksBusy(null);
    }
  };

  const autoLinkCloudBusiness = async (
    profile = businessProfile,
    productCode?: string,
    showMessage = false,
    allowCreate = false
  ): Promise<CloudLinkResult | null> => {
    if (!window.alezPOS?.linkCloudBusiness || !profile.email || !profile.businessName) return null;

    let result: CloudLinkResult;
    try {
      result = await window.alezPOS.linkCloudBusiness({
        email: profile.email,
        businessName: profile.businessName,
        legalName: profile.legalName,
        ownerName: profile.ownerName,
        phone: profile.phone,
        address: profile.address,
        city: profile.city,
        stateRegion: profile.stateRegion,
        country: profile.country,
        productCode,
        allowCreate
      });
    } catch (error) {
      result = { ok: false, message: error instanceof Error ? error.message : String(error) };
    }

    if (result.ok) {
      setCloudBusiness(result);
      const [status, sync] = await Promise.all([
        window.alezPOS.getQuickBooksStatus?.(),
        window.alezPOS.getSyncStatus?.()
      ]);
      if (status) setQuickBooksStatus(status);
      if (sync) setSyncStatus(sync);
      if (showMessage) setQuickBooksMessage(`${t("cloudBusinessLinked")} ${result.businessName ?? result.businessId}`);
    } else if (showMessage) {
      setQuickBooksMessage(result.message ?? t("quickBooksNeedsCloud"));
    }

    return result;
  };

  const connectQuickBooks = async () => {
    if (!window.alezPOS?.connectQuickBooks || !window.alezPOS?.linkCloudBusiness) {
      setQuickBooksMessage(t("restartRequired"));
      return;
    }
    setQuickBooksBusy("connect");
    setQuickBooksMessage(t("quickBooksWorking"));
    try {
      if (quickBooksStatus?.status === "missing_business" || !quickBooksStatus) {
        const linkResult = await autoLinkCloudBusiness(businessProfile, undefined, false);
        if (!linkResult?.ok) {
          setQuickBooksMessage(linkResult?.message ?? t("quickBooksNeedsCloud"));
          return;
        }
      }
      const result = await window.alezPOS.connectQuickBooks();
      setQuickBooksMessage(result.ok ? t("quickBooksOpened") : result.message ?? t("syncNotConfigured"));
    } catch (error) {
      setQuickBooksMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setQuickBooksBusy(null);
    }
  };

  const linkCloudBusiness = async () => {
    if (!window.alezPOS?.linkCloudBusiness) {
      setQuickBooksMessage(t("restartRequired"));
      return;
    }
    setQuickBooksBusy("link");
    setQuickBooksMessage(t("quickBooksWorking"));
    try {
      const result = await autoLinkCloudBusiness(businessProfile, undefined, true);
      if (!result) return;
      if (!result.ok) {
        setQuickBooksMessage(result.message ?? t("quickBooksNeedsCloud"));
        return;
      }
    } catch (error) {
      setQuickBooksMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setQuickBooksBusy(null);
    }
  };

  const disconnectQuickBooks = async () => {
    if (!window.alezPOS?.disconnectQuickBooks) {
      setQuickBooksMessage(t("restartRequired"));
      return;
    }
    setQuickBooksBusy("disconnect");
    setQuickBooksMessage(t("quickBooksWorking"));
    try {
      const result = await window.alezPOS.disconnectQuickBooks();
      setQuickBooksStatus(result);
      setQuickBooksMessage(result.message ?? t("quickBooksDisconnected"));
    } catch (error) {
      setQuickBooksMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setQuickBooksBusy(null);
    }
  };

  const syncSaleToQuickBooks = async (sale: Sale, quiet = false) => {
    if (sale.status === "voided" || sale.quickBooksStatus === "synced") return;
    if (!quiet) setQuickBooksMessage("");
    const result = await window.alezPOS?.syncQuickBooksSale(sale);
    const nextSale: Sale = result?.ok
      ? {
          ...sale,
          quickBooksStatus: "synced",
          quickBooksId: result.quickBooksId,
          quickBooksSyncedAt: result.syncedAt ?? new Date().toISOString(),
          quickBooksError: undefined
        }
      : {
          ...sale,
          quickBooksStatus: "failed",
          quickBooksError: result?.message ?? "QuickBooks sync failed."
        };

    setSales((current) => current.map((item) => (item.id === sale.id ? nextSale : item)));
    setActiveSale((current) => (current?.id === sale.id ? nextSale : current));
    if (!quiet) setQuickBooksMessage(result?.ok ? `QuickBooks: ${result.quickBooksId}` : nextSale.quickBooksError ?? "");
    return nextSale;
  };

  const runQuickBooksAutoSync = async (mode: "manual" | "auto") => {
    if (quickBooksSyncInFlightRef.current || !quickBooksStatus?.connected) return;
    const pendingSales = sales.filter((sale) => sale.status !== "voided" && sale.quickBooksStatus !== "synced");
    if (pendingSales.length === 0) return;

    quickBooksSyncInFlightRef.current = true;
    const startedAt = new Date().toLocaleString();
    const logId = `qb-${Date.now()}`;
    updateSyncLogEntry({
      id: logId,
      status: "running",
      source: mode,
      message: `${t("quickBooks")} · ${t("syncRunning")}`,
      startedAt
    });

    let synced = 0;
    let failed = 0;
    try {
      for (const sale of pendingSales) {
        const nextSale = await syncSaleToQuickBooks(sale, true);
        if (nextSale?.quickBooksStatus === "synced") synced += 1;
        if (nextSale?.quickBooksStatus === "failed") failed += 1;
      }

      const blocked = failed > 0;
      updateSyncLogEntry({
        id: logId,
        status: blocked ? "blocked" : "completed",
        source: mode,
        message: blocked
          ? `${t("quickBooks")} · ${t("syncBlocked")} · ${failed} failed, ${synced} synced`
          : `${t("quickBooks")} · ${t("syncCompleted")} · ${synced} sale(s)`,
        startedAt,
        finishedAt: new Date().toLocaleString(),
        pushed: synced
      });
      if (synced > 0 || failed > 0) {
        setQuickBooksMessage(blocked ? `${failed} QuickBooks sale(s) failed.` : `${synced} QuickBooks sale(s) synchronized.`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      updateSyncLogEntry({
        id: logId,
        status: "blocked",
        source: mode,
        message: `${t("quickBooks")} · ${t("syncBlocked")} · ${message}`,
        startedAt,
        finishedAt: new Date().toLocaleString()
      });
      if (mode === "manual") setQuickBooksMessage(message);
    } finally {
      quickBooksSyncInFlightRef.current = false;
    }
  };

  const addToCart = (product: Product) => {
    if (product.itemType === "product" && product.stock <= 0) return;

    setCart((current) => {
      const existing = current.find((line) => line.id === product.id);
      if (existing) {
        if (product.itemType === "product" && existing.quantity >= product.stock) return current;
        return current.map((line) => (line.id === product.id ? { ...line, quantity: line.quantity + 1 } : line));
      }
      return [...current, { ...product, quantity: 1 }];
    });
  };

  function addScannedCode(code: string) {
    const normalizedCode = code.trim().toUpperCase();
    if (!normalizedCode) return;
    const product = catalog.find((item) => item.sku.trim().toUpperCase() === normalizedCode);
    if (!product) {
      setBarcodeMessage(t("barcodeNotFound"));
      return;
    }
    addToCart(product);
    setQuery("");
    setBarcodeMessage(`${t("barcodeAdded")} ${product.name}`);
  }

  const updateQuantity = (productId: string, delta: number) => {
    setCart((current) =>
      current
        .map((line) => (line.id === productId ? { ...line, quantity: line.quantity + delta } : line))
        .filter((line) => line.quantity > 0)
    );
  };

  const removeLine = (productId: string) => {
    setCart((current) => current.filter((line) => line.id !== productId));
  };

  const restoreSaleStock = (sale: Sale) => {
    setCatalog((current) =>
      current.map((product) => {
        const soldLine = sale.items.find((line) => line.id === product.id);
        if (!soldLine || product.itemType === "service") return product;
        return { ...product, stock: product.stock + soldLine.quantity };
      })
    );
  };

  const voidSale = (sale: Sale) => {
    if (sale.status === "voided") return;
    restoreSaleStock(sale);
    const voidedSale = { ...sale, status: "voided" as const, voidedAt: new Date().toLocaleString() };
    setSales((current) => current.map((item) => (item.id === sale.id ? voidedSale : item)));
    setActiveSale(voidedSale);
  };

  const editSale = (sale: Sale) => {
    if (sale.status === "voided") return;
    restoreSaleStock(sale);
    setCart(sale.items);
    setSelectedCustomerId(sale.customer?.id ?? "walk-in");
    setCashReceived(sale.method === "Cash" ? String(sale.cashReceived ?? sale.total) : "");
    setEditingSaleId(sale.id);
    setSales((current) => current.filter((item) => item.id !== sale.id));
    setActiveSale(null);
    setView("register");
  };

  const completeSale = (method: Sale["method"]) => {
    if (cart.length === 0) return;
    const receivedAmount = Number(cashReceived);
    if (method === "Cash" && (!Number.isFinite(receivedAmount) || receivedAmount < total)) return;

    const sale: Sale = {
      id: editingSaleId ?? `SALE-${String(sales.length + 1).padStart(4, "0")}`,
      createdAt: new Date().toLocaleString(),
      method,
      total,
      status: editingSaleId ? "edited" : "completed",
      cashReceived: method === "Cash" ? receivedAmount : undefined,
      changeDue: method === "Cash" ? Math.max(receivedAmount - total, 0) : undefined,
      items: cart,
      customer: selectedCustomerId === "walk-in" ? undefined : selectedCustomer
    };

    setSales((current) => [sale, ...current]);
    setCatalog((current) =>
      current.map((product) => {
        const soldLine = cart.find((line) => line.id === product.id);
        if (!soldLine || product.itemType === "service") return product;
        return { ...product, stock: Math.max(product.stock - soldLine.quantity, 0) };
      })
    );
    setActiveSale(sale);
    setCart([]);
    setDiscount(0);
    setCashReceived("");
    setEditingSaleId(null);
    setSelectedCustomerId("walk-in");
  };

  const printReceipt = async () => {
    await window.alezPOS?.printReceipt();
  };

  const login = async () => {
    const user = users.find(
      (account) =>
        account.email === loginForm.email.trim().toLowerCase() &&
        account.pin === loginForm.pin.trim() &&
        account.active
    );

    if (!user) {
      setLoginError("Invalid email, PIN, or inactive account.");
      return;
    }

    setCurrentUser(user);
    setLoginError("");
    setView(user.role === "Cashier" ? "register" : view);

    let currentLicense = await window.alezPOS?.getLicenseStatus();
    if (currentLicense) setLicenseStatus(currentLicense);

    if (!canUseLicense(currentLicense)) {
      const link = await autoLinkCloudBusiness(businessProfile, undefined, false);
      if (link?.ok) {
        const entitlements = await window.alezPOS?.pullEntitlements();
        if (entitlements) {
          setLicenseStatus(entitlements.status);
          setDevices(entitlements.devices);
          currentLicense = entitlements.status;
        }
      }
    }

    if (!canUseLicense(currentLicense)) {
      setCurrentUser(null);
      setLoginError("Licence non active. Connectez internet, terminez l'activation par code ou Stripe, puis reconnectez-vous.");
      return;
    }
  };

  const switchAuthMode = (mode: "signup" | "login") => {
    setAuthMode(mode);
    setSignupStep("business");
    setCloudBusiness(null);
    setEmailVerificationCode("");
    setEmailVerificationMessage("");
    setLoginError("");
    setSignupError("");
  };

  const validateBusinessInfo = () => {
    if (
      !signupForm.businessName.trim() ||
      !signupForm.ownerName.trim() ||
      !signupForm.email.trim() ||
      signupForm.pin.trim().length < 4
    ) {
      setSignupError("Business name, owner name, email, and a 4+ digit PIN are required.");
      return false;
    }

    setSignupError("");
    return true;
  };

  const registerCloudBusiness = async (profile: BusinessProfile) => {
    setBusinessProfile(profile);
    await window.alezPOS?.saveBusinessProfile(profile);
    const result = await autoLinkCloudBusiness(profile, undefined, false, true);
    if (!result?.ok) {
      setSignupError(result?.message ?? "Internet is required to register the business in Supabase.");
      return null;
    }

    return result;
  };

  const startEmailVerification = async () => {
    if (!validateBusinessInfo()) return;
    if (!window.alezPOS?.startEmailVerification) {
      setSignupError(t("restartRequired"));
      return;
    }

    setSignupBusy(true);
    try {
      const result = await window.alezPOS.startEmailVerification({
        email: signupForm.email.trim().toLowerCase(),
        businessName: signupForm.businessName.trim(),
        ownerName: signupForm.ownerName.trim(),
        language
      });
      if (!result.ok) {
        setSignupError(result.message ?? "Email confirmation could not be started.");
        return;
      }

      setEmailVerificationMessage(
        result.devCode ? `${t("emailCodeSent")} Code dev: ${result.devCode}` : result.message ?? t("emailCodeSent")
      );
      setEmailVerificationCode("");
      setSignupStep("email");
      setSignupError("");
    } finally {
      setSignupBusy(false);
    }
  };

  const verifyEmailAndContinue = async () => {
    if (!validateBusinessInfo()) return;
    if (!window.alezPOS?.verifyEmailCode) {
      setSignupError(t("restartRequired"));
      return;
    }

    setSignupBusy(true);
    try {
      const verifyResult = await window.alezPOS.verifyEmailCode({
        email: signupForm.email.trim().toLowerCase(),
        code: emailVerificationCode.trim(),
        businessName: signupForm.businessName.trim(),
        ownerName: signupForm.ownerName.trim(),
        language
      });
      if (!verifyResult.ok) {
        setSignupError(verifyResult.message ?? "Invalid confirmation code.");
        return;
      }

      const profile = businessProfileFromSignup(signupForm);
      const result = await registerCloudBusiness(profile);
      if (!result?.ok) return;
      setSignupStep("activation");
      setEmailVerificationMessage("");
      setSignupError("");
    } finally {
      setSignupBusy(false);
    }
  };

  const createOwnerAccount = () => {
    const existing = users.some((user) => user.email === signupForm.email.trim().toLowerCase());
    if (existing) {
      setSignupError("An account already exists for this email.");
      return null;
    }

    return {
      id: `u-${Date.now()}`,
      name: signupForm.ownerName.trim(),
      email: signupForm.email.trim().toLowerCase(),
      role: "Admin" as const,
      pin: signupForm.pin.trim(),
      active: true
    };
  };

  const activateWithProductCode = async () => {
    if (!validateBusinessInfo()) return;
    const productCode = signupForm.productCode.trim().toUpperCase();
    if (!productCode) {
      setSignupError("Enter a product code.");
      return;
    }

    const owner = createOwnerAccount();
    if (!owner) return;
    const profile = businessProfileFromSignup(signupForm);
    setSignupBusy(true);
    try {
      const registration = cloudBusiness?.businessId ? cloudBusiness : await registerCloudBusiness(profile);
      if (!registration?.ok) return;

      const cloudLink = await autoLinkCloudBusiness(profile, productCode, false, true);
      if (!cloudLink?.ok || !cloudLink.planCode) {
        setSignupError(cloudLink?.message ?? "The product code could not activate this business.");
        return;
      }

      await window.alezPOS?.issueLocalLicense({
        plan: cloudLink.planCode,
        businessName: signupForm.businessName.trim(),
        source: "offline_code",
        sourceRef: productCode
      });
      const license = await window.alezPOS?.getLicenseStatus();
      if (license) setLicenseStatus(license);
      const deviceList = await window.alezPOS?.listDevices();
      if (deviceList) setDevices(deviceList);

      setSignupForm((current) => ({ ...current, plan: cloudLink.planCode ?? current.plan }));
      setOfflineActivations((current) => [
        {
          code: productCode,
          plan: cloudLink.planCode ?? signupForm.plan,
          activatedAt: new Date().toISOString(),
          businessName: signupForm.businessName.trim()
        },
        ...current
      ]);
      setUsers((current) => [owner, ...current]);
      setCurrentUser(owner);
      setView("admin");
      setAdminSection("overview");
      setSignupError("");
    } finally {
      setSignupBusy(false);
    }
  };

  const continueWithStripe = async () => {
    if (!validateBusinessInfo()) return;
    const owner = createOwnerAccount();
    if (!owner) return;
    const profile = businessProfileFromSignup(signupForm);
    setSignupBusy(true);
    try {
      const registration = cloudBusiness?.businessId ? cloudBusiness : await registerCloudBusiness(profile);
      if (!registration?.ok || !registration.businessId) return;

      const result = await window.alezPOS?.openStripeCheckout({
        plan: signupForm.plan,
        interval: "monthly",
        businessId: registration.businessId,
        businessName: signupForm.businessName.trim(),
        legalName: signupForm.legalName.trim(),
        ownerName: signupForm.ownerName.trim(),
        email: signupForm.email.trim().toLowerCase(),
        phone: signupForm.phone.trim(),
        address: signupForm.address.trim(),
        city: signupForm.city,
        stateRegion: signupForm.stateRegion,
        country: signupForm.country,
        deviceId: licenseStatus?.device.id
      });
      if (!result?.ok) {
        setSignupError(result?.message ?? "Stripe checkout is not available yet.");
        return;
      }

      setUsers((current) => (current.some((user) => user.email === owner.email) ? current : [owner, ...current]));
      setLoginForm({ email: owner.email, pin: owner.pin });
      setSignupError("Stripe checkout opened. Complete payment, then sign in here to let Cybalgo POS pull the license.");
    } finally {
      setSignupBusy(false);
    }
  };

  const deactivateDevice = async (deviceId: string) => {
    const result = await window.alezPOS?.disableDevice(deviceId);
    if (!result?.ok) {
      setSyncMessage(result?.message ?? t("syncNotConfigured"));
      return;
    }
    const license = await window.alezPOS?.getLicenseStatus();
    if (license) setLicenseStatus(license);
    const deviceList = await window.alezPOS?.listDevices();
    if (deviceList) setDevices(deviceList);
  };

  const logout = () => {
    setCurrentUser(null);
    setView("register");
    setCart([]);
    setDiscount(0);
    setCashReceived("");
  };

  const createCatalogItem = () => {
    const price = Number(productForm.price);
    const stock = selectedProductFormKind === "service" ? 999 : Number(productForm.stock);

    if (!productForm.name.trim() || price <= 0 || stock < 0) return;

    const product: Product = {
      id: `p-${Date.now()}`,
      name: productForm.name.trim(),
      itemType: selectedProductFormKind,
      sku: productForm.sku.trim()
        ? uniqueSku(productForm.sku.trim(), catalog)
        : buildSku(productForm.name.trim(), productForm.category, catalog),
      category: productForm.category,
      price,
      stock
    };

    setCatalog((current) => [product, ...current]);
    setProductForm({ name: "", sku: "", category: productForm.category, price: "", stock: "" });
  };

  const importCatalogItems = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const rows = parseCatalogImport(await file.text(), file.name);
      const newCategories = new Map<string, CatalogCategory>();
      const nextCatalog = [...catalog];
      const knownCategories = new Map(
        catalogCategories.map((item) => [item.name.toLowerCase(), item])
      );
      let importedCount = 0;

      rows.forEach((row, index) => {
        const name = String(row.name ?? "").trim();
        const categoryName = String(row.category ?? "").trim();
        const price = Number(row.price ?? 0);
        if (!name || !categoryName || !Number.isFinite(price) || price <= 0) return;

        const rowKind = String(row.itemType ?? row.itemtype ?? row.type ?? "").trim().toLowerCase();
        const knownCategory = knownCategories.get(categoryName.toLowerCase());
        const itemType: Product["itemType"] =
          rowKind === "service" || knownCategory?.kind === "service" ? "service" : "product";
        const parsedStock = Number(row.stock ?? 0);
        const stock = itemType === "service" ? 999 : Math.max(Number.isFinite(parsedStock) ? parsedStock : 0, 0);
        const sku = row.sku
          ? uniqueSku(String(row.sku), nextCatalog)
          : buildSku(name, categoryName, nextCatalog);

        if (!knownCategory && !newCategories.has(categoryName.toLowerCase())) {
          const categoryItem: CatalogCategory = {
            id: `cat-import-${Date.now()}-${index}`,
            name: categoryName,
            kind: itemType,
            active: true,
            createdAt: new Date().toISOString()
          };
          newCategories.set(categoryName.toLowerCase(), categoryItem);
          knownCategories.set(categoryName.toLowerCase(), categoryItem);
        }

        nextCatalog.unshift({
          id: `p-import-${Date.now()}-${index}`,
          name,
          itemType,
          category: categoryName,
          price,
          stock,
          sku
        });
        importedCount += 1;
      });

      setCatalog(nextCatalog);
      if (newCategories.size > 0) {
        setCatalogCategories((current) => [...current, ...newCategories.values()]);
      }

      setCatalogImportMessage(`${importedCount} ${t("importedCatalog")}`);
    } catch (error) {
      setCatalogImportMessage(error instanceof Error ? error.message : "Import failed.");
    } finally {
      event.target.value = "";
    }
  };

  const createCategory = () => {
    const name = categoryForm.name.trim();
    if (!name) return;
    const alreadyExists = catalogCategories.some((item) => item.name.toLowerCase() === name.toLowerCase());
    if (alreadyExists) return;

    const categoryItem: CatalogCategory = {
      id: `cat-${Date.now()}`,
      name,
      kind: categoryForm.kind,
      active: true,
      createdAt: new Date().toISOString()
    };

    setCatalogCategories((current) => [...current, categoryItem]);
    setProductForm((current) => ({ ...current, category: name }));
    setCategoryForm({ name: "", kind: "product" });
  };

  const toggleCategory = (categoryId: string) => {
    setCatalogCategories((current) =>
      current.map((item) => (item.id === categoryId ? { ...item, active: !item.active } : item))
    );
  };

  const deleteCategory = (categoryId: string) => {
    const categoryItem = catalogCategories.find((item) => item.id === categoryId);
    if (!categoryItem || catalog.some((product) => product.category === categoryItem.name)) return;
    setCatalogCategories((current) => current.filter((item) => item.id !== categoryId));
  };

  const adjustStock = (productId: string, delta: number) => {
    setCatalog((current) =>
      current.map((product) =>
        product.id === productId ? { ...product, stock: Math.max(product.stock + delta, 0) } : product
      )
    );
  };

  const deleteProduct = (productId: string) => {
    setCatalog((current) => current.filter((product) => product.id !== productId));
    setCart((current) => current.filter((line) => line.id !== productId));
  };

  const createUser = () => {
    if (!userForm.name.trim() || !userForm.email.trim() || userForm.pin.trim().length < 4) return;

    const user: UserAccount = {
      id: `u-${Date.now()}`,
      name: userForm.name.trim(),
      email: userForm.email.trim().toLowerCase(),
      role: userForm.role,
      pin: userForm.pin.trim(),
      active: true
    };

    setUsers((current) => [user, ...current]);
    setUserForm({ name: "", email: "", role: "Cashier", pin: "" });
  };

  const toggleUser = (userId: string) => {
    setUsers((current) => current.map((user) => (user.id === userId ? { ...user, active: !user.active } : user)));
  };

  const sendPinEmail = async (user: UserAccount, pin: string) =>
    window.alezPOS?.sendUserPinEmail?.({
      email: user.email,
      userName: user.name,
      businessName: businessProfile.businessName || "Cybalgo POS",
      pin,
      language
    });

  const regenerateUserPin = async (user: UserAccount) => {
    if (!user.email || pinEmailBusyUserId) return;
    const nextPin = generatePin();
    setUserPinMessage(t("sendingPin"));
    setPinEmailBusyUserId(user.id);
    setUsers((current) => current.map((item) => (item.id === user.id ? { ...item, pin: nextPin } : item)));
    if (currentUser?.id === user.id) setCurrentUser({ ...currentUser, pin: nextPin });

    try {
      const result = await sendPinEmail(user, nextPin);
      setUserPinMessage(result?.ok ? t("pinEmailSent") : `${t("pinEmailFailed")} ${result?.message ?? ""}`.trim());
    } catch (error) {
      setUserPinMessage(`${t("pinEmailFailed")} ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setPinEmailBusyUserId(null);
    }
  };

  const resetAdminPinFromLogin = async () => {
    if (forgotPinBusy) return;
    const email = forgotPinEmail.trim().toLowerCase();
    const adminUser = users.find((user) => user.email === email && user.role === "Admin" && user.active);

    if (!email || !adminUser) {
      setLoginError(t("adminOnlyPinReset"));
      return;
    }

    const nextPin = generatePin();
    setForgotPinBusy(true);
    setLoginError(t("sendingPin"));

    try {
      const result = await sendPinEmail(adminUser, nextPin);
      if (result?.ok) {
        setUsers((current) => current.map((item) => (item.id === adminUser.id ? { ...item, pin: nextPin } : item)));
        setLoginForm((current) => ({ ...current, pin: "" }));
        setLoginError(t("adminPinResetSent"));
      } else {
        setLoginError(`${t("pinEmailFailed")} ${result?.message ?? ""}`.trim());
      }
    } catch (error) {
      setLoginError(`${t("pinEmailFailed")} ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setForgotPinBusy(false);
    }
  };

  const createCustomer = () => {
    if (!customerForm.name.trim()) return;

    const customer: Customer = {
      id: `c-${Date.now()}`,
      name: customerForm.name.trim(),
      phone: customerForm.phone.trim(),
      email: customerForm.email.trim().toLowerCase(),
      notes: customerForm.notes.trim(),
      active: true
    };

    setCustomers((current) => [customer, ...current]);
    setCustomerForm({ name: "", phone: "", email: "", notes: "" });
  };

  const toggleCustomer = (customerId: string) => {
    setCustomers((current) =>
      current.map((customer) => (customer.id === customerId ? { ...customer, active: !customer.active } : customer))
    );
    if (selectedCustomerId === customerId) setSelectedCustomerId("walk-in");
  };

  if (!currentUser) {
    return (
      <main className="landing-screen">
        <section className="landing-hero">
          <img className="brand-logo inverse" src={brandLogoInverse} alt="Cybalgo POS" />
          <h1>{t("landingTitle")}</h1>
          <p>{t("landingSubtitle")}</p>
          <div className="landing-stats">
            <div><b>Realtime</b><span>sales history</span></div>
            <div><b>Multi-user</b><span>admin and cashier roles</span></div>
            <div><b>Cloud-ready</b><span>Supabase backend</span></div>
          </div>
        </section>

        <section className="auth-panel">
          <div className="language-switcher">
            {(["fr", "en", "es"] as Language[]).map((item) => (
              <button className={language === item ? "active" : ""} key={item} onClick={() => setLanguage(item)} type="button">
                {item.toUpperCase()}
              </button>
            ))}
          </div>
          <div className="auth-tabs">
            <button className={authMode === "signup" ? "active" : ""} onClick={() => switchAuthMode("signup")} type="button">
              {t("createBusiness")}
            </button>
            <button className={authMode === "login" ? "active" : ""} onClick={() => switchAuthMode("login")} type="button">
              {t("signIn")}
            </button>
          </div>

          {authMode === "signup" ? (
            <div className="signup-flow" key="signup-panel">
              <div className="signup-steps">
                <span className={signupStep === "business" ? "active" : ""}>1</span>
                <span className={signupStep === "email" ? "active" : ""}>2</span>
                <span className={signupStep === "activation" ? "active" : ""}>3</span>
              </div>
              <div>
                <p className="eyebrow">{t("getStarted")}</p>
                <h2>
                  {signupStep === "business"
                    ? t("registerCompany")
                    : signupStep === "email"
                      ? t("emailVerificationTitle")
                      : t("productCodeQuestion")}
                </h2>
              </div>
              {signupStep === "business" ? (
                <div className="form-grid">
                  <label>{t("businessName")}<input onChange={(event) => setSignupForm({ ...signupForm, businessName: event.target.value })} value={signupForm.businessName} /></label>
                  <label>{t("legalName")}<input onChange={(event) => setSignupForm({ ...signupForm, legalName: event.target.value })} value={signupForm.legalName} /></label>
                  <label>{t("ownerName")}<input onChange={(event) => setSignupForm({ ...signupForm, ownerName: event.target.value })} value={signupForm.ownerName} /></label>
                  <label>{t("email")}<input onChange={(event) => setSignupForm({ ...signupForm, email: event.target.value })} type="email" value={signupForm.email} /></label>
                  <label>{t("phone")}<input onChange={(event) => setSignupForm({ ...signupForm, phone: event.target.value })} value={signupForm.phone} /></label>
                  <label>{t("pin")}<input maxLength={6} onChange={(event) => setSignupForm({ ...signupForm, pin: event.target.value })} type="password" value={signupForm.pin} /></label>
                  <label>{t("address")}<input onChange={(event) => setSignupForm({ ...signupForm, address: event.target.value })} value={signupForm.address} /></label>
                  <label>
                    {t("country")}
                    <select
                      onChange={(event) => {
                        const country = event.target.value;
                        const firstState = State.getStatesOfCountry(country)[0]?.isoCode ?? "";
                        const firstCity = firstState ? City.getCitiesOfState(country, firstState)[0]?.name ?? "" : "";
                        setSignupForm({ ...signupForm, country, stateRegion: firstState, city: firstCity });
                      }}
                      value={signupForm.country}
                    >
                      {countryOptions.map((country) => (
                        <option key={country.isoCode} value={country.isoCode}>{country.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("stateRegion")}
                    <select
                      onChange={(event) => {
                        const stateRegion = event.target.value;
                        const firstCity = City.getCitiesOfState(signupForm.country, stateRegion)[0]?.name ?? "";
                        setSignupForm({ ...signupForm, stateRegion, city: firstCity });
                      }}
                      value={signupForm.stateRegion}
                      disabled={stateOptions.length === 0}
                    >
                      {stateOptions.map((state) => (
                        <option key={state.isoCode} value={state.isoCode}>{state.name}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    {t("city")}
                    <select
                      disabled={cityOptions.length === 0}
                      onChange={(event) => setSignupForm({ ...signupForm, city: event.target.value })}
                      value={signupForm.city}
                    >
                      {cityOptions.map((city) => (
                        <option key={`${city.name}-${city.latitude}-${city.longitude}`} value={city.name}>{city.name}</option>
                      ))}
                    </select>
                  </label>
                </div>
              ) : signupStep === "email" ? (
                <div className="activation-flow">
                  <p className="integration-copy">{t("emailVerificationText")}</p>
                  <label className="code-field">
                    {t("emailCode")}
                    <input
                      inputMode="numeric"
                      maxLength={6}
                      onChange={(event) => setEmailVerificationCode(event.target.value.replace(/\D/g, ""))}
                      placeholder="123456"
                      value={emailVerificationCode}
                    />
                    <span>{t("emailCodeHelp")}</span>
                  </label>
                  {emailVerificationMessage ? <span className="save-note">{emailVerificationMessage}</span> : null}
                  <button className="text-action" disabled={signupBusy} onClick={startEmailVerification} type="button">
                    {t("resendCode")}
                  </button>
                </div>
              ) : (
                <div className="activation-flow">
                  <div className="activation-choice">
                    <button className={activationMode === "code" ? "active" : ""} onClick={() => setActivationMode("code")} type="button">
                      <strong>{t("codeActivation")}</strong>
                      <span>{t("productCodeHelp")}</span>
                    </button>
                    <button className={activationMode === "stripe" ? "active" : ""} onClick={() => setActivationMode("stripe")} type="button">
                      <strong>{t("stripePayment")}</strong>
                      <span>{t("stripeCheckout")}</span>
                    </button>
                  </div>

                  {activationMode === "code" ? (
                    <label className="code-field">
                      {t("productCode")}
                      <input
                        onChange={(event) => setSignupForm({ ...signupForm, productCode: event.target.value })}
                        placeholder="CYBALGO-FOUNDERS"
                        value={signupForm.productCode}
                      />
                      <span>{t("productCodeHelp")}</span>
                    </label>
                  ) : (
                    <div className="plan-picker">
                      {signupPlans.map((plan) => (
                        <button
                          className={signupForm.plan === plan.code ? "active" : ""}
                          key={plan.code}
                          onClick={() => setSignupForm({ ...signupForm, plan: plan.code })}
                          type="button"
                        >
                          <strong>{plan.name}</strong>
                          <b>{plan.price}</b>
                          <span>{plan.detail}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
              {signupError ? <div className="login-error">{signupError}</div> : null}
              {signupStep === "business" ? (
                <button className="primary-action" disabled={signupBusy} onClick={startEmailVerification} type="button">
                  {signupBusy ? t("quickBooksWorking") : t("getStarted")}
                </button>
              ) : signupStep === "email" ? (
                <button className="primary-action" disabled={signupBusy || emailVerificationCode.trim().length < 6} onClick={verifyEmailAndContinue} type="button">
                  {signupBusy ? t("quickBooksWorking") : t("verifyEmail")}
                </button>
              ) : (
                <button
                  className="primary-action"
                  disabled={signupBusy}
                  onClick={activationMode === "code" ? activateWithProductCode : continueWithStripe}
                  type="button"
                >
                  {signupBusy ? t("quickBooksWorking") : activationMode === "code" ? t("startConfiguration") : t("stripeCheckout")}
                </button>
              )}
              {signupStep !== "business" ? (
                <button className="text-action" disabled={signupBusy} onClick={() => setSignupStep(signupStep === "email" ? "business" : "email")} type="button">
                  {t("back")}
                </button>
              ) : null}
              <button className="text-action" disabled={signupBusy} onClick={() => switchAuthMode("login")} type="button">
                {t("signIn")}
              </button>
            </div>
          ) : (
            <div className="signup-flow" key="login-panel">
              <div>
                <p className="eyebrow">{t("welcomeBack")}</p>
                <h2>{showForgotPin ? t("forgotPin") : t("signInTitle")}</h2>
              </div>
              {showForgotPin ? (
                <div className="login-form forgot-pin-panel">
                  <label>
                    {t("resetPinEmail")}
                    <input
                      onChange={(event) => setForgotPinEmail(event.target.value)}
                      placeholder="admin@company.com"
                      type="email"
                      value={forgotPinEmail}
                    />
                  </label>
                  {loginError ? <div className="login-error">{loginError}</div> : null}
                  <button
                    className="primary-action"
                    disabled={forgotPinBusy || !forgotPinEmail.trim()}
                    onClick={resetAdminPinFromLogin}
                    type="button"
                  >
                    {forgotPinBusy ? t("sendingPin") : t("sendNewPin")}
                  </button>
                  <button
                    className="text-action"
                    disabled={forgotPinBusy}
                    onClick={() => {
                      setShowForgotPin(false);
                      setForgotPinEmail("");
                      setLoginError("");
                    }}
                    type="button"
                  >
                    {t("backToLogin")}
                  </button>
                </div>
              ) : (
                <>
                  <div className="login-form">
                    <label>
                      {t("email")}
                      <input
                        onChange={(event) => setLoginForm({ ...loginForm, email: event.target.value })}
                        type="email"
                        value={loginForm.email}
                      />
                    </label>
                    <label>
                      {t("pin")}
                      <input
                        maxLength={6}
                        onChange={(event) => setLoginForm({ ...loginForm, pin: event.target.value })}
                        onKeyDown={(event) => {
                          if (event.key === "Enter") login();
                        }}
                        type="password"
                        value={loginForm.pin}
                      />
                    </label>
                    {loginError ? <div className="login-error">{loginError}</div> : null}
                    <button className="primary-action" onClick={login} type="button">
                      {t("login")}
                    </button>
                    <button
                      className="text-action"
                      disabled={forgotPinBusy}
                      onClick={() => {
                        setShowForgotPin(true);
                        setForgotPinEmail(loginForm.email.trim());
                        setLoginError("");
                      }}
                      type="button"
                    >
                      {t("forgotPin")}
                    </button>
                  </div>
                  <div className="demo-accounts">
                    <strong>Demo accounts</strong>
                    <span>Admin: owner@alez.local / 0000</span>
                    <span>Cashier: cashier@alez.local / 1234</span>
                  </div>
                </>
              )}
              <button className="text-action" onClick={() => switchAuthMode("signup")} type="button">
                {t("createBusiness")}
              </button>
            </div>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className={`app-shell ${view !== "register" ? "admin-mode" : ""}`}>
      <section className="workspace">
        <header className="topbar">
          <div>
            <img className="brand-logo" src={brandLogo} alt="Cybalgo POS" />
            <h1>
              {view === "register" && t("pointOfSale")}
              {view === "admin" && t("adminConsole")}
              {view === "transactions" && t("transactions")}
            </h1>
          </div>
          <div className="topbar-actions">
            <div className="view-switcher">
              <button className={view === "register" ? "active" : ""} onClick={() => setView("register")} type="button">
                {t("register")}
              </button>
              <button
                className={view === "admin" ? "active" : ""}
                disabled={!canAccessAdmin}
                onClick={() => setView("admin")}
                type="button"
              >
                {t("admin")}
              </button>
            </div>
            <div className="cashier-pill">
              {currentUser.role}: {currentUser.name}
            </div>
            <button className="icon-button" onClick={logout} title="Logout" type="button">
              <LogOut size={18} />
            </button>
          </div>
        </header>

        {view !== "register" && !canAccessAdmin ? (
          <div className="empty-state">This account does not have admin access.</div>
        ) : view === "register" ? (
          <>
            <div className="catalog-tools">
              <label className="search-box">
                <Search size={18} />
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") addScannedCode(query);
                  }}
                  placeholder={t("searchProduct")}
                />
              </label>
              <label className="customer-picker">
                {t("customer")}
                <select onChange={(event) => setSelectedCustomerId(event.target.value)} value={selectedCustomerId}>
                  <option value="walk-in">Walk-in Customer</option>
                  {customers
                    .filter((customer) => customer.active && customer.id !== "c-001")
                    .map((customer) => (
                      <option key={customer.id} value={customer.id}>
                        {customer.name}
                      </option>
                    ))}
                </select>
              </label>
              <div className="segments">
                {productFilterCategories.map((item) => (
                  <button
                    className={category === item ? "active" : ""}
                    key={item}
                    onClick={() => setCategory(item)}
                    type="button"
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <div className={`barcode-status ${barcodeMessage ? "active" : ""}`}>
              {barcodeMessage || t("barcodeReady")}
            </div>

            <section className="product-grid">
              {visibleProducts.map((product) => (
                <button
                  className={`product-card ${product.itemType === "product" && product.stock <= 0 ? "sold-out" : ""}`}
                  key={product.id}
                  onClick={() => addToCart(product)}
                  type="button"
                >
                  <span className="product-category">{product.category}</span>
                  <strong>{product.name}</strong>
                  <span>{product.sku}</span>
                  <div>
                    <b>{currency.format(product.price)}</b>
                    <small>
                      {product.itemType === "service"
                        ? t("serviceCategory")
                        : product.stock <= 0
                          ? "Out of stock"
                          : `${product.stock} in stock`}
                    </small>
                  </div>
                </button>
              ))}
            </section>
          </>
        ) : view === "admin" ? (
          <section className="admin-dashboard">
            <aside className="admin-sidebar">
              <strong>{t("dashboard")}</strong>
              <button className={adminSection === "overview" ? "active" : ""} onClick={() => setAdminSection("overview")} type="button">{t("dashboard")}</button>
              <button className={adminSection === "insights" ? "active" : ""} onClick={() => setAdminSection("insights")} type="button">{t("insights")}</button>
              <button className={adminSection === "system" ? "active" : ""} onClick={() => setAdminSection("system")} type="button">{t("systemStatus")}</button>
              <button className={adminSection === "business" ? "active" : ""} onClick={() => setAdminSection("business")} type="button">{t("businessProfile")}</button>
              <button className={adminSection === "products" ? "active" : ""} onClick={() => setAdminSection("products")} type="button">{t("products")}</button>
              <button className={adminSection === "categories" ? "active" : ""} onClick={() => setAdminSection("categories")} type="button">{t("categories")}</button>
              <button className={adminSection === "inventory" ? "active" : ""} onClick={() => setAdminSection("inventory")} type="button">{t("inventory")}</button>
              <button className={adminSection === "customers" ? "active" : ""} onClick={() => setAdminSection("customers")} type="button">{t("customers")}</button>
              <button className={adminSection === "users" ? "active" : ""} onClick={() => setAdminSection("users")} type="button">{t("users")}</button>
              <button className={adminSection === "devices" ? "active" : ""} onClick={() => setAdminSection("devices")} type="button">{t("devices")}</button>
              <button className={adminSection === "quickbooks" ? "active" : ""} onClick={() => setAdminSection("quickbooks")} type="button">{t("quickBooks")}</button>
              <button className={adminSection === "transactions" ? "active" : ""} onClick={() => setAdminSection("transactions")} type="button">{t("transactions")}</button>
            </aside>
            <div className="admin-content">
              {adminSection === "overview" || adminSection === "insights" ? (
                <div className="chart-toolbar dashboard-filter">
                  <span>{t("insightsPeriod")}</span>
                  <div className="segments">
                    {(["day", "week", "month", "year"] as InsightFilter[]).map((item) => (
                      <button
                        className={insightFilter === item ? "active" : ""}
                        key={item}
                        onClick={() => setInsightFilter(item)}
                        type="button"
                      >
                        {t(item)}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
              {adminSection === "overview" ? <section className="dashboard-overview operational-dashboard" id="admin-overview">
                <div>
                  <span>{t("revenue")}</span>
                  <b>{currency.format(insightRevenue)}</b>
                </div>
                <div>
                  <span>{t("products")}</span>
                  <b>{insightProductUnits}</b>
                </div>
                <div>
                  <span>{t("serviceCategory")}</span>
                  <b>{insightServiceUnits}</b>
                </div>
                <div>
                  <span>{t("customers")}</span>
                  <b>{insightCustomerCount}</b>
                </div>
                <div>
                  <span>{t("lowStock")}</span>
                  <b>{catalog.filter((product) => product.itemType === "product" && product.stock <= 5).length}</b>
                </div>
                <div className="chart-card">
                  <span>{t("topItems")}</span>
                  <div className="bar-chart">
                    {topItemData.length === 0 ? <small>{t("noChartData")}</small> : topItemData.map((item) => {
                      const maxValue = Math.max(...topItemData.map((entry) => entry.revenue), 1);
                      return (
                        <div className="chart-row" key={item.label}>
                          <strong>{item.label}</strong>
                          <div className="chart-track"><i style={{ width: `${(item.revenue / maxValue) * 100}%` }} /></div>
                          <small>{item.value} · {currency.format(item.revenue)}</small>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="chart-card">
                  <span>{t("paymentMix")}</span>
                  <div className="bar-chart">
                    {paymentMixData.map((item) => {
                      const totalValue = paymentMixData.reduce((sum, entry) => sum + entry.value, 0) || 1;
                      return (
                        <div className="chart-row" key={item.label}>
                          <strong>{item.label}</strong>
                          <div className="chart-track"><i style={{ width: `${(item.value / totalValue) * 100}%` }} /></div>
                          <small>{currency.format(item.value)}</small>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="chart-card">
                  <span>{t("productServiceMix")}</span>
                  <div className="bar-chart">
                    {itemTypeRevenueData.map((item) => {
                      const totalValue = itemTypeRevenueData.reduce((sum, entry) => sum + entry.value, 0) || 1;
                      return (
                        <div className="chart-row" key={item.label}>
                          <strong>{item.label}</strong>
                          <div className="chart-track"><i style={{ width: `${(item.value / totalValue) * 100}%` }} /></div>
                          <small>{currency.format(item.value)}</small>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="chart-card">
                  <span>{t("topCustomers")}</span>
                  <div className="bar-chart">
                    {topCustomerData.length === 0 ? <small>{t("noChartData")}</small> : topCustomerData.map((item) => {
                      const maxValue = Math.max(...topCustomerData.map((entry) => entry.value), 1);
                      return (
                        <div className="chart-row" key={item.label}>
                          <strong>{item.label}</strong>
                          <div className="chart-track"><i style={{ width: `${(item.value / maxValue) * 100}%` }} /></div>
                          <small>{currency.format(item.value)}</small>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="database-card">
                  <span>{t("license")}</span>
                  <b>{licenseStatus?.license?.plan ?? t("licenseMissing")}</b>
                  <small>
                    {licenseStatus?.license
                      ? `${licenseStatus.status} · valid until ${new Date(licenseStatus.license.validUntil).toLocaleDateString()}`
                      : t("syncNotConfigured")}
                  </small>
                </div>
                <div className="database-card">
                  <span>{t("localStorage")}</span>
                  <b>OK</b>
                  <small>{databasePath ? "SQLite offline ready" : "Loading..."}</small>
                </div>
                <div className="database-card">
                  <span>{t("cloudBackup")}</span>
                  <b>{syncStatus?.cloudConfigured ? syncStatus.pending : t("cloudInactive")}</b>
                  <small>
                    {syncStatus?.cloudConfigured
                      ? syncStatus.lastSynced
                        ? `Last: ${syncStatus.lastSynced}`
                        : t("syncPending")
                      : t("syncNotConfigured")}
                  </small>
                </div>
                <div className="database-card">
                  <span>{t("syncFailed")}</span>
                  <b>{syncStatus?.cloudConfigured ? syncStatus.failed : 0}</b>
                  <button className="mini-button" disabled={!syncStatus?.cloudConfigured} onClick={pushSyncQueue} type="button">{t("syncNow")}</button>
                  {syncMessage ? <small>{syncMessage}</small> : null}
                </div>
                <div className="database-card">
                  <span>{t("quickBooks")}</span>
                  <b>{quickBooksStatus?.connected ? t("quickBooksConnected") : t("quickBooksDisconnected")}</b>
                  <small>{quickBooksStatus?.realmId ? `Realm ${quickBooksStatus.realmId}` : t("quickBooksHelp")}</small>
                </div>
                <div className="database-card sync-log-card">
                  <span>{t("syncLog")}</span>
                  <div className="sync-log-list">
                    {syncLog.length === 0 ? (
                      <small>{t("noSyncLog")}</small>
                    ) : (
                      syncLog.slice(0, 8).map((entry) => (
                        <div className={`sync-log-entry ${entry.status}`} key={entry.id}>
                          <strong>
                            {entry.status === "running" && t("syncRunning")}
                            {entry.status === "completed" && t("syncCompleted")}
                            {entry.status === "blocked" && t("syncBlocked")}
                          </strong>
                          <small>
                            {entry.source.toUpperCase()} · {entry.finishedAt ?? entry.startedAt}
                          </small>
                          <p>{entry.message}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </section> : null}

              {adminSection === "overview" || adminSection === "insights" ? (
                <section className="dashboard-overview insights-dashboard" id="admin-insights">
                  <div className="chart-card wide-chart">
                    <span>{t("salesProgress")}</span>
                    <div className="line-chart" aria-label={t("salesProgress")}>
                      {salesProgressData.map((item) => {
                        const maxValue = Math.max(...salesProgressData.map((point) => point.value), 1);
                        const height = Math.max((item.value / maxValue) * 100, item.value > 0 ? 8 : 2);
                        return (
                          <div className="line-chart-point" key={item.key}>
                            <div className="line-bar" style={{ height: `${height}%` }} />
                            <small>{item.label}</small>
                            <b>{currency.format(item.value)}</b>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="chart-card">
                    <span>{t("topItems")}</span>
                    <div className="bar-chart">
                      {topItemData.length === 0 ? <small>{t("noChartData")}</small> : topItemData.map((item) => {
                        const maxValue = Math.max(...topItemData.map((entry) => entry.revenue), 1);
                        return (
                          <div className="chart-row" key={item.label}>
                            <strong>{item.label}</strong>
                            <div className="chart-track"><i style={{ width: `${(item.revenue / maxValue) * 100}%` }} /></div>
                            <small>{item.value} - {currency.format(item.revenue)}</small>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="chart-card">
                    <span>{t("paymentMix")}</span>
                    <div className="pie-chart-wrap">
                      <div
                        aria-label={t("paymentMix")}
                        className="pie-chart"
                        role="img"
                        style={{ background: getPieGradient(paymentMixData) }}
                      />
                    </div>
                    <div className="chart-legend">
                      {paymentMixData.map((item) => {
                        const totalValue = paymentMixData.reduce((sum, entry) => sum + entry.value, 0) || 1;
                        return (
                          <div className="legend-row" key={item.label}>
                            <i style={{ background: chartColors[paymentMixData.indexOf(item) % chartColors.length] }} />
                            <strong>{item.label}</strong>
                            <small>{Math.round((item.value / totalValue) * 100)}% - {currency.format(item.value)}</small>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="chart-card">
                    <span>{t("productServiceMix")}</span>
                    <div className="pie-chart-wrap">
                      <div
                        aria-label={t("productServiceMix")}
                        className="pie-chart donut-chart"
                        role="img"
                        style={{ background: getPieGradient(itemTypeRevenueData) }}
                      />
                    </div>
                    <div className="chart-legend">
                      {itemTypeRevenueData.map((item) => {
                        const totalValue = itemTypeRevenueData.reduce((sum, entry) => sum + entry.value, 0) || 1;
                        return (
                          <div className="legend-row" key={item.label}>
                            <i style={{ background: chartColors[itemTypeRevenueData.indexOf(item) % chartColors.length] }} />
                            <strong>{item.label}</strong>
                            <small>{Math.round((item.value / totalValue) * 100)}% - {currency.format(item.value)}</small>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  <div className="chart-card">
                    <span>{t("topCustomers")}</span>
                    <div className="bar-chart">
                      {topCustomerData.length === 0 ? <small>{t("noChartData")}</small> : topCustomerData.map((item) => {
                        const maxValue = Math.max(...topCustomerData.map((entry) => entry.value), 1);
                        return (
                          <div className="chart-row" key={item.label}>
                            <strong>{item.label}</strong>
                            <div className="chart-track"><i style={{ width: `${(item.value / maxValue) * 100}%` }} /></div>
                            <small>{currency.format(item.value)}</small>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </section>
              ) : null}

              {adminSection === "system" ? (
                <section className="dashboard-overview system-dashboard" id="admin-system">
                  <div className="database-card">
                    <span>{t("license")}</span>
                    <b>{licenseStatus?.license?.plan ?? t("licenseMissing")}</b>
                    <small>
                      {licenseStatus?.license
                        ? `${licenseStatus.status} - valid until ${new Date(licenseStatus.license.validUntil).toLocaleDateString()}`
                        : t("syncNotConfigured")}
                    </small>
                  </div>
                  <div className="database-card">
                    <span>{t("localStorage")}</span>
                    <b>OK</b>
                    <small>{databasePath ? "SQLite offline ready" : "Loading..."}</small>
                  </div>
                  <div className="database-card">
                    <span>{t("cloudBackup")}</span>
                    <b>{syncStatus?.cloudConfigured ? syncStatus.pending : t("cloudInactive")}</b>
                    <small>
                      {syncStatus?.cloudConfigured
                        ? syncStatus.lastSynced
                          ? `Last: ${syncStatus.lastSynced}`
                          : t("syncPending")
                        : t("syncNotConfigured")}
                    </small>
                  </div>
                  <div className="database-card">
                    <span>{t("syncFailed")}</span>
                    <b>{syncStatus?.cloudConfigured ? syncStatus.failed : 0}</b>
                    <button className="mini-button" disabled={!syncStatus?.cloudConfigured} onClick={pushSyncQueue} type="button">{t("syncNow")}</button>
                    {syncMessage ? <small>{syncMessage}</small> : null}
                  </div>
                  <div className="database-card">
                    <span>{t("quickBooks")}</span>
                    <b>{quickBooksStatus?.connected ? t("quickBooksConnected") : t("quickBooksDisconnected")}</b>
                    <small>{quickBooksStatus?.realmId ? `Realm ${quickBooksStatus.realmId}` : t("quickBooksHelp")}</small>
                  </div>
                  <div className="database-card sync-log-card">
                    <span>{t("syncLog")}</span>
                    <div className="sync-log-list">
                      {syncLog.length === 0 ? (
                        <small>{t("noSyncLog")}</small>
                      ) : (
                        syncLog.slice(0, 8).map((entry) => (
                          <div className={`sync-log-entry ${entry.status}`} key={entry.id}>
                            <strong>
                              {entry.status === "running" && t("syncRunning")}
                              {entry.status === "completed" && t("syncCompleted")}
                              {entry.status === "blocked" && t("syncBlocked")}
                            </strong>
                            <small>
                              {entry.source.toUpperCase()} - {entry.finishedAt ?? entry.startedAt}
                            </small>
                            <p>{entry.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </section>
              ) : null}

              <section className="admin-grid">
            {adminSection === "business" ? <div className="admin-card wide" id="admin-business">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">{t("businessProfile")}</p>
                  <h2>{businessProfile.businessName || t("businessName")}</h2>
                </div>
                <ShieldCheck size={22} />
              </div>
              <div className="form-grid">
                <label>
                  {t("businessName")}
                  <input
                    onChange={(event) => setBusinessProfile({ ...businessProfile, businessName: event.target.value })}
                    value={businessProfile.businessName}
                  />
                </label>
                <label>
                  {t("legalName")}
                  <input
                    onChange={(event) => setBusinessProfile({ ...businessProfile, legalName: event.target.value })}
                    value={businessProfile.legalName}
                  />
                </label>
                <label>
                  {t("ownerName")}
                  <input
                    onChange={(event) => setBusinessProfile({ ...businessProfile, ownerName: event.target.value })}
                    value={businessProfile.ownerName}
                  />
                </label>
                <label>
                  {t("email")}
                  <input
                    onChange={(event) => setBusinessProfile({ ...businessProfile, email: event.target.value })}
                    type="email"
                    value={businessProfile.email}
                  />
                </label>
                <label>
                  {t("phone")}
                  <input
                    onChange={(event) => setBusinessProfile({ ...businessProfile, phone: event.target.value })}
                    value={businessProfile.phone}
                  />
                </label>
                <label>
                  {t("currencyLabel")}
                  <select
                    onChange={(event) => setBusinessProfile({ ...businessProfile, currencyCode: event.target.value })}
                    value={businessProfile.currencyCode || "USD"}
                  >
                    {currencyOptions.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("address")}
                  <input
                    onChange={(event) => setBusinessProfile({ ...businessProfile, address: event.target.value })}
                    value={businessProfile.address}
                  />
                </label>
                <label>
                  {t("country")}
                  <select
                    onChange={(event) => {
                      const country = event.target.value;
                      const firstState = State.getStatesOfCountry(country)[0]?.isoCode ?? "";
                      const firstCity = firstState ? City.getCitiesOfState(country, firstState)[0]?.name ?? "" : "";
                      setBusinessProfile({ ...businessProfile, country, stateRegion: firstState, city: firstCity });
                    }}
                    value={businessProfile.country}
                  >
                    <option value="">Select country</option>
                    {countryOptions.map((country) => (
                      <option key={country.isoCode} value={country.isoCode}>{country.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("stateRegion")}
                  <select
                    disabled={profileStateOptions.length === 0}
                    onChange={(event) => {
                      const stateRegion = event.target.value;
                      const firstCity = City.getCitiesOfState(businessProfile.country, stateRegion)[0]?.name ?? "";
                      setBusinessProfile({ ...businessProfile, stateRegion, city: firstCity });
                    }}
                    value={businessProfile.stateRegion}
                  >
                    {profileStateOptions.map((state) => (
                      <option key={state.isoCode} value={state.isoCode}>{state.name}</option>
                    ))}
                  </select>
                </label>
                <label>
                  {t("city")}
                  <select
                    disabled={profileCityOptions.length === 0}
                    onChange={(event) => setBusinessProfile({ ...businessProfile, city: event.target.value })}
                    value={businessProfile.city}
                  >
                    {profileCityOptions.map((city) => (
                      <option key={`${city.name}-${city.latitude}-${city.longitude}`} value={city.name}>{city.name}</option>
                    ))}
                  </select>
                </label>
              </div>
              <button className="primary-action" onClick={saveBusinessProfile} type="button">
                {t("saveBusinessProfile")}
              </button>
              {businessSaveMessage ? <span className="save-note">{businessSaveMessage}</span> : null}
              <div className="license-note">
                <strong>{businessProfile.businessName || "Business receipt header"}</strong>
                {receiptAddressLines.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </div>
            </div> : null}

            {adminSection === "products" ? <div className="admin-card" id="admin-products">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">{t("products")}</p>
                  <h2>{productFormActionLabel}</h2>
                  <span>{productFormTypeLabel}</span>
                </div>
                <ShieldCheck size={22} />
              </div>
              <div className="form-grid">
                <label>
                  {t("name")}
                  <input
                    onChange={(event) => setProductForm({ ...productForm, name: event.target.value })}
                    value={productForm.name}
                  />
                </label>
                <label>
                  {t("skuBarcode")}
                  <input
                    onChange={(event) => setProductForm({ ...productForm, sku: event.target.value })}
                    value={productForm.sku}
                  />
                </label>
                <label>
                  Category
                  <select
                    onChange={(event) =>
                      setProductForm({ ...productForm, category: event.target.value })
                    }
                    value={productForm.category}
                  >
                    {productFormCategories.map((item) => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Price
                  <input
                    min="0"
                    onChange={(event) => setProductForm({ ...productForm, price: event.target.value })}
                    step="0.01"
                    type="number"
                    value={productForm.price}
                  />
                </label>
                {selectedProductFormKind === "product" ? (
                  <label>
                    {t("stock")}
                    <input
                      min="0"
                      onChange={(event) => setProductForm({ ...productForm, stock: event.target.value })}
                      type="number"
                      value={productForm.stock}
                    />
                  </label>
                ) : null}
              </div>
              <button className="primary-action" onClick={createCatalogItem} type="button">
                {productFormActionLabel}
              </button>
              <div className="import-panel">
                <div>
                  <strong>{t("importCatalog")}</strong>
                  <span>{t("importCatalogHelp")}</span>
                </div>
                <button className="secondary-action" onClick={downloadCatalogTemplate} type="button">
                  {t("downloadExcelTemplate")}
                </button>
                <label className="file-action">
                  {t("importCatalog")}
                  <input accept=".csv,.json" onChange={importCatalogItems} type="file" />
                </label>
                {catalogImportMessage ? <span className="save-note">{catalogImportMessage}</span> : null}
              </div>
            </div> : null}

            {adminSection === "categories" ? <div className="admin-card wide" id="admin-categories">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">{t("categories")}</p>
                  <h2>{t("createCategory")}</h2>
                </div>
                <span className="metric">{catalogCategories.filter((item) => item.active).length} active</span>
              </div>
              <div className="form-grid">
                <label>
                  {t("categoryName")}
                  <input
                    onChange={(event) => setCategoryForm({ ...categoryForm, name: event.target.value })}
                    value={categoryForm.name}
                  />
                </label>
                <label>
                  {t("categoryType")}
                  <select
                    onChange={(event) =>
                      setCategoryForm({ ...categoryForm, kind: event.target.value as CatalogCategory["kind"] })
                    }
                    value={categoryForm.kind}
                  >
                    <option value="product">{t("productCategory")}</option>
                    <option value="service">{t("serviceCategory")}</option>
                  </select>
                </label>
              </div>
              <button className="primary-action" onClick={createCategory} type="button">
                {t("createCategory")}
              </button>
              <div className="category-list">
                {catalogCategories.map((item) => {
                  const productCount = catalog.filter((product) => product.category === item.name).length;
                  return (
                    <div className="category-row" key={item.id}>
                      <div>
                        <strong>{item.name}</strong>
                        <span>
                          {item.kind === "service" ? t("serviceCategory") : t("productCategory")} - {productCount} items
                        </span>
                      </div>
                      <span className={item.active ? "status active" : "status"}>{item.active ? "Active" : "Disabled"}</span>
                      <div className="row-actions">
                        <button onClick={() => toggleCategory(item.id)} type="button">
                          {item.active ? "Disable" : "Enable"}
                        </button>
                        <button
                          className="danger"
                          disabled={productCount > 0}
                          onClick={() => deleteCategory(item.id)}
                          type="button"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div> : null}

            {adminSection === "users" ? <div className="admin-card" id="admin-users">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">{t("users")}</p>
                  <h2>{t("createAccount")}</h2>
                </div>
                <ShieldCheck size={22} />
              </div>
              <div className="form-grid">
                <label>
                  {t("fullName")}
                  <input onChange={(event) => setUserForm({ ...userForm, name: event.target.value })} value={userForm.name} />
                </label>
                <label>
                  {t("email")}
                  <input
                    onChange={(event) => setUserForm({ ...userForm, email: event.target.value })}
                    type="email"
                    value={userForm.email}
                  />
                </label>
                <label>
                  {t("role")}
                  <select
                    onChange={(event) => setUserForm({ ...userForm, role: event.target.value as UserAccount["role"] })}
                    value={userForm.role}
                  >
                    <option>Admin</option>
                    <option>Manager</option>
                    <option>Cashier</option>
                  </select>
                </label>
                <label>
                  {t("pin")}
                  <input
                    maxLength={6}
                    onChange={(event) => setUserForm({ ...userForm, pin: event.target.value })}
                    type="password"
                    value={userForm.pin}
                  />
                </label>
              </div>
              <button className="primary-action" onClick={createUser} type="button">
                {t("createAccount")}
              </button>
            </div> : null}

            {adminSection === "customers" ? <div className="admin-card" id="admin-customers">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">{t("customers")}</p>
                  <h2>{t("addCustomer")}</h2>
                </div>
                <ShieldCheck size={22} />
              </div>
              <div className="form-grid">
                <label>
                  {t("name")}
                  <input
                    onChange={(event) => setCustomerForm({ ...customerForm, name: event.target.value })}
                    value={customerForm.name}
                  />
                </label>
                <label>
                  {t("phone")}
                  <input
                    onChange={(event) => setCustomerForm({ ...customerForm, phone: event.target.value })}
                    value={customerForm.phone}
                  />
                </label>
                <label>
                  {t("email")}
                  <input
                    onChange={(event) => setCustomerForm({ ...customerForm, email: event.target.value })}
                    type="email"
                    value={customerForm.email}
                  />
                </label>
                <label>
                  Notes
                  <input
                    onChange={(event) => setCustomerForm({ ...customerForm, notes: event.target.value })}
                    value={customerForm.notes}
                  />
                </label>
              </div>
              <button className="primary-action" onClick={createCustomer} type="button">
                {t("addCustomer")}
              </button>
            </div> : null}

            {adminSection === "inventory" ? <div className="admin-card wide" id="admin-inventory">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">{t("inventory")}</p>
                  <h2>{t("stockControl")}</h2>
                </div>
                <span className="metric">{catalog.filter((product) => product.itemType === "product").length} products</span>
              </div>
              <div className="admin-table">
                {catalog.filter((product) => product.itemType === "product").map((product) => (
                  <div className="admin-row" key={product.id}>
                    <div>
                      <strong>{product.name}</strong>
                      <span>{product.sku} · {product.category} · {currency.format(product.price)}</span>
                    </div>
                    <div className={product.stock <= 5 ? "stock-badge low" : "stock-badge"}>{product.stock}</div>
                    <div className="row-actions">
                      <button onClick={() => adjustStock(product.id, -1)} type="button">-1</button>
                      <button onClick={() => adjustStock(product.id, 1)} type="button">+1</button>
                      <button onClick={() => adjustStock(product.id, 10)} type="button">+10</button>
                      <button className="danger" onClick={() => deleteProduct(product.id)} type="button">
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div> : null}

            {adminSection === "customers" ? <div className="admin-card wide">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">Customers</p>
                  <h2>Customer list</h2>
                </div>
                <span className="metric">{customers.length} customers</span>
              </div>
              <div className="admin-table">
                {customers.map((customer) => (
                  <div className="admin-row" key={customer.id}>
                    <div>
                      <strong>{customer.name}</strong>
                      <span>
                        {customer.phone || "No phone"} · {customer.email || "No email"} · {customer.notes || "No notes"}
                      </span>
                    </div>
                    <span className={customer.active ? "status active" : "status"}>
                      {customer.active ? "Active" : "Disabled"}
                    </span>
                    <div className="row-actions">
                      <button disabled={customer.id === "c-001"} onClick={() => toggleCustomer(customer.id)} type="button">
                        {customer.active ? "Disable" : "Enable"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div> : null}

            {adminSection === "users" ? <div className="admin-card wide">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">Access</p>
                  <h2>Admin and cashier accounts</h2>
                </div>
                <span className="metric">{users.filter((user) => user.active).length} active</span>
              </div>
              {userPinMessage ? <span className="save-note" role="status">{userPinMessage}</span> : null}
              <div className="admin-table">
                {users.map((user) => (
                  <div className="admin-row" key={user.id}>
                    <div>
                      <strong>{user.name}</strong>
                      <span>{user.email} · {user.role}</span>
                    </div>
                    <span className={user.active ? "status active" : "status"}>{user.active ? "Active" : "Disabled"}</span>
                    <div className="row-actions">
                      <button onClick={() => toggleUser(user.id)} type="button">
                        {user.active ? "Disable" : "Enable"}
                      </button>
                      <button
                        disabled={pinEmailBusyUserId === user.id || !user.email}
                        onClick={() => regenerateUserPin(user)}
                        type="button"
                      >
                        {pinEmailBusyUserId === user.id ? t("sendingPin") : t("resetPin")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div> : null}

            {adminSection === "devices" ? <div className="admin-card wide">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">{t("devices")}</p>
                  <h2>{t("deviceAccess")}</h2>
                </div>
                <div className="row-actions">
                  <button disabled={!syncStatus?.cloudConfigured} onClick={refreshEntitlements} type="button">
                    {t("refreshCloud")}
                  </button>
                  <span className="metric">{devices.filter((device) => device.status === "active").length} active</span>
                </div>
              </div>
              <div className="admin-table">
                {devices.map((device) => (
                  <div className="admin-row" key={device.id}>
                    <div>
                      <strong>{device.name}</strong>
                      <span>{device.platform} · last seen {new Date(device.lastSeenAt).toLocaleString()}</span>
                    </div>
                    <span className={device.status === "active" ? "status active" : "status"}>{device.status}</span>
                    <div className="row-actions">
                      <button
                        disabled={device.status === "disabled" || (device.id !== licenseStatus?.device.id && !syncStatus?.cloudConfigured)}
                        onClick={() => deactivateDevice(device.id)}
                        type="button"
                      >
                        {t("deactivateDevice")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              {licenseStatus?.license ? (
                <div className="license-note">
                  <strong>{t("license")}: {licenseStatus.status}</strong>
                  <span>
                    {licenseStatus.license.plan} · valid until {new Date(licenseStatus.license.validUntil).toLocaleDateString()} · grace until {new Date(licenseStatus.license.graceUntil).toLocaleDateString()}
                  </span>
                </div>
              ) : null}
            </div> : null}

            {adminSection === "quickbooks" ? <div className="admin-card wide">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">{t("quickBooks")}</p>
                  <h2>{quickBooksStatus?.connected ? t("quickBooksConnected") : t("quickBooksDisconnected")}</h2>
                </div>
                <span className={quickBooksStatus?.connected ? "status active" : "status"}>
                  {quickBooksStatus?.connected ? t("completed") : t("todo")}
                </span>
              </div>
              <p className="integration-copy">{t("quickBooksHelp")}</p>
              <div className="setup-steps">
                <div className="setup-step">
                  <span className={quickBooksStatus?.status === "missing_business" || !quickBooksStatus ? "step-number" : "step-number done"}>1</span>
                  <div>
                    <strong>{t("cloudLinkTitle")}</strong>
                    <p>{t("cloudLinkText")}</p>
                    <small>{quickBooksStatus?.status === "missing_business" || !quickBooksStatus ? t("todo") : t("completed")}</small>
                  </div>
                </div>
                <div className="setup-step">
                  <span className={quickBooksStatus?.connected ? "step-number done" : "step-number"}>2</span>
                  <div>
                    <strong>{t("quickBooksConnectTitle")}</strong>
                    <p>{t("quickBooksConnectText")}</p>
                    {quickBooksStatus?.connected ? <small>{t("completed")}</small> : null}
                    <div className="row-actions setup-actions">
                      {!quickBooksStatus?.connected ? (
                        <button className="primary-action compact-action" disabled={quickBooksBusy !== null} onClick={connectQuickBooks} type="button">
                          {quickBooksBusy === "connect" ? t("quickBooksWorking") : t("connectQuickBooks")}
                        </button>
                      ) : null}
                      <button className="secondary-action" disabled={quickBooksBusy !== null} onClick={refreshQuickBooksStatus} type="button">
                        {quickBooksBusy === "refresh" ? t("quickBooksWorking") : t("refreshStatus")}
                      </button>
                    </div>
                  </div>
                </div>
                <div className="setup-step">
                  <span className={quickBooksStatus?.connected ? "step-number done" : "step-number"}>3</span>
                  <div>
                    <strong>{t("quickBooksSyncTitle")}</strong>
                    <p>{t("quickBooksSyncText")}</p>
                    {quickBooksStatus?.connected ? (
                      <small>
                        {quickBooksStatus.realmId ? `QuickBooks ID: ${quickBooksStatus.realmId}` : null}
                        {quickBooksStatus.connectedAt ? ` - ${new Date(quickBooksStatus.connectedAt).toLocaleDateString()}` : null}
                      </small>
                    ) : null}
                  </div>
                </div>
              </div>
              {quickBooksStatus?.connected ? (
                <div className="row-actions integration-actions">
                <button className="danger" disabled={!quickBooksStatus?.connected || quickBooksBusy !== null} onClick={disconnectQuickBooks} type="button">
                  {quickBooksBusy === "disconnect" ? t("quickBooksWorking") : t("disconnectQuickBooks")}
                </button>
                </div>
              ) : null}
              {quickBooksStatus?.lastError ? <div className="license-note"><strong>Error</strong><span>{quickBooksStatus.lastError}</span></div> : null}
              {quickBooksMessage ? <span className="save-note" role="status">{quickBooksMessage}</span> : null}
              {quickBooksStatus?.status === "missing_business" ? <span className="save-note">{t("quickBooksNeedsCloud")}</span> : null}
            </div> : null}
              </section>
              {adminSection === "transactions" ? (
                <section className="transactions-view">
                  <div className="transaction-filters">
                    <div className="segments">
                      {(["day", "week", "month", "year", "custom"] as TransactionFilter[]).map((item) => (
                        <button
                          className={transactionFilter === item ? "active" : ""}
                          key={item}
                          onClick={() => setTransactionFilter(item)}
                          type="button"
                        >
                          {item === "day" && "Day"}
                          {item === "week" && "Week"}
                          {item === "month" && "Month"}
                          {item === "year" && "Year"}
                          {item === "custom" && "Custom"}
                        </button>
                      ))}
                    </div>
                    {transactionFilter === "custom" ? (
                      <div className="date-range">
                        <label>
                          From
                          <input onChange={(event) => setCustomStart(event.target.value)} type="date" value={customStart} />
                        </label>
                        <label>
                          To
                          <input onChange={(event) => setCustomEnd(event.target.value)} type="date" value={customEnd} />
                        </label>
                      </div>
                    ) : null}
                  </div>

                  <div className="transaction-summary">
                    <div><span>Total sales</span><b>{postedFilteredSales.length}</b></div>
                    <div><span>Revenue</span><b>{currency.format(filteredRevenue)}</b></div>
                    <div><span>Cash</span><b>{postedFilteredSales.filter((sale) => sale.method === "Cash").length}</b></div>
                    <div><span>Card</span><b>{postedFilteredSales.filter((sale) => sale.method === "Card").length}</b></div>
                  </div>

                  <div className="admin-card wide">
                    <div className="admin-heading">
                      <div>
                        <p className="eyebrow">History</p>
                        <h2>Transaction history</h2>
                      </div>
                  <span className="metric">{filteredSales.length} records</span>
                    </div>
                    {filteredSales.length === 0 ? (
                      <div className="empty-state">No transactions found for this period.</div>
                    ) : (
                      <div className="transactions-table">
                        {filteredSales.map((sale) => (
                          <details className="transaction-row" key={sale.id}>
                            <summary>
                              <div>
                                <strong>{sale.id}</strong>
                                <span>{sale.createdAt} · {sale.customer?.name || "Walk-in Customer"}</span>
                              </div>
                              <span className={sale.status === "voided" ? "status" : "status active"}>
                                {sale.status === "voided" ? "Voided" : sale.method}
                              </span>
                              <span className={sale.quickBooksStatus === "synced" ? "status active" : "status"}>
                                QB {sale.quickBooksStatus ?? "pending"}
                              </span>
                              <b>{currency.format(sale.total)}</b>
                            </summary>
                            <div className="transaction-items">
                              {sale.items.map((item) => (
                                <div key={item.id}>
                                  <span>{item.quantity} x {item.name}</span>
                                  <b>{currency.format(item.price * item.quantity)}</b>
                                </div>
                              ))}
                              <div className="row-actions">
                                <button disabled={sale.status === "voided"} onClick={() => editSale(sale)} type="button">
                                  Modify
                                </button>
                                <button
                                  disabled={!quickBooksStatus?.connected || sale.status === "voided" || sale.quickBooksStatus === "synced"}
                                  onClick={() => syncSaleToQuickBooks(sale)}
                                  type="button"
                                >
                                  {t("syncToQuickBooks")}
                                </button>
                                <button className="danger" disabled={sale.status === "voided"} onClick={() => voidSale(sale)} type="button">
                                  Void
                                </button>
                              </div>
                              {sale.quickBooksError ? <small className="save-note">{sale.quickBooksError}</small> : null}
                            </div>
                          </details>
                        ))}
                      </div>
                    )}
                  </div>
                </section>
              ) : null}
            </div>
          </section>
        ) : (
          <section className="admin-dashboard">
            <aside className="admin-sidebar">
              <strong>Dashboard</strong>
              <button onClick={() => setView("admin")} type="button">Overview</button>
              <button onClick={() => setView("admin")} type="button">Products</button>
              <button onClick={() => setView("admin")} type="button">Inventory</button>
              <button onClick={() => setView("admin")} type="button">Customers</button>
              <button onClick={() => setView("admin")} type="button">Users</button>
              <button className="active" type="button">Transactions</button>
            </aside>
            <div className="admin-content">
          <section className="transactions-view">
            <div className="transaction-filters">
              <div className="segments">
                {(["day", "week", "month", "year", "custom"] as TransactionFilter[]).map((item) => (
                  <button
                    className={transactionFilter === item ? "active" : ""}
                    key={item}
                    onClick={() => setTransactionFilter(item)}
                    type="button"
                  >
                    {item === "day" && "Day"}
                    {item === "week" && "Week"}
                    {item === "month" && "Month"}
                    {item === "year" && "Year"}
                    {item === "custom" && "Custom"}
                  </button>
                ))}
              </div>
              {transactionFilter === "custom" ? (
                <div className="date-range">
                  <label>
                    From
                    <input onChange={(event) => setCustomStart(event.target.value)} type="date" value={customStart} />
                  </label>
                  <label>
                    To
                    <input onChange={(event) => setCustomEnd(event.target.value)} type="date" value={customEnd} />
                  </label>
                </div>
              ) : null}
            </div>

            <div className="transaction-summary">
              <div>
                <span>Total sales</span>
                <b>{postedFilteredSales.length}</b>
              </div>
              <div>
                <span>Revenue</span>
                <b>{currency.format(filteredRevenue)}</b>
              </div>
              <div>
                <span>Cash</span>
                <b>{postedFilteredSales.filter((sale) => sale.method === "Cash").length}</b>
              </div>
              <div>
                <span>Card</span>
                <b>{postedFilteredSales.filter((sale) => sale.method === "Card").length}</b>
              </div>
            </div>

            <div className="admin-card wide">
              <div className="admin-heading">
                <div>
                  <p className="eyebrow">History</p>
                  <h2>Transaction history</h2>
                </div>
                <span className="metric">{filteredSales.length} records</span>
              </div>

              {filteredSales.length === 0 ? (
                <div className="empty-state">No transactions found for this period.</div>
              ) : (
                <div className="transactions-table">
                  {filteredSales.map((sale) => (
                    <details className="transaction-row" key={sale.id}>
                      <summary>
                        <div>
                          <strong>{sale.id}</strong>
                          <span>
                            {sale.createdAt} · {sale.customer?.name || "Walk-in Customer"}
                          </span>
                        </div>
                        <span className={sale.status === "voided" ? "status" : "status active"}>
                          {sale.status === "voided" ? "Voided" : sale.method}
                        </span>
                        <span className={sale.quickBooksStatus === "synced" ? "status active" : "status"}>
                          QB {sale.quickBooksStatus ?? "pending"}
                        </span>
                        <b>{currency.format(sale.total)}</b>
                      </summary>
                      <div className="transaction-items">
                        {sale.items.map((item) => (
                          <div key={item.id}>
                            <span>
                              {item.quantity} x {item.name}
                            </span>
                            <b>{currency.format(item.price * item.quantity)}</b>
                          </div>
                        ))}
                        <div className="row-actions">
                          <button disabled={sale.status === "voided"} onClick={() => editSale(sale)} type="button">
                            Modify
                          </button>
                          <button
                            disabled={!quickBooksStatus?.connected || sale.status === "voided" || sale.quickBooksStatus === "synced"}
                            onClick={() => syncSaleToQuickBooks(sale)}
                            type="button"
                          >
                            {t("syncToQuickBooks")}
                          </button>
                          <button className="danger" disabled={sale.status === "voided"} onClick={() => voidSale(sale)} type="button">
                            Void
                          </button>
                        </div>
                        {sale.quickBooksError ? <small className="save-note">{sale.quickBooksError}</small> : null}
                      </div>
                    </details>
                  ))}
                </div>
              )}
            </div>
          </section>
            </div>
          </section>
        )}
      </section>

      <aside className="checkout-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">Current order</p>
            <h2>{editingSaleId ? `Editing ${editingSaleId}` : "Cart"}</h2>
          </div>
          <button className="icon-button" onClick={() => setCart([])} title="Clear cart" type="button">
            <Trash2 size={18} />
          </button>
        </div>

        <div className="cart-lines">
          {cart.length === 0 ? (
            <div className="empty-state">Tap products to build the order.</div>
          ) : (
            cart.map((line) => (
              <div className="cart-line" key={line.id}>
                <div>
                  <strong>{line.name}</strong>
                  <span>
                    {line.itemType === "service" ? t("serviceCategory") : t("productCategory")} - {currency.format(line.price)} each
                  </span>
                </div>
                <div className="quantity-control">
                  <button onClick={() => updateQuantity(line.id, -1)} type="button">
                    <Minus size={14} />
                  </button>
                  <b>{line.quantity}</b>
                  <button onClick={() => updateQuantity(line.id, 1)} type="button">
                    <Plus size={14} />
                  </button>
                </div>
                <b>{currency.format(line.price * line.quantity)}</b>
                <button className="remove-line" onClick={() => removeLine(line.id)} type="button">
                  <Trash2 size={15} />
                </button>
              </div>
            ))
          )}
        </div>

        <label className="discount-field">
          Discount
          <span>
            <input
              max={100}
              min={0}
              onChange={(event) => setDiscount(Number(event.target.value))}
              type="number"
              value={discount}
            />
            %
          </span>
        </label>

        <div className="totals">
          <div>
            <span>{t("subtotal")}</span>
            <b>{currency.format(subtotal)}</b>
          </div>
          <div>
            <span>Discount</span>
            <b>-{currency.format(discountAmount)}</b>
          </div>
          <div>
            <span>{t("tax")}</span>
            <b>{currency.format(tax)}</b>
          </div>
          <div className="grand-total">
            <span>{t("total")}</span>
            <b>{currency.format(total)}</b>
          </div>
        </div>

        <div className="cash-tender">
          <label>
            Cash received
            <input
              min="0"
              onChange={(event) => setCashReceived(event.target.value)}
              placeholder={currency.format(total)}
              step="0.01"
              type="number"
              value={cashReceived}
            />
          </label>
          <div className={canCompleteCashSale ? "change-due ready" : "change-due"}>
            <span>Change due</span>
            <b>{currency.format(cashChangeDue)}</b>
          </div>
        </div>

        <div className="payment-actions">
          <button disabled={!canCompleteCashSale} onClick={() => completeSale("Cash")} type="button">
            <ReceiptText size={18} />
            {t("cash")}
          </button>
          <button disabled={cart.length === 0} onClick={() => completeSale("Card")} type="button">
            <CreditCard size={18} />
            {t("card")}
          </button>
        </div>

        <section className="receipt-preview">
          <div className="panel-heading small">
            <h2>Last receipt</h2>
            <button className="icon-button" disabled={!activeSale} onClick={printReceipt} title="Print receipt" type="button">
              <Printer size={18} />
            </button>
          </div>
          {activeSale ? (
            <div className="receipt-paper">
              <div className="receipt-business">
                <strong>{businessProfile.businessName || "Cybalgo POS"}</strong>
                {businessProfile.legalName &&
                businessProfile.legalName.trim().toLowerCase() !== businessProfile.businessName.trim().toLowerCase() ? (
                  <span>{businessProfile.legalName}</span>
                ) : null}
                {receiptAddressLines.map((line) => (
                  <span key={line}>{line}</span>
                ))}
              </div>
              <div className="receipt-meta">
                <div><span>Receipt</span><b>{activeSale.id}</b></div>
                <div><span>Date</span><b>{activeSale.createdAt}</b></div>
                <div><span>Customer</span><b>{activeSale.customer?.name || "Walk-in Customer"}</b></div>
                {activeSale.status === "edited" ? <div><span>Status</span><b>Edited</b></div> : null}
                {activeSale.status === "voided" ? <div><span>Status</span><b>Voided</b></div> : null}
              </div>
              <div className="receipt-items">
                {activeSale.items.map((item) => (
                  <div className="receipt-item" key={item.id}>
                    <span>{item.quantity} x {item.name}</span>
                    <b>{currency.format(item.price * item.quantity)}</b>
                  </div>
                ))}
              </div>
              {activeSale.method === "Cash" ? (
                <div className="receipt-cash">
                  <div><span>Cash received</span><b>{currency.format(activeSale.cashReceived ?? activeSale.total)}</b></div>
                  <div><span>Change due</span><b>{currency.format(activeSale.changeDue ?? 0)}</b></div>
                </div>
              ) : null}
              <div className="receipt-total">
                <span>{activeSale.method}</span>
                <b>{currency.format(activeSale.total)}</b>
              </div>
              <div className="receipt-actions">
                <button disabled={activeSale.status === "voided"} onClick={() => editSale(activeSale)} type="button">
                  Modify sale
                </button>
                <button className="danger" disabled={activeSale.status === "voided"} onClick={() => voidSale(activeSale)} type="button">
                  Void sale
                </button>
              </div>
            </div>
          ) : (
            <div className="empty-state compact">No sale completed yet.</div>
          )}
        </section>

        <section className="sales-history">
          <h2>Today</h2>
          {sales.slice(0, 3).map((sale) => (
            <button key={sale.id} onClick={() => setActiveSale(sale)} type="button">
              <span>{sale.id}{sale.status === "voided" ? " · voided" : sale.status === "edited" ? " · edited" : ""}</span>
              <b>{currency.format(sale.total)}</b>
            </button>
          ))}
        </section>
      </aside>
    </main>
  );
}

export default App;
