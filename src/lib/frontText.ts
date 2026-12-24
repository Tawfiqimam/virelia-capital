/** Front pages never show internal or checkout network wording. Stored
 * content is cleaned here so older saved text cannot leak to the front. */
export function cleanInviteText(value: unknown): string {
  let text = typeof value === "string" ? value : "";
  const rules: [RegExp, string][] = [
    [/referral commission/gi, "invite commission"],
    [/referral programme/gi, "invite programme"],
    [/referral link/gi, "invite link"],
    [/referral code/gi, "invite code"],
    [/referral team/gi, "invite team"],
    [/referrals/gi, "invites"],
    [/referral/gi, "invite"],
    [/referrers/gi, "inviters"],
    [/referrer/gi, "inviter"],
    [/referred/gi, "invited"],
    [/\bRefer\b/g, "Invite"],
  ];
  for (const [pattern, replacement] of rules) {
    text = text.replace(pattern, (m) => m[0] === m[0].toUpperCase() && m[0] !== m[0].toLowerCase()
      ? replacement[0].toUpperCase() + replacement.slice(1) : replacement);
  }
  return text;
}

export function cleanFrontText(value: unknown): string {
  let text = cleanInviteText(value);
  const rules: [RegExp, string][] = [
    [/admin panel/gi, "client panel"],
    [/Admin approval/g, "Team review"],
    [/admin approval/gi, "team review"],
    [/The admin/g, "Our team"],
    [/the admin/gi, "our team"],
    [/by admin/gi, "by our team"],
    [/\badmin\b/gi, "our team"],
    [/confirms payment as paid/gi, "is confirmed"],
    [/confirmed as paid/gi, "confirmed"],
    [/through OxaPay/gi, "through secure checkout"],
    [/with OxaPay/gi, "through secure checkout"],
    [/OxaPay/gi, "secure checkout"],
    [/USDT\s+(?:BEP20|TRC20)/gi, "digital transfer"],
    [/USDT wallet/gi, "digital wallet"],
    [/USDT/gi, "digital funds"],
    [/BEP20/gi, "secure network"],
    [/TRC20/gi, "secure network"],
    [/payments/gi, "transfers"],
    [/payment/gi, "transfer"],
  ];
  for (const [pattern, replacement] of rules) text = text.replace(pattern, replacement);
  return text;
}
