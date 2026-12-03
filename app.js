const STORAGE_KEY = "paperpilot.documents.v1";
const PERSONA_KEY = "paperpilot.persona.v1";
const AI_KEY = "paperpilot.ai.v1";

const AI_PRESETS = {
  groq: { baseUrl: "https://api.groq.com/openai/v1", model: "openai/gpt-oss-20b", apiKey: "" },
  ollama: { baseUrl: "http://127.0.0.1:11434/v1", model: "llama3.2", apiKey: "" },
  openai: { baseUrl: "https://api.openai.com/v1", model: "gpt-4o-mini", apiKey: "" },
  openrouter: { baseUrl: "https://openrouter.ai/api/v1", model: "openai/gpt-4o-mini", apiKey: "" },
  xai: { baseUrl: "https://api.x.ai/v1", model: "grok-4.5", apiKey: "" },
  custom: { baseUrl: "", model: "gpt-4o-mini", apiKey: "" }
};

function isLocalAIUrl(baseUrl) {
  return /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/i.test(String(baseUrl || "").trim());
}

function getProxyRoot() {
  if (window.location.protocol === "http:" || window.location.protocol === "https:") {
    if (window.location.port === "8787") {
      return window.location.origin;
    }
  }
  return "http://127.0.0.1:8787";
}

function getProxyUrl() {
  const root = getProxyRoot();
  return `${root}/proxy/chat/completions`;
}

function sanitizeAIConfig(cfg) {
  const provider = cfg?.provider || "groq";
  const preset = AI_PRESETS[provider] || AI_PRESETS.custom;
  let model = String(cfg?.model || preset.model || "").trim();
  let baseUrl = String(cfg?.baseUrl || preset.baseUrl || "").trim();

  // Auto-migrate retired Groq model names to the active production model
  if (provider === "groq" && (!model || model.startsWith("llama") || model.includes("8192") || model.includes("instant"))) {
    model = "openai/gpt-oss-20b";
  }

  // Auto-migrate retired xAI model names
  if (provider === "xai" && (!model || model.includes("grok-2-latest") || model.includes("grok-3"))) {
    model = "grok-4.5";
  }

  return {
    enabled: Boolean(cfg?.enabled),
    provider,
    baseUrl: baseUrl || preset.baseUrl,
    apiKey: String(cfg?.apiKey || "").trim(),
    model: model || preset.model
  };
}

function loadAIConfig() {
  try {
    const raw = localStorage.getItem(AI_KEY);
    if (!raw) return { enabled: false, provider: "groq", ...AI_PRESETS.groq };
    const saved = JSON.parse(raw);
    return sanitizeAIConfig(saved);
  } catch {
    return { enabled: false, provider: "groq", ...AI_PRESETS.groq };
  }
}

function saveAIConfig(config) {
  const sanitized = sanitizeAIConfig(config);
  localStorage.setItem(AI_KEY, JSON.stringify(sanitized));
  state.ai = sanitized;
  renderAISettings();
}

const PERSONAS = {
  coaching: {
    id: "coaching",
    icon: "🎓",
    name: "Coaching Center",
    tagline: "Fees, rent, staff costs",
    savingsTarget: 20,
    focusCategories: ["Rent", "Utilities", "Food", "Software"],
    tip: "Track fee collection separately from workshop income for clearer margins."
  },
  freelancer: {
    id: "freelancer",
    icon: "💼",
    name: "Freelancer",
    tagline: "Projects, tools, taxes",
    savingsTarget: 25,
    focusCategories: ["Software", "Internet", "Travel", "General"],
    tip: "Set aside 25%+ for taxes and slow months before spending surplus."
  },
  clinic: {
    id: "clinic",
    icon: "🏥",
    name: "Clinic / Practice",
    tagline: "Supplies, utilities, staff",
    savingsTarget: 18,
    focusCategories: ["Utilities", "Office Supplies", "Rent", "Software"],
    tip: "Recurring medical supplies often hide margin leaks — review monthly."
  },
  retail: {
    id: "retail",
    icon: "🏪",
    name: "Retail / Shop",
    tagline: "Inventory, rent, logistics",
    savingsTarget: 15,
    focusCategories: ["Rent", "Travel", "Utilities", "General"],
    tip: "Watch inventory-heavy months — concentration above 50% needs a review."
  }
};

function loadPersona() {
  try {
    const saved = localStorage.getItem(PERSONA_KEY);
    return PERSONAS[saved] ? saved : "coaching";
  } catch {
    return "coaching";
  }
}

function savePersona(id) {
  localStorage.setItem(PERSONA_KEY, id);
  state.persona = id;
}

const samples = [
  `Payment Receipt
Vendor: March Coaching Fees
Date: 2026-03-05
Income from student fee collection
Amount: Rs 52000
Status: paid
Notes: monthly revenue`,
  `Payment Receipt
Vendor: Workshop Registration
Date: 2026-03-16
Income from weekend workshop
Amount: INR 14500
Status: paid
Notes: short-term income`,
  `Invoice No: INV-4401
Vendor: Bharat Stationery Hub
Date: 2026-03-08
Items: printer paper, staplers, pens
Amount: Rs 2480
Status: paid
Notes: office supplies for coaching center`,
  `Receipt
Vendor: City Power Distribution
Bill Date: 2026-03-12
Electricity charges for March
Total Amount: INR 6420
Payment status: pending`,
  `Tax Invoice
Vendor: SkyNet Broadband
Date: 14/03/2026
Internet plan, router service
Grand Total: ₹1799
Paid by UPI`,
  `Rent Agreement Payment Slip
Vendor: Green Plaza Workspace
Date: 2026-03-01
Monthly office rent
Amount Due: 18500
Status: pending`,
  `GST Bill
Vendor: FreshBite Mess Services
Date: 2026-03-18
Food and refreshments for staff workshop
Total: Rs. 3850
Status: paid`
];

const SAMPLE_TRANSACTION_ROWS = [
  { date: "2026-02-28", vendor: "March Coaching Fees", description: "February fee collection batch", amount: 48000, category: "Revenue", status: "paid", flow: "income" },
  { date: "2026-03-01", vendor: "Green Plaza Workspace", description: "Monthly office rent", amount: 18500, category: "Rent", status: "pending", flow: "expense" },
  { date: "2026-03-02", vendor: "Canva Pro Subscription", description: "Design tool subscription", amount: 499, category: "Software", status: "paid", flow: "expense" },
  { date: "2026-03-03", vendor: "Udemy Course Sale", description: "Online course royalty", amount: 3200, category: "Revenue", status: "paid", flow: "income" },
  { date: "2026-03-04", vendor: "Metro Cash & Carry", description: "Cleaning supplies bulk", amount: 1560, category: "Office Supplies", status: "paid", flow: "expense" },
  { date: "2026-03-05", vendor: "March Coaching Fees", description: "Student fee collection", amount: 52000, category: "Revenue", status: "paid", flow: "income" },
  { date: "2026-03-06", vendor: "Zoom Communications", description: "Video meeting plan", amount: 1499, category: "Software", status: "paid", flow: "expense" },
  { date: "2026-03-07", vendor: "Ola Corporate", description: "Team travel to client site", amount: 890, category: "Travel", status: "paid", flow: "expense" },
  { date: "2026-03-08", vendor: "Bharat Stationery Hub", description: "Printer paper and pens", amount: 2480, category: "Office Supplies", status: "paid", flow: "expense" },
  { date: "2026-03-09", vendor: "Private Tutor Payout", description: "Contract tutor payment", amount: 12000, category: "Payroll", status: "paid", flow: "expense" },
  { date: "2026-03-10", vendor: "Consulting Retainer", description: "Monthly advisory client", amount: 25000, category: "Revenue", status: "paid", flow: "income" },
  { date: "2026-03-11", vendor: "Amazon Web Services", description: "Cloud hosting bill", amount: 2100, category: "Software", status: "pending", flow: "expense" },
  { date: "2026-03-12", vendor: "City Power Distribution", description: "Electricity bill March", amount: 6420, category: "Utilities", status: "pending", flow: "expense" },
  { date: "2026-03-13", vendor: "Swiggy Corporate", description: "Team lunch meeting", amount: 1840, category: "Food", status: "paid", flow: "expense" },
  { date: "2026-03-14", vendor: "SkyNet Broadband", description: "Internet and router", amount: 1799, category: "Internet", status: "paid", flow: "expense" },
  { date: "2026-03-15", vendor: "Workshop Early Bird", description: "Pre-booked workshop seats", amount: 8500, category: "Revenue", status: "paid", flow: "income" },
  { date: "2026-03-16", vendor: "Workshop Registration", description: "Weekend workshop revenue", amount: 14500, category: "Revenue", status: "paid", flow: "income" },
  { date: "2026-03-17", vendor: "HP Print Cartridge", description: "Replacement toner", amount: 3299, category: "Office Supplies", status: "paid", flow: "expense" },
  { date: "2026-03-18", vendor: "FreshBite Mess Services", description: "Staff workshop food", amount: 3850, category: "Food", status: "paid", flow: "expense" },
  { date: "2026-03-19", vendor: "Insurance Premium", description: "Business liability cover", amount: 6200, category: "Insurance", status: "pending", flow: "expense" },
  { date: "2026-03-20", vendor: "Google Workspace", description: "Email and drive seats", amount: 1360, category: "Software", status: "paid", flow: "expense" },
  { date: "2026-03-21", vendor: "Referral Bonus Payout", description: "Partner referral fee", amount: 2000, category: "Marketing", status: "paid", flow: "expense" },
  { date: "2026-03-22", vendor: "Duplicate Test Vendor", description: "Accidental double entry", amount: 2480, category: "Office Supplies", status: "paid", flow: "expense" },
  { date: "2026-03-22", vendor: "Duplicate Test Vendor", description: "Accidental double entry", amount: 2480, category: "Office Supplies", status: "paid", flow: "expense" },
  { date: "2026-03-23", vendor: "Water Tanker Supply", description: "Drinking water delivery", amount: 600, category: "Utilities", status: "paid", flow: "expense" },
  { date: "2026-03-24", vendor: "Study Material Pack", description: "Sell printed notes batch", amount: 9800, category: "Revenue", status: "paid", flow: "income" },
  { date: "2026-03-25", vendor: "AC Service Pro", description: "Summer AC maintenance", amount: 2200, category: "Utilities", status: "pending", flow: "expense" }
];

