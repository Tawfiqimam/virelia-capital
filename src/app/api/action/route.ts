import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { loadState, updateState } from "@/lib/store";
import { checkOrigin, clientIp, currentUser, rateLimited, SESSION_COOKIE } from "@/lib/server";
import { decryptSecret, encryptSecret, hashOtp, hashPassword, hashToken, newOtpCode, newToken, newTotpSecret, strongPassword, verifyPassword, verifyTotp } from "@/lib/security";
import { emailConfig, otpEmail, sendEmail, EMAIL_PAUSED_MESSAGE } from "@/lib/email";
import { ADMIN_PATH } from "@/lib/adminPath";
import { createOxapayInvoice, createOxapayWhiteLabel, fetchOxapayStatus } from "@/lib/oxapay";
import { applyOwnerRecovery } from "@/lib/ownerRecovery";
import {
  addMonths, applyPaidPayment, audit, createWithdrawal, credit, decideManualDeposit, findReferrer, fmtUsd,
  emailVerificationRequired, gatewayCheckoutAvailable, issueEmailCode, normalizeDepositAddress, notify, reverseCommissions, submitManualDeposit, validDepositAddress, verifyEmailCode,
  projectRaisedCents, runAutoInvest, startInvestment, uid, nowIso, moveProfitToWallet, settlementPayoutCents,
  TERMS, type Payment, type Project, type State, type Stock, type TermMonths, type User,
} from "@/lib/core";

export const dynamic = "force-dynamic";

type Body = Record<string, unknown>;
const str = (v: unknown, max = 500) => String(v ?? "").trim().slice(0, max);
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const cents = (v: unknown) => Math.round(num(v));
const term = (v: unknown): TermMonths => (TERMS.includes(num(v) as TermMonths) ? (num(v) as TermMonths) : 1);
const err = (message: string, status = 400) => NextResponse.json({ error: message }, { status });
const safeUrl = (v: unknown, allowLocal = true): string => {
  const url = str(v, 500);
  if (!url) return "";
  if (allowLocal && /^\/images\/[A-Za-z0-9._-]+$/.test(url)) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? url : "";
  } catch { return ""; }
};
const TRUST_COOKIE = "virelia_trusted_device";
const loginFailures = new Map<string, { count: number; lockedUntil: number }>();

async function startSession(userId: string) {
  const token = newToken();
  await updateState((s) => {
    s.sessions = s.sessions.filter((x) => x.expiresAt > nowIso()).slice(0, 500);
    s.sessions.unshift({ tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + 30 * 864e5).toISOString() });
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 30 * 86400,
  });
}
function makeUser(name: string, email: string, password: string, role: User["role"], referredBy = "", permissions: string[] = [], passHash = ""): User {
  return {
    id: uid("usr"), name, email, passHash: passHash || hashPassword(password), role,
    balanceCents: 0, blocked: false, kycStatus: "none", permissions, rankingOptOut: false, rankingDisplay: "name", rankingHidden: false, totpSecretEnc: "", totpEnabled: false,
    country: "", phone: "", walletAddress: "", idNumber: "",
    referralCode: uid("ref").replace("ref_", "").toUpperCase().slice(0, 8),
    referredBy, firstPaidDone: false, commissionOverride: null, watchlist: [],
    autoInvest: { enabled: false, amountCents: 0, termMonths: 1, sector: "", maxRisk: "Medium", consentedAt: "" },
    createdAt: nowIso(),
  };
}
function ensureUniqueReferralCode(state: State, user: User) {
  while (state.users.some((u) => u.id !== user.id && u.referralCode === user.referralCode)) {
    user.referralCode = uid("ref").replace("ref_", "").toUpperCase().slice(0, 8);
  }
}
function needUser(state: State, id: string): User {
  const u = state.users.find((x) => x.id === id);
  if (!u || u.blocked) throw new Error("Please log in first.");
  return u;
}
function needAdmin(state: State, id: string): User {
  const u = needUser(state, id);
  if (u.role !== "admin" && u.role !== "subadmin") throw new Error("Admin access only.");
  return u;
}
const ACTION_PERMISSION: Record<string, string> = {
  saveProject: "content", deleteProject: "content", bulkProjectStatus: "content",
  saveStock: "content", deleteStock: "content", postUpdate: "content",
  answerQuestion: "content", saveAnnouncement: "content", deleteAnnouncement: "content", saveSpotlight: "content", deleteSpotlight: "content", savePartner: "content", deletePartner: "content",
  saveFaq: "content", deleteFaq: "content", sendNotification: "content",
  userBlock: "clients", kycDecision: "clients", userCommissionOverride: "clients",
  resetAccess: "clients", supportReply: "clients", supportClose: "clients", userRankingHide: "clients",
  balanceAdjust: "finance", settleInvestment: "finance", cancelInvestment: "finance",
  extendInvestment: "finance", withdrawalDecision: "finance", exchangeDecision: "finance",
  paymentReview: "finance", manualDepositDecision: "finance",
};
function checkAdminPermission(user: User, action: string) {
  if (user.role === "admin") return;
  if (user.role !== "subadmin") throw new Error("Admin access only.");
  if (action === "saveSettings" || action === "createSubAdmin" || action === "deleteSubAdmin" || action === "testEmail") {
    throw new Error("Only the owner admin can manage payment keys, settings and admin roles.");
  }
  const needed = ACTION_PERMISSION[action];
  if (needed && !(user.permissions || []).includes(needed) && !(user.permissions || []).includes("all")) {
    throw new Error("Your sub admin account does not have permission for this action.");
  }
}
function checkInvestable(state: State, project: Project, amountCents: number, termMonths?: TermMonths) {
  if (state.settings.maintenance) throw new Error("The platform is under maintenance. Please try again later.");
  if (project.status !== "open") throw new Error("This project is not open for investment right now.");
  if (termMonths && project.enabledTerms?.length && !project.enabledTerms.includes(termMonths)) {
    throw new Error("This term is not available for this project. Please choose another term.");
  }
  if (amountCents < project.minCents) throw new Error(`Minimum investment for this project is ${fmtUsd(project.minCents)}.`);
  if (amountCents > project.maxCents) throw new Error(`Maximum investment for this project is ${fmtUsd(project.maxCents)}.`);
  if (project.allocationCents > 0 && projectRaisedCents(state, project.id) + amountCents > project.allocationCents) {
    throw new Error("This project allocation is nearly full. Please choose a smaller amount.");
  }
}

