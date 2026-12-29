// Pure domain logic: types, seed data, money math, investment lifecycle.
// All money is integer cents. Returns are TARGET returns, never guaranteed.

export type TermMonths = 1 | 2 | 3 | 4 | 5 | 6;
export const TERMS: TermMonths[] = [1, 2, 3, 4, 5, 6];

export interface Settings {
  siteName: string; logoText: string; tagline: string;
  heroTitle: string; heroSub: string; heroImage: string;
  supportEmail: string;
  minDepositCents: number; minWithdrawCents: number; minInvestmentCents: number; withdrawFeePct: number;
  maintenance: boolean; requireKycWithdraw: boolean;
  oxapayKeyEnc: string; oxapaySandbox: boolean; oxapayEnabled: boolean;
  manualDepositBep20Address: string; manualDepositTrc20Address: string;
  manualDepositInstructions: string;
  resendKeyEnc: string; emailFrom: string; emailVerificationEnabled: boolean;
  checkoutMode: "qr" | "hosted"; enableBep20: boolean; enableTrc20: boolean; paymentLifetimeMinutes: number;
  referralEnabled: boolean; referralRates: number[]; referralMinInvestmentCents: number;
  profitUnlockDays: number; invitationPartnershipPct: number;
  clubTiers: { name: string; minInvestedCents: number }[];
  aboutText: string; howSteps: { title: string; text: string }[];
  footerText: string; socialLinks: Record<string, string>;
  sectors: string[]; registrationEnabled: boolean; requireKycInvest: boolean;
  legalPages: { terms: string; privacy: string; risk: string };
  rankingEnabled: boolean; rankingLimit: number;
}
export interface User {
  id: string; name: string; email: string; passHash: string;
  role: "client" | "admin" | "subadmin"; permissions: string[]; balanceCents: number; blocked: boolean;
  kycStatus: "none" | "pending" | "approved" | "rejected";
  country: string; phone: string; walletAddress: string; idNumber: string;
  referralCode: string; referredBy: string; firstPaidDone: boolean;
  commissionOverride: number[] | null;
  rankingOptOut: boolean; rankingDisplay: "name" | "initials"; rankingHidden: boolean;
  totpSecretEnc: string; totpEnabled: boolean;
  watchlist: string[];
  autoInvest: { enabled: boolean; amountCents: number; termMonths: TermMonths; sector: string; maxRisk: string; consentedAt: string };
  createdAt: string;
}
export interface Project {
  id: string; name: string; company: string; ticker: string; sector: string; country: string; city: string; topListed: boolean;
  image: string; description: string;
  minCents: number; maxCents: number; allocationCents: number;
  returnsByTerm: Record<string, number>; enabledTerms: number[]; riskLevel: "Low" | "Medium" | "High";
  featured: boolean; sortOrder: number; status: "open" | "paused" | "closed" | "draft" | "archived";
  createdAt: string;
}
export interface Stock {
  id: string; ticker: string; company: string; exchange: string; sector: string; country: string;
  priceCents: number; changePct: number; points: number[]; image: string;
  location: string; rankOrder: number; visible: boolean; listingChecked: boolean;
  status: "open" | "paused" | "draft" | "archived";
}
export interface Investment {
  id: string; userId: string; projectId: string; amountCents: number;
  termMonths: TermMonths; targetReturnPct: number; expectedReturnCents: number;
  startAt: string; maturityAt: string;
  status: "active" | "settled" | "cancelled";
  source: "balance" | "oxapay" | "auto" | "exchange";
  paymentId: string; settledAt: string; payoutCents: number;
  profitMovedCents: number; profitMovedAt: string;
}
export interface Payment {
  id: string; userId: string; kind: "deposit" | "investment";
  amountCents: number; projectId: string; termMonths: TermMonths;
  status: "pending" | "paying" | "paid" | "failed" | "expired";
  trackId: string; paymentUrl: string; sandbox: boolean;
  network: string; payCurrency: string; payAmount: string; address: string;
  expiresAt: string; txHash: string; txDetails: string; reviewState: string;
  createdAt: string; paidAt: string; appliedAt: string; rawStatus: string;
}
export interface LedgerEntry {
  id: string; userId: string; type: string; amountCents: number;
  balanceAfterCents: number; ref: string; note: string; createdAt: string;
}
export interface ManualDeposit {
  id: string; userId: string; amountCents: number;
  network: "BEP20" | "TRC20"; txHash: string;
  status: "pending" | "approved" | "rejected";
  note: string; createdAt: string; decidedAt: string; decidedBy: string; creditedAt: string;
}
export interface Withdrawal {
  id: string; userId: string; amountCents: number; feeCents: number;
  walletAddress: string; network: string;
  status: "pending" | "approved" | "rejected" | "paid";
  txHash: string; note: string; createdAt: string; decidedAt: string;
}
export interface ExchangeListing {
  id: string; investmentId: string; sellerId: string; buyerId: string;
  priceCents: number;
  status: "listed" | "pending_approval" | "approved" | "rejected" | "cancelled";
  createdAt: string; decidedAt: string;
}
export interface Notification { id: string; userId: string; title: string; body: string; read: boolean; createdAt: string }
export interface ProjectUpdate { id: string; projectId: string; title: string; body: string; createdAt: string }
export interface Question { id: string; projectId: string; userId: string; userName: string; question: string; answer: string; createdAt: string; answeredAt: string }
export interface Announcement { id: string; title: string; body: string; startsAt: string; endsAt: string; active: boolean }
export interface Faq { id: string; q: string; a: string }
export interface AuditEntry { id: string; actor: string; action: string; detail: string; createdAt: string }
export interface Commission {
  id: string; earnerId: string; sourceUserId: string; investmentId: string;
  level: number; ratePct: number; amountCents: number; sourceKind?: "investment" | "deposit";
  status: "credited" | "reversed"; createdAt: string; reversedAt: string;
}
export interface InvestorSpotlight {
  id: string; name: string; photo: string; country: string; tier: string;
  line: string; published: boolean; sortOrder: number;
}
export interface PartnerCompany {
  id: string; name: string; logo: string; country: string; sector: string;
  website: string; published: boolean; sortOrder: number;
}
export interface SupportTicket {
  id: string; userId: string; subject: string; status: "open" | "answered" | "closed";
  messages: { from: string; body: string; at: string }[];
  createdAt: string; updatedAt: string;
}
export interface Session { tokenHash: string; userId: string; expiresAt: string }
export interface TrustedDevice { id: string; userId: string; tokenHash: string; label: string; createdAt: string; lastUsedAt: string; expiresAt: string }
export interface EmailCode {
  id: string; purpose: "register" | "withdraw";
  email: string; userId: string; codeHash: string;
  expiresAt: string; attempts: number; createdAt: string; lastSentAt: string; usedAt: string;
  pendingName: string; pendingPassHash: string; pendingReferredBy: string;
}