function loadSampleDocuments() {
  const fromCsv = SAMPLE_TRANSACTION_ROWS.map((row) => rowToDocument(row));
  const fromText = samples.map(extractDocument);
  return [...fromCsv, ...fromText];
}

const state = {
  documents: cloudMode ? [] : loadDocuments(),
  persona: loadPersona(),
  ai: loadAIConfig(),
  draft: null,
  filters: {
    search: "",
    category: "all",
    status: "all"
  },
  simulator: {
    cutPercent: 0,
    incomeBoost: 0
  }
};

const els = {
  navItems: document.querySelectorAll(".nav-item"),
  views: document.querySelectorAll(".view"),
  viewTitle: document.querySelector("#viewTitle"),
  fileInput: document.querySelector("#fileInput"),
  dropzone: document.querySelector("#dropzone"),
  rawText: document.querySelector("#rawText"),
  extractBtn: document.querySelector("#extractBtn"),
  clearTextBtn: document.querySelector("#clearTextBtn"),
  loadSamplesBtn: document.querySelector("#loadSamplesBtn"),
  clearDataBtn: document.querySelector("#clearDataBtn"),
  heroUploadBtn: document.querySelector("#heroUploadBtn"),
  heroSamplesBtn: document.querySelector("#heroSamplesBtn"),
  exportCsvBtn: document.querySelector("#exportCsvBtn"),
  exportPdfBtn: document.querySelector("#exportPdfBtn"),
  totalSpend: document.querySelector("#totalSpend"),
  totalIncome: document.querySelector("#totalIncome"),
  netBalance: document.querySelector("#netBalance"),
  pendingCount: document.querySelector("#pendingCount"),
  duplicateCount: document.querySelector("#duplicateCount"),
  docCount: document.querySelector("#docCount"),
  readinessScore: document.querySelector("#readinessScore"),
  healthScore: document.querySelector("#healthScore"),
  healthLabel: document.querySelector("#healthLabel"),
  healthRing: document.querySelector("#healthRing"),
  actionList: document.querySelector("#actionList"),
  notificationList: document.querySelector("#notificationList"),
  notifyBtn: document.querySelector("#notifyBtn"),
  categoryChart: document.querySelector("#categoryChart"),
  cashFlowChart: document.querySelector("#cashFlowChart"),
  flowDonut: document.querySelector("#flowDonut"),
  flowDonutLabel: document.querySelector("#flowDonutLabel"),
  activityChart: document.querySelector("#activityChart"),
  transactionFeed: document.querySelector("#transactionFeed"),
  recentTable: document.querySelector("#recentTable"),
  searchInput: document.querySelector("#searchInput"),
  categoryFilter: document.querySelector("#categoryFilter"),
  statusFilter: document.querySelector("#statusFilter"),
  documentList: document.querySelector("#documentList"),
  reviewDialog: document.querySelector("#reviewDialog"),
  vendorField: document.querySelector("#vendorField"),
  typeField: document.querySelector("#typeField"),
  categoryField: document.querySelector("#categoryField"),
  dateField: document.querySelector("#dateField"),
  amountField: document.querySelector("#amountField"),
  statusField: document.querySelector("#statusField"),
  notesField: document.querySelector("#notesField"),
  saveDocBtn: document.querySelector("#saveDocBtn"),
  assistantLog: document.querySelector("#assistantLog"),
  questionInput: document.querySelector("#questionInput"),
  askBtn: document.querySelector("#askBtn"),
  quickPrompts: document.querySelectorAll(".quick-prompts button"),
  sparkleLayer: document.querySelector("#sparkleLayer"),
  personaHint: document.querySelector("#personaHint"),
  personaGrid: document.querySelector("#personaGrid"),
  auditScore: document.querySelector("#auditScore"),
  auditBars: document.querySelector("#auditBars"),
  dueTimeline: document.querySelector("#dueTimeline"),
  vendorPulse: document.querySelector("#vendorPulse"),
  cutSlider: document.querySelector("#cutSlider"),
  boostSlider: document.querySelector("#boostSlider"),
  cutLabel: document.querySelector("#cutLabel"),
  boostLabel: document.querySelector("#boostLabel"),
  simNet: document.querySelector("#simNet"),
  simSavings: document.querySelector("#simSavings"),
  whatsappPasteBtn: document.querySelector("#whatsappPasteBtn"),
  aiModeBadge: document.querySelector("#aiModeBadge"),
  assistantSubtitle: document.querySelector("#assistantSubtitle"),
  assistantIntro: document.querySelector("#assistantIntro"),
  aiEnabled: document.querySelector("#aiEnabled"),
  aiProvider: document.querySelector("#aiProvider"),
  aiBaseUrl: document.querySelector("#aiBaseUrl"),
  aiApiKey: document.querySelector("#aiApiKey"),
  aiModel: document.querySelector("#aiModel"),
  aiStatusBadge: document.querySelector("#aiStatusBadge"),
  aiNote: document.querySelector("#aiNote"),
  saveAiBtn: document.querySelector("#saveAiBtn"),
  testAiBtn: document.querySelector("#testAiBtn"),
  extractAiBtn: document.querySelector("#extractAiBtn")
};

function activePersona() {
  return PERSONAS[state.persona] || PERSONAS.coaching;
}

const metricEls = {
  totalIncome: { el: els.totalIncome, isCurrency: true },
  totalSpend: { el: els.totalSpend, isCurrency: true },
  netBalance: { el: els.netBalance, isCurrency: true },
  pendingCount: { el: els.pendingCount, isCurrency: false },
  duplicateCount: { el: els.duplicateCount, isCurrency: false },
  docCount: { el: els.docCount, isCurrency: false },
  readinessScore: { el: els.readinessScore, isCurrency: false, suffix: "%" }
};

const metricValues = {
  totalIncome: 0,
  totalSpend: 0,
  netBalance: 0,
  pendingCount: 0,
  duplicateCount: 0,
  docCount: 0,
  readinessScore: 0
};

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function delay(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function animateMetric(key, nextValue) {
  const config = metricEls[key];
  if (!config) return;

  const start = metricValues[key] ?? 0;
  const end = Number(nextValue) || 0;
  metricValues[key] = end;

  if (prefersReducedMotion || start === end) {
    config.el.textContent = config.isCurrency ? rupees(end) : `${end}${config.suffix || ""}`;
    return;
  }

  config.el.classList.add("counting");
  const duration = 520;
  const startTime = performance.now();

  function frame(now) {
    const progress = Math.min((now - startTime) / duration, 1);
    const eased = 1 - (1 - progress) ** 3;
    const current = start + (end - start) * eased;
    config.el.textContent = config.isCurrency
      ? rupees(Math.round(current))
      : `${Math.round(current)}${config.suffix || ""}`;

    if (progress < 1) {
      requestAnimationFrame(frame);
    } else {
      config.el.classList.remove("counting");
    }
  }

  requestAnimationFrame(frame);
}

function burstSparkles(x, y, count = 14) {
  if (prefersReducedMotion || !els.sparkleLayer) return;

  const colors = ["#22d3ee", "#a78bfa", "#34d399", "#f472b6", "#fbbf24"];
  for (let index = 0; index < count; index += 1) {
    const sparkle = document.createElement("span");
    sparkle.className = "sparkle";
    sparkle.style.left = `${x}px`;
    sparkle.style.top = `${y}px`;
    sparkle.style.background = colors[index % colors.length];
    const angle = (Math.PI * 2 * index) / count;
    const distance = 40 + Math.random() * 50;
    sparkle.style.setProperty("--tx", `${Math.cos(angle) * distance}px`);
    sparkle.style.setProperty("--ty", `${Math.sin(angle) * distance}px`);
    els.sparkleLayer.appendChild(sparkle);
    sparkle.addEventListener("animationend", () => sparkle.remove());
  }
}

function flashDropzone() {
  els.dropzone.classList.add("success");
  window.setTimeout(() => els.dropzone.classList.remove("success"), 700);
}

function addRipple(event) {
  const button = event.currentTarget;
  if (!(button instanceof HTMLElement)) return;

  const rect = button.getBoundingClientRect();
  const ripple = document.createElement("span");
  const size = Math.max(rect.width, rect.height);
  ripple.className = "ripple";
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
  button.appendChild(ripple);
  ripple.addEventListener("animationend", () => ripple.remove());
}

document.querySelectorAll(".primary-button, .ghost-button, .icon-button, .nav-item, .quick-prompts button").forEach((button) => {
  button.addEventListener("click", addRipple);
});

function loadDocuments() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function persist() {
  if (cloudMode) {dirty=true;void saveCloud();return true;}
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.documents));
    return true;
  } catch (error) {
    console.warn("PaperPilot could not save records in browser storage:", error);
    return false;
  }
}

function resetFilters() {
  state.filters.search = "";
  state.filters.category = "all";
  state.filters.status = "all";
  if (els.searchInput) els.searchInput.value = "";
  if (els.statusFilter) els.statusFilter.value = "all";
}

function clearData() {
  if (!state.documents.length) {
    showToast("No records to clear.", "error");
    return;
  }

  if (!window.confirm("Clear all dashboard transaction records? Archived CSV files and party ledgers are kept.")) return;

  state.documents = [];
  if (cloudMode) persist(); else localStorage.removeItem(STORAGE_KEY);
  resetFilters();
  render();
  showToast("All saved records cleared.");
}

function rupees(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value || 0);
}

function inferType(text) {
  const lower = text.toLowerCase();
  if (lower.includes("invoice") || lower.includes("gst")) return "Invoice";
  if (lower.includes("receipt")) return "Receipt";
  if (lower.includes("rent")) return "Payment Slip";
  if (lower.includes("bill")) return "Bill";
  return "Document";
}

