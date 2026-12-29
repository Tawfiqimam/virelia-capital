import "server-only";
import { cookies } from "next/headers";
import { decryptSecret, hashToken } from "./security";
import { configuredSiteUrl } from "./site";
import { emailConfig } from "./email";
import { cleanFrontText, cleanInviteText } from "./frontText";
import { loadState, storageKind } from "./store";
import {
  clubTierFor, gatewayCheckoutAvailable, initialsOf, investorRanking, projectBackers, projectRaisedCents,
  transparencyStats, profitUnlockAt, type State, type User,
} from "./core";

export const SESSION_COOKIE = "virelia_session";

export async function currentUser(state?: State): Promise<{ state: State; user: User | null }> {
  const s = state ?? (await loadState());
  const token = (await cookies()).get(SESSION_COOKIE)?.value || "";
  if (!token) return { state: s, user: null };
  const session = s.sessions.find((x) => x.tokenHash === hashToken(token) && x.expiresAt > new Date().toISOString());
  const user = session ? s.users.find((u) => u.id === session.userId) ?? null : null;
  return { state: s, user: user && !user.blocked ? user : null };
}

export function checkOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try {
    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    return new URL(origin).host === host;
  } catch { return false; }
}

const hits = new Map<string, number[]>();
export function rateLimited(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  return arr.length > limit;
}
export const clientIp = (req: Request) =>
  (req.headers.get("x-forwarded-for") || "local").split(",")[0].trim();

export function rankingView(state: State) {
  if (!state.settings.rankingEnabled) return [];
  return investorRanking(state)
    .filter(({ user }) => !user.rankingOptOut && !user.rankingHidden)
    .slice(0, Math.max(1, Math.min(50, state.settings.rankingLimit || 10)))
    .map(({ user, totalCents }, idx) => ({
      rank: idx + 1,
      displayName: user.rankingDisplay === "initials" ? initialsOf(user.name) : user.name,
      country: user.country || "",
      tier: clubTierFor(state, user.id),
      totalCents,
    }));
}


const cleanList = <T extends object>(items: T[], fields: string[]): T[] =>
  items.map((item) => {
    const copy: Record<string, unknown> = { ...(item as Record<string, unknown>) };
    for (const field of fields) if (typeof copy[field] === "string") copy[field] = cleanFrontText(copy[field]);
    return copy as T;
  });