export async function POST(req: Request) {
  if (!checkOrigin(req)) return err("Request origin is not allowed.", 403);
  let body: Body;
  try { body = await req.json(); } catch { return err("Invalid request."); }
  const action = str(body.action, 60);
  const ip = clientIp(req);
  try {
    const state = await loadState();
    const { user } = await currentUser(state);

    // ---------- Auth ----------
    if (action === "registerStart" || action === "registerResend") {
      if (rateLimited(`auth:${ip}`, 20, 3600e3)) return err("Too many attempts. Please wait and try again.", 429);
      if (!state.settings.registrationEnabled) {
        return err("New account registration is currently switched off. Please contact support.", 403);
      }
      if (!emailVerificationRequired(state)) {
        return err("Email verification is switched off. Please create your account directly.", 400);
      }
      if (!emailConfig(state).configured) return err(EMAIL_PAUSED_MESSAGE, 503);
      const email = str(body.email, 120).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err("Please enter a valid email address.");
      if (rateLimited(`otp:${email}`, 6, 3600e3)) return err("Too many codes requested for this email. Please wait and try again.", 429);
      if (state.users.some((u) => u.email === email)) return err("An account with this email already exists.");
      let pending: { name: string; passHash: string; referredBy: string } | null = null;
      if (action === "registerStart") {
        const name = str(body.name, 80), password = str(body.password, 200);
        if (name.length < 2) return err("Please enter your full name.");
        if (!strongPassword(password)) return err("Password must be at least 10 characters and include letters and numbers.");
        const refInput = str(body.referralCode, 300);
        const referrer = refInput ? findReferrer(state, refInput) : undefined;
        if (refInput && !referrer) return err("The invitation code was not found. Please check the code or leave it empty.");
        pending = { name, passHash: hashPassword(password), referredBy: referrer?.id || "" };
      } else {
        const existing = state.emailCodes.find((c) => c.purpose === "register" && c.email === email && !c.usedAt);
        if (!existing || !existing.pendingPassHash) {
          return err("No account opening is waiting for this email. Please start again.");
        }
      }
      const code = newOtpCode();
      try {
        await updateState((s) => {
          if (s.users.some((u) => u.email === email)) throw new Error("An account with this email already exists.");
          issueEmailCode(s, {
            purpose: "register", email, codeHash: hashOtp(code, "register", email),
            pendingName: pending?.name, pendingPassHash: pending?.passHash,
            pendingReferredBy: pending?.referredBy,
          });
        });
      } catch (e) { return err(e instanceof Error ? e.message : "The code could not be sent.", 429); }
      try {
        const mail = otpEmail(state.settings.siteName, code, "register");
        await sendEmail(state, { to: email, subject: mail.subject, text: mail.text });
      } catch (e) {
        await updateState((s) => {
          s.emailCodes = s.emailCodes.filter((c) => !(c.purpose === "register" && c.email === email && !c.usedAt));
        }).catch(() => undefined);
        return err(e instanceof Error ? e.message : "The email could not be sent.", 502);
      }
      return NextResponse.json({ ok: true, email, expiresInMinutes: 10, resendAfterSeconds: 60 });
    }
    if (action === "registerVerify") {
      if (rateLimited(`auth:${ip}`, 30, 3600e3)) return err("Too many attempts. Please wait and try again.", 429);
      if (!emailVerificationRequired(state)) {
        return err("Email verification is switched off. Please create your account directly.", 400);
      }
      const email = str(body.email, 120).toLowerCase();
      const code = str(body.code, 10).replace(/\s/g, "");
      if (!/^\d{6}$/.test(code)) return err("Please enter the 6 digit code from your email.");
      const result = await updateState((s): { id?: string; error?: string } => {
        if (!s.settings.registrationEnabled) return { error: "New account registration is currently switched off. Please contact support." };
        const check = verifyEmailCode(s, { purpose: "register", email, codeHash: hashOtp(code, "register", email) });
        if (!check.ok) return { error: check.error };
        const record = check.record;
        if (!record.pendingName || !record.pendingPassHash) return { error: "No account opening is waiting for this email. Please start again." };
        if (s.users.some((u) => u.email === email)) return { error: "An account with this email already exists." };
        const referrer = record.pendingReferredBy
          ? s.users.find((u) => u.id === record.pendingReferredBy && !u.blocked) : undefined;
        const u = makeUser(record.pendingName, email, "", "client", referrer?.id || "", [], record.pendingPassHash);
        ensureUniqueReferralCode(s, u);
        s.users.unshift(u);
        s.emailCodes = s.emailCodes.filter((c) => c.id !== record.id);
        audit(s, email, "client_register", "Client account opened after email verification.");
        notify(s, u.id, "Welcome", `Your ${s.settings.siteName} client account is ready. Enable authenticator protection in the Security tab to secure your account and unlock withdrawals.`);
        return { id: u.id };
      });
      if (result.error || !result.id) return err(result.error || "Account could not be created.", 401);
      await startSession(result.id);
      return NextResponse.json({ ok: true, role: "client" });
    }
    if (action === "register") {
      if (rateLimited(`auth:${ip}`, 20, 3600e3)) return err("Too many attempts. Please wait and try again.", 429);
      if (emailVerificationRequired(state)) {
        return err(emailConfig(state).configured
          ? "Please verify the code sent to your email to complete account opening."
          : EMAIL_PAUSED_MESSAGE, 400);
      }
      if (!state.settings.registrationEnabled) {
        return err("New account registration is currently switched off. Please contact support.", 403);
      }
      const name = str(body.name, 80);
      const email = str(body.email, 120).toLowerCase();
      const password = str(body.password, 200);
      if (name.length < 2) return err("Please enter your full name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err("Please enter a valid email address.");
      if (!strongPassword(password)) return err("Password must be at least 10 characters and include letters and numbers.");
      const refInput = str(body.referralCode, 300);
      const referrer = refInput ? findReferrer(state, refInput) : undefined;
      if (refInput && !referrer) return err("The invitation code was not found. Please check the code or leave it empty.");
      const created = await updateState((s): { id?: string; error?: string } => {
        if (emailVerificationRequired(s)) return { error: "Please verify the code sent to your email to complete account opening." };
        if (!s.settings.registrationEnabled) return { error: "New account registration is currently switched off. Please contact support." };
        if (s.users.some((u) => u.email === email)) return { error: "An account with this email already exists." };
        const freshReferrer = referrer
          ? s.users.find((u) => u.id === referrer.id && !u.blocked) : undefined;
        const u = makeUser(name, email, password, "client", freshReferrer?.id || "");
        ensureUniqueReferralCode(s, u);
        s.users.unshift(u);
        audit(s, email, "client_register", "Client account opened with email verification switched off.");
        notify(s, u.id, "Welcome", `Your ${s.settings.siteName} client account is ready. Enable authenticator protection in the Security tab to secure your account and unlock withdrawals.`);
        return { id: u.id };
      });
      if (created.error || !created.id) return err(created.error || "Account could not be created.", 400);
      await startSession(created.id);
      return NextResponse.json({ ok: true, role: "client" });
    }
    if (action === "ownerRecovery") {
      if (rateLimited(`recovery:${ip}`, 10, 3600e3)) return err("Too many attempts. Please wait and try again.", 429);
      const result = await updateState((s) => applyOwnerRecovery(s, {
        code: str(body.code, 80),
        email: str(body.email, 120),
        newPassword: str(body.newPassword, 200),
        confirmPassword: str(body.confirmPassword, 200),
      }));
      if (!result.ok) return err(result.error, result.status);
      return NextResponse.json({ ok: true, redirectTo: ADMIN_PATH });
    }
    if (action === "adminSetup") {
      if (rateLimited(`auth:${ip}`, 20, 3600e3)) return err("Too many attempts. Please wait and try again.", 429);
      const name = str(body.name, 80), email = str(body.email, 120).toLowerCase(), password = str(body.password, 200);
      if (name.length < 2) return err("Please enter your full name.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err("Please enter a valid email address.");
      if (!strongPassword(password)) return err("Password must be at least 10 characters and include letters and numbers.");
      const created = await updateState((s) => {
        if (s.users.some((u) => u.role === "admin")) {
          throw new Error("Owner setup is already complete. Please log in to the admin panel.");
        }
        if (s.users.some((u) => u.email === email)) throw new Error("An account with this email already exists.");
        const u = makeUser(name, email, password, "admin", "", ["all"]);
        ensureUniqueReferralCode(s, u);
        s.users.unshift(u);
        audit(s, email, "owner_setup", "Owner admin account created. Setup is now locked.");
        return { id: u.id, role: u.role };
      });
      await startSession(created.id);
      return NextResponse.json({ ok: true, role: created.role, redirectTo: ADMIN_PATH });
    }
    if (action === "login") {
      if (rateLimited(`login:${ip}`, 30, 3600e3)) return err("Too many attempts. Please wait and try again.", 429);
      const email = str(body.email, 120).toLowerCase(), password = str(body.password, 200);
      const lockKey = `${email}:${ip}`;
      const lock = loginFailures.get(lockKey);
      if (lock && lock.lockedUntil > Date.now()) {
        return err("Too many failed sign in attempts. This account is locked for a short time. Please try again later.", 429);
      }
      const found = state.users.find((u) => u.email === email);
      const recordLogin = async (success: boolean) => {
        await updateState((s) => {
          s.loginHistory.unshift({ id: uid("login"), userId: found?.id || "", email, ip, success, at: nowIso() });
          s.loginHistory = s.loginHistory.slice(0, 500);
        }).catch(() => undefined);
      };
      if (!found || !verifyPassword(password, found.passHash)) {
        const next = { count: (lock?.count || 0) + 1, lockedUntil: 0 };
        if (next.count >= 5) { next.lockedUntil = Date.now() + 15 * 60e3; next.count = 0; }
        loginFailures.set(lockKey, next);
        await recordLogin(false);
        return err("Email or password is incorrect.", 401);
      }
      if (found.blocked) { await recordLogin(false); return err("This account has been blocked. Please contact support.", 403); }
      let trustTokenToSet = "";
      if (found.totpEnabled) {
        const trustCookie = (await cookies()).get(TRUST_COOKIE)?.value || "";
        const trusted = trustCookie ? state.trustedDevices.find((d) =>
          d.userId === found.id && d.tokenHash === hashToken(trustCookie) && d.expiresAt > nowIso()) : undefined;
        if (!trusted) {
          let secret = "";
          try { secret = decryptSecret(found.totpSecretEnc); } catch { secret = ""; }
          if (!verifyTotp(secret, str(body.totp, 10))) {
            await recordLogin(false);
            return err("Enter the 6 digit authenticator code for this account. This device will then be remembered for 30 days.", 401);
          }
          trustTokenToSet = newToken();
        }
      }
      loginFailures.delete(lockKey);
      await recordLogin(true);
      if (trustTokenToSet) {
        const token = trustTokenToSet;
        await updateState((s) => {
          s.trustedDevices = s.trustedDevices.filter((d) => d.expiresAt > nowIso()).slice(0, 200);
          s.trustedDevices.unshift({ id: uid("dev"), userId: found.id, tokenHash: hashToken(token),
            label: str(req.headers.get("user-agent"), 120) || "Trusted device",
            createdAt: nowIso(), lastUsedAt: nowIso(),
            expiresAt: new Date(Date.now() + 30 * 864e5).toISOString() });
          audit(s, found.email, "trusted_device_added", "Authenticator verified. This device is trusted for 30 days.");
        });
        (await cookies()).set(TRUST_COOKIE, token, {
          httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production",
          path: "/", maxAge: 30 * 86400,
        });
      }
      await startSession(found.id);
      return NextResponse.json({ ok: true, role: found.role, redirectTo: found.role === "client" ? "/app" : ADMIN_PATH });
    }
    if (action === "logout") {
      const token = (await cookies()).get(SESSION_COOKIE)?.value || "";
      const trust = (await cookies()).get(TRUST_COOKIE)?.value || "";
      await updateState((s) => {
        if (token) s.sessions = s.sessions.filter((x) => x.tokenHash !== hashToken(token));
        if (trust) s.trustedDevices = s.trustedDevices.filter((x) => x.tokenHash !== hashToken(trust));
      });
      (await cookies()).delete(SESSION_COOKIE);
      (await cookies()).delete(TRUST_COOKIE);
      return NextResponse.json({ ok: true });
    }
    if (!user) return err("Please log in first.", 401);
    const meId = user.id;

    if (action === "changePassword") {
      const current = str(body.currentPassword, 200);
      const next = str(body.newPassword, 200);
      if (!verifyPassword(current, user.passHash)) return err("Current password is incorrect.", 401);
      if (!strongPassword(next)) return err("New password must be at least 10 characters and include letters and numbers.");
      const token = (await cookies()).get(SESSION_COOKIE)?.value || "";
      await updateState((s) => {
        const me = s.users.find((u) => u.id === meId);
        if (!me) throw new Error("Account not found.");
        me.passHash = hashPassword(next);
        s.sessions = s.sessions.filter((x) => x.userId !== meId || x.tokenHash === hashToken(token));
        s.trustedDevices = s.trustedDevices.filter((x) => x.userId !== meId);
        audit(s, me.email, "password_change", "Password changed. Other sessions were signed out.");
        notify(s, me.id, "Password changed", "Your account password was changed and other sessions were signed out.");
      });
      return NextResponse.json({ ok: true });
    }
    if (action === "setupTotp" || action === "confirmTotp" || action === "disableTotp") {
      if (action === "setupTotp") {
        if (user.totpEnabled) return err("Authenticator protection is already enabled. Disable it with a valid code before setting up again.", 400);
        const secret = newTotpSecret();
        await updateState((s) => {
          const me = s.users.find((u) => u.id === meId);
          if (!me) throw new Error("Account not found.");
          me.totpSecretEnc = encryptSecret(secret);
          me.totpEnabled = false;
        });
        return NextResponse.json({ ok: true, secret,
          otpauth: `otpauth://totp/${encodeURIComponent(state.settings.siteName)}:${encodeURIComponent(user.email)}?secret=${secret}&issuer=${encodeURIComponent(state.settings.siteName)}` });
      }
      let secret = "";
      try { secret = decryptSecret(user.totpSecretEnc); } catch { secret = ""; }
      if (!verifyTotp(secret, str(body.code, 10))) return err("Authenticator code is incorrect. Check the code and try again.", 401);
      await updateState((s) => {
        const me = s.users.find((u) => u.id === meId);
        if (!me) throw new Error("Account not found.");
        if (action === "confirmTotp") {
          me.totpEnabled = true;
          audit(s, me.email, "totp_enable", "Authenticator protection enabled.");
          notify(s, me.id, "Authenticator protection enabled", "Your account now needs an authenticator code at sign in and withdrawal.");
        } else {
          me.totpEnabled = false; me.totpSecretEnc = ""; s.trustedDevices = s.trustedDevices.filter((x) => x.userId !== meId);
          audit(s, me.email, "totp_disable", "Authenticator protection disabled with a valid code.");
          notify(s, me.id, "Authenticator protection disabled", "Authenticator protection was removed from your account. Withdrawals stay locked until you enable it again.");
        }
      });
      return NextResponse.json({ ok: true });
    }

    if (action === "moveProfit") {
      if (rateLimited(`profit:${meId}`, 20, 3600e3)) return err("Too many attempts. Please wait and try again.", 429);
      const inv = await updateState((s) => moveProfitToWallet(s, needUser(s, meId), str(body.investmentId, 60)));
      return NextResponse.json({ ok: true, investmentId: inv.id, profitMovedCents: inv.profitMovedCents });
    }
    if (action === "revokeTrustedDevices") {
      await updateState((s) => {
        s.trustedDevices = s.trustedDevices.filter((x) => x.userId !== meId);
        audit(s, user.email, "trusted_devices_revoked", "All trusted devices were revoked. Authenticator code will be asked at next sign in.");
      });
      (await cookies()).delete(TRUST_COOKIE);
      return NextResponse.json({ ok: true });
    }

    // ---------- Payments ----------
    if (action === "createPayment") {
      if (rateLimited(`pay:${meId}`, 30, 3600e3)) return err("Too many payment attempts. Please wait and try again.", 429);
      const kind = body.kind === "investment" ? "investment" : "deposit";
      const amountCents = cents(body.amountCents);
      const network = str(body.network, 20).toUpperCase() === "TRC20" ? "TRC20" : "BEP20";
      const payment = await updateState((s): Payment => {
        const me = needUser(s, meId);
        if (s.settings.maintenance) throw new Error("The platform is under maintenance. Please try again later.");
        if (!gatewayCheckoutAvailable(s)) throw new Error("Secure checkout is switched off right now. Please deposit to your wallet and buy from balance.");
        if (network === "BEP20" && !s.settings.enableBep20) throw new Error("USDT BEP20 payments are switched off. Please choose USDT TRC20.");
        if (network === "TRC20" && !s.settings.enableTrc20) throw new Error("USDT TRC20 payments are switched off. Please choose USDT BEP20.");
        let projectId = "";
        if (kind === "deposit") {
          if (amountCents < s.settings.minDepositCents) throw new Error(`Minimum deposit is ${fmtUsd(s.settings.minDepositCents)}.`);
        } else {
          const project = s.projects.find((p) => p.id === str(body.projectId, 60));
          if (!project) throw new Error("Project not found.");
          if (s.settings.requireKycInvest && me.kycStatus !== "approved") throw new Error("Identity verification must be approved before investing.");
          checkInvestable(s, project, amountCents, term(body.termMonths));
          projectId = project.id;
        }
        const p: Payment = {
          id: uid("pay"), userId: me.id, kind, amountCents, projectId,
          termMonths: term(body.termMonths), status: "pending", trackId: "", paymentUrl: "",
          sandbox: s.settings.oxapaySandbox, network, payCurrency: "USDT", payAmount: "",
          address: "", expiresAt: "", txHash: "", txDetails: "", reviewState: "",
          createdAt: nowIso(), paidAt: "", appliedAt: "", rawStatus: "",
        };
        s.payments.unshift(p);
        return p;
      });
      try {
        const fresh = await loadState();
        const projectName = fresh.projects.find((p) => p.id === payment.projectId)?.name || "account deposit";
        const description = kind === "deposit"
          ? `${fresh.settings.siteName} account deposit`
          : `${fresh.settings.siteName} investment in ${projectName}`;
        if (fresh.settings.checkoutMode === "hosted") {
          const invoice = await createOxapayInvoice(fresh, payment, req, description, user.email);
          await updateState((s) => {
            const p = s.payments.find((x) => x.id === payment.id);
            if (p) { p.trackId = invoice.trackId; p.paymentUrl = invoice.paymentUrl; p.expiresAt = invoice.expiresAt; }
          });
          return NextResponse.json({ ok: true, mode: "hosted", paymentId: payment.id,
            paymentUrl: invoice.paymentUrl, network, expiresAt: invoice.expiresAt });
        }
        const wl = await createOxapayWhiteLabel(fresh, payment, req, description, user.email);
        await updateState((s) => {
          const p = s.payments.find((x) => x.id === payment.id);
          if (p) {
            p.trackId = wl.trackId; p.address = wl.address; p.payAmount = wl.payAmount;
            p.payCurrency = wl.payCurrency; p.network = wl.network; p.expiresAt = wl.expiresAt;
          }
        });
        return NextResponse.json({ ok: true, mode: "qr", paymentId: payment.id, network: wl.network,
          address: wl.address, payAmount: wl.payAmount, payCurrency: wl.payCurrency,
          amountCents: payment.amountCents, expiresAt: wl.expiresAt, status: "pending" });
      } catch (e) {
        await updateState((s) => {
          const p = s.payments.find((x) => x.id === payment.id);
          if (p && p.status === "pending") p.status = "failed";
        }).catch(() => undefined);
        throw e;
      }
    }
    if (action === "recheckPayment") {
      const paymentId = str(body.paymentId, 60);
      const payment = state.payments.find((p) => p.id === paymentId);
      if (!payment) return err("Payment not found.", 404);
      if (payment.userId !== meId && user.role !== "admin") return err("This payment belongs to another account.", 403);
      if (payment.status === "paid") return NextResponse.json({ ok: true, status: "paid" });
      const info = await fetchOxapayStatus(state, payment.trackId);
      const status = info.status;
      const result = await updateState((s) => {
        const p = s.payments.find((x) => x.id === paymentId);
        if (!p) return "missing";
        p.rawStatus = status;
        if (info.txHash) p.txHash = info.txHash;
        if (info.txDetails) p.txDetails = info.txDetails;
        if (/^paid$/i.test(status)) { applyPaidPayment(s, p); return "paid"; }
        if (/paying/i.test(status) && p.status === "pending") p.status = "paying";
        return p.status;
      });
      return NextResponse.json({ ok: true, status: result, oxapayStatus: status });
    }

    // ---------- Withdrawal double verification ----------
    if (action === "withdrawCodeRequest") {
      if (rateLimited(`wdcode:${meId}`, 6, 3600e3)) return err("Too many codes requested. Please wait and try again.", 429);
      if (!user.totpEnabled) {
        return err("Enable authenticator protection in the Security tab before requesting a withdrawal.", 403);
      }
      if (!emailVerificationRequired(state)) {
        return err("Email verification is switched off. Your authenticator code is enough for withdrawal.", 400);
      }
      if (!emailConfig(state).configured) {
        return err("Withdrawal email verification is not configured yet. Please contact support.", 503);
      }
      const code = newOtpCode();
      try {
        await updateState((s) => {
          const me = needUser(s, meId);
          issueEmailCode(s, { purpose: "withdraw", email: me.email, userId: me.id,
            codeHash: hashOtp(code, "withdraw", me.id) });
        });
      } catch (e) { return err(e instanceof Error ? e.message : "The code could not be sent.", 429); }
      try {
        const mail = otpEmail(state.settings.siteName, code, "withdraw");
        await sendEmail(state, { to: user.email, subject: mail.subject, text: mail.text });
      } catch (e) {
        await updateState((s) => {
          s.emailCodes = s.emailCodes.filter((c) => !(c.purpose === "withdraw" && c.userId === meId && !c.usedAt));
        }).catch(() => undefined);
        return err(e instanceof Error ? e.message : "The email could not be sent.", 502);
      }
      return NextResponse.json({ ok: true, expiresInMinutes: 10, resendAfterSeconds: 60 });
    }
    if (action === "withdrawRequest") {
      if (rateLimited(`withdraw:${meId}`, 20, 3600e3)) return err("Too many attempts. Please wait and try again.", 429);
      const amountCents = cents(body.amountCents);
      const walletAddress = str(body.walletAddress, 200) || user.walletAddress;
      const network = str(body.network, 40).toUpperCase().includes("TRC20") ? "USDT TRC20" : "USDT BEP20";
      let secret = "";
      try { secret = decryptSecret(user.totpSecretEnc); } catch { secret = ""; }
      const authenticatorOk = Boolean(user.totpEnabled) && verifyTotp(secret, str(body.totpCode, 10));
      const emailCode = str(body.emailCode, 10).replace(/\s/g, "");
      const result = await updateState((s): { withdrawalId?: string; error?: string } => {
        const me = needUser(s, meId);
        // Validate the request first so a correct code is not spent on a bad amount.
        if (amountCents < s.settings.minWithdrawCents) return { error: `Minimum withdrawal is ${fmtUsd(s.settings.minWithdrawCents)}.` };
        if (!walletAddress) return { error: "Please add your wallet address first." };
        if (s.settings.requireKycWithdraw && me.kycStatus !== "approved") {
          return { error: "Identity verification must be approved before withdrawal." };
        }
        const feeCents = Math.round((amountCents * s.settings.withdrawFeePct) / 100);
        if (me.balanceCents < amountCents + feeCents) return { error: "Your balance does not cover the amount plus fee." };
        if (!me.totpEnabled) {
          audit(s, me.email, "withdrawal_verification_failed", "Withdrawal refused because authenticator protection is not enabled. No withdrawal was created.");
          return { error: "Enable authenticator protection in the Security tab before requesting a withdrawal." };
        }
        if (!authenticatorOk) {
          audit(s, me.email, "withdrawal_verification_failed", "Withdrawal refused because the authenticator code was incorrect. No withdrawal was created.");
          return { error: "The authenticator code is incorrect. No withdrawal was created." };
        }
        const emailRequired = emailVerificationRequired(s);
        if (emailRequired) {
          if (!/^\d{6}$/.test(emailCode)) {
            audit(s, me.email, "withdrawal_verification_failed", "Withdrawal refused because the email code was missing. No withdrawal was created.");
            return { error: "Please enter the 6 digit code sent to your email. No withdrawal was created." };
          }
          const check = verifyEmailCode(s, { purpose: "withdraw", email: me.email, userId: me.id,
            codeHash: hashOtp(emailCode, "withdraw", me.id) });
          if (!check.ok) {
            audit(s, me.email, "withdrawal_verification_failed", "Withdrawal refused because the email code was incorrect or expired. No withdrawal was created.");
            return { error: `${check.error} No withdrawal was created.` };
          }
          s.emailCodes = s.emailCodes.filter((c) => c.id !== check.record.id);
        }
        const w = createWithdrawal(s, me, { amountCents, network, walletAddress,
          authenticatorOk: true, emailCodeOk: emailRequired });
        audit(s, me.email, "withdrawal_verified", emailRequired
          ? `Withdrawal ${w.id} passed authenticator and email verification and is waiting for admin approval.`
          : `Withdrawal ${w.id} passed authenticator verification with email verification switched off and is waiting for admin approval.`);
        return { withdrawalId: w.id };
      });
      if (result.error) return err(result.error, 401);
      return NextResponse.json({ ok: true, withdrawalId: result.withdrawalId });
    }

    if (action === "manualDepositSubmit") {
      if (rateLimited(`mdep:${meId}`, 20, 3600e3)) return err("Too many deposit requests. Please wait and try again.", 429);
      const deposit = await updateState((s) => {
        const me = needUser(s, meId);
        return submitManualDeposit(s, me, {
          amountCents: cents(body.amountCents),
          network: str(body.network, 20).toUpperCase(),
          txHash: str(body.txHash, 200),
        });
      });
      return NextResponse.json({ ok: true, depositId: deposit.id, status: deposit.status });
    }

    // ---------- Client actions ----------
    const clientActions = ["investBalance", "updateProfile", "askQuestion", "toggleWatch",
      "autoInvestSave", "exchangeList", "exchangeBuy", "exchangeCancel", "markNotificationsRead", "supportCreate", "supportReplyClient"];
    if (clientActions.includes(action)) {
      const result = await updateState((s) => {
        const me = needUser(s, meId);
        switch (action) {
          case "investBalance": {
            const project = s.projects.find((p) => p.id === str(body.projectId, 60));
            if (!project) throw new Error("Project not found.");
            const amountCents = cents(body.amountCents);
            if (s.settings.requireKycInvest && me.kycStatus !== "approved") throw new Error("Identity verification must be approved before investing.");
            checkInvestable(s, project, amountCents, term(body.termMonths));
            if (me.balanceCents < amountCents) throw new Error("Your balance is not enough. Please deposit to your wallet first, then buy from balance.");
            credit(s, me, -amountCents, "investment", project.id, `Invested in ${project.name}`);
            const inv = startInvestment(s, me, project, amountCents, term(body.termMonths), "balance");
            return { investmentId: inv.id };
          }
          case "updateProfile": {
            me.name = str(body.name, 80) || me.name;
            me.country = str(body.country, 60); me.phone = str(body.phone, 40);
            me.walletAddress = str(body.walletAddress, 200); me.idNumber = str(body.idNumber, 80);
            if (body.submitKyc && me.kycStatus !== "approved") me.kycStatus = "pending";
            return {};
          }
          case "askQuestion": {
            const project = s.projects.find((p) => p.id === str(body.projectId, 60));
            const question = str(body.question, 600);
            if (!project || question.length < 5) throw new Error("Please write your question first.");
            s.questions.unshift({ id: uid("q"), projectId: project.id, userId: me.id, userName: me.name,
              question, answer: "", createdAt: nowIso(), answeredAt: "" });
            return {};
          }
          case "toggleWatch": {
            const ticker = str(body.ticker, 20).toUpperCase();
            me.watchlist = me.watchlist.includes(ticker)
              ? me.watchlist.filter((t) => t !== ticker) : [...me.watchlist, ticker];
            return { watchlist: me.watchlist };
          }
          case "autoInvestSave": {
            const enabled = Boolean(body.enabled);
            if (enabled && !body.consent) throw new Error("Please confirm your consent before enabling Smart Auto Invest.");
            me.autoInvest = {
              enabled, amountCents: cents(body.amountCents), termMonths: term(body.termMonths),
              sector: str(body.sector, 60), maxRisk: str(body.maxRisk, 20) || "Medium",
              consentedAt: enabled ? nowIso() : me.autoInvest.consentedAt,
            };
            const ran = enabled ? runAutoInvest(s, me) : null;
            return { autoInvestRan: Boolean(ran) };
          }
          case "exchangeList": {
            const inv = s.investments.find((i) => i.id === str(body.investmentId, 60) && i.userId === me.id);
            if (!inv || inv.status !== "active") throw new Error("Only your active investments can be listed.");
            if (s.exchange.some((e) => e.investmentId === inv.id && (e.status === "listed" || e.status === "pending_approval"))) {
              throw new Error("This investment is already listed on the Exchange.");
            }
            const priceCents = cents(body.priceCents);
            if (priceCents <= 0) throw new Error("Please set a transfer price.");
            s.exchange.unshift({ id: uid("exc"), investmentId: inv.id, sellerId: me.id, buyerId: "",
              priceCents, status: "listed", createdAt: nowIso(), decidedAt: "" });
            return {};
          }
          case "exchangeBuy": {
            const listing = s.exchange.find((e) => e.id === str(body.listingId, 60));
            if (!listing || listing.status !== "listed") throw new Error("This listing is no longer available.");
            if (listing.sellerId === me.id) throw new Error("You cannot buy your own listing.");
            if (me.balanceCents < listing.priceCents) throw new Error("Your balance is not enough for this transfer.");
            credit(s, me, -listing.priceCents, "exchange_hold", listing.id, "Exchange transfer held for team review");
            listing.buyerId = me.id; listing.status = "pending_approval";
            notify(s, listing.sellerId, "Exchange buyer found", "A buyer paid for your listed investment. Ownership moves after team review.");
            return {};
          }
          case "exchangeCancel": {
            const listing = s.exchange.find((e) => e.id === str(body.listingId, 60) && e.sellerId === me.id);
            if (!listing || listing.status !== "listed") throw new Error("Only an open listing can be cancelled.");
            listing.status = "cancelled"; listing.decidedAt = nowIso();
            return {};
          }
          case "supportCreate": {
            const subject = str(body.subject, 160);
            const message = str(body.message, 2000);
            if (!subject || message.length < 5) throw new Error("Please write a subject and your message.");
            const ticket = { id: uid("tkt"), userId: me.id, subject, status: "open" as const,
              messages: [{ from: "client", body: message, at: nowIso() }],
              createdAt: nowIso(), updatedAt: nowIso() };
            s.tickets.unshift(ticket);
            return { ticketId: ticket.id };
          }
          case "supportReplyClient": {
            const ticket = s.tickets.find((t) => t.id === str(body.ticketId, 60) && t.userId === me.id);
            const message = str(body.message, 2000);
            if (!ticket || message.length < 2) throw new Error("Ticket not found or message is empty.");
            ticket.messages.push({ from: "client", body: message, at: nowIso() });
            ticket.status = "open"; ticket.updatedAt = nowIso();
            return {};
          }
          case "markNotificationsRead": {
            s.notifications.forEach((n) => { if (n.userId === me.id) n.read = true; });
            return {};
          }
          default: return {};
        }
      });
      return NextResponse.json({ ok: true, ...result });
    }

    if (action === "testEmail") {
      if (user.role !== "admin") return err("Only the owner admin can send a test email.", 403);
      if (!emailConfig(state).configured) {
        return err("Email is not configured yet. Save the Resend API key and sender email address first.", 503);
      }
      await sendEmail(state, {
        to: user.email,
        subject: `${state.settings.siteName} email test`,
        text: `Email verification is configured for ${state.settings.siteName}. Client account opening codes and withdrawal codes will be sent from this sender address.`,
      });
      await updateState((s) => { audit(s, user.email, "email_test_sent", "A test email was sent to the owner admin address."); });
      return NextResponse.json({ ok: true });
    }

    // ---------- Admin actions ----------
    if (user.role !== "admin" && user.role !== "subadmin") return err("Admin access only.", 403);
    try { checkAdminPermission(user, action); } catch (e) { return err(e instanceof Error ? e.message : "Not permitted.", 403); }
    const result = await updateState((s) => {
      const admin = needAdmin(s, meId);
      const log = (a: string, d: string) => audit(s, admin.email, a, d);
      switch (action) {
        case "saveProject": {
          const id = str(body.id, 60);
          const data: Omit<Project, "id" | "createdAt"> = {
            name: str(body.name, 120), company: str(body.company, 120), ticker: str(body.ticker, 20).toUpperCase(),
            sector: str(body.sector, 60), country: str(body.country, 60), city: str(body.city, 60), topListed: Boolean(body.topListed), image: safeUrl(body.image) || "/images/residence.webp",
            description: str(body.description, 2000),
            minCents: Math.max(100, cents(body.minCents)), maxCents: Math.max(100, cents(body.maxCents)),
            allocationCents: Math.max(0, cents(body.allocationCents)),
            returnsByTerm: Object.fromEntries(TERMS.map((t) => [String(t), num((body.returnsByTerm as Body)?.[String(t)])])),
            enabledTerms: Array.isArray(body.enabledTerms) && body.enabledTerms.length
              ? body.enabledTerms.map((x) => num(x)).filter((x) => TERMS.includes(x as TermMonths))
              : [...TERMS],
            riskLevel: (["Low", "Medium", "High"].includes(str(body.riskLevel)) ? str(body.riskLevel) : "Medium") as Project["riskLevel"],
            featured: Boolean(body.featured), sortOrder: Math.round(num(body.sortOrder) || 100),
            status: (["open", "paused", "closed", "draft", "archived"].includes(str(body.status)) ? str(body.status) : "draft") as Project["status"],
          };
          if (!data.name || !data.company) throw new Error("Project name and company are required.");
          const existing = s.projects.find((p) => p.id === id);
          if (existing) { Object.assign(existing, data); log("project_update", data.name); return { id: existing.id }; }
          const p: Project = { id: uid("prj"), createdAt: nowIso(), ...data };
          s.projects.unshift(p); log("project_create", data.name);
          return { id: p.id };
        }
        case "deleteProject": {
          const id = str(body.id, 60);
          if (s.investments.some((i) => i.projectId === id)) {
            const pr = s.projects.find((p) => p.id === id);
            if (pr) pr.status = "archived";
            log("project_archive", id);
            return { archived: true };
          }
          s.projects = s.projects.filter((p) => p.id !== id); log("project_delete", id);
          return {};
        }
        case "bulkProjectStatus": {
          const ids = Array.isArray(body.ids) ? body.ids.map((x) => str(x, 60)) : [];
          const status = str(body.status);
          if (!["open", "paused", "closed", "draft", "archived"].includes(status)) throw new Error("Please choose a valid status.");
          let count = 0;
          s.projects.forEach((p) => { if (ids.includes(p.id)) { p.status = status as Project["status"]; count++; } });
          log("project_bulk_status", `${count} projects set to ${status}`);
          return { count };
        }
        case "saveStock": {
          const id = str(body.id, 60);
          const points = str(body.points, 500).split(",").map((x) => num(x.trim())).filter((x) => x > 0);
          const data: Omit<Stock, "id"> = {
            ticker: str(body.ticker, 20).toUpperCase(), company: str(body.company, 120),
            exchange: str(body.exchange, 40), sector: str(body.sector, 60), country: str(body.country, 60),
            priceCents: Math.max(0, cents(body.priceCents)), changePct: num(body.changePct),
            points: points.length ? points : [num(body.priceCents) / 100],
            image: safeUrl(body.image), location: str(body.location, 80),
            rankOrder: Math.round(num(body.rankOrder) || 100), visible: body.visible !== false,
            listingChecked: Boolean(body.listingChecked),
            status: (["open", "paused", "draft", "archived"].includes(str(body.status)) ? str(body.status) : "open") as Stock["status"],
          };
          if (!data.ticker || !data.company) throw new Error("Ticker and company are required.");
          const existing = s.stocks.find((x) => x.id === id);
          if (existing) { Object.assign(existing, data); log("stock_update", data.ticker); return { id: existing.id }; }
          const st: Stock = { id: uid("stk"), ...data };
          s.stocks.unshift(st); log("stock_create", data.ticker);
          return { id: st.id };
        }
        case "deleteStock": {
          const st = s.stocks.find((x) => x.id === str(body.id, 60));
          if (st) st.status = "archived";
          log("stock_archive", str(body.id, 60));
          return { archived: true };
        }
        case "postUpdate": {
          const project = s.projects.find((p) => p.id === str(body.projectId, 60));
          if (!project || !str(body.title, 160)) throw new Error("Please choose a project and write a title.");
          s.updates.unshift({ id: uid("upd"), projectId: project.id, title: str(body.title, 160),
            body: str(body.body, 2000), createdAt: nowIso() });
          log("project_update_post", project.name);
          return {};
        }
        case "answerQuestion": {
          const q = s.questions.find((x) => x.id === str(body.id, 60));
          if (!q) throw new Error("Question not found.");
          q.answer = str(body.answer, 2000); q.answeredAt = nowIso();
          notify(s, q.userId, "Your question was answered", q.answer.slice(0, 160));
          return {};
        }
        case "userBlock": {
          const u = s.users.find((x) => x.id === str(body.userId, 60));
          if (!u || u.role === "admin") throw new Error("User not found.");
          u.blocked = Boolean(body.blocked);
          if (u.blocked) s.sessions = s.sessions.filter((x) => x.userId !== u.id);
          log(u.blocked ? "user_block" : "user_unblock", u.email);
          return {};
        }
        case "kycDecision": {
          const u = s.users.find((x) => x.id === str(body.userId, 60));
          if (!u) throw new Error("User not found.");
          u.kycStatus = body.approve ? "approved" : "rejected";
          notify(s, u.id, "Identity verification update", body.approve ? "Your identity verification is approved." : "Your identity verification was not approved. Please contact support.");
          log("kyc_decision", `${u.email} ${u.kycStatus}`);
          return {};
        }
        case "balanceAdjust": {
          const u = s.users.find((x) => x.id === str(body.userId, 60));
          const amountCents = cents(body.amountCents);
          const reason = str(body.reason, 300);
          if (!u || amountCents === 0 || !reason) throw new Error("User, amount and reason are required.");
          if (u.balanceCents + amountCents < 0) throw new Error("Balance cannot go below zero.");
          credit(s, u, amountCents, "admin_adjustment", admin.id, reason);
          notify(s, u.id, "Balance updated", `Admin adjustment of ${fmtUsd(Math.abs(amountCents))}. Reason: ${reason}`);
          log("balance_adjust", `${u.email} ${amountCents} cents. ${reason}`);
          return {};
        }
        case "settleInvestment": {
          const inv = s.investments.find((i) => i.id === str(body.investmentId, 60));
          if (!inv || inv.status !== "active") throw new Error("Active investment not found.");
          if (inv.maturityAt > nowIso() && !body.early) throw new Error("This investment has not reached maturity yet.");
          const owner = s.users.find((u) => u.id === inv.userId);
          if (!owner) throw new Error("Investment owner not found.");
          const payout = body.payoutCents !== undefined && body.payoutCents !== ""
            ? cents(body.payoutCents) : settlementPayoutCents(inv);
          inv.status = "settled"; inv.settledAt = nowIso(); inv.payoutCents = payout;
          credit(s, owner, payout, "settlement", inv.id, "Investment settled at maturity");
          notify(s, owner.id, "Investment settled", `${fmtUsd(payout)} credited to your balance.`);
          log("investment_settle", `${inv.id} payout ${payout} cents`);
          return {};
        }
        case "cancelInvestment": {
          const inv = s.investments.find((i) => i.id === str(body.investmentId, 60));
          if (!inv || inv.status !== "active") throw new Error("Active investment not found.");
          const owner = s.users.find((u) => u.id === inv.userId);
          inv.status = "cancelled";
          reverseCommissions(s, inv);
          if (owner) {
            credit(s, owner, inv.amountCents, "investment_refund", inv.id, "Investment cancelled by our team. Principal refunded.");
            notify(s, owner.id, "Investment cancelled", `${fmtUsd(inv.amountCents)} principal refunded to your balance.`);
          }
          log("investment_cancel", inv.id);
          return {};
        }
        case "withdrawalDecision": {
          const w = s.withdrawals.find((x) => x.id === str(body.withdrawalId, 60));
          if (!w) throw new Error("Withdrawal not found.");
          const owner = s.users.find((u) => u.id === w.userId);
          const decision = str(body.decision, 20);
          if (decision === "reject" && w.status === "pending") {
            w.status = "rejected"; w.decidedAt = nowIso(); w.note = str(body.note, 300);
            if (owner) { credit(s, owner, w.amountCents + w.feeCents, "withdrawal_refund", w.id, "Withdrawal rejected. Amount returned."); notify(s, owner.id, "Withdrawal rejected", "Your amount was returned to your balance."); }
          } else if (decision === "approve" && w.status === "pending") {
            w.status = "approved"; w.decidedAt = nowIso();
            if (owner) notify(s, owner.id, "Withdrawal approved", "Your withdrawal is approved and will be paid shortly.");
          } else if (decision === "paid" && (w.status === "approved" || w.status === "pending")) {
            w.status = "paid"; w.decidedAt = nowIso(); w.txHash = str(body.txHash, 200);
            if (owner) notify(s, owner.id, "Withdrawal paid", `Your withdrawal was paid. Transaction reference: ${w.txHash || "recorded by admin"}`);
          } else throw new Error("This withdrawal cannot move to that status.");
          log("withdrawal_decision", `${w.id} ${w.status}`);
          return {};
        }
        case "exchangeDecision": {
          const listing = s.exchange.find((e) => e.id === str(body.listingId, 60));
          if (!listing || listing.status !== "pending_approval") throw new Error("Pending Exchange transfer not found.");
          const seller = s.users.find((u) => u.id === listing.sellerId);
          const buyer = s.users.find((u) => u.id === listing.buyerId);
          const inv = s.investments.find((i) => i.id === listing.investmentId);
          if (body.approve) {
            if (!inv || !buyer) throw new Error("Investment or buyer not found.");
            inv.userId = buyer.id; inv.source = "exchange";
            listing.status = "approved"; listing.decidedAt = nowIso();
            if (seller) { credit(s, seller, listing.priceCents, "exchange_sale", listing.id, "Exchange transfer approved. Sale amount credited."); notify(s, seller.id, "Exchange sale complete", `${fmtUsd(listing.priceCents)} credited to your balance.`); }
            notify(s, buyer.id, "Exchange transfer complete", "The investment now belongs to your account.");
          } else {
            listing.status = "listed"; listing.decidedAt = nowIso();
            if (buyer) { credit(s, buyer, listing.priceCents, "exchange_refund", listing.id, "Exchange transfer not approved. Amount returned."); notify(s, buyer.id, "Exchange transfer declined", "Your held amount was returned to your balance."); }
            listing.buyerId = "";
          }
          log("exchange_decision", `${listing.id} ${listing.status}`);
          return {};
        }
        case "saveAnnouncement": {
          const id = str(body.id, 60);
          const data = { title: str(body.title, 160), body: str(body.body, 1000),
            startsAt: str(body.startsAt, 40), endsAt: str(body.endsAt, 40), active: body.active !== false };
          if (!data.title) throw new Error("Announcement title is required.");
          const existing = s.announcements.find((a) => a.id === id);
          if (existing) Object.assign(existing, data);
          else s.announcements.unshift({ id: uid("ann"), ...data });
          log("announcement_save", data.title);
          return {};
        }
        case "deleteAnnouncement":
          s.announcements = s.announcements.filter((a) => a.id !== str(body.id, 60)); return {};
        case "saveFaq": {
          const id = str(body.id, 60);
          const data = { q: str(body.q, 300), a: str(body.a, 2000) };
          if (!data.q || !data.a) throw new Error("Question and answer are required.");
          const existing = s.faqs.find((f) => f.id === id);
          if (existing) Object.assign(existing, data);
          else s.faqs.push({ id: uid("faq"), ...data });
          return {};
        }
        case "deleteFaq":
          s.faqs = s.faqs.filter((f) => f.id !== str(body.id, 60)); return {};
        case "extendInvestment": {
          const inv = s.investments.find((i) => i.id === str(body.investmentId, 60));
          const months = Math.max(1, Math.min(12, Math.round(num(body.months) || 1)));
          if (!inv || inv.status !== "active") throw new Error("Active investment not found.");
          inv.maturityAt = addMonths(inv.maturityAt, months);
          const owner = s.users.find((u) => u.id === inv.userId);
          if (owner) notify(s, owner.id, "Investment maturity extended", `Your investment maturity moved to ${inv.maturityAt.slice(0, 10)}.`);
          log("investment_extend", `${inv.id} plus ${months} months`);
          return {};
        }
        case "manualDepositDecision": {
          const decision = str(body.decision, 20) === "reject" ? "reject" : "approve";
          const deposit = decideManualDeposit(s, admin.email, str(body.depositId, 60), decision, str(body.note, 500));
          return { depositId: deposit.id, status: deposit.status };
        }
        case "paymentReview": {
          const pay = s.payments.find((x) => x.id === str(body.paymentId, 60));
          if (!pay) throw new Error("Payment not found.");
          pay.reviewState = str(body.reviewState, 30) === "reviewed" ? "reviewed" : "needs_review";
          log("payment_review", `${pay.id} ${pay.reviewState}`);
          return {};
        }
        case "sendNotification": {
          const title = str(body.title, 160);
          const text = str(body.body, 1000);
          if (!title || !text) throw new Error("Notification title and text are required.");
          const target = str(body.userId, 60);
          const recipients = target ? s.users.filter((u) => u.id === target) : s.users.filter((u) => u.role === "client" && !u.blocked);
          recipients.forEach((u) => notify(s, u.id, title, text));
          log("notification_send", `${title} to ${recipients.length} clients`);
          return { sent: recipients.length };
        }
        case "supportReply": {
          const ticket = s.tickets.find((t) => t.id === str(body.ticketId, 60));
          const message = str(body.message, 2000);
          if (!ticket || message.length < 2) throw new Error("Ticket not found or message is empty.");
          ticket.messages.push({ from: "admin", body: message, at: nowIso() });
          ticket.status = "answered"; ticket.updatedAt = nowIso();
          notify(s, ticket.userId, "Support reply received", message.slice(0, 160));
          log("support_reply", ticket.id);
          return {};
        }
        case "supportClose": {
          const ticket = s.tickets.find((t) => t.id === str(body.ticketId, 60));
          if (!ticket) throw new Error("Ticket not found.");
          ticket.status = body.reopen ? "open" : "closed"; ticket.updatedAt = nowIso();
          log("support_close", ticket.id);
          return {};
        }
        case "resetAccess": {
          const u = s.users.find((x) => x.id === str(body.userId, 60));
          if (!u) throw new Error("User not found.");
          s.sessions = s.sessions.filter((x) => x.userId !== u.id);
          log("user_reset_access", u.email);
          return {};
        }
        case "createSubAdmin": {
          if (admin.role !== "admin") throw new Error("Only the owner admin can manage admin roles.");
          const name = str(body.name, 80);
          const email = str(body.email, 120).toLowerCase();
          const password = str(body.password, 200);
          const permissions = Array.isArray(body.permissions)
            ? body.permissions.map((x) => str(x, 30)).filter((x) => ["content", "clients", "finance"].includes(x)) : [];
          if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !strongPassword(password)) {
            throw new Error("Name, valid email and a password of at least 10 characters with letters and numbers are required.");
          }
          if (s.users.some((u) => u.email === email)) throw new Error("An account with this email already exists.");
          const sub = makeUser(name, email, password, "subadmin", "", permissions);
          ensureUniqueReferralCode(s, sub);
          s.users.unshift(sub);
          log("subadmin_create", `${email} ${permissions.join(", ")}`);
          return { id: sub.id };
        }
        case "deleteSubAdmin": {
          if (admin.role !== "admin") throw new Error("Only the owner admin can manage admin roles.");
          const target = s.users.find((u) => u.id === str(body.userId, 60) && u.role === "subadmin");
          if (!target) throw new Error("Sub admin account not found.");
          target.blocked = true;
          s.sessions = s.sessions.filter((x) => x.userId !== target.id);
          log("subadmin_disable", target.email);
          return {};
        }
        case "saveSpotlight": {
          const item = {
            id: str(body.id, 60) || uid("spot"),
            name: str(body.name, 100), photo: safeUrl(body.photo),
            country: str(body.country, 80), tier: str(body.tier, 60),
            line: str(body.line, 300), published: Boolean(body.published),
            sortOrder: Math.round(num(body.sortOrder) || 100),
          };
          if (!item.name) throw new Error("Investor name is required. Add only real investors who agreed to be shown.");
          const idx = s.spotlights.findIndex((x) => x.id === item.id);
          if (idx >= 0) s.spotlights[idx] = item; else s.spotlights.unshift(item);
          log("spotlight_save", item.name);
          return { id: item.id };
        }
        case "deleteSpotlight": {
          s.spotlights = s.spotlights.filter((x) => x.id !== str(body.id, 60));
          log("spotlight_delete", str(body.id, 60));
          return {};
        }
        case "savePartner": {
          const item = {
            id: str(body.id, 60) || uid("partner"),
            name: str(body.name, 120), logo: safeUrl(body.logo),
            country: str(body.country, 80), sector: str(body.sector, 80),
            website: safeUrl(body.website, false), published: Boolean(body.published),
            sortOrder: Math.round(num(body.sortOrder) || 100),
          };
          if (!item.name) throw new Error("Company name is required. Add only companies with a real agreement.");
          const idx = s.partners.findIndex((x) => x.id === item.id);
          if (idx >= 0) s.partners[idx] = item; else s.partners.unshift(item);
          log("partner_save", item.name);
          return { id: item.id };
        }
        case "deletePartner": {
          s.partners = s.partners.filter((x) => x.id !== str(body.id, 60));
          log("partner_delete", str(body.id, 60));
          return {};
        }
        case "userRankingHide": {
          const u = s.users.find((x) => x.id === str(body.userId, 60));
          if (!u) throw new Error("User not found.");
          u.rankingHidden = Boolean(body.hidden);
          log("user_ranking_hide", `${u.email} ${u.rankingHidden}`);
          return {};
        }
        case "userCommissionOverride": {
          const u = s.users.find((x) => x.id === str(body.userId, 60));
          if (!u) throw new Error("User not found.");
          if (body.clear) u.commissionOverride = null;
          else if (Array.isArray(body.rates)) u.commissionOverride = [Math.max(0, num((body.rates as unknown[])[0]))];
          else throw new Error("Please provide the direct partnership percentage.");
          log("commission_override", `${u.email} ${u.commissionOverride ? u.commissionOverride.join(", ") : "platform rates"}`);
          return {};
        }
        case "saveSettings": {
          const st = s.settings;
          st.siteName = str(body.siteName, 80) || st.siteName;
          st.logoText = str(body.logoText, 80) || st.logoText;
          st.tagline = str(body.tagline, 300); st.heroTitle = str(body.heroTitle, 200);
          st.heroSub = str(body.heroSub, 600); st.heroImage = safeUrl(body.heroImage) || st.heroImage;
          st.supportEmail = str(body.supportEmail, 120);
          st.aboutText = str(body.aboutText, 2000);
          if (Array.isArray(body.howSteps)) {
            st.howSteps = body.howSteps.slice(0, 8).map((x: Body) => ({ title: str(x.title, 120), text: str(x.text, 600) })).filter((x) => x.title);
          }
          st.footerText = str(body.footerText, 600);
          if (body.socialLinks && typeof body.socialLinks === "object") {
            const links = body.socialLinks as Body;
            st.socialLinks = { facebook: safeUrl(links.facebook, false), telegram: safeUrl(links.telegram, false),
              x: safeUrl(links.x, false), youtube: safeUrl(links.youtube, false), linkedin: safeUrl(links.linkedin, false) };
          }
          if (Array.isArray(body.sectors)) {
            st.sectors = body.sectors.map((x) => str(x, 60)).filter(Boolean).slice(0, 40);
          }
          st.registrationEnabled = body.registrationEnabled !== false;
          st.rankingEnabled = body.rankingEnabled !== false;
          st.rankingLimit = Math.max(1, Math.min(50, Math.round(num(body.rankingLimit) || 10)));
          st.requireKycInvest = Boolean(body.requireKycInvest);
          if (body.legalPages && typeof body.legalPages === "object") {
            const pages = body.legalPages as Body;
            st.legalPages = { terms: str(pages.terms, 20000), privacy: str(pages.privacy, 20000), risk: str(pages.risk, 20000) };
          }
          st.minDepositCents = Math.max(0, cents(body.minDepositCents));
          st.minWithdrawCents = Math.max(0, cents(body.minWithdrawCents));
          st.withdrawFeePct = Math.max(0, num(body.withdrawFeePct));
          st.maintenance = Boolean(body.maintenance);
          st.requireKycWithdraw = Boolean(body.requireKycWithdraw);
          st.oxapaySandbox = Boolean(body.oxapaySandbox);
          st.oxapayEnabled = Boolean(body.oxapayEnabled);
          const manualBep20 = normalizeDepositAddress(str(body.manualDepositBep20Address, 200));
          const manualTrc20 = normalizeDepositAddress(str(body.manualDepositTrc20Address, 200));
          if (!validDepositAddress("BEP20", manualBep20)) {
            throw new Error("Please enter a valid USDT BEP20 deposit wallet address starting with 0x, or leave it empty.");
          }
          if (!validDepositAddress("TRC20", manualTrc20)) {
            throw new Error("Please enter a valid USDT TRC20 deposit wallet address starting with T, or leave it empty.");
          }
          st.manualDepositBep20Address = manualBep20;
          st.manualDepositTrc20Address = manualTrc20;
          st.manualDepositInstructions = str(body.manualDepositInstructions, 1000);
          st.minInvestmentCents = Math.max(0, cents(body.minInvestmentCents));
          st.referralEnabled = body.referralEnabled !== false;
          if (Array.isArray(body.referralRates)) {
            st.referralRates = [0, 1, 2].map((i) => Math.max(0, num((body.referralRates as unknown[])[i])));
          }
          st.referralMinInvestmentCents = Math.max(0, cents(body.referralMinInvestmentCents));
          if (body.profitUnlockDays !== undefined) st.profitUnlockDays = Math.max(0, Math.min(365, Math.round(num(body.profitUnlockDays))));
          if (body.invitationPartnershipPct !== undefined) {
            st.invitationPartnershipPct = Math.max(0, Math.min(100, num(body.invitationPartnershipPct)));
            st.referralRates = [st.invitationPartnershipPct, 0, 0];
          }
          st.checkoutMode = body.checkoutMode === "hosted" ? "hosted" : "qr";
          st.enableBep20 = body.enableBep20 !== false;
          st.enableTrc20 = body.enableTrc20 !== false;
          st.paymentLifetimeMinutes = Math.max(15, Math.min(2880, Math.round(num(body.paymentLifetimeMinutes) || 60)));
          if (Array.isArray(body.clubTiers)) {
            st.clubTiers = body.clubTiers.slice(0, 8).map((t: Body) => ({
              name: str(t.name, 40), minInvestedCents: Math.max(0, cents(t.minInvestedCents)),
            })).filter((t) => t.name);
          }
          const emailFrom = str(body.emailFrom, 160);
          if (emailFrom && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailFrom.replace(/^.*<([^>]+)>.*$/, "$1"))) {
            throw new Error("Please enter a valid sender email address.");
          }
          st.emailFrom = emailFrom;
          st.emailVerificationEnabled = Boolean(body.emailVerificationEnabled);
          const resendKey = str(body.resendKey, 300);
          if (resendKey) { st.resendKeyEnc = encryptSecret(resendKey); log("resend_key_set", "Email sending key updated in admin settings."); }
          if (body.clearResendKey) { st.resendKeyEnc = ""; log("resend_key_clear", "Email sending key removed."); }
          const key = str(body.oxapayKey, 300);
          if (key) { st.oxapayKeyEnc = encryptSecret(key); log("oxapay_key_set", "Merchant API key updated in admin settings."); }
          if (body.clearOxapayKey) { st.oxapayKeyEnc = ""; log("oxapay_key_clear", "Merchant API key removed."); }
          log("settings_save", st.siteName);
          return { gatewayEnabled: st.oxapayEnabled, gatewayConfigured: gatewayCheckoutAvailable(s), emailConfigured: Boolean(st.resendKeyEnc && st.emailFrom), emailVerificationEnabled: st.emailVerificationEnabled };
        }
        default:
          throw new Error("Unknown action.");
      }
    });
    return NextResponse.json({ ok: true, ...result });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Something went wrong. Please try again.");
  }
}