function inferCategory(text) {
  const lower = text.toLowerCase();
  const rules = [
    ["Rent", ["rent", "workspace", "lease"]],
    ["Utilities", ["electricity", "power", "water", "gas"]],
    ["Internet", ["broadband", "internet", "router", "wifi"]],
    ["Office Supplies", ["stationery", "paper", "stapler", "printer", "pen"]],
    ["Food", ["food", "mess", "refreshments", "catering"]],
    ["Travel", ["taxi", "fuel", "train", "hotel", "travel"]],
    ["Software", ["software", "subscription", "saas", "cloud"]],
    ["Revenue", ["fee collection", "tuition", "registration", "coaching fees"]]
  ];

  const match = rules.find(([, words]) => words.some((word) => lower.includes(word)));
  if (match) return match[0];

  const persona = activePersona();
  return persona.focusCategories[0] || "General";
}

function extractVendor(text) {
  const lines = text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const vendorLine = lines.find((line) => /vendor|from|merchant|supplier/i.test(line));
  if (vendorLine) return cleanValue(vendorLine);

  const likelyName = lines.find((line) => /^[A-Z][A-Za-z0-9 &.-]{4,}$/.test(line));
  return likelyName || "Unknown vendor";
}

function cleanValue(line) {
  return line.replace(/^(vendor|from|merchant|supplier|name)\s*[:\-]\s*/i, "").trim();
}

function extractAmount(text) {
  const amountLines = text
    .split(/\n+/)
    .filter((line) => /amount|total|grand|due|charges/i.test(line));
  const source = amountLines.join(" ") || text;
  const matches = [...source.matchAll(/(?:rs\.?|inr|₹)?\s*([0-9]{1,3}(?:,[0-9]{3})*|[0-9]+)(?:\.[0-9]{1,2})?/gi)];
  if (!matches.length) return 0;
  const values = matches.map((match) => Number(match[1].replace(/,/g, ""))).filter(Number.isFinite);
  return Math.max(...values, 0);
}

function extractDate(text) {
  const iso = text.match(/\b(20\d{2})[-/](0?[1-9]|1[0-2])[-/](0?[1-9]|[12]\d|3[01])\b/);
  if (iso) return `${iso[1]}-${iso[2].padStart(2, "0")}-${iso[3].padStart(2, "0")}`;

  const indian = text.match(/\b(0?[1-9]|[12]\d|3[01])[-/](0?[1-9]|1[0-2])[-/](20\d{2})\b/);
  if (indian) return `${indian[3]}-${indian[2].padStart(2, "0")}-${indian[1].padStart(2, "0")}`;

  return new Date().toISOString().slice(0, 10);
}

function inferStatus(text) {
  const lower = text.toLowerCase();
  if (lower.includes("pending") || lower.includes("due") || lower.includes("unpaid")) return "pending";
  return "paid";
}

function inferFlow(text) {
  const lower = text.toLowerCase();
  if (/(income|revenue|salary|fee collection|payment received|credit|deposit|registration)/i.test(lower)) return "income";
  return "expense";
}

function extractDocument(text) {
  return {
    id: crypto.randomUUID(),
    vendor: extractVendor(text),
    type: inferType(text),
    category: inferCategory(text),
    date: extractDate(text),
    amount: extractAmount(text),
    flow: inferFlow(text),
    status: inferStatus(text),
    notes: text.trim().slice(0, 420),
    createdAt: new Date().toISOString()
  };
}

function render() {
  renderBooks();
  renderClose();
  renderMetrics();
  renderVisuals();
  renderInsights();
  renderCategoryChart();
  renderRecentTable();
  renderFilters();
  renderDocuments();
  renderPilotDeck();
  renderAISettings();
}

function buildAIContext() {
  const stats = financeStats();
  const audit = auditReadiness();
  const persona = activePersona();
  const vendors = vendorPulseData().slice(0, 3).map((v) => `${v.vendor} (${rupees(v.total)})`).join(", ");
  const docsSummary = state.documents
    .slice(0, 30)
    .map((doc) => `${doc.date} | ${doc.vendor} | ${doc.category} | ${rupees(doc.amount)} | ${escapeHtml(doc.flow || "expense")} | ${escapeHtml(doc.status)}`)
    .join("\n");

  return [
    "You are PaperPilot, a finance coach for Indian small businesses.",
    `Business persona: ${persona.name}. Savings target: ${persona.savingsTarget}%.`,
    `Income: ${rupees(stats.income)}. Expenses: ${rupees(stats.expenses)}. Net: ${rupees(stats.net)}. Savings rate: ${stats.savingsRate}%.`,
    `Audit readiness: ${audit.total}%. Pending bills: ${stats.pendingDocs.length} (${rupees(stats.pending)}). Duplicate risks: ${stats.duplicate}.`,
    `Top expense category: ${stats.topCategory[0]} at ${rupees(stats.topCategory[1])} (${stats.concentration}% of spend).`,
    vendors ? `Top vendors: ${vendors}.` : "",
    "Documents on file:",
    docsSummary || "None yet.",
    "Rules: Use ₹ for amounts. Be concise (under 120 words). Only cite data above. If data is missing, say so. Do not invent vendors or amounts."
  ].filter(Boolean).join("\n");
}

function aiIsReady() {
  const cfg = state.ai;
  if (!cfg || !cfg.enabled) return false;
  const baseUrl = String(cfg.baseUrl || "").trim();
  const model = String(cfg.model || "").trim();
  const apiKey = String(cfg.apiKey || "").trim();
  if (!baseUrl || !model) return false;
  return isLocalAIUrl(baseUrl) || Boolean(apiKey);
}

async function callGenAI(userPrompt, { json = false } = {}) {
  const sanitized = sanitizeAIConfig(state.ai);
  state.ai = sanitized;

  const upstreamBase = sanitized.baseUrl.trim().replace(/\/$/, "");
  const isHostedHttps = window.location.protocol === "https:";
  const isLocalServer = (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1") && window.location.port === "8787";

  if (isHostedHttps && isLocalAIUrl(upstreamBase)) {
    throw new Error("Local Ollama runs on HTTP and cannot be reached from an HTTPS website (GitHub Pages) due to browser Mixed Content restrictions. To use local Ollama, run PaperPilot locally ('npm start') and open http://127.0.0.1:8787, or switch to Groq / OpenRouter on GitHub Pages.");
  }

  const system = json
    ? `${buildAIContext()}\nReturn ONLY valid JSON with the requested keys. Do not include markdown fences, thoughts, or explanatory text.`
    : buildAIContext();

  const requestBody = JSON.stringify({
    model: sanitized.model,
    temperature: json ? 0.1 : 0.4,
    messages: [
      { role: "system", content: system },
      { role: "user", content: userPrompt }
    ]
  });

  let response;
  let fetchError = null;

  // On GitHub Pages or any non-localhost host: perform direct browser fetch
  if (isHostedHttps || !isLocalServer) {
    try {
      const headers = {
        "Content-Type": "application/json",
        ...(sanitized.apiKey ? { Authorization: `Bearer ${sanitized.apiKey}` } : {}),
        ...(sanitized.provider === "openrouter" ? {
          "HTTP-Referer": window.location.origin,
          "X-Title": "PaperPilot"
        } : {})
      };

      response = await fetch(`${upstreamBase}/chat/completions`, {
        method: "POST",
        headers,
        body: requestBody
      });
    } catch (err) {
      throw new Error(`Direct connection to ${sanitized.provider.toUpperCase()} failed (${err.message}). Check your internet connection, API key, and CORS settings.`);
    }
  } else {
    // On local server (127.0.0.1:8787): route through proxy with fallback to direct fetch
    try {
      const headers = {
        "Content-Type": "application/json",
        "X-Upstream-Base": upstreamBase,
        ...(sanitized.apiKey ? { Authorization: `Bearer ${sanitized.apiKey}` } : {}),
        ...(sanitized.provider === "openrouter" ? {
          "HTTP-Referer": window.location.origin,
          "X-Title": "PaperPilot"
        } : {})
      };

      response = await fetch(getProxyUrl(), {
        method: "POST",
        headers,
        body: requestBody
      });
    } catch (proxyErr) {
      // Fallback to direct fetch
      try {
        const headers = {
          "Content-Type": "application/json",
          ...(sanitized.apiKey ? { Authorization: `Bearer ${sanitized.apiKey}` } : {})
        };
        response = await fetch(`${upstreamBase}/chat/completions`, {
          method: "POST",
          headers,
          body: requestBody
        });
      } catch (directErr) {
        throw new Error(`Cannot reach AI endpoint (${proxyErr.message}). Ensure server is running or API key is valid.`);
      }
    }
  }

  const raw = await response.text();
  let payload;
  try {
    payload = JSON.parse(raw);
  } catch {
    throw new Error(raw.slice(0, 200) || "Invalid response from AI provider");
  }

  if (!response.ok) {
    const message = payload.error?.message || (typeof payload.error === "string" ? payload.error : "") || payload.message || raw.slice(0, 200);
    throw new Error(message);
  }

  let content = (payload.choices?.[0]?.message?.content || payload.choices?.[0]?.text || "").trim();
  // Strip chain-of-thought tokens if returned by reasoning models
  content = content.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  if (!content) {
    if (payload.choices?.[0]?.message?.reasoning) {
      content = payload.choices[0].message.reasoning.trim();
    } else {
      throw new Error("AI returned an empty response.");
    }
  }
  return content;
}

function parseAIJson(text) {
  let cleaned = String(text || "").replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  cleaned = cleaned.replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "").trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return JSON.parse(cleaned);
}

