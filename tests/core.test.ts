import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
process.env.APP_SECRET = "unit-test-secret";
import {
  addMonths, applyPaidPayment, credit, monthlySchedule, seedState,
  startInvestment, targetReturnCents, transparencyStats, type Payment, type User,
} from "../src/lib/core";
import { encryptSecret, decryptSecret, hashPassword, newTotpSecret, strongPassword, totpCode, verifyOxapayHmac, verifyPassword, verifyTotp } from "../src/lib/security";

function client(state: ReturnType<typeof seedState>): User {
  const u: User = {
    id: "usr_test", name: "Test Client", email: "client@example.com", passHash: "x",
    role: "client", balanceCents: 0, blocked: false, kycStatus: "none",
    country: "", phone: "", walletAddress: "", idNumber: "",
    referralCode: "TESTCODE", referredBy: "", firstPaidDone: false, commissionOverride: null, watchlist: [],
    autoInvest: { enabled: false, amountCents: 0, termMonths: 1, sector: "", maxRisk: "Medium", consentedAt: "" },
    createdAt: new Date().toISOString(),
  };
  state.users.push(u);
  return u;
}

describe("money and dates", () => {
  it("calculates target return in cents", () => {
    expect(targetReturnCents(100000, 6.5)).toBe(6500);
  });
  it("adds calendar months with month end clamp", () => {
    expect(addMonths("2026-01-31T00:00:00.000Z", 1).slice(0, 10)).toBe("2026-02-28");
    expect(addMonths("2026-12-23T00:00:00.000Z", 12).slice(0, 10)).toBe("2027-12-23");
  });
  it("monthly schedule sums to expected return", () => {
    const state = seedState();
    const user = client(state);
    const inv = startInvestment(state, user, state.projects[0], 100001, 3, "balance");
    const rows = monthlySchedule(inv);
    expect(rows).toHaveLength(3);
    expect(rows.reduce((s, r) => s + r.expectedCents, 0)).toBe(inv.expectedReturnCents);
  });
});

describe("ledger", () => {
  it("tracks running balance", () => {
    const state = seedState();
    const user = client(state);
    credit(state, user, 50000, "deposit_oxapay", "pay_1", "Deposit");
    credit(state, user, -20000, "investment", "prj_1", "Invest");
    expect(user.balanceCents).toBe(30000);
    expect(state.ledger[0].balanceAfterCents).toBe(30000);
    expect(state.ledger[1].balanceAfterCents).toBe(50000);
  });
});

describe("oxapay paid handling", () => {
  it("credits deposit and starts investment exactly once", () => {
    const state = seedState();
    const user = client(state);
    const payment: Payment = {
      id: "pay_test", userId: user.id, kind: "investment", amountCents: 100000,
      projectId: state.projects[0].id, termMonths: 1, status: "pending",
      trackId: "track1", paymentUrl: "", sandbox: true, network: "BEP20",
      payCurrency: "USDT", payAmount: "1000", address: "0xabc", expiresAt: "", txHash: "", txDetails: "",
      createdAt: new Date().toISOString(), paidAt: "", appliedAt: "", rawStatus: "",
    };
    state.payments.push(payment);
    expect(applyPaidPayment(state, payment, "2026-12-23T10:00:00.000Z")).toBe(true);
    expect(user.balanceCents).toBe(0);
    expect(state.investments).toHaveLength(1);
    expect(state.investments[0].startAt).toBe("2026-12-23T10:00:00.000Z");
    expect(state.investments[0].maturityAt.slice(0, 10)).toBe("2027-01-23");
    // Webhook retry must not double credit or double start.
    expect(applyPaidPayment(state, payment)).toBe(false);
    expect(user.balanceCents).toBe(0);
    expect(state.investments).toHaveLength(1);
    expect(state.ledger).toHaveLength(2);
  });
  it("deposit credits balance once", () => {
    const state = seedState();
    const user = client(state);
    const payment: Payment = {
      id: "pay_dep", userId: user.id, kind: "deposit", amountCents: 25000,
      projectId: "", termMonths: 1, status: "paying", trackId: "t2",
      paymentUrl: "", sandbox: true, network: "TRC20", payCurrency: "USDT",
      payAmount: "250", address: "Txyz", expiresAt: "", txHash: "", txDetails: "",
      createdAt: new Date().toISOString(),
      paidAt: "", appliedAt: "", rawStatus: "Paying",
    };
    state.payments.push(payment);
    applyPaidPayment(state, payment);
    applyPaidPayment(state, payment);
    expect(user.balanceCents).toBe(25000);
  });
});

