/**
 * All UI text lives here.
 *
 * `CEB_TEXT` (Cebuano) is the default dictionary; `EN` is the English one with
 * the exact same keys. Pick the language in Admin → Setting (stored in the
 * `settings` table under `language`), or edit any wording below.
 */
const CEB_TEXT = {
  brand: "QwertyPOS",
  storeDefault: "QwertyPOS",
  storeEyebrow: "Tindahan",

  // POS
  searchPlaceholder: "Pangita og baligya…",
  all: "Tanan",
  uncategorized: "Ubang Baligya",
  noCategory: "Wala'y klase",
  basket: "Basket",
  basketEmpty: "Wala'y sulod ang basket",
  total: "TOTAL",
  pay: "BAYAD",
  cash: "Kwarta",
  billsLabel: "Mga Bill",
  change: "SUKLI",
  exact: "Eksakto",
  confirmPay: "OO, BAYAD",
  cancel: "DILI",
  yes: "OO",
  no: "DILI",
  noResults: "Wala'y nakit-an",
  searchAll: "Pangita sa tanan",
  notEnough: "Kulang ang kwarta",
  thankYou: "SALAMAT!",
  newSale: "BAG-ONG HALIG-I",
  saving: "Ginatipig…",
  itemsFound: (n: number) => `${n} ka baligya`,
  itemsLabel: (n: number) => `${n} ka item`,
  clear: "Limpyo",
  backspace: "Bura",

  // Errors (used by server actions and client)
  errEmptyCart: "Wala'y sulod ang basket",
  errInsufficientCash: "Kulang ang kwarta",
  errProductMissing: "Na-wala ang usa ka baligya. I-load utro ang panid.",
  errGeneric: "Naay nasayop. Sulayi utro.",
  errUnauthorized: "Kinahanglan ang Admin PIN.",
  errNameRequired: "Isulat ang ngalan.",
  errPriceInvalid: "Sayop ang presyo.",
  errStockInvalid: "Sayop ang stock.",
  errCostInvalid: "Sayop ang puhunan.",
  errStockNotTracked: "Wala gibantayan ang stock niini.",
  errInsufficientStock: "Kulang ang stock.",
  errInsufficientStockFor: (name: string) => `Kulang ang stock: ${name}`,
  errCategoryExists: "Naa na ang klase nga kini.",
  errCategoryHasItems: (n: number) =>
    `Dili makatangtang — naa pay ${n} ka baligya.`,
  errPinWrong: "Sayop ang PIN",
  errPinLength: "4 hangtod 8 ka numero ang PIN.",
  errPinMatch: "Wala magkapareho ang PIN.",
  errTooManyAttempts: "Paghuwat una (15 ka segundo)…",
  errStoreName: "Isulat ang ngalan sa tindahan.",
  errStaffPinMissing: "Ibutang una ang PIN sa POS.",
  errStaffPinRequired: "Kinahanglan ang PIN sa POS. Ibutang kini.",
  errMasterDisabled:
    "Wala ma-set ang Master PIN (ibutang ang MASTER_PIN sa server).",

  // Admin
  admin: "Admin",
  enterPin: "Ibutang ang PIN",
  enterStaffPin: "Ibutang ang PIN sa POS",
  pinHint: "Default PIN: 1234 — usba dayon sa Setting.",
  defaultPinWarning: "Default pa ang PIN (1234). Usba kini sa Setting.",
  login: "SULOD",
  backToPos: "Balik sa POS",
  editMode: "Usba",
  editModeSub: "Klase ug mga baligya",
  audit: "Kasaysayan",
  auditSub: "Tanang nahimo",
  reports: "Halig-i",
  reportsSub: "Halig-i kada adlaw",
  monitor: "Monitor",
  monitorSub: "Graph sa halig-i ug ganansya",
  settings: "Setting",
  settingsSub: "PIN, ngaran, pinulongan",
  lock: "Sirado",
  back: "Balik",
  addCategory: "Dugang nga Klase",
  addProduct: "Dugang nga Baligya",
  save: "ITIPIG",
  savingDots: "Ginatipig…",
  saved: "Nahuman",
  name: "Ngalan",
  price: "Presyo",
  category: "Klase",
  active: "Aktibo",
  inactive: "Dili aktibo",
  itemsCount: (n: number) => `${n} ka baligya`,
  edit: "Usba",
  delete: "Tangtanga",
  confirmDeleteTitle: "Sigurado ka?",
  confirmDeleteBody: "Dili na mabalik ang pagtangtang.",
  categoryNamePh: "Pananglitan: Ilmnon",
  productNamePh: "Pananglitan: Coke 350ml",
  noItemsYet: "Wala pa'y sulod. Pindota ang Dugang.",
  tabProducts: "Mga Baligya",
  tabCategories: "Klase",
  editProductTitle: "Usba nga Baligya",
  editCategoryTitle: "Usba nga Klase",

  // Inventory
  stock: "Stock",
  stockOn: "Bantayan ang stock",
  stockOff: "Wala'y limit",
  noStock: "Wala na",
  lowStock: "Hapit na",
  inventory: "Imbentaryo",
  inventorySub: "Stock sa mga baligya",
  invUnits: "Total nga stock",
  invLow: "Hapit na",
  invOut: "Wala na",
  invAll: "Tanan",
  invUntracked: "Wala'y limit",
  invEmpty: "Wala'y nakit-an nga baligya.",
  invTrackedHint: "Wala'y limit — i-on ang stock sa Usba.",
  stockAdjusted: "Nahuman ang stock",

  // Reports
  today: "Karong adlawa",
  yesterday: "Gahapon",
  transactions: "Transaksyon",
  itemsSold: "Nabili",
  salesTotal: "Total nga Halig-i",
  noSales: "Wala'y halig-i niini nga panahon.",
  refresh: "Bag-ong load",
  saleNumber: (short: string) => `Halig-i #${short}`,
  viewItems: "Tan-awa ang mga baligya",
  prevDay: "Mas daan",
  nextDay: "Mas bag-o",
  view: "Kita",
  rangeFrom: "Gikan sa petsa",
  rangeTo: "Hangtod sa petsa",
  perDay: "Kada adlaw",
  productsSold: "Mga produkto nga nabaligya",
  txLabel: (n: number) => `${n} ka transaksyon`,
  latestOnly: (n: number) =>
    `Ang ${n} ka pinakabag-o nga halig-i ra ang gipakita. I-export ang CSV para sa tanan.`,
  exportCsv: "I-export CSV",
  exportSummary: "Summary (kada halig-i)",
  exportItems: "Kada transaksyon (mga item)",

  // Monitor (graphs + profit)
  periodLabel: (days: number) =>
    days === 365 ? "1 ka tuig" : `${days} ka adlaw`,
  grossProfit: "Ganansya",
  marginLabel: (pct: number) => `Porsyento: ${pct}%`,
  avgSale: "Ave kada halig-i",
  vsPrev: "kompara sa miaging panahon",
  chartDaily: "Halig-i kada adlaw",
  chartWeekly: "Halig-i kada semana",
  chartMonthly: "Halig-i kada bulan",
  chartBest: "Pinakamaayo",
  chartLowest: "Pinakaubos",
  byWeekday: "Halig-i sa tibuok semana",
  byWeekdaySub: "Ave kada adlaw",
  byHour: "Bustong oras",
  peakHour: "Pinakabustong oras",
  topProducts: "Pinakabaligya",
  bestProfit: "Pinakaganansya",
  marginGood: "Maayo (≥20%)",
  marginMid: "Okay (10–20%)",
  marginLow: "Gamay (<10%)",
  profitNoCost:
    "Wala pa'y puhunan (bili) ang mga baligya. Ibutang sa Usba para makita ang ganansya.",
  profitPartial: "Ang ganansya gikwenta ra sa mga baligya nga naa'y puhunan.",
  setCost: "Ibutang ang puhunan",
  deadStockTitle: "Wala'y halig-i",
  deadStockSub: "Naa'y stock pero wala mabaligya niini nga panahon.",
  deadStockNone: "Tanan nga aktibo nga baligya naa'y halig-i. Maayo!",
  deadStockValue: (value: string) => `${value} nga stock ang natulog.`,
  moreItems: (n: number) => `+${n} pa`,

  // Cost ("Puhunan")
  cost: "Puhunan (bili)",
  costHint: "Opsyonal. Kung naa, makita ang ganansya sa Monitor.",
  unitProfit: (peso: string, pct: number) => `Ganansya: ${peso} (${pct}%)`,

  // Audit
  auditAll: "Tanan",
  auditSales: "Halig-i",
  auditProducts: "Mga Baligya",
  auditStock: "Stock",
  auditCategories: "Klase",
  auditPin: "PIN",
  auditLogin: "Sulod",
  auditSettings: "Setting",
  auditEmpty: "Wala'y natala.",
  older: "Mas daan",
  newer: "Mas bag-o",
  details: "Detalye",
  pageOf: (page: number, total: number) => `Pahina ${page} / ${total}`,

  // Settings
  storeName: "Ngalan sa Tindahan",
  changePin: "Usbon ang PIN",
  currentPin: "Karon nga PIN",
  newPin: "Bag-ong PIN",
  confirmPin: "Kumpirma ang PIN",
  pinSaved: "Nahuman ang PIN",
  storeSaved: "Nahuman ang ngalan",
  pinHintSetting: "4 hangtod 8 ka numero.",

  // POS PIN (optional gate before the staff POS)
  staffPinCard: "PIN sa POS",
  staffPinHint: "Kung naka-on, mangayo og PIN ang staff sa dili pa makabaligya.",
  staffPinOn: "Naka-on",
  staffPinOff: "Naka-off",
  staffPinSaved: "Nahuman ang PIN sa POS",
  lockPos: "Sirad-i ang POS",

  // Master PIN (env MASTER_PIN): break-glass lock that opens everything
  forgotPin: "Nakalimot sa PIN?",
  masterCard: "Master PIN",
  masterHint:
    "Ang Master PIN kay naa sa server (env MASTER_PIN). Makabukas kini sa Admin ug POS.",
  masterPinLabel: "Master PIN",
  masterNewPinOptional: "Bag-ong PIN sa Admin (opsyonal)",
  masterResetHint:
    "Butangi og bag-ong PIN aron ilisan ang nakalimtan nga Admin PIN. Kung blangko, moabli lang ang Admin.",
  masterOpen: "SULOD GAMIT ANG MASTER",
  masterPosHint: "Makabukas kini sa POS ug Admin. Didto ilisi ang PIN sa POS.",
  backToPin: "Balik sa PIN",
  masterPinNote:
    "Nakalimot sa PIN? Ang Master PIN (env MASTER_PIN) makasulod ug makailis sa Admin PIN.",

  // Language
  languageCard: "Pinulongan",
  languageHint: "Ang pinulongan sa tanang pulong sa POS ug Admin.",
  langCeb: "Cebuano",
  langEn: "English",
  languageSaved: "Nahuman ang pinulongan",

  // Error boundary
  errConnectTitle: "Dili maka-connect sa database",
  errConnectBody:
    "Siguruha ang .env.local (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, AUTH_SECRET). Kung bag-o pa ang database, ibutang ang SUPABASE_DB_URL aron mabuhat automatiko ang mga table — o i-paste ang mga file sa supabase/migrations/ sa Supabase SQL editor.",
  retry: "Sulayi utro",

  // Time
  days: [
    "Dominggo",
    "Lunes",
    "Martes",
    "Miyerkules",
    "Huwebes",
    "Biyernes",
    "Sabado",
  ],
  months: [
    "Enero",
    "Pebrero",
    "Marso",
    "Abril",
    "Mayo",
    "Hunyo",
    "Hulyo",
    "Agosto",
    "Septiyembre",
    "Oktubre",
    "Nobiyembre",
    "Disyembre",
  ],
};