async function extractDocumentWithAI(text) {
  const prompt = `Extract fields from this Indian receipt/invoice text. Return JSON with keys: vendor, type, category, date (YYYY-MM-DD), amount (number), flow ("income" or "expense"), status ("paid" or "pending"), notes (short string).

Text:
"""
${text.slice(0, 2000)}
"""`;

  const raw = await callGenAI(prompt, { json: true });
  const parsed = parseAIJson(raw);
  return {
    id: crypto.randomUUID(),
    vendor: String(parsed.vendor || "Unknown vendor").trim(),
    type: String(parsed.type || "Document").trim(),
    category: String(parsed.category || inferCategory(text)).trim(),
    date: normalizeDate(parsed.date) || extractDate(text),
    amount: parseAmount(parsed.amount) || extractAmount(text),
    flow: parsed.flow === "income" ? "income" : "expense",
    status: parsed.status === "pending" ? "pending" : "paid",
    notes: String(parsed.notes || text.trim().slice(0, 420)),
    createdAt: new Date().toISOString(),
    aiExtracted: true
  };
}

async function answerWithAI(question) {
  const prompt = `User question: ${question}

Answer as PaperPilot using only the workspace data in your system context.`;
  return callGenAI(prompt);
}

async function answerQuestionSmart(question) {
  if (aiIsReady()) {
    try {
      return await answerWithAI(question);
    } catch (error) {
      const fallback = answerQuestion(question);
      return `${fallback}\n\n(Gen AI unavailable: ${error.message}. Showing rule-based answer.)`;
    }
  }
  return answerQuestion(question);
}

function readAIForm() {
  return {
    enabled: Boolean(els.aiEnabled?.checked),
    provider: els.aiProvider?.value || "ollama",
    baseUrl: els.aiBaseUrl?.value.trim() || "",
    apiKey: els.aiApiKey?.value.trim() || "",
    model: els.aiModel?.value.trim() || ""
  };
}

function renderAISettings() {
  if (!els.aiEnabled) return;

  els.aiEnabled.checked = state.ai.enabled;
  els.aiProvider.value = state.ai.provider;
  els.aiBaseUrl.value = state.ai.baseUrl;
  els.aiApiKey.value = state.ai.apiKey;
  els.aiModel.value = state.ai.model;

  const ready = aiIsReady();
  if (els.aiStatusBadge) {
    els.aiStatusBadge.textContent = ready ? "Gen AI on" : "Off";
    els.aiStatusBadge.classList.toggle("active", ready);
  }
  if (els.aiModeBadge) {
    els.aiModeBadge.textContent = ready ? "Gen AI" : "Rule-based";
    els.aiModeBadge.classList.toggle("active", ready);
  }
  if (els.assistantSubtitle) {
    els.assistantSubtitle.textContent = ready
      ? `Powered by ${state.ai.model} — answers use your local document context.`
      : "Deterministic on-device coach. Enable Gen AI in More → AI settings.";
  }
  if (els.assistantIntro) {
    els.assistantIntro.textContent = ready
      ? "Gen AI is active. I answer using your imported documents — try “Summarize my month” or “Which bills hurt cash flow most?”"
      : "I am your on-device finance coach. Enable Gen AI in More for natural-language answers.";
  }
  if (els.extractAiBtn) {
    els.extractAiBtn.disabled = !ready;
    els.extractAiBtn.title = ready ? "Extract fields using Gen AI" : "Configure Gen AI in More → AI settings";
  }
  if (els.aiNote) {
    const usingProxy = ready && !isLocalAIUrl(state.ai.baseUrl);
    els.aiNote.innerHTML = usingProxy
      ? `Online API active via local proxy. Server must be running: <code>npm start</code> then open <code>http://127.0.0.1:8787</code>`
      : `Local Ollama: <code>ollama pull llama3.2</code>. Online keys (OpenAI, OpenRouter, Groq): run <code>npm start</code>, paste key, test connection.`;
  }
}

function auditReadiness() {
  if (!state.documents.length) {
    return {
      total: 0,
      pillars: [
        { label: "Record completeness", score: 0, detail: "Import documents to begin" },
        { label: "Due discipline", score: 0, detail: "No pending bills tracked" },
        { label: "Duplicate hygiene", score: 0, detail: "No duplicate scan yet" },
        { label: "Savings vs persona target", score: 0, detail: "Select persona in Pilot Deck" }
      ]
    };
  }

  const complete = state.documents.filter((doc) =>
    doc.vendor && doc.vendor !== "Unknown vendor" && doc.amount > 0 && doc.date
  ).length;
  const completeness = Math.round((complete / state.documents.length) * 100);

  const pending = state.documents.filter((doc) => doc.status === "pending").length;
  const dueDiscipline = Math.max(0, 100 - pending * 18);

  const dupes = findDuplicates().length;
  const duplicateHygiene = Math.max(0, 100 - dupes * 22);

  const stats = financeStats();
  const target = activePersona().savingsTarget;
  const savingsGap = stats.income > 0 ? stats.savingsRate - target : -target;
  const savingsScore = stats.income > 0
    ? Math.max(0, Math.min(100, 50 + savingsGap * 3))
    : 20;

  const pillars = [
    { label: "Record completeness", score: completeness, detail: `${complete}/${state.documents.length} records fully filled` },
    { label: "Due discipline", score: dueDiscipline, detail: `${pending} pending bill(s) on file` },
    { label: "Duplicate hygiene", score: duplicateHygiene, detail: `${dupes} duplicate-risk match(es)` },
    { label: "Savings vs persona target", score: savingsScore, detail: `Target ${target}% for ${activePersona().name}` }
  ];

  const total = Math.round(pillars.reduce((sum, pillar) => sum + pillar.score, 0) / pillars.length);
  return { total, pillars };
}

function vendorPulseData() {
  const map = {};
  for (const doc of state.documents.filter((item) => item.flow !== "income")) {
    const key = doc.vendor.toLowerCase();
    if (!map[key]) map[key] = { vendor: doc.vendor, total: 0, count: 0, categories: new Set() };
    map[key].total += Number(doc.amount || 0);
    map[key].count += 1;
    map[key].categories.add(doc.category);
  }

  return Object.values(map)
    .sort((a, b) => b.total - a.total)
    .slice(0, 5)
    .map((entry) => ({
      ...entry,
      recurring: entry.count >= 2,
      categories: [...entry.categories].join(", ")
    }));
}

function dueTimelineData() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const days = [];

  for (let offset = 0; offset < 14; offset += 1) {
    const day = new Date(today);
    day.setDate(day.getDate() + offset);
    const iso = day.toISOString().slice(0, 10);
    const bills = state.documents.filter((doc) => doc.status === "pending" && doc.date === iso);
    days.push({ iso, label: day.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }), bills });
  }

  const overdue = state.documents.filter((doc) => {
    if (doc.status !== "pending") return false;
    return new Date(`${doc.date}T00:00:00`) < today;
  });

  return { days, overdue };
}

function simulateFinances(cutPercent, incomeBoost) {
  const stats = financeStats();
  const topCategoryAmount = stats.topCategory[1] || 0;
  const cutSavings = Math.round(topCategoryAmount * (cutPercent / 100));
  const projectedExpenses = stats.expenses - cutSavings;
  const projectedIncome = stats.income + incomeBoost;
  const projectedNet = projectedIncome - projectedExpenses;
  const projectedSavings = projectedIncome > 0 ? Math.round((projectedNet / projectedIncome) * 100) : 0;

  return { projectedNet, projectedSavings, cutSavings, topCategory: stats.topCategory[0] };
}

function renderPilotDeck() {
  const persona = activePersona();
  if (els.personaHint) {
    els.personaHint.textContent = `${persona.icon} ${persona.name}: ${persona.tip}`;
  }

  if (els.personaGrid) {
    els.personaGrid.innerHTML = Object.values(PERSONAS).map((item) => `
      <button type="button" class="persona-card ${item.id === state.persona ? "active" : ""}" data-persona="${item.id}">
        <span class="persona-icon">${item.icon}</span>
        <strong>${escapeHtml(item.name)}</strong>
        <span>${escapeHtml(item.tagline)}</span>
      </button>
    `).join("");
  }

  const audit = auditReadiness();
  if (els.auditScore) els.auditScore.textContent = `${audit.total}%`;
  if (els.auditBars) {
    els.auditBars.innerHTML = audit.pillars.map((pillar, index) => `
      <div class="audit-row" style="animation-delay:${index * 60}ms">
        <header><span>${escapeHtml(pillar.label)}</span><strong>${pillar.score}%</strong></header>
        <div class="bar"><span style="width:${pillar.score}%"></span></div>
        <small>${escapeHtml(pillar.detail)}</small>
      </div>
    `).join("");
  }

  const timeline = dueTimelineData();
  if (els.dueTimeline) {
    const overdueHtml = timeline.overdue.length
      ? `<div class="timeline-overdue"><strong>${timeline.overdue.length} overdue</strong><span>${rupees(timeline.overdue.reduce((s, d) => s + d.amount, 0))} total</span></div>`
      : "";

    els.dueTimeline.innerHTML = timeline.days.length
      ? `${overdueHtml}<div class="timeline-strip">${timeline.days.map((day) => `
        <div class="timeline-day ${day.bills.length ? "has-bills" : ""}">
          <span>${escapeHtml(day.label)}</span>
          <strong>${day.bills.length || "—"}</strong>
          <small>${day.bills.length ? rupees(day.bills.reduce((s, b) => s + b.amount, 0)) : ""}</small>
        </div>
      `).join("")}</div>`
      : `<p>No timeline yet. Add pending bills to see your 14-day runway.</p>`;
  }

  const vendors = vendorPulseData();
  if (els.vendorPulse) {
    els.vendorPulse.innerHTML = vendors.length
      ? vendors.map((entry, index) => `
        <div class="vendor-row" style="animation-delay:${index * 60}ms">
          <div>
            <strong>${escapeHtml(entry.vendor)} ${entry.recurring ? '<span class="pill">Recurring</span>' : ""}</strong>
            <small>${entry.count} record(s) · ${escapeHtml(entry.categories)}</small>
          </div>
          <strong>${rupees(entry.total)}</strong>
        </div>
      `).join("")
      : `<p>Vendor patterns appear after you import a few expense records.</p>`;
  }

  renderSimulator();
}