export function publicView(state: State) {
  const s = state.settings;
  const now = new Date().toISOString();
  return {
    settings: {
      siteName: cleanFrontText(s.siteName), logoText: cleanFrontText(s.logoText), tagline: cleanFrontText(s.tagline),
      heroTitle: cleanFrontText(s.heroTitle), heroSub: cleanFrontText(s.heroSub), heroImage: s.heroImage,
      supportEmail: s.supportEmail, minDepositCents: s.minDepositCents,
      minWithdrawCents: s.minWithdrawCents, withdrawFeePct: s.withdrawFeePct,
      maintenance: s.maintenance, minInvestmentCents: s.minInvestmentCents,
      referralEnabled: s.referralEnabled, referralRates: s.referralRates,
      referralMinInvestmentCents: s.referralMinInvestmentCents,
      profitUnlockDays: s.profitUnlockDays ?? 7, invitationPartnershipPct: s.invitationPartnershipPct ?? 8,
      checkoutMode: s.checkoutMode, enableBep20: s.enableBep20, enableTrc20: s.enableTrc20,
      paymentLifetimeMinutes: s.paymentLifetimeMinutes,
      aboutText: cleanFrontText(s.aboutText), howSteps: cleanList(s.howSteps, ["title", "text"]), footerText: cleanFrontText(s.footerText),
      socialLinks: s.socialLinks, sectors: s.sectors.map(cleanFrontText),
      registrationEnabled: s.registrationEnabled, legalPages: { terms: cleanFrontText(s.legalPages?.terms), privacy: cleanFrontText(s.legalPages?.privacy), risk: cleanFrontText(s.legalPages?.risk) }, rankingEnabled: s.rankingEnabled,
      clubTiers: cleanList(s.clubTiers, ["name"]),
      gatewayEnabled: s.oxapayEnabled === true,
      manualDepositOpen: Boolean((s.manualDepositBep20Address || '').trim() || (s.manualDepositTrc20Address || '').trim()),
      gatewayConfigured: gatewayCheckoutAvailable(state),
      emailConfigured: emailConfig(state).configured,
      emailVerificationEnabled: s.emailVerificationEnabled === true,
      sandbox: s.oxapaySandbox,
    },
    projects: cleanList(state.projects.filter((p) => p.status !== "draft" && p.status !== "archived").sort((a, b) => Number(b.topListed) - Number(a.topListed) || a.sortOrder - b.sortOrder).map((p) => ({
      ...p, raisedCents: projectRaisedCents(state, p.id), backers: projectBackers(state, p.id),
    })), ["name", "company", "sector", "country", "city", "description", "ticker"]),
    stocks: cleanList(state.stocks.filter((x) => x.status !== "draft" && x.status !== "archived" && x.visible !== false).sort((a, b) => (a.rankOrder || 100) - (b.rankOrder || 100)), ["company", "sector", "ticker", "location"]),
    faqs: cleanList(state.faqs, ["q", "a"]),
    announcements: cleanList(state.announcements.filter((a) => a.active && (!a.startsAt || a.startsAt <= now) && (!a.endsAt || a.endsAt >= now)), ["title", "body"]),
    updates: cleanList(state.updates.slice(0, 50), ["title", "body"]),
    questions: cleanList(state.questions.filter((q) => q.answer).slice(0, 100), ["userName", "question", "answer"]),
    stats: transparencyStats(state),
    topInvestors: rankingView(state),
    spotlights: cleanList(state.spotlights.filter((x) => x.published).sort((a, b) => a.sortOrder - b.sortOrder), ["name", "title", "quote", "country"]),
    partners: cleanList(state.partners.filter((x) => x.published).sort((a, b) => a.sortOrder - b.sortOrder), ["name", "description", "country"]),
    ownerSetupOpen: !state.users.some((u) => u.role === "admin"),
    storage: storageKind(),
  };
}

export function clientView(state: State, user: User) {
  const mine = state.investments.filter((i) => i.userId === user.id);
  const { passHash: _ph, totpSecretEnc: _ts, ...safeUser } = user; void _ts;
  void _ph;
  return {
    user: { ...safeUser, clubTier: clubTierFor(state, user.id) },
    investments: mine.map((i) => ({ ...i, profitUnlockAt: profitUnlockAt(state, i) })),
    trustedDeviceCount: state.trustedDevices.filter((d) => d.userId === user.id && d.expiresAt > new Date().toISOString()).length,
    payments: state.payments.filter((p) => p.userId === user.id).slice(0, 50),
    manualDeposits: state.manualDeposits.filter((d) => d.userId === user.id).slice(0, 50),
    manualDeposit: {
      bep20Address: (state.settings.manualDepositBep20Address || "").trim(),
      trc20Address: (state.settings.manualDepositTrc20Address || "").trim(),
      instructions: state.settings.manualDepositInstructions || "",
      minDepositCents: state.settings.minDepositCents,
    },
    ledger: state.ledger.filter((l) => l.userId === user.id).slice(0, 100).map((l) => ({ ...l, type: l.type === "referral_commission" ? "partnership_commission" : l.type, note: cleanInviteText(l.note) })),
    withdrawals: state.withdrawals.filter((w) => w.userId === user.id),
    notifications: state.notifications.filter((n) => n.userId === user.id).slice(0, 50).map((n) => ({ ...n, title: cleanInviteText(n.title), body: cleanInviteText(n.body) })),
    exchange: state.exchange.filter((e) => e.status === "listed" || e.sellerId === user.id || e.buyerId === user.id),
    questions: state.questions.filter((q) => q.userId === user.id),
    referrals: state.users.filter((u) => u.referredBy === user.id)
      .map((u) => ({ name: u.name, email: u.email.replace(/(.).+(@.+)/, "$1***$2"), joinedAt: u.createdAt, firstPaidDone: u.firstPaidDone })),
    team: teamTree(state, user.id, 1),
    teamCounts: [countLevel(state, user.id, 1)],
    upline: (() => { const up = state.users.find((u) => u.id === user.referredBy);
      return up ? { name: up.name, referralCode: up.referralCode } : null; })(),
    commissions: state.commissions.filter((c) => c.earnerId === user.id).slice(0, 100)
      .map((c) => ({ ...c, sourceEmail: state.users.find((u) => u.id === c.sourceUserId)?.email || "" })),
    tickets: state.tickets.filter((t) => t.userId === user.id),
    loginHistory: state.loginHistory.filter((l) => l.userId === user.id).slice(0, 20),
    topInvestors: rankingView(state),
    rankingPosition: (() => {
      const rows = investorRanking(state);
      const idx = rows.findIndex((r) => r.user.id === user.id);
      return idx >= 0 ? idx + 1 : null;
    })(),
    clubProgress: (() => {
      const total = state.investments
        .filter((i) => i.userId === user.id && i.status !== "cancelled")
        .reduce((sum, i) => sum + i.amountCents, 0);
      const tiers = [...state.settings.clubTiers].sort((a, b) => a.minInvestedCents - b.minInvestedCents);
      const next = tiers.find((t) => total < t.minInvestedCents) || null;
      const current = [...tiers].reverse().find((t) => total >= t.minInvestedCents) || tiers[0];
      return { totalInvestedCents: total, currentTier: current?.name || "Member",
        nextTier: next?.name || null, nextTierMinCents: next?.minInvestedCents || null,
        remainingCents: next ? next.minInvestedCents - total : 0,
        percent: next && current ? Math.min(100, Math.round(((total - current.minInvestedCents) / Math.max(1, next.minInvestedCents - current.minInvestedCents)) * 100)) : 100 };
    })(),
    totalCommissionCents: state.commissions
      .filter((c) => c.earnerId === user.id && c.status === "credited")
      .reduce((sum, c) => sum + c.amountCents, 0),
  };
}