describe("security", () => {
  it("verifies oxapay hmac sha512 of raw body", () => {
    const raw = JSON.stringify({ order_id: "pay_test", status: "Paid" });
    const key = "merchant-key-for-test";
    const sig = crypto.createHmac("sha512", key).update(raw).digest("hex");
    expect(verifyOxapayHmac(raw, key, sig)).toBe(true);
    expect(verifyOxapayHmac(raw, key, sig.replace(/.$/, "0"))).toBe(false);
    expect(verifyOxapayHmac(raw + " ", key, sig)).toBe(false);
  });
  it("encrypts and decrypts the merchant key", () => {
    const enc = encryptSecret("oxapay-secret-value");
    expect(enc).not.toContain("oxapay-secret-value");
    expect(decryptSecret(enc)).toBe("oxapay-secret-value");
  });
  it("hashes passwords with scrypt", () => {
    const hash = hashPassword("correct horse battery");
    expect(verifyPassword("correct horse battery", hash)).toBe(true);
    expect(verifyPassword("wrong password", hash)).toBe(false);
  });
});

describe("transparency", () => {
  it("reports only real recorded numbers", () => {
    const state = seedState();
    const stats = transparencyStats(state);
    expect(stats.totalInvestedCents).toBe(0);
    expect(stats.registeredClients).toBe(0);
    expect(stats.activeProjects).toBe(state.projects.filter((p) => p.status === "open").length);
  });
});

describe("referral commission chain", () => {
  it("pays three upline levels and reverses on cancel", async () => {
    const { reverseCommissions } = await import("../src/lib/core");
    const state = seedState();
    const mk = (id: string, referredBy: string) => {
      const u = client(state);
      u.id = id; u.email = id + "@example.com"; u.referredBy = referredBy;
      return u;
    };
    const top = mk("usr_top", "");
    const mid = mk("usr_mid", top.id);
    const direct = mk("usr_direct", mid.id);
    const investor = mk("usr_investor", direct.id);
    const inv = startInvestment(state, investor, state.projects[0], 100000, 3, "oxapay");
    expect(state.commissions).toHaveLength(3);
    expect(direct.balanceCents).toBe(5000);
    expect(mid.balanceCents).toBe(3000);
    expect(top.balanceCents).toBe(2000);
    reverseCommissions(state, inv);
    expect(direct.balanceCents).toBe(0);
    expect(mid.balanceCents).toBe(0);
    expect(top.balanceCents).toBe(0);
    expect(state.commissions.every((c) => c.status === "reversed")).toBe(true);
  });
  it("authenticator codes verify and wrong codes are rejected", () => {
    const secret = newTotpSecret();
    expect(verifyTotp(secret, totpCode(secret))).toBe(true);
    expect(verifyTotp(secret, "000000")).toBe(totpCode(secret) === "000000");
    expect(verifyTotp(secret, "12")).toBe(false);
  });
  it("strong password policy needs length letters and numbers", () => {
    expect(strongPassword("short1")).toBe(false);
    expect(strongPassword("onlyletterslong")).toBe(false);
    expect(strongPassword("12345678901")).toBe(false);
    expect(strongPassword("strongpass123")).toBe(true);
  });
  it("seed catalogue is led by real estate, healthcare and hospitality from 1000 dollars", () => {
    const state = seedState();
    const focus = state.projects.filter((p) => ["Real Estate", "Healthcare", "Hospitality"].includes(p.sector));
    expect(focus.length).toBeGreaterThan(state.projects.length / 2);
    expect(state.projects.every((p) => p.minCents >= 100000)).toBe(true);
    expect(state.settings.minDepositCents).toBe(100000);
    expect(state.projects.every((p) => p.enabledTerms.every((t) => t >= 1 && t <= 6))).toBe(true);
  });
});

describe("stable seed identity", () => {
  it("produces identical seed ids on every call and resolves a project by id", () => {
    const a = seedState();
    const b = seedState();
    expect(b.projects.map((p) => p.id)).toEqual(a.projects.map((p) => p.id));
    expect(b.stocks.map((s) => s.id)).toEqual(a.stocks.map((s) => s.id));
    expect(b.faqs.map((f) => f.id)).toEqual(a.faqs.map((f) => f.id));
    const first = a.projects[0];
    expect(b.projects.find((p) => p.id === first.id)?.name).toBe(first.name);
  });
});