function renderSimulator() {
  if (!els.cutSlider || !els.boostSlider) return;

  const cut = Number(els.cutSlider.value);
  const boost = Number(els.boostSlider.value);
  state.simulator.cutPercent = cut;
  state.simulator.incomeBoost = boost;

  const sim = simulateFinances(cut, boost);
  if (els.cutLabel) els.cutLabel.textContent = `${cut}%`;
  if (els.boostLabel) els.boostLabel.textContent = rupees(boost);
  if (els.simNet) els.simNet.textContent = rupees(sim.projectedNet);
  if (els.simSavings) els.simSavings.textContent = `${sim.projectedSavings}%`;
}

function financeStats() {
  const income = state.documents
    .filter((doc) => doc.flow === "income")
    .reduce((sum, doc) => sum + Number(doc.amount || 0), 0);
  const expenses = state.documents
    .filter((doc) => doc.flow !== "income")
    .reduce((sum, doc) => sum + Number(doc.amount || 0), 0);
  const pendingDocs = state.documents.filter((doc) => doc.status === "pending");
  const pending = pendingDocs.reduce((sum, doc) => sum + Number(doc.amount || 0), 0);
  const net = income - expenses;
  const savingsRate = income > 0 ? Math.round((net / income) * 100) : 0;
  const categoryTotals = totalsByCategory();
  const topCategory = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1])[0] || ["None", 0];
  const concentration = expenses > 0 ? Math.round((topCategory[1] / expenses) * 100) : 0;
  const duplicate = findDuplicates().length;
  const health = Math.max(8, Math.min(98,
    58 +
    Math.max(-25, Math.min(24, savingsRate)) -
    pendingDocs.length * 5 -
    duplicate * 4 -
    (concentration > 55 ? 8 : 0) +
    (income > 0 ? 10 : 0)
  ));

  return { income, expenses, pending, pendingDocs, net, savingsRate, categoryTotals, topCategory, concentration, duplicate, health };
}

function renderMetrics() {
  const stats = financeStats();
  const pending = state.documents.filter((doc) => doc.status === "pending").length;
  const duplicate = findDuplicates().length;
  const readiness = auditReadiness().total;

  animateMetric("totalIncome", stats.income);
  animateMetric("totalSpend", stats.expenses);
  animateMetric("netBalance", stats.net);
  animateMetric("pendingCount", pending);
  animateMetric("duplicateCount", duplicate);
  animateMetric("docCount", state.documents.length);
  animateMetric("readinessScore", readiness);
}

function activityByDay() {
  const map = {};
  for (const doc of state.documents) {
    const day = doc.date;
    if (!map[day]) map[day] = { count: 0, amount: 0 };
    map[day].count += 1;
    map[day].amount += Number(doc.amount || 0);
  }
  return Object.entries(map).sort((a, b) => a[0].localeCompare(b[0])).slice(-14);
}

function renderVisuals() {
  const stats = financeStats();
  const maxFlow = Math.max(stats.income, stats.expenses, 1);

  if (els.cashFlowChart) {
    els.cashFlowChart.innerHTML = `
      <div class="cashflow-row income-row">
        <span>↑ Income</span>
        <div class="cashflow-track"><div class="cashflow-fill income-fill" style="width:${Math.max(6, (stats.income / maxFlow) * 100)}%"></div></div>
        <strong>${rupees(stats.income)}</strong>
      </div>
      <div class="cashflow-row expense-row">
        <span>↓ Expenses</span>
        <div class="cashflow-track"><div class="cashflow-fill expense-fill" style="width:${Math.max(6, (stats.expenses / maxFlow) * 100)}%"></div></div>
        <strong>${rupees(stats.expenses)}</strong>
      </div>
      <div class="cashflow-net ${stats.net >= 0 ? "positive" : "negative"}">
        Net ${stats.net >= 0 ? "surplus" : "deficit"}: <strong>${rupees(Math.abs(stats.net))}</strong>
        · Savings rate <strong>${stats.savingsRate}%</strong>
      </div>
    `;
  }

  if (els.flowDonut && els.flowDonutLabel) {
    const total = stats.income + stats.expenses || 1;
    const incomePct = stats.income / total;
    const expensePct = stats.expenses / total;
    const incomeArc = incomePct * 326.7;
    const expenseArc = expensePct * 326.7;
    els.flowDonut.innerHTML = `
      <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(148,163,184,0.12)" stroke-width="14"></circle>
      <circle cx="60" cy="60" r="52" fill="none" stroke="#34d399" stroke-width="14"
        stroke-dasharray="${incomeArc} 326.7" stroke-dashoffset="0" transform="rotate(-90 60 60)"></circle>
      <circle cx="60" cy="60" r="52" fill="none" stroke="#f472b6" stroke-width="14"
        stroke-dasharray="${expenseArc} 326.7" stroke-dashoffset="${-incomeArc}" transform="rotate(-90 60 60)"></circle>
    `;
    els.flowDonutLabel.innerHTML = `
      <strong>${Math.round(incomePct * 100)}%</strong>
      <span>income</span>
    `;
  }

  if (els.activityChart) {
    const days = activityByDay();
    const maxAmt = Math.max(...days.map(([, v]) => v.amount), 1);
    els.activityChart.innerHTML = days.length
      ? `<div class="activity-bars">${days.map(([day, data], index) => {
        const label = day.slice(5);
        return `
          <div class="activity-col" style="animation-delay:${index * 40}ms" title="${day}: ${data.count} txn(s), ${rupees(data.amount)}">
            <div class="activity-bar-wrap">
              <div class="activity-bar" style="height:${Math.max(8, (data.amount / maxAmt) * 100)}%"></div>
            </div>
            <span>${label}</span>
            <small>${data.count}</small>
          </div>
        `;
      }).join("")}</div>`
      : `<p class="viz-empty">Load sample data to see daily activity.</p>`;
  }

  if (els.transactionFeed) {
    const feed = [...state.documents].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt?.localeCompare(a.createdAt)).slice(0, 12);
    els.transactionFeed.innerHTML = feed.length
      ? feed.map((doc, index) => `
        <article class="txn-item ${escapeHtml(doc.flow || "expense")}" style="animation-delay:${index * 45}ms">
          <span class="txn-icon">${doc.flow === "income" ? "💚" : "💸"}</span>
          <div class="txn-body">
            <strong>${escapeHtml(doc.vendor)}</strong>
            <small>${escapeHtml(doc.date)} · ${escapeHtml(doc.category)} · ${escapeHtml(doc.type || "Transaction")}</small>
          </div>
          <div class="txn-meta">
            <strong class="${doc.flow === "income" ? "amt-in" : "amt-out"}">${doc.flow === "income" ? "+" : "−"}${rupees(doc.amount)}</strong>
            <span class="status ${escapeHtml(doc.status)}">${escapeHtml(doc.status)}</span>
          </div>
        </article>
      `).join("")
      : `<p class="viz-empty">Transactions will stream here as you import records.</p>`;
  }
}

function renderInsights() {
  const stats = financeStats();
  const score = Math.round(stats.health);
  const label = score >= 80 ? "Strong" : score >= 60 ? "Stable" : score >= 40 ? "Needs care" : "Risky";
  const ringOffset = 327 - (327 * score) / 100;
  const ringColor = score >= 75 ? "#34d399" : score >= 50 ? "#fbbf24" : "#f87171";

  els.healthScore.textContent = score;
  els.healthLabel.textContent = label;
  els.healthRing.style.strokeDashoffset = ringOffset;
  els.healthRing.style.stroke = ringColor;

  const actions = buildActions(stats);
  els.actionList.innerHTML = actions.map((item, index) => `
    <div class="action-item" style="animation-delay:${index * 70}ms">
      <strong>${escapeHtml(item.title)} <span class="pill">${escapeHtml(item.tag)}</span></strong>
      <span>${escapeHtml(item.body)}</span>
    </div>
  `).join("");

  const notifications = buildNotifications(stats);
  els.notificationList.innerHTML = notifications.length
    ? notifications.map((item, index) => `
      <div class="notification-item" style="animation-delay:${index * 70}ms">
        <strong>${escapeHtml(item.title)} <span class="pill">${escapeHtml(item.tag)}</span></strong>
        <span>${escapeHtml(item.body)}</span>
      </div>
    `).join("")
    : `<div class="notification-item"><strong>No urgent bills <span class="pill">Clear</span></strong><span>Pending bills will appear here automatically.</span></div>`;
}

function buildActions(stats) {
  if (!state.documents.length) {
    return [
      { title: "Import records", tag: "Start", body: "Upload a CSV/XLSX or load sample data to unlock analysis." },
      { title: "Track income too", tag: "Tip", body: "Add salary, fees, sales, or deposits so PaperPilot can calculate net balance." }
    ];
  }

  const actions = [];
  if (stats.income === 0) {
    actions.push({ title: "Add income records", tag: "Important", body: "Your expenses are tracked, but income is missing, so profit analysis is incomplete." });
  } else if (stats.savingsRate < 10) {
    actions.push({ title: "Increase margin", tag: "Priority", body: `Your savings rate is ${stats.savingsRate}%. Reduce recurring expenses or target extra income of ${rupees(Math.ceil(stats.expenses * 0.15))}.` });
  } else {
    actions.push({ title: "Healthy surplus", tag: "Good", body: `You are keeping about ${stats.savingsRate}% after expenses. Protect this by clearing dues early.` });
  }

  if (stats.pendingDocs.length) {
    actions.push({ title: "Clear pending bills", tag: "Due", body: `${stats.pendingDocs.length} unpaid item(s) worth ${rupees(stats.pending)} need attention.` });
  }

  if (stats.concentration > 45) {
    actions.push({ title: "Watch top category", tag: "Focus", body: `${stats.topCategory[0]} uses ${stats.concentration}% of spend. Review if it is necessary or negotiable.` });
  }

  const persona = activePersona();
  if (stats.savingsRate < persona.savingsTarget && stats.income > 0) {
    actions.push({ title: `${persona.name} benchmark`, tag: "Persona", body: persona.tip });
  }

  if (stats.duplicate) {
    actions.push({ title: "Review duplicates", tag: "Audit", body: `${stats.duplicate} record(s) look duplicated. Clean data before sharing reports.` });
  }

  return actions.slice(0, 4);
}