type Widen<T> = T extends string
  ? string
  : T extends string[]
    ? string[]
    : T extends (...args: infer A) => string
      ? (...args: A) => string
      : T;

/** The shape every language dictionary must have. */
export type Labels = {
  [K in keyof typeof CEB_TEXT]: Widen<(typeof CEB_TEXT)[K]>;
};

const CEB: Labels = CEB_TEXT;

export const LANGS = ["ceb", "en"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "ceb";

export function isLang(value: unknown): value is Lang {
  return (
    typeof value === "string" && (LANGS as readonly string[]).includes(value)
  );
}


/** English dictionary — same keys as `CEB_TEXT`, checked by the `Labels` type. */
const EN_TEXT: Labels = {
  brand: "QwertyPOS",
  storeDefault: "QwertyPOS",
  storeEyebrow: "Store",

  // POS
  searchPlaceholder: "Search products…",
  all: "All",
  uncategorized: "Other Items",
  noCategory: "No category",
  basket: "Basket",
  basketEmpty: "Basket is empty",
  total: "TOTAL",
  pay: "PAY",
  cash: "Cash",
  billsLabel: "Bills",
  change: "CHANGE",
  exact: "Exact",
  confirmPay: "YES, PAY",
  cancel: "NO",
  yes: "YES",
  no: "NO",
  noResults: "Nothing found",
  searchAll: "Search all",
  notEnough: "Not enough cash",
  thankYou: "THANK YOU!",
  newSale: "NEW SALE",
  saving: "Saving…",
  itemsFound: (n: number) => (n === 1 ? "1 item" : `${n} items`),
  itemsLabel: (n: number) => (n === 1 ? "1 item" : `${n} items`),
  clear: "Clear",
  backspace: "Backspace",

  // Errors (used by server actions and client)
  errEmptyCart: "Basket is empty",
  errInsufficientCash: "Not enough cash",
  errProductMissing: "An item is gone. Reload the page.",
  errGeneric: "Something went wrong. Try again.",
  errUnauthorized: "Admin PIN needed.",
  errNameRequired: "Enter a name.",
  errPriceInvalid: "Invalid price.",
  errStockInvalid: "Invalid stock.",
  errCostInvalid: "Invalid cost.",
  errStockNotTracked: "Stock is not tracked for this item.",
  errInsufficientStock: "Not enough stock.",
  errInsufficientStockFor: (name: string) => `Not enough stock: ${name}`,
  errCategoryExists: "That category already exists.",
  errCategoryHasItems: (n: number) =>
    n === 1
      ? "Cannot remove — 1 item is still inside."
      : `Cannot remove — ${n} items are still inside.`,
  errPinWrong: "Wrong PIN",
  errPinLength: "PIN must be 4 to 8 digits.",
  errPinMatch: "PINs do not match.",
  errTooManyAttempts: "Please wait (15 seconds)…",
  errStoreName: "Enter the store name.",
  errStaffPinMissing: "Set the POS PIN first.",
  errStaffPinRequired: "POS PIN needed. Enter it to continue.",
  errMasterDisabled:
    "The master PIN is not set (add MASTER_PIN on the server).",

  // Admin
  admin: "Admin",
  enterPin: "Enter PIN",
  enterStaffPin: "Enter the POS PIN",
  pinHint: "Default PIN: 1234 — change it in Settings.",
  defaultPinWarning: "The PIN is still the default (1234). Change it in Settings.",
  login: "LOG IN",
  backToPos: "Back to POS",
  editMode: "Edit",
  editModeSub: "Categories & items",
  audit: "History",
  auditSub: "Everything that happened",
  reports: "Sales",
  reportsSub: "Daily sales",
  monitor: "Monitor",
  monitorSub: "Sales & profit graphs",
  settings: "Settings",
  settingsSub: "PIN, name, language",
  lock: "Lock",
  back: "Back",
  addCategory: "Add Category",
  addProduct: "Add Item",
  save: "SAVE",
  savingDots: "Saving…",
  saved: "Done",
  name: "Name",
  price: "Price",
  category: "Category",
  active: "Active",
  inactive: "Inactive",
  itemsCount: (n: number) => (n === 1 ? "1 item" : `${n} items`),
  edit: "Edit",
  delete: "Delete",
  confirmDeleteTitle: "Are you sure?",
  confirmDeleteBody: "Deleting cannot be undone.",
  categoryNamePh: "Example: Drinks",
  productNamePh: "Example: Coke 350ml",
  noItemsYet: "Nothing here yet. Tap Add.",
  tabProducts: "Items",
  tabCategories: "Categories",
  editProductTitle: "Edit Item",
  editCategoryTitle: "Edit Category",

  // Inventory
  stock: "Stock",
  stockOn: "Track stock",
  stockOff: "No limit",
  noStock: "Out",
  lowStock: "Low",
  inventory: "Inventory",
  inventorySub: "Item stock levels",
  invUnits: "Total stock",
  invLow: "Low",
  invOut: "Out",
  invAll: "All",
  invUntracked: "No limit",
  invEmpty: "No items found.",
  invTrackedHint: "No limit — turn on stock in Edit.",
  stockAdjusted: "Stock updated",

  // Reports
  today: "Today",
  yesterday: "Yesterday",
  transactions: "Transactions",
  itemsSold: "Items sold",
  salesTotal: "Total Sales",
  noSales: "No sales for this period.",
  refresh: "Refresh",
  saleNumber: (short: string) => `Sale #${short}`,
  viewItems: "View items",
  prevDay: "Earlier",
  nextDay: "Newer",
  view: "View",
  rangeFrom: "From date",
  rangeTo: "To date",
  perDay: "Per day",
  productsSold: "Products sold",
  txLabel: (n: number) => (n === 1 ? "1 transaction" : `${n} transactions`),
  latestOnly: (n: number) =>
    `Showing only the latest ${n} sales. Export the CSV to see them all.`,
  exportCsv: "Export CSV",
  exportSummary: "Summary (per sale)",
  exportItems: "Per transaction (items)",

  // Monitor (graphs + profit)
  periodLabel: (days: number) =>
    days === 365 ? "1 year" : `${days} days`,
  grossProfit: "Profit",
  marginLabel: (pct: number) => `Margin: ${pct}%`,
  avgSale: "Avg per sale",
  vsPrev: "vs previous period",
  chartDaily: "Sales per day",
  chartWeekly: "Sales per week",
  chartMonthly: "Sales per month",
  chartBest: "Best",
  chartLowest: "Lowest",
  byWeekday: "Sales by weekday",
  byWeekdaySub: "Avg per day",
  byHour: "Peak hours",
  peakHour: "Busiest hour",
  topProducts: "Top sellers",
  bestProfit: "Best profit",
  marginGood: "Good (≥20%)",
  marginMid: "OK (10–20%)",
  marginLow: "Thin (<10%)",
  profitNoCost: "No item costs yet. Set them in Edit to see profit.",
  profitPartial: "Profit only counts items that have a cost set.",
  setCost: "Set item cost",
  deadStockTitle: "Not selling",
  deadStockSub: "In stock but nothing sold in this period.",
  deadStockNone: "Every active item sold in this period. Nice!",
  deadStockValue: (value: string) => `${value} of stock is sitting unsold.`,
  moreItems: (n: number) => `+${n} more`,

  // Cost ("Puhunan")
  cost: "Cost (buy price)",
  costHint: "Optional. Fill it in to see profit in the Monitor.",
  unitProfit: (peso: string, pct: number) => `Profit: ${peso} (${pct}%)`,

  // Audit
  auditAll: "All",
  auditSales: "Sales",
  auditProducts: "Items",
  auditStock: "Stock",
  auditCategories: "Categories",
  auditPin: "PIN",
  auditLogin: "Log in",
  auditSettings: "Settings",
  auditEmpty: "Nothing recorded yet.",
  older: "Older",
  newer: "Newer",
  details: "Details",
  pageOf: (page: number, total: number) => `Page ${page} / ${total}`,

  // Settings
  storeName: "Store Name",
  changePin: "Change PIN",
  currentPin: "Current PIN",
  newPin: "New PIN",
  confirmPin: "Confirm PIN",
  pinSaved: "PIN saved",
  storeSaved: "Name saved",
  pinHintSetting: "4 to 8 digits.",

  // POS PIN (optional gate before the staff POS)
  staffPinCard: "POS PIN",
  staffPinHint: "When on, staff must enter a PIN before selling.",
  staffPinOn: "On",
  staffPinOff: "Off",
  staffPinSaved: "POS PIN saved",
  lockPos: "Lock POS",

  // Master PIN (env MASTER_PIN): break-glass lock that opens everything
  forgotPin: "Forgot PIN?",
  masterCard: "Master PIN",
  masterHint:
    "The master PIN lives on the server (MASTER_PIN env var). It opens Admin and POS.",
  masterPinLabel: "Master PIN",
  masterNewPinOptional: "New Admin PIN (optional)",
  masterResetHint:
    "Enter a new PIN to replace the forgotten Admin PIN. Leave it blank to just unlock Admin.",
  masterOpen: "UNLOCK WITH MASTER",
  masterPosHint: "This unlocks the POS and Admin. Change the POS PIN there.",
  backToPin: "Back to PIN",
  masterPinNote:
    "Forgot the PIN? The Master PIN (MASTER_PIN env var) unlocks everything and can replace the Admin PIN.",

  // Language
  languageCard: "Language",
  languageHint: "The language of all POS and Admin text.",
  langCeb: "Cebuano",
  langEn: "English",
  languageSaved: "Language saved",

  // Error boundary
  errConnectTitle: "Cannot connect to the database",
  errConnectBody:
    "Check .env.local (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, AUTH_SECRET). If the database is new, set SUPABASE_DB_URL so the tables are created automatically — or paste the files in supabase/migrations/ into the Supabase SQL editor.",
  retry: "Try again",

  // Time
  days: [
    "Sunday",
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
  ],
  months: [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ],
};

/** Every language dictionary, keyed by the `language` setting value. */
export const DICTS: Record<Lang, Labels> = { ceb: CEB, en: EN_TEXT };

/** Labels for a language code; unknown values fall back to Cebuano. */
export function labelsFor(lang: string | null | undefined): Labels {
  return isLang(lang) ? DICTS[lang] : DICTS[DEFAULT_LANG];
}

/**
 * Cebuano labels. Server code should use `getLabels()` from `lib/i18n` and
 * client components `useLabels()` from `app/i18n-provider` so the admin's
 * language choice is respected; `L` remains the default/fallback wording.
 */
export const L: Labels = DICTS[DEFAULT_LANG];