export interface State {
  _version: number;
  settings: Settings;
  users: User[]; projects: Project[]; stocks: Stock[];
  investments: Investment[]; payments: Payment[]; ledger: LedgerEntry[];
  withdrawals: Withdrawal[]; manualDeposits: ManualDeposit[]; exchange: ExchangeListing[];
  notifications: Notification[]; updates: ProjectUpdate[]; questions: Question[];
  announcements: Announcement[]; faqs: Faq[]; audit: AuditEntry[]; commissions: Commission[]; tickets: SupportTicket[]; spotlights: InvestorSpotlight[]; partners: PartnerCompany[];
  loginHistory: { id: string; userId: string; email: string; ip: string; success: boolean; at: string }[];
  sessions: Session[]; emailCodes: EmailCode[]; trustedDevices: TrustedDevice[];
  ownerRecovery: { usedAt: string; attempts: number; lockedUntil: string };
}

export const uid = (p: string) =>
  p + "_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const nowIso = () => new Date().toISOString();
export const fmtUsd = (cents: number) =>
  (cents < 0 ? "$" : "$") + (Math.abs(cents) / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function addMonths(iso: string, months: number): string {
  const d = new Date(iso);
  const day = d.getUTCDate();
  d.setUTCMonth(d.getUTCMonth() + months);
  if (d.getUTCDate() < day) d.setUTCDate(0); // clamp month-end
  return d.toISOString();
}
export function targetReturnCents(amountCents: number, pct: number): number {
  return Math.round((amountCents * pct) / 100);
}
export function monthlySchedule(inv: Investment): { month: number; date: string; expectedCents: number }[] {
  const rows = [];
  const per = Math.floor(inv.expectedReturnCents / inv.termMonths);
  for (let i = 1; i <= inv.termMonths; i++) {
    rows.push({
      month: i,
      date: addMonths(inv.startAt, i),
      expectedCents: i === inv.termMonths ? inv.expectedReturnCents - per * (inv.termMonths - 1) : per,
    });
  }
  return rows;
}

export function credit(state: State, user: User, amountCents: number, type: string, ref: string, note: string) {
  user.balanceCents += amountCents;
  state.ledger.unshift({
    id: uid("led"), userId: user.id, type, amountCents,
    balanceAfterCents: user.balanceCents, ref, note, createdAt: nowIso(),
  });
}
export function notify(state: State, userId: string, title: string, body: string) {
  state.notifications.unshift({ id: uid("ntf"), userId, title, body, read: false, createdAt: nowIso() });
}
export function audit(state: State, actor: string, action: string, detail: string) {
  state.audit.unshift({ id: uid("aud"), actor, action, detail, createdAt: nowIso() });
  state.audit = state.audit.slice(0, 1000);
}

export function projectRaisedCents(state: State, projectId: string): number {
  return state.investments
    .filter((i) => i.projectId === projectId && i.status !== "cancelled")
    .reduce((s, i) => s + i.amountCents, 0);
}
export function projectBackers(state: State, projectId: string): number {
  return new Set(state.investments.filter((i) => i.projectId === projectId && i.status !== "cancelled").map((i) => i.userId)).size;
}

export function startInvestment(
  state: State, user: User, project: Project, amountCents: number,
  termMonths: TermMonths, source: Investment["source"], paymentId = "", startAt = nowIso(),
): Investment {
  const pct = Number(project.returnsByTerm[String(termMonths)] ?? 0);
  const inv: Investment = {
    id: uid("inv"), userId: user.id, projectId: project.id, amountCents,
    termMonths, targetReturnPct: pct,
    expectedReturnCents: targetReturnCents(amountCents, pct),
    startAt, maturityAt: addMonths(startAt, termMonths),
    status: "active", source, paymentId, settledAt: "", payoutCents: 0, profitMovedCents: 0, profitMovedAt: "",
  };
  state.investments.unshift(inv);
  notify(state, user.id, "Investment started",
    `${fmtUsd(amountCents)} invested in ${project.name} for ${termMonths} ${termMonths === 1 ? "month" : "months"}. Target return ${pct}% and returns are not guaranteed. Maturity ${inv.maturityAt.slice(0, 10)}.`);
  payReferralCommissions(state, user, inv);
  return inv;
}

/**
 * Direct invitation partnership commission, one layer only. When an invited
 * member investment is activated, only the direct inviter earns, at the
 * dynamic partnership percentage set in owner settings. Historical
 * multi layer commissions already credited are untouched.
 */
export function partnershipRatePct(state: State, earner: User): number {
  if (earner.commissionOverride && earner.commissionOverride.length) return Number(earner.commissionOverride[0] || 0);
  return Number(state.settings.invitationPartnershipPct ?? 8);
}
function creditPartnership(state: State, investor: User, amountBaseCents: number, refId: string, sourceKind: "investment" | "deposit") {
  if (!state.settings.referralEnabled || !investor.referredBy) return;
  if (state.commissions.some((c) => c.investmentId === refId && c.sourceKind === sourceKind && c.status === "credited")) return;
  const earner = state.users.find((u) => u.id === investor.referredBy);
  if (!earner || earner.id === investor.id || earner.blocked) return;
  const ratePct = partnershipRatePct(state, earner);
  const amountCents = targetReturnCents(amountBaseCents, ratePct);
  if (amountCents <= 0) return;
  state.commissions.unshift({
    id: uid("com"), earnerId: earner.id, sourceUserId: investor.id,
    investmentId: refId, level: 1, ratePct, amountCents, sourceKind,
    status: "credited", createdAt: nowIso(), reversedAt: "",
  });
  credit(state, earner, amountCents, "partnership_commission", refId,
    `Direct partnership commission at ${ratePct}% from invited member ${sourceKind}`);
  notify(state, earner.id, "Partnership commission credited",
    `${fmtUsd(amountCents)} direct partnership commission was credited to your wallet.`);
}
export function payReferralCommissions(state: State, investor: User, investment: Investment) {
  investor.firstPaidDone = true;
  if (investment.amountCents < state.settings.referralMinInvestmentCents) return;
  creditPartnership(state, investor, investment.amountCents, investment.id, "investment");
}
/** Direct partnership percentage on an approved invited member deposit. */
export function payDepositPartnership(state: State, depositor: User, amountCents: number, depositId: string) {
  if (amountCents < state.settings.minDepositCents) return;
  creditPartnership(state, depositor, amountCents, depositId, "deposit");
}

/** Profit unlock moment for a purchased share. */
export function profitUnlockAt(state: State, inv: Investment): string {
  const days = Math.max(0, Number(state.settings.profitUnlockDays ?? 7));
  return new Date(new Date(inv.startAt).getTime() + days * 864e5).toISOString();
}
/**
 * Move target profit to wallet once, after the unlock day. Principal stays
 * invested until maturity, and maturity settlement pays principal plus any
 * remaining profit only, so profit is never paid twice.
 */
export function moveProfitToWallet(state: State, user: User, investmentId: string, nowMs = Date.now()): Investment {
  const inv = state.investments.find((i) => i.id === investmentId && i.userId === user.id);
  if (!inv) throw new Error("Purchased share not found.");
  if (inv.status !== "active") throw new Error("Only an active purchased share can move profit to wallet.");
  if (inv.profitMovedAt || inv.profitMovedCents > 0) throw new Error("Profit for this share was already moved to your wallet.");
  const unlockAt = profitUnlockAt(state, inv);
  if (nowMs < new Date(unlockAt).getTime()) {
    throw new Error(`Profit unlocks on ${unlockAt.slice(0, 10)}. Please wait until the unlock day.`);
  }
  const amount = Math.max(0, inv.expectedReturnCents - (inv.profitMovedCents || 0));
  if (amount <= 0) throw new Error("There is no target profit to move for this share.");
  inv.profitMovedCents = amount;
  inv.profitMovedAt = new Date(nowMs).toISOString();
  const project = state.projects.find((p) => p.id === inv.projectId);
  credit(state, user, amount, "profit_unlock", inv.id,
    `Target profit moved to wallet from ${project?.name || "purchased share"}`);
  notify(state, user.id, "Profit moved to wallet",
    `${fmtUsd(amount)} target profit from ${project?.name || "your share"} is now in your wallet. Principal stays invested until maturity.`);
  audit(state, user.email, "profit_move_wallet", `${inv.id} ${fmtUsd(amount)} target profit moved to wallet after unlock.`);
  return inv;
}
/** Default maturity payout with no double profit. */
export function settlementPayoutCents(inv: Investment): number {
  return inv.amountCents + Math.max(0, inv.expectedReturnCents - (inv.profitMovedCents || 0));
}

/** Reverse commissions when the source investment is cancelled or refunded. */
export function reverseCommissions(state: State, investment: Investment) {
  for (const commission of state.commissions) {
    if (commission.investmentId !== investment.id || commission.status !== "credited") continue;
    const earner = state.users.find((u) => u.id === commission.earnerId);
    commission.status = "reversed";
    commission.reversedAt = nowIso();
    if (!earner) continue;
    credit(state, earner, -commission.amountCents, "commission_reversal", investment.id,
      `Partnership commission reversed because investment ${investment.id} was cancelled`);
    notify(state, earner.id, "Partnership commission reversed",
      `${fmtUsd(commission.amountCents)} partnership commission was reversed because the source investment was cancelled.`);
    if (earner.balanceCents < 0) {
      audit(state, "system", "commission_reversal_shortfall",
        `${earner.email} balance is ${earner.balanceCents} cents after reversing commission ${commission.id}. Admin review required.`);
    }
  }
}

/**
 * Apply a verified Paid OxaPay payment exactly once.
 * Deposit: credit balance. Investment: credit then immediately debit into the
 * investment so the ledger shows money in and investment started; net balance
 * unchanged, investment active from the paid date.
 * Returns true if applied now, false if it was already applied (idempotent).
 */
export function applyPaidPayment(state: State, payment: Payment, paidAt = nowIso()): boolean {
  if (payment.appliedAt) return false;
  const user = state.users.find((u) => u.id === payment.userId);
  if (!user) return false;
  payment.status = "paid";
  payment.paidAt = payment.paidAt || paidAt;
  payment.appliedAt = nowIso();
  credit(state, user, payment.amountCents, "deposit_oxapay", payment.id,
    payment.kind === "deposit" ? "OxaPay deposit confirmed" : "OxaPay payment confirmed");
  if (payment.kind === "investment") {
    const project = state.projects.find((p) => p.id === payment.projectId);
    if (project) {
      credit(state, user, -payment.amountCents, "investment", payment.id, `Invested in ${project.name}`);
      startInvestment(state, user, project, payment.amountCents, payment.termMonths, "oxapay", payment.id, payment.paidAt);
    } else {
      notify(state, user.id, "Payment received", "Your payment was credited to balance because the project is no longer available.");
    }
  } else {
    notify(state, user.id, "Deposit credited", `${fmtUsd(payment.amountCents)} added to your balance.`);
    payDepositPartnership(state, user, payment.amountCents, payment.id);
    runAutoInvest(state, user);
  }
  return true;
}

const RISK_RANK: Record<string, number> = { Low: 1, Medium: 2, High: 3 };
/** Smart Auto Invest: only with explicit consent + enabled rule; notifies on every run. */
export function runAutoInvest(state: State, user: User): Investment | null {
  const rule = user.autoInvest;
  if (!rule.enabled || !rule.consentedAt || user.blocked) return null;
  if (user.balanceCents < rule.amountCents || rule.amountCents <= 0) return null;
  const match = state.projects.find((p) =>
    p.status === "open" &&
    rule.amountCents >= p.minCents && rule.amountCents <= p.maxCents &&
    (!rule.sector || p.sector === rule.sector) &&
    RISK_RANK[p.riskLevel] <= (RISK_RANK[rule.maxRisk] || 3) &&
    projectRaisedCents(state, p.id) + rule.amountCents <= Math.max(p.allocationCents, rule.amountCents));
  if (!match) return null;
  credit(state, user, -rule.amountCents, "investment_auto", match.id, `Smart Auto Invest into ${match.name}`);
  const inv = startInvestment(state, user, match, rule.amountCents, rule.termMonths, "auto");
  notify(state, user.id, "Smart Auto Invest executed",
    `Your Smart Auto Invest rule invested ${fmtUsd(rule.amountCents)} in ${match.name}. You can pause Smart Auto Invest anytime in your panel.`);
  return inv;
}

export function clubTierFor(state: State, userId: string): string {
  const total = state.investments
    .filter((i) => i.userId === userId && i.status !== "cancelled")
    .reduce((s, i) => s + i.amountCents, 0);
  const tiers = [...state.settings.clubTiers].sort((a, b) => b.minInvestedCents - a.minInvestedCents);
  const name = tiers.find((t) => total >= t.minInvestedCents)?.name || "Member";
  return ({ "Silver Club": "Partner", "Gold Club": "Elite Partner", "Platinum Club": "Premier Partner" } as Record<string, string>)[name] || name;
}

/** Transparency numbers: only real platform data, nothing invented. */
export function transparencyStats(state: State) {
  const live = state.investments.filter((i) => i.status !== "cancelled");
  return {
    totalInvestedCents: live.reduce((s, i) => s + i.amountCents, 0),
    activeProjects: state.projects.filter((p) => p.status === "open").length,
    totalProjects: state.projects.filter((p) => p.status !== "draft").length,
    activeInvestments: live.filter((i) => i.status === "active").length,
    settledInvestments: live.filter((i) => i.status === "settled").length,
    payoutsApprovedCents: state.withdrawals.filter((w) => w.status === "paid" || w.status === "approved")
      .reduce((s, w) => s + w.amountCents, 0),
    registeredClients: state.users.filter((u) => u.role === "client").length,
  };
}

const termReturns = (a: number, b: number, c: number, d: number, e: number, f: number) => ({ "1": a, "2": b, "3": c, "4": d, "5": e, "6": f });

export function seedState(): State {
  const t = nowIso();
  const proj = (p: Partial<Project> & Pick<Project, "name" | "company" | "ticker" | "sector" | "country">): Project => ({
    id: `prj_${p.ticker.toLowerCase()}`, image: "/images/skyline.webp",
    description: "A structured share project with a defined term, a published target return for every term and full tracking inside the client panel from the day your investment is confirmed until settlement at maturity.",
    minCents: 100000, maxCents: 10000000, allocationCents: 50000000,
    returnsByTerm: termReturns(2, 4.2, 6.5, 9, 11.5, 14), enabledTerms: [1, 2, 3, 4, 5, 6], riskLevel: "Medium",
    featured: false, city: "", topListed: false, sortOrder: 100, status: "open", createdAt: t, ...p,
  });
  const stock = (ticker: string, company: string, exchange: string, sector: string, priceCents: number, changePct: number, points: number[],
    location = "New York, United States", rankOrder = 100): Stock => ({
    id: `stk_${ticker.toLowerCase().replace(/[^a-z0-9]/g, "")}`, ticker, company, exchange, sector, country: "United States",
    priceCents, changePct, points, image: "", status: "open", location, rankOrder, visible: true, listingChecked: true,
  });
  return {
    _version: 1,
    settings: {
      siteName: "Virelia Capital", logoText: "Virelia Capital",
      tagline: "Global shares. Clear terms. Premium panel.",
      heroTitle: "Invest in global share projects with a clear term and a clear panel.",
      heroSub: "Choose a share. Pick a term. Track profit in your panel.",
      heroImage: "/images/hero-exchange.webp",
      supportEmail: "support@vireliacapital.com",
      minDepositCents: 100000, minWithdrawCents: 10000, minInvestmentCents: 100000, withdrawFeePct: 1,
      maintenance: false, requireKycWithdraw: false,
      oxapayKeyEnc: "", oxapaySandbox: true, oxapayEnabled: false,
      manualDepositBep20Address: "", manualDepositTrc20Address: "",
      manualDepositInstructions: "Send USDT to the address for your chosen network, then submit the amount and transaction hash here. Your wallet balance is credited after our team confirms the transfer.",
      resendKeyEnc: "", emailFrom: "", emailVerificationEnabled: false, checkoutMode: "qr", enableBep20: true, enableTrc20: true, paymentLifetimeMinutes: 60,
      referralEnabled: true, referralRates: [8, 0, 0], referralMinInvestmentCents: 100000,
      profitUnlockDays: 7, invitationPartnershipPct: 8,
      clubTiers: [
        { name: "Member", minInvestedCents: 0 },
        { name: "Partner", minInvestedCents: 500000 },
        { name: "Elite Partner", minInvestedCents: 2500000 },
        { name: "Premier Partner", minInvestedCents: 10000000 },
      ],
      aboutText: "We connect clients with share projects across real estate, healthcare, hospitality and selected global sectors. Every project publishes its company, country, risk level and target return for each term before capital is committed, and every transfer, investment and settlement is recorded inside the client panel.",
      howSteps: [
        { title: "Open your account", text: "Register in minutes, then enable authenticator protection inside your secure client panel." },
        { title: "Choose project and term", text: "Compare sector, country, risk and target return. Terms run from 1 month to 6 months and investment starts from $1,000." },
        { title: "Confirm your investment", text: "Use secure checkout inside your client panel. Your investment starts the moment your transfer is confirmed." },
        { title: "Settle and withdraw", text: "At maturity our team approves settlement to your balance and you request withdrawal to your wallet." },
      ],
      footerText: "Global share projects and market access with clear terms, secure checkout and full records inside your client panel.",
      socialLinks: { facebook: "", telegram: "", x: "", youtube: "", linkedin: "" },
      sectors: ["Real Estate", "Healthcare", "Hospitality", "Energy", "Technology", "Finance", "Agriculture"],
      registrationEnabled: true, requireKycInvest: false, rankingEnabled: true, rankingLimit: 10,
      legalPages: {
        terms: "## Account\nYou must provide accurate information when you open a client account and keep your profile current. You are responsible for activity under your account and for keeping your password private.\n\n## Investments\nWhen you invest in a share project you choose the amount and a term from the options published on the project page. The term begins on the day your investment is confirmed or the day balance is committed. The target return is an objective and is not guaranteed. At maturity our team approves the payout amount to your balance.\n\n## Transfers and balance\nDeposits and investment transfers are confirmed through secure checkout inside your client panel. Balance is credited only after your transfer is confirmed. Every balance movement is recorded in your ledger.\n\n## Withdrawals\nYou may request withdrawal of available balance to a digital wallet address you control. Our team reviews each request and completes approved withdrawals manually, recording the transaction reference in your panel.\n\n## Partnership commission\nCommission is credited under the published rates when an invited client investment is paid and activated, for the direct inviter only, one partnership layer. Commission can be reversed when the source investment is cancelled or refunded.",
        privacy: "## Information we collect\nAccount information such as your name, email address, country, phone number, wallet address and identity details you choose to submit for verification. Platform records such as deposits, investments, ledger entries, withdrawal requests, support messages and sign in sessions needed to operate your account securely.\n\n## How information is used\nInformation is used to operate your account, process secure transfers, settle investments, review withdrawals, answer support messages, prevent fraud and meet legal obligations.\n\n## Security\nPasswords are stored as strong one way hashes. Sessions use protected cookies. Checkout credentials are stored encrypted on the server and is never shown in full in the browser.\n\n## Sharing\nPersonal information is not sold. It is shared only with service providers needed to run the platform or when disclosure is required by law.\n\n## Your choices\nYou can update your profile in the client panel at any time. For access, correction or deletion requests, contact support.",
        risk: "## Capital is at risk\nInvestments involve risk. The value of a share project can fall and you may receive back less than the amount you invested. Only invest money you can afford to commit for the full term you choose.\n\n## Target returns are not guaranteed\nEach project publishes a target return for every term. A target is an objective based on the project plan. It is not a promise and not a guaranteed payout. At maturity our team reviews the project result and approves the settlement amount.\n\n## Liquidity and term commitment\nCapital committed to a project is normally held until the end of the chosen term. Early exit is not promised. The internal Exchange allows a client to list an active investment for transfer, and ownership moves only after team review. A buyer may not be found.\n\n## Transfer safety\nFollow the instructions shown inside your client panel exactly and send the exact amount shown. Sending to the wrong address can lose funds permanently. Balance is credited only after your transfer is confirmed.\n\n## Market reference prices\nThe stock market section is a watchlist with reference prices maintained by our team. Company names are shown for market reference only and do not imply affiliation or endorsement.\n\n## Regulation and advice\nNothing on this website is personal investment advice or a recommendation for your individual circumstances. You are responsible for confirming that using this platform is lawful where you live.",
      },
    },
    users: [], sessions: [], emailCodes: [], trustedDevices: [],
    ownerRecovery: { usedAt: "", attempts: 0, lockedUntil: "" },
    projects: [
      proj({ name: "Meridian Tower Residences", company: "Meridian Property Trust", ticker: "MTR", city: "London", sector: "Real Estate", country: "United Kingdom", image: "/images/residence.webp", featured: true, topListed: true, riskLevel: "Low", returnsByTerm: termReturns(1.8, 3.8, 5.8, 8, 10.4, 13),
        description: "Premium residential tower in a prime city district with long lease corporate tenants and professional building management. Capital funds acquisition and phased refurbishment of income producing units. Rental income is collected monthly and reported to investors through project updates." }),
      proj({ name: "Harbour View Commercial Building", company: "Northgate Estates Group", ticker: "HVCB", city: "Dubai", sector: "Real Estate", country: "United Arab Emirates", image: "/images/tower.jpg", featured: true, topListed: true, riskLevel: "Medium", returnsByTerm: termReturns(2, 4.2, 6.5, 9, 11.5, 14),
        description: "Grade A office and retail building in a waterfront business district. Anchor tenants hold multi year leases and service charges are managed by an established facilities team. The project targets steady rental yield with capital discipline at every term end." }),
      proj({ name: "Garden Court Apartment Portfolio", company: "Alder Living Partners", ticker: "GCAP", city: "Berlin", sector: "Real Estate", country: "Germany", image: "/images/skyline.webp", riskLevel: "Low", returnsByTerm: termReturns(1.6, 3.4, 5.2, 7.2, 9.4, 12),
        description: "A portfolio of modern apartment buildings in growing commuter districts. Occupancy is supported by employer demand and a dedicated letting team. Capital is allocated across several buildings so income does not depend on a single property." }),
      proj({ name: "City Centre Hotel and Residences", company: "Meridian Hospitality Group", ticker: "CCHR", city: "London", sector: "Hospitality", country: "United Kingdom", image: "/images/tower.jpg", riskLevel: "Medium", returnsByTerm: termReturns(2.1, 4.4, 6.8, 9.4, 12, 15),
        description: "Hotel rooms and serviced residences in a central business and leisure district. Revenue comes from nightly stays, corporate contracts and long stay residents. Professional operators manage pricing, staffing and guest services." }),
      proj({ name: "Alder General Hospital Expansion", company: "Alder Health Ventures", ticker: "AGHE", city: "Manchester", sector: "Healthcare", country: "United Kingdom", image: "/images/hospital.jpg", featured: true, topListed: true, riskLevel: "Low", returnsByTerm: termReturns(1.9, 4, 6.2, 8.6, 11, 13.5),
        description: "Expansion of a general hospital with new surgical suites, diagnostic imaging and outpatient clinics. Demand is supported by insurer contracts and regional patient flow. Capital is released in stages against construction and equipment milestones." }),
      proj({ name: "Nova Specialist Clinics Network", company: "Nova Care Holdings", ticker: "NSCN", city: "Singapore", sector: "Healthcare", country: "Singapore", image: "/images/hospital.jpg", riskLevel: "Medium", returnsByTerm: termReturns(2.2, 4.6, 7.1, 9.8, 12.6, 15.5),
        description: "A network of specialist clinics covering cardiology, orthopaedics and preventive health screening. Revenue is earned from consultations, procedures and corporate health programmes across established city locations." }),
      proj({ name: "MedBridge Diagnostics Centres", company: "MedBridge Health Group", ticker: "MBDC", city: "New York", sector: "Healthcare", country: "United States", image: "/images/trading-desk.jpg", riskLevel: "Medium", returnsByTerm: termReturns(2, 4.3, 6.6, 9.1, 11.8, 14.5),
        description: "Diagnostic centres providing laboratory testing, imaging and health assessments for hospitals, insurers and employers. Long term service contracts provide visibility on monthly revenue." }),
      proj({ name: "Saffron Table Restaurant Group", company: "Saffron Hospitality Holdings", ticker: "STRG", city: "Dubai", sector: "Hospitality", country: "United Arab Emirates", image: "/images/restaurant.jpg", featured: true, topListed: true, riskLevel: "Medium", returnsByTerm: termReturns(2.3, 4.8, 7.4, 10.2, 13.1, 16),
        description: "Premium restaurants in high footfall dining districts with private dining, events and delivery revenue. Central kitchen operations and trained service teams keep quality consistent across every location." }),
      proj({ name: "Azure Bay Resort and Dining", company: "Azure Hospitality Partners", ticker: "ABRD", city: "Malé", sector: "Hospitality", country: "Maldives", image: "/images/restaurant.jpg", riskLevel: "High", returnsByTerm: termReturns(2.6, 5.4, 8.3, 11.4, 14.6, 18),
        description: "Beach resort villas, restaurants and leisure facilities serving international holiday and celebration bookings. Revenue is seasonal and managed through advance reservations, tour partners and premium dining packages." }),
      proj({ name: "Global Clean Energy Share Project", company: "Northgate Energy Holdings", ticker: "GCEN", city: "Houston", sector: "Energy", country: "United States", image: "/images/skyline.webp", riskLevel: "Medium", returnsByTerm: termReturns(2, 4.2, 6.5, 9, 11.5, 14),
        description: "Capital is allocated across contracted solar and storage assets in North America and Europe. Revenue comes from long term power purchase agreements with utilities and large commercial buyers." }),
      proj({ name: "AI Infrastructure Growth Project", company: "Helios Compute Group", ticker: "AICG", city: "Austin", sector: "Technology", country: "United States", image: "/images/trading-desk.jpg", riskLevel: "High", returnsByTerm: termReturns(2.5, 5.2, 8, 11, 14, 17),
        description: "This project funds data centre capacity, graphics processing clusters and power infrastructure leased to enterprise clients under multi year contracts. Demand is driven by artificial intelligence workloads in cloud services and research." }),
    ],
    stocks: [
      stock("AAPL", "Apple Inc.", "NASDAQ", "Technology", 34243, 0.26, [336.2, 342.01, 341.54, 342.43]),
      stock("MSFT", "Microsoft Corporation", "NASDAQ", "Technology", 46021, 0.28, [458.76, 458.91, 460.21]),
      stock("NVDA", "NVIDIA Corporation", "NASDAQ", "Semiconductors", 14081, 4.36, [141.44, 134.93, 140.81]),
      stock("TSLA", "Tesla, Inc.", "NASDAQ", "Automotive", 39402, 0.47, [391.54, 392.16, 394.02]),
      stock("AMZN", "Amazon.com, Inc.", "NASDAQ", "Consumer", 27324, 0.15, [269.1, 272.83, 273.24]),
      stock("GOOGL", "Alphabet Inc.", "NASDAQ", "Technology", 28942, -0.17, [286.4, 289.92, 289.42]),
      stock("META", "Meta Platforms, Inc.", "NASDAQ", "Technology", 73022, -0.25, [722.6, 732.04, 730.22], "Menlo Park, United States", 7),
      stock("JPM", "JPMorgan Chase", "NYSE", "Banking", 0, 0, [], "New York, United States", 1),
      stock("BAC", "Bank of America", "NYSE", "Banking", 0, 0, [], "Charlotte, United States", 2),
      stock("GS", "Goldman Sachs", "NYSE", "Investment Banking", 0, 0, [], "New York, United States", 3),
      stock("MS", "Morgan Stanley", "NYSE", "Investment Banking", 0, 0, [], "New York, United States", 4),
      stock("V", "Visa", "NYSE", "Payments", 0, 0, [], "San Francisco, United States", 5),
      stock("MA", "Mastercard", "NYSE", "Payments", 0, 0, [], "Purchase, United States", 6),
      stock("BLK", "BlackRock", "NYSE", "Asset Management", 0, 0, [], "New York, United States", 7),
      stock("AXP", "American Express", "NYSE", "Financial Services", 0, 0, [], "New York, United States", 8),
      stock("C", "Citigroup", "NYSE", "Banking", 0, 0, [], "New York, United States", 9),
      stock("WFC", "Wells Fargo", "NYSE", "Banking", 0, 0, [], "San Francisco, United States", 10),
      stock("HSBC", "HSBC Holdings", "NYSE", "Banking", 0, 0, [], "London, United Kingdom", 11),
      stock("BRK.B", "Berkshire Hathaway", "NYSE", "Conglomerate", 0, 0, [], "Omaha, United States", 12),
    ],
    investments: [], payments: [], ledger: [], withdrawals: [], manualDeposits: [], exchange: [], commissions: [], tickets: [], spotlights: [], partners: [], loginHistory: [],
    notifications: [], updates: [], questions: [], announcements: [],
    faqs: [
      { id: "faq_1", q: "How do I start investing?", a: "Create a client account, choose a share project, pick a term from 1 month to 6 months, then confirm through secure checkout or invest from your balance. Your investment starts automatically once your transfer is confirmed." },
      { id: "faq_2", q: "Are returns guaranteed?", a: "No. Every project shows a target return set by our team. Target returns are not guaranteed and investing involves risk, including possible loss of capital." },
      { id: "faq_3", q: "When do I receive my money back?", a: "At the end of your chosen term your investment enters the settlement queue. After team review, principal plus any approved return is credited to your balance, and you can request a withdrawal." },
      { id: "faq_4", q: "What are the market prices on this site?", a: "The stock market section is a professional watchlist. Prices are reference prices maintained by our team and may differ from the live exchange price at the moment you view them. Listing a company does not imply any affiliation with that company." },
      { id: "faq_5", q: "How does the partnership commission work?", a: "Every client receives an invitation link and code. When an invited client investment is paid and activated, partnership commission is credited to the direct inviter only, one layer, at the percentage published in the client panel. Commission appears in the ledger and in the team page." },
      { id: "faq_6", q: "What is the minimum investment?", a: "Share projects start from 1000 dollars unless our team sets a different minimum on a project page. The project page always shows the exact minimum before you confirm." },
      { id: "faq_7", q: "How do withdrawals work?", a: "Submit a withdrawal request from your wallet with your crypto wallet address and your authenticator code. When email verification is switched on, a code sent to your email is also required. Our team reviews, approves and completes it manually, then records the transaction reference in your panel." },
    ],
    audit: [],
  };
}

export function normalizeState(raw: unknown): State {
  const seed = seedState();
  if (!raw || typeof raw !== "object") return seed;
  const s = raw as State;
  s.settings = { ...seed.settings, ...(s.settings || {}) };
  for (const k of ["users", "projects", "stocks", "investments", "payments", "ledger", "withdrawals", "manualDeposits", "exchange", "notifications", "updates", "questions", "announcements", "faqs", "audit", "sessions", "commissions", "tickets", "spotlights", "partners", "loginHistory", "emailCodes", "trustedDevices"] as const) {
    if (!Array.isArray(s[k])) (s as unknown as Record<string, unknown>)[k] = seed[k];
  }
  if (!s.settings.checkoutMode) s.settings.checkoutMode = "qr";
  if (s.settings.enableBep20 === undefined) s.settings.enableBep20 = true;
  if (s.settings.enableTrc20 === undefined) s.settings.enableTrc20 = true;
  if (!s.settings.paymentLifetimeMinutes) s.settings.paymentLifetimeMinutes = 60;
  if (!s.settings.minInvestmentCents) s.settings.minInvestmentCents = 100000;
  for (const pay of s.payments) {
    pay.network = pay.network || ""; pay.payCurrency = pay.payCurrency || "USDT";
    pay.payAmount = pay.payAmount || ""; pay.address = pay.address || "";
    pay.expiresAt = pay.expiresAt || ""; pay.txHash = pay.txHash || ""; pay.txDetails = pay.txDetails || ""; pay.reviewState = pay.reviewState || "";
  }
  if (!Array.isArray(s.settings.referralRates) || s.settings.referralRates.length !== 3) s.settings.referralRates = [8, 0, 0];
  if (typeof s.settings.profitUnlockDays !== "number" || s.settings.profitUnlockDays < 0) s.settings.profitUnlockDays = 7;
  if (typeof s.settings.invitationPartnershipPct !== "number") s.settings.invitationPartnershipPct = 8;
  for (const inv of s.investments) {
    if (typeof inv.profitMovedCents !== "number") inv.profitMovedCents = 0;
    if (inv.profitMovedAt === undefined) inv.profitMovedAt = "";
  }
  for (const pr of s.projects) {
    const seedProject = seed.projects.find((x) => x.ticker === pr.ticker);
    if (!pr.city) pr.city = seedProject?.city || "";
    if (pr.topListed === undefined) pr.topListed = Boolean(pr.featured || seedProject?.topListed);
  }
  for (const st of s.stocks) {
    if (st.location === undefined) st.location = st.country || "";
    if (typeof st.rankOrder !== "number") st.rankOrder = 100;
    if (st.visible === undefined) st.visible = true;
    if (st.listingChecked === undefined) st.listingChecked = false;
  }
  for (const seedStock of seed.stocks) {
    if (!s.stocks.some((x) => x.ticker === seedStock.ticker)) s.stocks.push(seedStock);
  }
  s.trustedDevices = (s.trustedDevices || []).filter((d) => d && d.expiresAt > new Date().toISOString());
  for (const u of s.users) {
    if (u.commissionOverride === undefined) u.commissionOverride = null;
    if (!Array.isArray(u.permissions)) u.permissions = u.role === "admin" ? ["all"] : [];
    if (u.rankingOptOut === undefined) u.rankingOptOut = false;
    if (!u.rankingDisplay) u.rankingDisplay = "name";
    if (u.rankingHidden === undefined) u.rankingHidden = false;
    if (u.totpSecretEnc === undefined) u.totpSecretEnc = "";
    if (u.totpEnabled === undefined) u.totpEnabled = false;
    if (!u.referralCode) u.referralCode = deriveReferralCode(s, u);
  }
  if (s.settings.resendKeyEnc === undefined) s.settings.resendKeyEnc = "";
  if (!s.ownerRecovery || typeof s.ownerRecovery !== "object") {
    s.ownerRecovery = { usedAt: "", attempts: 0, lockedUntil: "" };
  }
  s.ownerRecovery.usedAt = s.ownerRecovery.usedAt || "";
  s.ownerRecovery.attempts = Number(s.ownerRecovery.attempts) || 0;
  s.ownerRecovery.lockedUntil = s.ownerRecovery.lockedUntil || "";
  if (s.settings.emailFrom === undefined) s.settings.emailFrom = "";
  if (s.settings.emailVerificationEnabled === undefined) s.settings.emailVerificationEnabled = false;
  if (s.settings.oxapayEnabled === undefined) s.settings.oxapayEnabled = false;
  if (s.settings.manualDepositBep20Address === undefined) s.settings.manualDepositBep20Address = "";
  if (s.settings.manualDepositTrc20Address === undefined) s.settings.manualDepositTrc20Address = "";
  if (!s.settings.manualDepositInstructions) s.settings.manualDepositInstructions = seed.settings.manualDepositInstructions;
  for (const d of s.manualDeposits) {
    d.note = d.note || ""; d.decidedAt = d.decidedAt || "";
    d.decidedBy = d.decidedBy || ""; d.creditedAt = d.creditedAt || "";
  }
  const cutoff = Date.now() - 864e5;
  s.emailCodes = s.emailCodes.filter((c) => !c.usedAt && new Date(c.expiresAt).getTime() > cutoff);
  const seedSettings = seedState().settings;
  s.settings.aboutText = s.settings.aboutText || seedSettings.aboutText;
  if (!Array.isArray(s.settings.howSteps) || !s.settings.howSteps.length) s.settings.howSteps = seedSettings.howSteps;
  s.settings.footerText = s.settings.footerText || seedSettings.footerText;
  s.settings.socialLinks = { ...seedSettings.socialLinks, ...(s.settings.socialLinks || {}) };
  if (!Array.isArray(s.settings.sectors) || !s.settings.sectors.length) s.settings.sectors = seedSettings.sectors;
  if (s.settings.registrationEnabled === undefined) s.settings.registrationEnabled = true;
  if (s.settings.requireKycInvest === undefined) s.settings.requireKycInvest = false;
  s.settings.legalPages = { ...seedSettings.legalPages, ...(s.settings.legalPages || {}) };
  for (const pr of s.projects) if (typeof pr.sortOrder !== "number") pr.sortOrder = 100;
  if (s.settings.rankingEnabled === undefined) s.settings.rankingEnabled = true;
  if (!s.settings.rankingLimit) s.settings.rankingLimit = 10;
  for (const pr of s.projects) {
    if (!Array.isArray(pr.enabledTerms) || !pr.enabledTerms.length) pr.enabledTerms = [1, 2, 3, 4, 5, 6];
    pr.returnsByTerm = pr.returnsByTerm || {};
    for (const t of [1, 2, 3, 4, 5, 6]) if (typeof pr.returnsByTerm[String(t)] !== "number") pr.returnsByTerm[String(t)] = 0;
  }
  s._version = typeof s._version === "number" ? s._version : 1;
  return s;
}

export function investorRanking(state: State) {
  const totals = new Map<string, number>();
  for (const inv of state.investments) {
    if (inv.status === "active" || inv.status === "settled") {
      totals.set(inv.userId, (totals.get(inv.userId) || 0) + inv.amountCents);
    }
  }
  return state.users
    .filter((u) => u.role === "client" && !u.blocked && (totals.get(u.id) || 0) > 0)
    .map((u) => ({ user: u, totalCents: totals.get(u.id) || 0 }))
    .sort((a, b) => b.totalCents - a.totalCents);
}
export function initialsOf(name: string): string {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join("") || "VC";
}

/** Stable referral code for an existing account that has none yet. */
export function deriveReferralCode(state: State, user: User): string {
  const base = ("VC" + user.id.replace(/[^A-Za-z0-9]/g, "").toUpperCase()).slice(0, 10);
  let code = base;
  let n = 2;
  while (state.users.some((u) => u.id !== user.id && u.referralCode === code)) code = `${base}${n++}`;
  return code;
}

/**
 * Resolve a referral code or referral link to its owner. The owner admin code
 * is the first code on the platform and roots the chain for the first clients.
 * Client codes keep working exactly as before.
 */
export function findReferrer(state: State, input: string): User | undefined {
  let value = String(input || "").trim();
  const match = value.match(/ref=([A-Za-z0-9]+)/);
  if (match) value = match[1];
  const code = value.toUpperCase();
  if (!code) return undefined;
  return state.users.find((u) => u.referralCode === code && (u.role === "admin" || u.role === "client") && !u.blocked);
}

export const OTP_TTL_MS = 10 * 60e3;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 60e3;

function hashEquals(a: string, b: string): boolean {
  if (!a || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/**
 * Issue a fresh email code. Only the hash is stored. Issuing replaces any
 * earlier unused code for the same purpose and account, so an old code stops
 * working as soon as a new one is sent. Resends inside the cooldown are refused.
 */
export function issueEmailCode(
  state: State,
  input: { purpose: EmailCode["purpose"]; email: string; userId?: string; codeHash: string;
    pendingName?: string; pendingPassHash?: string; pendingReferredBy?: string },
  nowMs = Date.now(),
): EmailCode {
  const email = input.email.toLowerCase();
  const existing = state.emailCodes.find((c) => c.purpose === input.purpose && !c.usedAt &&
    (input.purpose === "withdraw" ? c.userId === (input.userId || "") : c.email === email));
  if (existing && nowMs - new Date(existing.lastSentAt).getTime() < OTP_RESEND_COOLDOWN_MS) {
    throw new Error("A code was sent recently. Please wait a minute before asking for a new code.");
  }
  state.emailCodes = state.emailCodes.filter((c) => c !== existing);
  const record: EmailCode = {
    id: uid("otp"), purpose: input.purpose, email, userId: input.userId || "",
    codeHash: input.codeHash,
    expiresAt: new Date(nowMs + OTP_TTL_MS).toISOString(),
    attempts: 0, createdAt: new Date(nowMs).toISOString(),
    lastSentAt: new Date(nowMs).toISOString(), usedAt: "",
    pendingName: input.pendingName || existing?.pendingName || "",
    pendingPassHash: input.pendingPassHash || existing?.pendingPassHash || "",
    pendingReferredBy: input.pendingReferredBy ?? existing?.pendingReferredBy ?? "",
  };
  state.emailCodes.unshift(record);
  return record;
}

export type OtpResult =
  | { ok: true; record: EmailCode }
  | { ok: false; error: string };

/**
 * Verify an email code by hash. Wrong codes count toward the attempt limit,
 * expired and exhausted codes are refused, and a correct code works once only.
 * The caller must persist state even when verification fails so attempts count.
 */
export function verifyEmailCode(
  state: State,
  input: { purpose: EmailCode["purpose"]; email: string; userId?: string; codeHash: string },
  nowMs = Date.now(),
): OtpResult {
  const email = input.email.toLowerCase();
  const record = state.emailCodes.find((c) => c.purpose === input.purpose && !c.usedAt &&
    (input.purpose === "withdraw" ? c.userId === (input.userId || "") && c.email === email : c.email === email));
  if (!record) return { ok: false, error: "No active code was found. Please ask for a new code." };
  if (new Date(record.expiresAt).getTime() <= nowMs) {
    record.usedAt = new Date(nowMs).toISOString();
    return { ok: false, error: "This code has expired. Please ask for a new code." };
  }
  if (record.attempts >= OTP_MAX_ATTEMPTS) {
    return { ok: false, error: "Too many incorrect codes. Please ask for a new code." };
  }
  if (!hashEquals(record.codeHash, input.codeHash)) {
    record.attempts += 1;
    return { ok: false, error: record.attempts >= OTP_MAX_ATTEMPTS
      ? "Too many incorrect codes. Please ask for a new code."
      : "The code is incorrect. Please check your email and try again." };
  }
  record.usedAt = new Date(nowMs).toISOString();
  return { ok: true, record };
}

export function emailVerificationRequired(state: State): boolean {
  return state.settings.emailVerificationEnabled === true;
}

/**
 * Create a withdrawal only after the required security checks pass. The
 * authenticator code is always required. The email code is required only
 * while email verification is switched on. Nothing is held and no record
 * is created when a required check fails.
 */
export function createWithdrawal(
  state: State, user: User,
  input: { amountCents: number; network: string; walletAddress: string;
    authenticatorOk: boolean; emailCodeOk: boolean },
): Withdrawal {
  if (!user.totpEnabled) throw new Error("Enable authenticator protection in the Security tab before requesting a withdrawal.");
  if (!input.authenticatorOk) throw new Error("The authenticator code is incorrect. No withdrawal was created.");
  if (emailVerificationRequired(state) && !input.emailCodeOk) throw new Error("The email code is incorrect or expired. No withdrawal was created.");
  if (input.amountCents < state.settings.minWithdrawCents) {
    throw new Error(`Minimum withdrawal is ${fmtUsd(state.settings.minWithdrawCents)}.`);
  }
  if (!input.walletAddress) throw new Error("Please add your wallet address first.");
  if (state.settings.requireKycWithdraw && user.kycStatus !== "approved") {
    throw new Error("Identity verification must be approved before withdrawal.");
  }
  const feeCents = Math.round((input.amountCents * state.settings.withdrawFeePct) / 100);
  if (user.balanceCents < input.amountCents + feeCents) {
    throw new Error("Your balance does not cover the amount plus fee.");
  }
  credit(state, user, -(input.amountCents + feeCents), "withdrawal_hold", "", "Withdrawal request placed");
  const withdrawal: Withdrawal = {
    id: uid("wd"), userId: user.id, amountCents: input.amountCents, feeCents,
    walletAddress: input.walletAddress, network: input.network,
    status: "pending", txHash: "", note: "", createdAt: nowIso(), decidedAt: "",
  };
  state.withdrawals.unshift(withdrawal);
  notify(state, user.id, "Withdrawal requested", `${fmtUsd(input.amountCents)} withdrawal is waiting for admin approval.`);
  return withdrawal;
}

/** OxaPay checkout is offered only while the owner toggle is on and a key is saved. */
export function gatewayCheckoutAvailable(state: State): boolean {
  return state.settings.oxapayEnabled === true && Boolean(state.settings.oxapayKeyEnc);
}

export function manualDepositAddress(state: State, network: string): string {
  return network === "TRC20"
    ? (state.settings.manualDepositTrc20Address || "").trim()
    : (state.settings.manualDepositBep20Address || "").trim();
}

/** Pasted wallet addresses often carry spaces or line breaks. Strip them all. */
export function normalizeDepositAddress(address: string): string {
  return String(address || "").replace(/\s+/g, "");
}

export function validDepositAddress(network: string, address: string): boolean {
  const value = normalizeDepositAddress(address);
  if (!value) return true;
  return network === "TRC20" ? /^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(value) : /^0x[0-9a-fA-F]{40}$/.test(value);
}

export function validTxHash(network: string, txHash: string): boolean {
  const value = txHash.trim();
  return network === "TRC20" ? /^[0-9a-fA-F]{64}$/.test(value) : /^0x[0-9a-fA-F]{64}$/.test(value);
}

/**
 * Client submits a manual deposit after sending USDT to the owner wallet.
 * Nothing is credited here. The owner approves from the deposit queue after
 * checking the transfer. A transaction hash can be submitted once only.
 */
export function submitManualDeposit(
  state: State, user: User,
  input: { amountCents: number; network: string; txHash: string },
): ManualDeposit {
  if (state.settings.maintenance) throw new Error("The platform is under maintenance. Please try again later.");
  const network = input.network === "TRC20" ? "TRC20" : "BEP20";
  if (!manualDepositAddress(state, network)) {
    throw new Error(`Manual deposit on USDT ${network} is not open yet. Please choose the other network or contact support.`);
  }
  if (!Number.isFinite(input.amountCents) || input.amountCents < state.settings.minDepositCents) {
    throw new Error(`Minimum deposit is ${fmtUsd(state.settings.minDepositCents)}.`);
  }
  const txHash = input.txHash.trim();
  if (!validTxHash(network, txHash)) {
    throw new Error(network === "TRC20"
      ? "Please enter the full 64 character transaction hash from your wallet."
      : "Please enter the full transaction hash starting with 0x from your wallet.");
  }
  const normalized = txHash.toLowerCase();
  const duplicate = state.manualDeposits.some((d) => d.txHash.toLowerCase() === normalized)
    || state.payments.some((p) => p.txHash && p.txHash.toLowerCase() === normalized);
  if (duplicate) throw new Error("This transaction hash was already submitted. Each transfer can be claimed once only.");
  const deposit: ManualDeposit = {
    id: uid("mdep"), userId: user.id, amountCents: Math.round(input.amountCents),
    network, txHash, status: "pending", note: "",
    createdAt: nowIso(), decidedAt: "", decidedBy: "", creditedAt: "",
  };
  state.manualDeposits.unshift(deposit);
  notify(state, user.id, "Deposit request received",
    `${fmtUsd(deposit.amountCents)} manual deposit on USDT ${network} is waiting for confirmation. Your wallet balance is credited after approval.`);
  audit(state, user.email, "manual_deposit_submit",
    `${deposit.id} ${fmtUsd(deposit.amountCents)} USDT ${network} transaction ${txHash}`);
  return deposit;
}

/**
 * Owner decision on a manual deposit. Approval credits the client wallet
 * exactly once through the ledger. Rejection credits nothing. A decided
 * deposit can never be decided again, so double approval is impossible.
 */
export function decideManualDeposit(
  state: State, actorEmail: string, depositId: string,
  decision: "approve" | "reject", note = "",
): ManualDeposit {
  const deposit = state.manualDeposits.find((d) => d.id === depositId);
  if (!deposit) throw new Error("Manual deposit not found.");
  if (deposit.status !== "pending") {
    throw new Error(`This deposit was already ${deposit.status}. It cannot be decided again.`);
  }
  const owner = state.users.find((u) => u.id === deposit.userId);
  if (!owner) throw new Error("Deposit client account not found.");
  if (decision === "reject" && !note.trim()) {
    throw new Error("Please write the reason for rejecting this deposit. The client will see it.");
  }
  deposit.decidedAt = nowIso();
  deposit.decidedBy = actorEmail;
  if (decision === "approve") {
    deposit.status = "approved";
    deposit.note = note.trim();
    deposit.creditedAt = nowIso();
    credit(state, owner, deposit.amountCents, "deposit_manual", deposit.id,
      `Manual deposit approved. USDT ${deposit.network} transaction ${deposit.txHash}`);
    notify(state, owner.id, "Deposit approved",
      `${fmtUsd(deposit.amountCents)} was added to your wallet balance. You can now buy shares from balance.`);
    payDepositPartnership(state, owner, deposit.amountCents, deposit.id);
    audit(state, actorEmail, "manual_deposit_approve",
      `${deposit.id} ${fmtUsd(deposit.amountCents)} credited to ${owner.email}. Transaction ${deposit.txHash}`);
    runAutoInvest(state, owner);
  } else {
    const reason = note.trim();
    deposit.status = "rejected";
    deposit.note = reason;
    notify(state, owner.id, "Deposit rejected",
      `Your ${fmtUsd(deposit.amountCents)} manual deposit was not approved. Reason: ${reason}`);
    audit(state, actorEmail, "manual_deposit_reject",
      `${deposit.id} ${fmtUsd(deposit.amountCents)} for ${owner.email} rejected. Reason: ${reason}`);
  }
  return deposit;
}