function buildNotifications(stats) {
  const today = new Date();
  return stats.pendingDocs
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((doc) => {
      const diff = Math.ceil((new Date(`${doc.date}T00:00:00`) - today) / 86400000);
      const tag = diff < 0 ? "Overdue" : diff <= 7 ? "Soon" : "Pending";
      const when = diff < 0 ? `${Math.abs(diff)} day(s) overdue` : diff === 0 ? "due today" : `due in ${diff} day(s)`;
      return {
        title: doc.vendor,
        tag,
        body: `${rupees(doc.amount)} is ${when}. Category: ${doc.category}.`
      };
    });
}


function renderCategoryChart() {
  const totals = totalsByCategory();
  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  const max = Math.max(...entries.map(([, value]) => value), 1);

  els.categoryChart.innerHTML = entries.length
    ? entries.map(([category, total], index) => {
      const hues = [185, 270, 330, 45, 150, 210, 300];
      const hue = hues[index % hues.length];
      return `
      <div class="chart-row" style="animation-delay:${index * 60}ms">
        <header><span>${escapeHtml(category)}</span><strong>${rupees(total)}</strong></header>
        <div class="bar"><span style="width:${Math.max(8, (total / max) * 100)}%;animation-delay:${index * 80}ms;background:linear-gradient(90deg,hsl(${hue},80%,55%),hsl(${hue + 40},70%,60%)"></span></div>
      </div>
    `;
    }).join("")
    : `<p>No documents yet. Add samples or extract your first bill.</p>`;
}

function renderRecentTable() {
  const rows = [...state.documents]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 15)
    .map((doc) => `
      <tr>
        <td>${escapeHtml(doc.vendor)}</td>
        <td>${escapeHtml(doc.type)}</td>
        <td>${escapeHtml(doc.category)}</td>
        <td>${escapeHtml(doc.date)}</td>
        <td>${rupees(doc.amount)}</td>
        <td><span class="flow ${escapeHtml(doc.flow || "expense")}">${escapeHtml(doc.flow || "expense")}</span></td>
        <td><span class="status ${escapeHtml(doc.status)}">${escapeHtml(doc.status)}</span></td>
      </tr>
    `);

  els.recentTable.innerHTML = rows.length ? rows.join("") : `<tr><td colspan="7">No documents added yet.</td></tr>`;
}

function renderFilters() {
  const categories = [...new Set(state.documents.map((doc) => doc.category))].sort();
  const current = els.categoryFilter.value || "all";
  els.categoryFilter.innerHTML = `<option value="all">All categories</option>` +
    categories.map((category) => `<option value="${escapeHtml(category)}">${escapeHtml(category)}</option>`).join("");
  els.categoryFilter.value = categories.includes(current) ? current : "all";
}

function renderDocuments() {
  const filtered = state.documents.filter((doc) => {
    const haystack = `${doc.vendor} ${doc.type} ${doc.category} ${doc.notes}`.toLowerCase();
    const matchesSearch = haystack.includes(state.filters.search.toLowerCase());
    const matchesCategory = state.filters.category === "all" || doc.category === state.filters.category;
    const matchesStatus = state.filters.status === "all" || doc.status === state.filters.status;
    return matchesSearch && matchesCategory && matchesStatus;
  });
  const visibleDocs = filtered.slice(0, 250);
  const hiddenCount = Math.max(0, filtered.length - visibleDocs.length);

  els.documentList.innerHTML = filtered.length
    ? `${hiddenCount ? `<p class="list-limit-note">Showing first 250 of ${filtered.length.toLocaleString("en-IN")} matching records. Use search or filters to narrow results.</p>` : ""}${visibleDocs.map((doc, index) => `
      <article class="document-card" style="animation-delay:${Math.min(index, 8) * 50}ms">
        <header>
          <div>
            <h4>${escapeHtml(doc.vendor)}</h4>
            <small>${escapeHtml(doc.type)} · ${escapeHtml(doc.date)}</small>
          </div>
          <span class="status ${escapeHtml(doc.status)}">${escapeHtml(doc.status)}</span>
        </header>
        <div class="document-meta">
          <div><small>Category</small><strong>${escapeHtml(doc.category)}</strong></div>
          <div><small>Amount</small><strong>${rupees(doc.amount)}</strong></div>
          <div><small>Flow</small><strong>${escapeHtml(doc.flow || "expense")}</strong></div>
          <div><small>Status</small><strong>${escapeHtml(doc.status)}</strong></div>
        </div>
        <small>${escapeHtml(doc.notes || "No notes available.")}</small>
        <div class="document-actions">
          ${doc.status === "pending" ? `<button type="button" data-action="paid" data-id="${escapeHtml(doc.id)}">Mark paid</button>` : ""}
          <button type="button" data-action="delete" data-id="${escapeHtml(doc.id)}">Remove</button>
        </div>
      </article>
    `).join("")}`
    : `<p>No documents match your filters.</p>`;
}

function totalsByCategory() {
  return state.documents.filter((doc) => doc.flow !== "income").reduce((acc, doc) => {
    acc[doc.category] = (acc[doc.category] || 0) + Number(doc.amount || 0);
    return acc;
  }, {});
}

function findDuplicates() {
  const seen = new Set();
  const duplicates = [];
  for (const doc of state.documents) {
    const key = `${doc.vendor.toLowerCase()}-${doc.amount}-${doc.date}`;
    if (seen.has(key)) duplicates.push(doc);
    seen.add(key);
  }
  return duplicates;
}

function openReview(doc) {
  state.draft = doc;
  els.vendorField.value = doc.vendor;
  els.typeField.value = doc.type;
  els.categoryField.value = doc.category;
  els.dateField.value = doc.date;
  els.amountField.value = doc.amount;
  els.statusField.value = doc.status;
  els.notesField.value = doc.notes;
  els.reviewDialog.showModal();
}

function saveDraft() {
  const doc = {
    ...state.draft,
    vendor: els.vendorField.value.trim(),
    type: els.typeField.value.trim(),
    category: els.categoryField.value.trim(),
    date: els.dateField.value,
    amount: Number(els.amountField.value),
    status: els.statusField.value,
    notes: els.notesField.value.trim()
  };

  state.documents.unshift(doc);
  persist();
  els.reviewDialog.close();
  els.rawText.value = "";
  render();
  showToast("Document saved to PaperPilot.");
  burstSparkles(window.innerWidth / 2, window.innerHeight / 2);
}

function exportCsv() {
  const headers = ["Vendor", "Type", "Category", "Date", "Amount", "Flow", "Status", "Notes"];
  const rows = state.documents.map((doc) => [
    doc.vendor,
    doc.type,
    doc.category,
    doc.date,
    doc.amount,
    doc.flow || "expense",
    doc.status,
    doc.notes
  ]);
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`).join(","))
    .join("\n");
  download(`paperpilot-report-${Date.now()}.csv`, csv, "text/csv");
}

function exportReport() {
  const totals = totalsByCategory();
  const stats = financeStats();
  const lines = [
    "PaperPilot Monthly Report",
    `Generated: ${new Date().toLocaleString()}`,
    "",
    `Documents: ${state.documents.length}`,
    `Income: ${rupees(stats.income)}`,
    `Expenses: ${rupees(stats.expenses)}`,
    `Net balance: ${rupees(stats.net)}`,
    `Savings rate: ${stats.savingsRate}%`,
    `Pending bills: ${state.documents.filter((doc) => doc.status === "pending").length}`,
    "",
    "Category Summary",
    ...Object.entries(totals).map(([category, total]) => `- ${category}: ${rupees(total)}`),
    "",
    "Documents",
    ...state.documents.map((doc) => `- ${doc.date} | ${doc.vendor} | ${doc.category} | ${rupees(doc.amount)} | ${escapeHtml(doc.flow || "expense")} | ${escapeHtml(doc.status)}`)
  ];
  download(`paperpilot-summary-${Date.now()}.txt`, lines.join("\n"), "text/plain");
}

function download(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function addMessage(text, role) {
  const node = document.createElement("div");
  node.className = `message ${role}`;
  node.textContent = text;
  els.assistantLog.appendChild(node);
  els.assistantLog.scrollTop = els.assistantLog.scrollHeight;
}

async function addBotMessage(text) {
  if (prefersReducedMotion) {
    addMessage(text, "bot");
    return;
  }

  const typing = document.createElement("div");
  typing.className = "message bot typing";
  typing.innerHTML = "<span></span><span></span><span></span>";
  els.assistantLog.appendChild(typing);
  els.assistantLog.scrollTop = els.assistantLog.scrollHeight;

  await delay(Math.min(900, 400 + text.length * 6));
  typing.remove();
  addMessage(text, "bot");
}

function showToast(message, tone = "success") {
  const previous = document.querySelector(".toast");
  if (previous) previous.remove();

  const toast = document.createElement("div");
  toast.className = `toast ${tone === "error" ? "error" : "success"}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  window.setTimeout(() => {
    toast.classList.add("leaving");
    toast.addEventListener("animationend", () => toast.remove(), { once: true });
  }, 2800);
}

