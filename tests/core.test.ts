import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
process.env.APP_SECRET = "unit-test-secret";
import {
  addMonths, applyPaidPayment, createWithdrawal, credit, decideManualDeposit, emailVerificationRequired, findReferrer, gatewayCheckoutAvailable, issueEmailCode,
  monthlySchedule, normalizeDepositAddress, normalizeState, seedState, startInvestment, submitManualDeposit, targetReturnCents,
  transparencyStats, validDepositAddress, verifyEmailCode, type Payment, type User,
} from "../src/lib/core";
import { applyOwnerRecovery } from "../src/lib/ownerRecovery";
import { encryptSecret, decryptSecret, hashOtp, hashPassword, newOtpCode, newTotpSecret, strongPassword, totpCode, verifyOxapayHmac, verifyPassword, verifyTotp } from "../src/lib/security";

function client(state: ReturnType<typeof seedState>): User {
  const u: User = {
    id: "usr_test", name: "Test Client", email: "client@example.com", passHash: "x",
    role: "client", balanceCents: 0, blocked: false, kycStatus: "none", permissions: [],
    rankingOptOut: false, rankingDisplay: "name", rankingHidden: false, totpSecretEnc: "", totpEnabled: false,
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
      createdAt: new Date().toISOString(), paidAt: "", appliedAt: "", rawStatus: "", reviewState: "",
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

describe("direct invitation partnership", () => {
  it("pays direct inviter only, one layer, and reverses on cancel", async () => {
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
    expect(state.commissions).toHaveLength(1);
    expect(direct.balanceCents).toBe(8000);
    expect(mid.balanceCents).toBe(0);
    expect(top.balanceCents).toBe(0);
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

describe("email verification codes", () => {
  const t0 = Date.parse("2026-12-24T10:00:00.000Z");
  it("stores only a hash and accepts the correct code once", () => {
    const state = seedState();
    const code = newOtpCode();
    expect(code).toMatch(/^\d{6}$/);
    const record = issueEmailCode(state, {
      purpose: "register", email: "new@example.com",
      codeHash: hashOtp(code, "register", "new@example.com"),
      pendingName: "New Client", pendingPassHash: "hash", pendingReferredBy: "",
    }, t0);
    expect(record.codeHash).not.toContain(code);
    expect(JSON.stringify(state.emailCodes)).not.toContain(`"${code}"`);
    const ok = verifyEmailCode(state, {
      purpose: "register", email: "new@example.com",
      codeHash: hashOtp(code, "register", "new@example.com"),
    }, t0 + 60e3);
    expect(ok.ok).toBe(true);
    const again = verifyEmailCode(state, {
      purpose: "register", email: "new@example.com",
      codeHash: hashOtp(code, "register", "new@example.com"),
    }, t0 + 70e3);
    expect(again.ok).toBe(false);
  });
  it("rejects wrong codes, counts attempts and locks after the limit", () => {
    const state = seedState();
    issueEmailCode(state, {
      purpose: "register", email: "a@example.com",
      codeHash: hashOtp("123456", "register", "a@example.com"),
    }, t0);
    for (let i = 0; i < 5; i++) {
      const wrong = verifyEmailCode(state, {
        purpose: "register", email: "a@example.com",
        codeHash: hashOtp("999999", "register", "a@example.com"),
      }, t0 + i * 1000);
      expect(wrong.ok).toBe(false);
    }
    expect(state.emailCodes[0].attempts).toBe(5);
    const correct = verifyEmailCode(state, {
      purpose: "register", email: "a@example.com",
      codeHash: hashOtp("123456", "register", "a@example.com"),
    }, t0 + 10000);
    expect(correct.ok).toBe(false);
  });
  it("expires codes after ten minutes", () => {
    const state = seedState();
    issueEmailCode(state, {
      purpose: "withdraw", email: "b@example.com", userId: "usr_b",
      codeHash: hashOtp("123456", "withdraw", "usr_b"),
    }, t0);
    const late = verifyEmailCode(state, {
      purpose: "withdraw", email: "b@example.com", userId: "usr_b",
      codeHash: hashOtp("123456", "withdraw", "usr_b"),
    }, t0 + 10 * 60e3 + 1);
    expect(late.ok).toBe(false);
  });
  it("enforces resend cooldown and a new code replaces the old one", () => {
    const state = seedState();
    issueEmailCode(state, {
      purpose: "register", email: "c@example.com",
      codeHash: hashOtp("111111", "register", "c@example.com"),
      pendingName: "Client C", pendingPassHash: "hash",
    }, t0);
    expect(() => issueEmailCode(state, {
      purpose: "register", email: "c@example.com",
      codeHash: hashOtp("222222", "register", "c@example.com"),
    }, t0 + 30e3)).toThrow(/wait a minute/);
    const fresh = issueEmailCode(state, {
      purpose: "register", email: "c@example.com",
      codeHash: hashOtp("222222", "register", "c@example.com"),
    }, t0 + 61e3);
    expect(fresh.pendingName).toBe("Client C");
    expect(verifyEmailCode(state, {
      purpose: "register", email: "c@example.com",
      codeHash: hashOtp("111111", "register", "c@example.com"),
    }, t0 + 62e3).ok).toBe(false);
    expect(verifyEmailCode(state, {
      purpose: "register", email: "c@example.com",
      codeHash: hashOtp("222222", "register", "c@example.com"),
    }, t0 + 63e3).ok).toBe(true);
  });
  it("binds the hash to purpose and account", () => {
    expect(hashOtp("123456", "register", "a@example.com"))
      .not.toBe(hashOtp("123456", "withdraw", "a@example.com"));
    expect(hashOtp("123456", "register", "a@example.com"))
      .not.toBe(hashOtp("123456", "register", "b@example.com"));
  });
});

describe("owner first referral code", () => {
  it("accepts the owner code as chain root and pays the owner level one", () => {
    const state = seedState();
    const owner = client(state);
    owner.id = "usr_owner"; owner.role = "admin"; owner.email = "owner@example.com";
    owner.referralCode = "OWNER123";
    const member = client(state);
    member.id = "usr_member"; member.email = "member@example.com"; member.referralCode = "MEMBER12";
    expect(findReferrer(state, "OWNER123")?.id).toBe("usr_owner");
    expect(findReferrer(state, "https://virelia-capital.vercel.app/register?ref=OWNER123")?.id).toBe("usr_owner");
    expect(findReferrer(state, "member12")?.id).toBe("usr_member");
    expect(findReferrer(state, "NOTREAL1")).toBeUndefined();
    const investor = client(state);
    investor.id = "usr_first"; investor.email = "first@example.com";
    investor.referredBy = findReferrer(state, "OWNER123")?.id || "";
    startInvestment(state, investor, state.projects[0], 100000, 3, "oxapay");
    expect(owner.balanceCents).toBe(8000);
    expect(state.commissions[0].earnerId).toBe("usr_owner");
    expect(state.commissions[0].level).toBe(1);
  });
});

describe("withdrawal double verification", () => {
  function funded() {
    const state = seedState();
    state.settings.emailVerificationEnabled = true;
    const user = client(state);
    user.balanceCents = 200000;
    user.totpEnabled = true;
    return { state, user };
  }
  it("creates nothing when either code check fails", () => {
    const { state, user } = funded();
    expect(() => createWithdrawal(state, user, {
      amountCents: 100000, network: "USDT BEP20", walletAddress: "0xabc",
      authenticatorOk: false, emailCodeOk: true,
    })).toThrow(/authenticator code is incorrect/);
    expect(() => createWithdrawal(state, user, {
      amountCents: 100000, network: "USDT BEP20", walletAddress: "0xabc",
      authenticatorOk: true, emailCodeOk: false,
    })).toThrow(/email code is incorrect/);
    expect(state.withdrawals).toHaveLength(0);
    expect(user.balanceCents).toBe(200000);
    expect(state.ledger).toHaveLength(0);
  });
  it("requires authenticator enabled and holds funds only when both pass", () => {
    const { state, user } = funded();
    user.totpEnabled = false;
    expect(() => createWithdrawal(state, user, {
      amountCents: 100000, network: "USDT TRC20", walletAddress: "Txyz",
      authenticatorOk: true, emailCodeOk: true,
    })).toThrow(/Enable authenticator/);
    user.totpEnabled = true;
    const w = createWithdrawal(state, user, {
      amountCents: 100000, network: "USDT TRC20", walletAddress: "Txyz",
      authenticatorOk: true, emailCodeOk: true,
    });
    expect(w.status).toBe("pending");
    expect(w.network).toBe("USDT TRC20");
    expect(user.balanceCents).toBe(200000 - 100000 - w.feeCents);
  });
});

describe("email verification toggle", () => {
  it("defaults off, migrates old state off and preserves an admin choice", () => {
    expect(seedState().settings.emailVerificationEnabled).toBe(false);
    expect(emailVerificationRequired(seedState())).toBe(false);
    const old = JSON.parse(JSON.stringify(seedState()));
    delete old.settings.emailVerificationEnabled;
    expect(normalizeState(old).settings.emailVerificationEnabled).toBe(false);
    const on = JSON.parse(JSON.stringify(seedState()));
    on.settings.emailVerificationEnabled = true;
    expect(normalizeState(on).settings.emailVerificationEnabled).toBe(true);
    expect(emailVerificationRequired(normalizeState(on))).toBe(true);
  });
  it("withdrawal needs authenticator only while off and both codes while on", () => {
    const state = seedState();
    const user = client(state);
    user.balanceCents = 300000;
    user.totpEnabled = true;
    expect(() => createWithdrawal(state, user, {
      amountCents: 100000, network: "USDT BEP20", walletAddress: "0xabc",
      authenticatorOk: false, emailCodeOk: false,
    })).toThrow(/authenticator code is incorrect/);
    const w = createWithdrawal(state, user, {
      amountCents: 100000, network: "USDT BEP20", walletAddress: "0xabc",
      authenticatorOk: true, emailCodeOk: false,
    });
    expect(w.status).toBe("pending");
    state.settings.emailVerificationEnabled = true;
    expect(() => createWithdrawal(state, user, {
      amountCents: 100000, network: "USDT BEP20", walletAddress: "0xabc",
      authenticatorOk: true, emailCodeOk: false,
    })).toThrow(/email code is incorrect/);
    expect(state.withdrawals).toHaveLength(1);
  });
});

describe("state migration", () => {
  it("adds email fields and backfills an owner referral code without data loss", () => {
    const old = JSON.parse(JSON.stringify(seedState()));
    delete old.emailCodes;
    delete old.settings.resendKeyEnc;
    delete old.settings.emailFrom;
    delete old.settings.emailVerificationEnabled;
    old.users = [{
      id: "usr_owner99", name: "Owner", email: "owner@example.com", passHash: "x",
      role: "admin", balanceCents: 12345, blocked: false, kycStatus: "none",
      country: "", phone: "", walletAddress: "", idNumber: "", referralCode: "",
      referredBy: "", firstPaidDone: false, commissionOverride: null, watchlist: [],
      autoInvest: { enabled: false, amountCents: 0, termMonths: 1, sector: "", maxRisk: "Medium", consentedAt: "" },
      createdAt: new Date().toISOString(),
    }];
    const migrated = normalizeState(old);
    expect(migrated.emailCodes).toEqual([]);
    expect(migrated.settings.resendKeyEnc).toBe("");
    expect(migrated.settings.emailFrom).toBe("");
    expect(migrated.settings.emailVerificationEnabled).toBe(false);
    expect(migrated.users[0].balanceCents).toBe(12345);
    expect(migrated.users[0].referralCode.length).toBeGreaterThan(4);
    expect(findReferrer(migrated, migrated.users[0].referralCode)?.id).toBe("usr_owner99");
    const again = normalizeState(JSON.parse(JSON.stringify(migrated)));
    expect(again.users[0].referralCode).toBe(migrated.users[0].referralCode);
  });
});

describe("front text cleanup", () => {
  it("removes internal and checkout network wording from stored front content", async () => {
    const { cleanFrontText } = await import("../src/lib/frontText");
    const cleaned = cleanFrontText(
      "Pay with USDT on BEP20 or TRC20 through OxaPay. The admin approves payment after admin approval. Admin Panel payment USDT OxaPay admin",
    );
    expect(cleaned).not.toMatch(/admin|oxapay|payment|usdt|trc20|bep20/i);
    expect(cleaned).toContain("secure checkout");
    expect(cleaned).toContain("our team");
  });
});

describe("wallet balance purchase", () => {
  it("deposit credits wallet, balance buy deducts and pays commission", () => {
    const state = seedState();
    const referrer = client(state); referrer.id = "usr_ref"; referrer.email = "ref@example.com";
    const buyer = client(state); buyer.id = "usr_buyer"; buyer.email = "buyer@example.com"; buyer.referredBy = referrer.id;
    credit(state, buyer, 150000, "deposit_oxapay", "pay_dep", "Deposit confirmed");
    expect(buyer.balanceCents).toBe(150000);
    credit(state, buyer, -100000, "investment", state.projects[0].id, "Invested from wallet balance");
    const inv = startInvestment(state, buyer, state.projects[0], 100000, 3, "balance");
    expect(buyer.balanceCents).toBe(50000);
    expect(inv.status).toBe("active");
    expect(referrer.balanceCents).toBe(8000);
    expect(state.commissions).toHaveLength(1);
    expect(state.ledger.some((l) => l.type === "investment" && l.amountCents === -100000)).toBe(true);
  });
  it("insufficient wallet balance cannot cover the purchase amount", () => {
    const state = seedState();
    const buyer = client(state);
    credit(state, buyer, 40000, "deposit_oxapay", "pay_dep2", "Deposit confirmed");
    expect(buyer.balanceCents).toBeLessThan(100000);
    expect(100000 - buyer.balanceCents).toBe(60000);
  });
});

describe("manual deposit and gateway toggle", () => {
  const bepHash = "0x" + "a".repeat(64);
  const trcHash = "b".repeat(64);
  function manualState() {
    const state = seedState();
    state.settings.manualDepositBep20Address = "0x" + "1".repeat(40);
    state.settings.manualDepositTrc20Address = "T" + "2".repeat(33);
    return state;
  }
  it("gateway checkout stays hidden while the toggle is off, even with a saved key", () => {
    const state = seedState();
    expect(state.settings.oxapayEnabled).toBe(false);
    expect(gatewayCheckoutAvailable(state)).toBe(false);
    state.settings.oxapayKeyEnc = "encrypted-key";
    expect(gatewayCheckoutAvailable(state)).toBe(false);
    state.settings.oxapayEnabled = true;
    expect(gatewayCheckoutAvailable(state)).toBe(true);
    state.settings.oxapayKeyEnc = "";
    expect(gatewayCheckoutAvailable(state)).toBe(false);
    const old = JSON.parse(JSON.stringify(seedState()));
    delete old.settings.oxapayEnabled;
    delete old.manualDeposits;
    const migrated = normalizeState(old);
    expect(migrated.settings.oxapayEnabled).toBe(false);
    expect(migrated.manualDeposits).toEqual([]);
    expect(migrated.settings.manualDepositBep20Address).toBe("");
  });
  it("manual deposit submit creates a pending request and credits nothing yet", () => {
    const state = manualState();
    const user = client(state);
    const deposit = submitManualDeposit(state, user, { amountCents: 100000, network: "BEP20", txHash: bepHash });
    expect(deposit.status).toBe("pending");
    expect(user.balanceCents).toBe(0);
    expect(state.ledger).toHaveLength(0);
    expect(state.notifications.some((n) => n.title === "Deposit request received")).toBe(true);
  });
  it("duplicate transaction hash is blocked across clients and letter case", () => {
    const state = manualState();
    const first = client(state);
    const second = client(state); second.id = "usr_second"; second.email = "second@example.com";
    submitManualDeposit(state, first, { amountCents: 100000, network: "TRC20", txHash: trcHash });
    expect(() => submitManualDeposit(state, second, { amountCents: 100000, network: "TRC20", txHash: trcHash.toUpperCase() }))
      .toThrow(/already submitted/);
    expect(state.manualDeposits).toHaveLength(1);
  });
  it("invalid amount, hash and closed network are refused", () => {
    const state = manualState();
    const user = client(state);
    expect(() => submitManualDeposit(state, user, { amountCents: 500, network: "BEP20", txHash: bepHash }))
      .toThrow(/Minimum deposit/);
    expect(() => submitManualDeposit(state, user, { amountCents: 100000, network: "BEP20", txHash: "not-a-hash" }))
      .toThrow(/transaction hash/);
    state.settings.manualDepositTrc20Address = "";
    expect(() => submitManualDeposit(state, user, { amountCents: 100000, network: "TRC20", txHash: trcHash }))
      .toThrow(/not open yet/);
    expect(state.manualDeposits).toHaveLength(0);
  });
  it("approve credits the wallet exactly once and double approve is blocked", () => {
    const state = manualState();
    const user = client(state);
    const deposit = submitManualDeposit(state, user, { amountCents: 150000, network: "BEP20", txHash: bepHash });
    const decided = decideManualDeposit(state, "owner@example.com", deposit.id, "approve");
    expect(decided.status).toBe("approved");
    expect(user.balanceCents).toBe(150000);
    expect(state.ledger).toHaveLength(1);
    expect(state.ledger[0].type).toBe("deposit_manual");
    expect(state.ledger[0].balanceAfterCents).toBe(150000);
    expect(state.audit.some((a) => a.action === "manual_deposit_approve")).toBe(true);
    expect(() => decideManualDeposit(state, "owner@example.com", deposit.id, "approve"))
      .toThrow(/already approved/);
    expect(user.balanceCents).toBe(150000);
    expect(state.ledger).toHaveLength(1);
    // Balance buy works after approval.
    credit(state, user, -100000, "investment", state.projects[0].id, "Invested from wallet balance");
    const inv = startInvestment(state, user, state.projects[0], 100000, 2, "balance");
    expect(inv.status).toBe("active");
    expect(user.balanceCents).toBe(50000);
  });
  it("reject credits nothing, needs a reason and notifies the client", () => {
    const state = manualState();
    const user = client(state);
    const deposit = submitManualDeposit(state, user, { amountCents: 100000, network: "TRC20", txHash: trcHash });
    expect(() => decideManualDeposit(state, "owner@example.com", deposit.id, "reject", ""))
      .toThrow(/reason/);
    expect(deposit.status).toBe("pending");
    const decided = decideManualDeposit(state, "owner@example.com", deposit.id, "reject", "Amount received was lower than submitted.");
    expect(decided.status).toBe("rejected");
    expect(user.balanceCents).toBe(0);
    expect(state.ledger).toHaveLength(0);
    expect(state.notifications.some((n) => n.title === "Deposit rejected" && n.body.includes("lower than submitted"))).toBe(true);
    expect(() => decideManualDeposit(state, "owner@example.com", deposit.id, "approve"))
      .toThrow(/already rejected/);
  });
});

describe("settings deposit address save validation", () => {
  it("accepts valid BEP20 and TRC20 addresses and empty fields", () => {
    expect(validDepositAddress("BEP20", "0x" + "aB".repeat(20))).toBe(true);
    expect(validDepositAddress("TRC20", "T" + "9".repeat(33))).toBe(true);
    expect(validDepositAddress("BEP20", "")).toBe(true);
    expect(validDepositAddress("TRC20", "   ")).toBe(true);
  });
  it("strips pasted spaces and line breaks before validating", () => {
    const bep20 = "0x" + "1".repeat(40);
    const trc20 = "T" + "2".repeat(33);
    expect(normalizeDepositAddress(`  ${bep20.slice(0, 10)} ${bep20.slice(10)}\n`)).toBe(bep20);
    expect(validDepositAddress("BEP20", ` ${bep20} `)).toBe(true);
    expect(validDepositAddress("TRC20", `\n${trc20} `)).toBe(true);
  });
  it("rejects swapped or malformed network addresses", () => {
    expect(validDepositAddress("BEP20", "T" + "2".repeat(33))).toBe(false);
    expect(validDepositAddress("TRC20", "0x" + "1".repeat(40))).toBe(false);
    expect(validDepositAddress("BEP20", "0x1234")).toBe(false);
    expect(validDepositAddress("TRC20", "T1234")).toBe(false);
  });
  it("saved manual deposit settings survive state normalisation", () => {
    const state = seedState();
    state.settings.manualDepositBep20Address = "0x" + "3".repeat(40);
    state.settings.manualDepositTrc20Address = "T" + "4".repeat(33);
    state.settings.manualDepositInstructions = "Send then submit the hash.";
    state.settings.minDepositCents = 10000;
    state.settings.oxapayEnabled = false;
    state.settings.emailVerificationEnabled = false;
    state.settings.referralRates = [6, 3, 1];
    const restored = normalizeState(JSON.parse(JSON.stringify(state)));
    expect(restored.settings.manualDepositBep20Address).toBe(state.settings.manualDepositBep20Address);
    expect(restored.settings.manualDepositTrc20Address).toBe(state.settings.manualDepositTrc20Address);
    expect(restored.settings.manualDepositInstructions).toBe("Send then submit the hash.");
    expect(restored.settings.minDepositCents).toBe(10000);
    expect(restored.settings.oxapayEnabled).toBe(false);
    expect(restored.settings.referralRates).toEqual([6, 3, 1]);
  });
});

describe("owner password recovery", () => {
  const testCode = "VC-TEST-CODE-ONLY";
  const config = {
    codeHash: crypto.createHash("sha256").update(testCode.replace(/-/g, "")).digest("hex"),
    expiresAt: "2030-01-01T00:00:00.000Z",
    maxAttempts: 5,
    lockMinutes: 15,
  };
  function ownerState() {
    const state = seedState();
    const owner = client(state);
    owner.role = "admin";
    owner.email = "owner@example.com";
    owner.passHash = hashPassword("OldPassword123");
    state.sessions.push(
      { tokenHash: "owner-session", userId: owner.id, expiresAt: "2030-01-01T00:00:00.000Z" },
      { tokenHash: "client-session", userId: "someone-else", expiresAt: "2030-01-01T00:00:00.000Z" },
    );
    return { state, owner };
  }
  const good = { code: testCode, email: "owner@example.com", newPassword: "NewPassword456", confirmPassword: "NewPassword456" };

  it("resets once, invalidates owner sessions and new password verifies", () => {
    const { state, owner } = ownerState();
    expect(applyOwnerRecovery(state, good, new Date("2029-01-01T00:00:00Z"), config).ok).toBe(true);
    expect(verifyPassword("NewPassword456", owner.passHash)).toBe(true);
    expect(verifyPassword("OldPassword123", owner.passHash)).toBe(false);
    expect(state.sessions.map((x) => x.tokenHash)).toEqual(["client-session"]);
    expect(state.ownerRecovery.usedAt).not.toBe("");
    expect(state.audit[0].action).toBe("owner_password_recovery");
    expect(JSON.stringify(state.audit)).not.toContain(testCode);
  });
  it("blocks reuse after success", () => {
    const { state } = ownerState();
    expect(applyOwnerRecovery(state, good, new Date("2029-01-01T00:00:00Z"), config).ok).toBe(true);
    const again = applyOwnerRecovery(state, good, new Date("2029-01-01T00:01:00Z"), config);
    expect(again.ok).toBe(false);
    if (!again.ok) expect(again.error).toContain("already been used");
  });
  it("blocks wrong code and wrong email without changing password", () => {
    const { state, owner } = ownerState();
    const before = owner.passHash;
    expect(applyOwnerRecovery(state, { ...good, code: "VC-WRONG-CODE" }, new Date("2029-01-01T00:00:00Z"), config).ok).toBe(false);
    expect(applyOwnerRecovery(state, { ...good, email: "other@example.com" }, new Date("2029-01-01T00:00:00Z"), config).ok).toBe(false);
    expect(owner.passHash).toBe(before);
    expect(state.ownerRecovery.attempts).toBe(2);
  });
  it("blocks expired code", () => {
    const { state, owner } = ownerState();
    const before = owner.passHash;
    const result = applyOwnerRecovery(state, good, new Date("2030-01-01T00:00:01Z"), config);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("expired");
    expect(owner.passHash).toBe(before);
  });
  it("locks after repeated wrong codes", () => {
    const { state } = ownerState();
    for (let i = 0; i < 5; i++) {
      applyOwnerRecovery(state, { ...good, code: "VC-WRONG-CODE" }, new Date("2029-01-01T00:00:00Z"), config);
    }
    const locked = applyOwnerRecovery(state, good, new Date("2029-01-01T00:01:00Z"), config);
    expect(locked.ok).toBe(false);
    if (!locked.ok) expect(locked.status).toBe(429);
  });
});

describe("premium upgrade rules", () => {
  it("profit unlocks after 7 days, moves once, maturity pays no double profit", async () => {
    const { moveProfitToWallet, settlementPayoutCents, profitUnlockAt } = await import("../src/lib/core");
    const state = seedState();
    const user = client(state);
    const inv = startInvestment(state, user, state.projects[0], 100000, 3, "balance", "", "2026-12-01T00:00:00.000Z");
    expect(state.settings.profitUnlockDays).toBe(7);
    expect(profitUnlockAt(state, inv).slice(0, 10)).toBe("2026-12-08");
    expect(() => moveProfitToWallet(state, user, inv.id, Date.parse("2026-12-07T00:00:00Z"))).toThrow(/unlocks/);
    expect(user.balanceCents).toBe(0);
    moveProfitToWallet(state, user, inv.id, Date.parse("2026-12-08T00:00:01Z"));
    expect(user.balanceCents).toBe(inv.expectedReturnCents);
    expect(() => moveProfitToWallet(state, user, inv.id, Date.parse("2026-12-09T00:00:00Z"))).toThrow(/already moved/);
    expect(settlementPayoutCents(inv)).toBe(inv.amountCents);
    expect(state.ledger.some((l) => l.type === "profit_unlock")).toBe(true);
  });
  it("invited deposit pays direct partnership only at dynamic percentage", async () => {
    const { payDepositPartnership } = await import("../src/lib/core");
    const state = seedState();
    state.settings.invitationPartnershipPct = 10;
    const top = client(state); top.id = "usr_top2"; top.email = "top2@example.com";
    const direct = client(state); direct.id = "usr_direct2"; direct.email = "direct2@example.com"; direct.referredBy = top.id;
    const member = client(state); member.id = "usr_member2"; member.email = "member2@example.com"; member.referredBy = direct.id;
    payDepositPartnership(state, member, 100000, "mdep_test");
    payDepositPartnership(state, member, 100000, "mdep_test");
    expect(direct.balanceCents).toBe(10000);
    expect(top.balanceCents).toBe(0);
    expect(state.commissions).toHaveLength(1);
    expect(state.commissions[0].sourceKind).toBe("deposit");
    state.settings.invitationPartnershipPct = 12;
    payDepositPartnership(state, member, 100000, "mdep_test2");
    expect(direct.balanceCents).toBe(22000);
  });
  it("top listed seed data carries location and profit", () => {
    const state = seedState();
    const top = state.projects.filter((p) => p.topListed);
    expect(top.length).toBeGreaterThanOrEqual(4);
    expect(top.every((p) => p.city && p.country)).toBe(true);
    expect(top.every((p) => Object.values(p.returnsByTerm).some((v) => v > 0))).toBe(true);
  });
});