function safeLast4(enc: string): string { try { return decryptSecret(enc).slice(-4); } catch { return ""; } }

type TeamNode = { id: string; name: string; email: string; referralCode: string; joinedAt: string; totalInvestedCents: number; children: TeamNode[] };
function teamTree(state: State, userId: string, depth: number): TeamNode[] {
  if (depth === 0) return [];
  return state.users.filter((u) => u.referredBy === userId).map((u) => ({
    id: u.id, name: u.name, email: u.email.replace(/(.).+(@.+)/, "$1***$2"),
    referralCode: u.referralCode, joinedAt: u.createdAt,
    totalInvestedCents: state.investments.filter((i) => i.userId === u.id && i.status !== "cancelled")
      .reduce((sum, i) => sum + i.amountCents, 0),
    children: teamTree(state, u.id, depth - 1),
  }));
}
function countLevel(state: State, userId: string, level: number): number {
  let frontier = [userId];
  for (let i = 0; i < level; i++) {
    frontier = state.users.filter((u) => frontier.includes(u.referredBy)).map((u) => u.id);
  }
  return frontier.length;
}

export function adminView(state: State) {
  const keyEnc = state.settings.oxapayKeyEnc;
  const resendEnc = state.settings.resendKeyEnc;
  const owner = state.users.find((u) => u.role === "admin");
  return {
    settings: { ...state.settings, oxapayKeyEnc: undefined, oxapayKeySet: Boolean(keyEnc), oxapayKeyMasked: keyEnc ? "Key saved ending " + safeLast4(keyEnc) : "",
      resendKeyEnc: undefined, resendKeySet: Boolean(resendEnc), resendKeyMasked: resendEnc ? "Key saved ending " + safeLast4(resendEnc) : "",
      emailConfigured: emailConfig(state).configured },
    ownerReferral: owner ? { name: owner.name, email: owner.email, referralCode: owner.referralCode } : null,
    users: state.users.map((u) => {
      const { passHash: _ph, totpSecretEnc: _ts, ...rest } = u; void _ph; void _ts;
      return { ...rest, clubTier: clubTierFor(state, u.id),
        totalInvestedCents: state.investments.filter((i) => i.userId === u.id && i.status !== "cancelled")
          .reduce((s, i) => s + i.amountCents, 0) };
    }),
    projects: state.projects.map((p) => ({ ...p, raisedCents: projectRaisedCents(state, p.id), backers: projectBackers(state, p.id) })),
    stocks: state.stocks,
    investments: state.investments.slice(0, 500),
    payments: state.payments.slice(0, 200),
    manualDeposits: state.manualDeposits.slice(0, 200).map((d) => {
      const client = state.users.find((u) => u.id === d.userId);
      return { ...d, clientName: client?.name || "", clientEmail: client?.email || d.userId };
    }),
    withdrawals: state.withdrawals.slice(0, 200),
    exchange: state.exchange,
    questions: state.questions.slice(0, 200),
    updates: state.updates.slice(0, 100),
    announcements: state.announcements,
    faqs: state.faqs,
    audit: state.audit.slice(0, 200),
    stats: transparencyStats(state),
    commissions: state.commissions.slice(0, 500),
    tickets: state.tickets.slice(0, 200),
    spotlights: state.spotlights, partners: state.partners,
    topInvestors: investorRanking(state).slice(0, 10).map(({ user, totalCents }) => ({
      id: user.id, name: user.name, email: user.email, country: user.country,
      tier: clubTierFor(state, user.id), totalCents,
      rankingOptOut: user.rankingOptOut, rankingHidden: user.rankingHidden,
    })),
    notifications: state.notifications.slice(0, 200).map((n) => ({ ...n, title: cleanInviteText(n.title), body: cleanInviteText(n.body) })),
    loginHistory: state.loginHistory.slice(0, 100),
    integrity: (() => {
      const ledgerByUser = new Map<string, number>();
      for (const entry of state.ledger) ledgerByUser.set(entry.userId, (ledgerByUser.get(entry.userId) || 0) + entry.amountCents);
      const mismatches = state.users
        .filter((u) => (ledgerByUser.get(u.id) || 0) !== u.balanceCents)
        .map((u) => ({ email: u.email, balanceCents: u.balanceCents, ledgerCents: ledgerByUser.get(u.id) || 0 }));
      return { checkedUsers: state.users.length, ledgerEntries: state.ledger.length, mismatches };
    })(),
    autoInvestRules: state.users.filter((u) => u.role === "client" && u.autoInvest?.enabled)
      .map((u) => ({ userId: u.id, email: u.email, name: u.name, balanceCents: u.balanceCents, rule: u.autoInvest })),
    queues: {
      kyc: state.users.filter((u) => u.kycStatus === "pending").length,
      withdrawals: state.withdrawals.filter((w) => w.status === "pending").length,
      manualDeposits: state.manualDeposits.filter((d) => d.status === "pending").length,
      settlements: state.investments.filter((i) => i.status === "active" && i.maturityAt <= new Date().toISOString()).length,
      support: state.tickets.filter((t) => t.status === "open").length,
      paymentsReview: state.payments.filter((pay) => pay.status === "paying" || pay.reviewState === "needs_review").length,
      questions: state.questions.filter((q) => !q.answer).length,
      exchange: state.exchange.filter((e) => e.status === "pending_approval").length,
    },
    referralStats: {
      perLevelCents: [1].map((level) => state.commissions
        .filter((c) => c.level === level && c.status === "credited")
        .reduce((sum, c) => sum + c.amountCents, 0)),
      topReferrers: state.users.filter((u) => u.role === "client" || u.role === "admin").map((u) => ({
        id: u.id, name: u.name, email: u.email, referralCode: u.referralCode,
        directReferrals: state.users.filter((x) => x.referredBy === u.id).length,
        teamSize: countLevel(state, u.id, 1),
        commissionCents: state.commissions.filter((c) => c.earnerId === u.id && c.status === "credited")
          .reduce((sum, c) => sum + c.amountCents, 0),
      })).sort((a, b) => b.commissionCents - a.commissionCents).slice(0, 10),
    },
    config: {
      configuredSiteUrl: configuredSiteUrl(),
      oxapayCallbackPath: "/api/oxapay/callback",
    },
    storage: storageKind(),
  };
}