function answerQuestion(question) {
  const q = question.toLowerCase();
  if (!state.documents.length) return "No documents are available yet. Load samples or extract a document first.";
  const stats = financeStats();

  if (q.includes("manage") || q.includes("control") || q.includes("reduce") || q.includes("budget")) {
    const top = stats.topCategory;
    const target = stats.expenses > 0 ? Math.ceil(stats.expenses * 0.1) : 0;
    return `Expense plan: your highest spend category is ${top[0]} at ${rupees(top[1])}. Start by reducing it by 10% (${rupees(target)}), clear pending bills worth ${rupees(stats.pending)}, and keep a weekly limit of ${rupees(Math.ceil(stats.expenses / 4))}.`;
  }

  if (q.includes("increase") && q.includes("income") || q.includes("should i earn") || q.includes("more income")) {
    if (stats.income === 0) return "I cannot judge income growth yet because no income records are imported. Add salary, revenue, sales, fee collection, or credit rows.";
    if (stats.net < 0) return `Yes, increase income or cut costs. Your current shortfall is ${rupees(Math.abs(stats.net))}. A practical target is at least ${rupees(Math.ceil(stats.expenses * 1.2))} monthly income to keep a 20% buffer.`;
    if (stats.savingsRate < 20) return `Increasing income would help. Your savings rate is ${stats.savingsRate}%. Try adding around ${rupees(Math.ceil(stats.income * 0.15))} extra monthly income or reduce ${stats.topCategory[0]} expenses.`;
    return `Your income looks stable because your savings rate is ${stats.savingsRate}%. Focus on reducing pending dues and keeping expenses predictable before chasing more income.`;
  }

  if (q.includes("income") || q.includes("profit") || q.includes("balance") || q.includes("saving")) {
    return `Income analysis: income is ${rupees(stats.income)}, expenses are ${rupees(stats.expenses)}, net balance is ${rupees(stats.net)}, and savings rate is ${stats.savingsRate}%. ${stats.savingsRate >= 20 ? "This is healthy." : "This needs improvement; aim for at least 20%."}`;
  }

  if (q.includes("audit") || q.includes("readiness") || q.includes("ca ")) {
    const audit = auditReadiness();
    const weakest = [...audit.pillars].sort((a, b) => a.score - b.score)[0];
    return `Audit readiness is ${audit.total}%. Weakest pillar: ${weakest.label} at ${weakest.score}% (${weakest.detail}). Open Pilot Deck for the full breakdown.`;
  }

  if (q.includes("vendor") || q.includes("recurring") || q.includes("repeat")) {
    const vendors = vendorPulseData();
    if (!vendors.length) return "No vendor patterns yet. Import expense records first.";
    const top = vendors[0];
    const recurring = vendors.filter((entry) => entry.recurring);
    return `Top vendor: ${top.vendor} at ${rupees(top.total)}. ${recurring.length} recurring vendor(s): ${recurring.map((entry) => entry.vendor).join(", ") || "none yet"}.`;
  }

  if (q.includes("what if") || q.includes("what-if") || q.includes("simulate")) {
    const sim = simulateFinances(state.simulator.cutPercent, state.simulator.incomeBoost);
    return `What-if snapshot: cutting ${state.simulator.cutPercent}% from ${sim.topCategory} saves ${rupees(sim.cutSavings)}. With ${rupees(state.simulator.incomeBoost)} extra income, projected net is ${rupees(sim.projectedNet)} (${sim.projectedSavings}% savings). Adjust sliders in Pilot Deck.`;
  }

  if (q.includes("persona") || q.includes("coaching") || q.includes("freelancer") || q.includes("clinic")) {
    const persona = activePersona();
    return `Active persona: ${persona.name}. Savings target ${persona.savingsTarget}%. Focus categories: ${persona.focusCategories.join(", ")}. Tip: ${persona.tip}`;
  }

  if (q.includes("private") || q.includes("privacy") || q.includes("cloud") || q.includes("upload")) {
    return "Device mode stores records in your browser. Cloud mode stores your records and notes in your account. Optional online AI sends context to your chosen provider.";
  }

  if (q.includes("health") || q.includes("score") || q.includes("analysis")) {
    return `Financial health score is ${Math.round(stats.health)}/100. Main signals: savings rate ${stats.savingsRate}%, pending bills ${stats.pendingDocs.length}, top category ${stats.topCategory[0]} at ${stats.concentration}% of spend, duplicate risks ${stats.duplicate}.`;
  }

  if (q.includes("highest") || q.includes("largest") || q.includes("biggest")) {
    const doc = [...state.documents].filter((item) => item.flow !== "income").sort((a, b) => b.amount - a.amount)[0];
    if (!doc) return "No expense records found yet.";
    return `The highest bill is ${doc.vendor} for ${rupees(doc.amount)} in ${doc.category}.`;
  }

  if (q.includes("pending") || q.includes("unpaid") || q.includes("due")) {
    const pending = state.documents.filter((doc) => doc.status === "pending");
    const total = pending.reduce((sum, doc) => sum + doc.amount, 0);
    return pending.length
      ? `${pending.length} pending payment(s), total ${rupees(total)}: ${pending.map((doc) => doc.vendor).join(", ")}.`
      : "There are no pending payments.";
  }

  const category = Object.keys(totalsByCategory()).find((name) => q.includes(name.toLowerCase()));
  if (category) {
    return `${category} expenses total ${rupees(totalsByCategory()[category])}.`;
  }

  if (q.includes("total") || q.includes("spend") || q.includes("expense")) {
    return `Total recorded expense is ${rupees(stats.expenses)} across ${state.documents.filter((doc) => doc.flow !== "income").length} expense record(s). Income is ${rupees(stats.income)}, so net balance is ${rupees(stats.net)}.`;
  }

  if (q.includes("duplicate")) {
    const duplicates = findDuplicates();
    return duplicates.length
      ? `Found ${duplicates.length} duplicate-risk document(s): ${duplicates.map((doc) => doc.vendor).join(", ")}.`
      : "No duplicate-risk documents found.";
  }

  return "I can analyze income, audit readiness, vendor pulse, due bills, what-if scenarios, duplicate risk, and persona benchmarks — all on-device.";
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

els.navItems.forEach((item) => {
  item.addEventListener("click", () => {
    const view = item.dataset.view;
    els.navItems.forEach((nav) => nav.classList.toggle("active", nav === item));
    els.views.forEach((section) => section.classList.remove("active", "page-enter"));
    const nextView = document.querySelector(`#${view}View`);
    nextView.classList.add("active");
    requestAnimationFrame(() => nextView.classList.add("page-enter"));
    window.setTimeout(() => nextView.classList.remove("page-enter"), 900);
    els.viewTitle.textContent = item.dataset.title || item.querySelector(".nav-label")?.textContent.trim() || item.textContent.trim();
  });
});

async function handleFile(file) {
  if (!file) return;
  const extension = file.name.split(".").pop().toLowerCase();

  if (["xlsx", "xls"].includes(extension)) {
    await importSpreadsheet(file);
    return;
  }

  const text = await file.text();
  if (extension === "csv") {
    let original;
    if (cloudMode) {
      if(file.size>1000000) {showToast("This file exceeds the account storage limit.", "error");return;}
      const bytes=new Uint8Array(await file.arrayBuffer());
      let binary="";
      for(const byte of bytes) binary+=String.fromCharCode(byte);
      original={name:file.name,bytes:btoa(binary),date:new Date().toISOString()};
      if(books.files.some(f=>f.bytes===original.bytes)) {showToast("This CSV has already been imported.", "error");return;}
    }
    importRows(parseCsv(text), original);
    return;
  }

  if (extension === "json") {
    importJson(text);
    return;
  }

  els.rawText.value = text;
}

async function importSpreadsheet(file) {
  if (!window.XLSX) {
    showToast("XLSX import needs the spreadsheet parser. If offline, export the sheet as CSV.", "error");
    return;
  }

  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
  importRows(rows);
}

function importJson(text) {
  try {
    const parsed = JSON.parse(text);
    const rows = Array.isArray(parsed) ? parsed : parsed.transactions || parsed.documents || [];
    importRows(rows);
  } catch {
    showToast("This JSON file could not be read. Use an array or a transactions field.", "error");
  }
}

function parseCsv(text) {
  const rows = [];
  let current = "";
  let row = [];
  let quoted = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && quoted && next === '"') {
      current += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === "," && !quoted) {
      row.push(current.trim());
      current = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(current.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      current = "";
    } else {
      current += char;
    }
  }

  row.push(current.trim());
  if (row.some(Boolean)) rows.push(row);
  if (rows.length < 2) return [];

  const headers = rows[0].map(normalizeKey);
  return rows.slice(1).map((values) => headers.reduce((acc, key, index) => {
    acc[key] = values[index] || "";
    return acc;
  }, {}));
}

function normalizeKey(key) {
  return String(key)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_|_$/g, "");
}

function importRows(rows, original) {
  const docs = rows
    .map(rowToDocument)
    .filter((doc) => doc.vendor !== "Unknown vendor" || doc.amount > 0);

  if (!docs.length) {
    showToast("No valid transaction rows found. Try date, vendor, description, amount, category, status.", "error");
    return;
  }

  const combined=[...docs,...state.documents];
  const files=original ? [{...original,rows:docs.length},...books.files] : books.files;
  if(cloudMode && !fitsWorkspace(combined,{...books,files})) return;
  books.files=files;
  state.documents=combined;
  resetFilters();
  const saved = persist();
  render();
  flashDropzone();
  showToast(saved
    ? `${docs.length.toLocaleString("en-IN")} transaction record(s) imported. Added to your transaction history.`
    : `${docs.length.toLocaleString("en-IN")} record(s) imported for this session. File is too large for browser storage.`,
    saved ? "success" : "error");
  burstSparkles(window.innerWidth / 2, window.innerHeight * 0.35);
}

function rowToDocument(row) {
  const normalized = {};
  for (const [key, value] of Object.entries(row || {})) {
    normalized[normalizeKey(key)] = value;
  }

  const vendor = pickLoose(normalized, ["vendor", "merchant", "supplier", "party", "payee", "payer", "beneficiary", "name"]) ||
    pickLoose(normalized, ["description", "details", "narration", "remarks", "particulars", "transaction_details"]) ||
    "Unknown vendor";
  const amountSource = pickLoose(normalized, [
    "amount",
    "total",
    "grand_total",
    "value",
    "debit",
    "withdrawal",
    "credit",
    "deposit",
    "income",
    "paid"
  ]);
  const amount = parseAmount(amountSource);
  const category = pickLoose(normalized, ["category", "expense_category", "expense_type", "tag"]) || inferCategory(`${vendor} ${JSON.stringify(row)}`);
  const date = normalizeDate(pickLoose(normalized, ["date", "bill_date", "transaction_date", "txn_date", "value_date", "created_at"]));
  const flow = inferRowFlow(normalized, amountSource, vendor);
  const status = String(pickLoose(normalized, ["status", "payment_status", "payment_state"]) || "").toLowerCase().includes("pending")
    ? "pending"
    : "paid";

  return {
    id: crypto.randomUUID(),
    vendor: String(vendor).trim(),
    type: "Transaction",
    category: String(category).trim(),
    date,
    amount,
    flow,
    status,
    notes: Object.entries(normalized)
      .filter(([, value]) => String(value).trim())
      .map(([key, value]) => `${key}: ${value}`)
      .join(" | ")
      .slice(0, 420),
    createdAt: new Date().toISOString()
  };
}

function inferRowFlow(row, amountSource, vendor) {
  const explicit = String(pickLoose(row, ["flow", "transaction_type", "direction", "kind", "entry_type", "type"]) || "").toLowerCase();
  const text = `${explicit} ${vendor} ${JSON.stringify(row)}`.toLowerCase();

  if (String(amountSource).trim().startsWith("-")) return "expense";
  if (pickLoose(row, ["credit", "deposit", "income"])) return "income";
  if (pickLoose(row, ["debit", "withdrawal"])) return "expense";
  if (/\b(income|revenue|salary|credit|deposit|received|fee collection|sales|refund)\b/.test(text)) return "income";
  if (/\b(expense|debit|withdrawal|paid|payment|bill|rent|purchase|charges)\b/.test(text)) return "expense";
  return "expense";
}

function pick(source, keys) {
  for (const key of keys) {
    if (source[key] !== undefined && String(source[key]).trim() !== "") return source[key];
  }
  return "";
}

function pickLoose(source, keys) {
  const entries = Object.entries(source || {});
  for (const key of keys) {
    const exact = pick(source, [key]);
    if (exact) return exact;

    const prefixMatch = entries.find(([entryKey, value]) =>
      String(value).trim() !== "" && (entryKey === key || entryKey.startsWith(`${key}_`) || entryKey.endsWith(`_${key}`))
    );
    if (prefixMatch) return prefixMatch[1];
  }
  return "";
}

function parseAmount(value) {
  const match = String(value || "").replace(/,/g, "").match(/-?\d+(\.\d+)?/);
  return match ? Math.abs(Number(match[0])) : 0;
}

function normalizeDate(value) {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);

  const raw = String(value || "").trim();
  if (!raw) return new Date().toISOString().slice(0, 10);

  if (/^\d+(\.\d+)?$/.test(raw)) {
    const excelEpoch = new Date(Date.UTC(1899, 11, 30));
    excelEpoch.setUTCDate(excelEpoch.getUTCDate() + Number(raw));
    return excelEpoch.toISOString().slice(0, 10);
  }

  return extractDate(raw);
}

els.fileInput.addEventListener("change", async (event) => {
  await handleFile(event.target.files[0]);
  event.target.value = "";
});

["dragenter", "dragover"].forEach((name) => {
  els.dropzone.addEventListener(name, (event) => {
    event.preventDefault();
    els.dropzone.classList.add("dragging");
  });
});

["dragleave", "drop"].forEach((name) => {
  els.dropzone.addEventListener(name, () => {
    els.dropzone.classList.remove("dragging");
  });
});

els.dropzone.addEventListener("drop", async (event) => {
  event.preventDefault();
  const file = event.dataTransfer.files[0];
  await handleFile(file);
});

els.extractBtn.addEventListener("click", () => {
  const text = els.rawText.value.trim();
  if (!text) {
    els.rawText.focus();
    return;
  }
  openReview(extractDocument(text));
});

els.extractAiBtn?.addEventListener("click", async () => {
  const text = els.rawText.value.trim();
  if (!text) {
    els.rawText.focus();
    return;
  }
  if (!aiIsReady()) {
    showToast("Enable Gen AI in More → AI settings first.", "error");
    return;
  }

  els.extractAiBtn.disabled = true;
  try {
    const doc = await extractDocumentWithAI(text);
    openReview(doc);
    showToast("AI extracted fields — review before saving.");
  } catch (error) {
    showToast(error.message, "error");
    openReview(extractDocument(text));
  } finally {
    els.extractAiBtn.disabled = false;
    renderAISettings();
  }
});

els.clearTextBtn.addEventListener("click", () => {
  els.rawText.value = "";
});

els.saveDocBtn.addEventListener("click", saveDraft);

els.loadSamplesBtn.addEventListener("click", () => {
  const docs = loadSampleDocuments();
  state.documents = [...docs,...state.documents];
  resetFilters();
  persist();
  render();
  showToast(`${docs.length} sample transactions loaded. Added to your history.`);
  burstSparkles(window.innerWidth / 2, window.innerHeight * 0.3);
});

els.clearDataBtn?.addEventListener("click", clearData);

els.heroSamplesBtn.addEventListener("click", () => els.loadSamplesBtn.click());
els.heroUploadBtn.addEventListener("click", () => els.fileInput.click());

els.notifyBtn.addEventListener("click", async () => {
  if (!("Notification" in window)) {
    showToast("Browser notifications are not available here.", "error");
    return;
  }

  const permission = Notification.permission === "granted"
    ? "granted"
    : await Notification.requestPermission();

  if (permission !== "granted") {
    showToast("Notification permission was not granted.", "error");
    return;
  }

  const stats = financeStats();
  try {
    if (!stats.pendingDocs.length) {
      new Notification("PaperPilot", { body: "No pending bills right now." });
      return;
    }

    const next = stats.pendingDocs.slice().sort((a, b) => a.date.localeCompare(b.date))[0];
    new Notification("PaperPilot bill reminder", {
      body: `${next.vendor}: ${rupees(next.amount)} pending since ${next.date}.`
    });
    showToast("Bill reminder sent.");
  } catch {
    showToast("Browser blocked the notification, but bill alerts are visible in the dashboard.", "error");
  }
});

els.exportCsvBtn.addEventListener("click", exportCsv);
els.exportPdfBtn.addEventListener("click", exportReport);

els.searchInput.addEventListener("input", (event) => {
  state.filters.search = event.target.value;
  renderDocuments();
});

els.categoryFilter.addEventListener("change", (event) => {
  state.filters.category = event.target.value;
  renderDocuments();
});

els.statusFilter.addEventListener("change", (event) => {
  state.filters.status = event.target.value;
  renderDocuments();
});

els.documentList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const doc = state.documents.find((item) => item.id === button.dataset.id);
  if (!doc) return;

  if (button.dataset.action === "paid") {
    doc.status = "paid";
    persist();
    render();
    showToast(`${doc.vendor} marked as paid.`);
    burstSparkles(window.innerWidth / 2, window.innerHeight * 0.6, 10);
  }

  if (button.dataset.action === "delete") {
    state.documents = state.documents.filter((item) => item.id !== doc.id);
    persist();
    render();
    showToast(`${doc.vendor} removed.`);
  }
});

els.askBtn.addEventListener("click", async () => {
  const question = els.questionInput.value.trim();
  if (!question) return;
  els.questionInput.value = "";
  addMessage(question, "user");
  els.askBtn.disabled = true;
  await addBotMessage(await answerQuestionSmart(question));
  els.askBtn.disabled = false;
});

els.quickPrompts.forEach((button) => {
  button.addEventListener("click", () => {
    els.questionInput.value = button.dataset.question;
    els.askBtn.click();
  });
});

els.questionInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter") els.askBtn.click();
});

if (els.personaGrid) {
  els.personaGrid.addEventListener("click", (event) => {
    const card = event.target.closest("[data-persona]");
    if (!card) return;
    savePersona(card.dataset.persona);
    render();
    showToast(`${activePersona().name} persona activated.`);
  });
}

if (els.cutSlider) {
  els.cutSlider.addEventListener("input", renderSimulator);
}

if (els.boostSlider) {
  els.boostSlider.addEventListener("input", renderSimulator);
}

if (els.whatsappPasteBtn) {
  els.whatsappPasteBtn.addEventListener("click", () => {
    els.rawText.focus();
    els.rawText.classList.add("whatsapp-mode");
    showToast("WhatsApp paste mode: forward a receipt message and paste here. Rs/₹/INR formats supported.");
    window.setTimeout(() => els.rawText.classList.remove("whatsapp-mode"), 4000);
  });
}

if (els.aiProvider) {
  els.aiProvider.addEventListener("change", () => {
    const preset = AI_PRESETS[els.aiProvider.value] || AI_PRESETS.custom;
    if (els.aiBaseUrl) els.aiBaseUrl.value = preset.baseUrl;
    if (els.aiModel) els.aiModel.value = preset.model;
    if (els.aiApiKey && !els.aiApiKey.value) els.aiApiKey.value = preset.apiKey;
    saveAIConfig(readAIForm());
  });
}

els.saveAiBtn?.addEventListener("click", () => {
  saveAIConfig(readAIForm());
  showToast(state.ai.enabled ? "Gen AI settings saved." : "AI disabled — using rule-based coach.");
});

els.testAiBtn?.addEventListener("click", async () => {
  saveAIConfig({ ...readAIForm(), enabled: true });
  els.testAiBtn.disabled = true;
  try {
    const reply = await callGenAI("Reply with exactly: PaperPilot AI is connected.");
    showToast(reply.slice(0, 80));
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    els.testAiBtn.disabled = false;
    renderAISettings();
  }
});

const dashboardView = document.querySelector("#dashboardView");
if (dashboardView) {
  dashboardView.classList.add("page-enter");
  window.setTimeout(() => dashboardView.classList.remove("page-enter"), 900);
}

render();

document.querySelector('#retrySave').onclick=saveCloud;
if(cloudMode) {
  document.querySelector('#accountLink').hidden=true;
  void openCloud();
}
