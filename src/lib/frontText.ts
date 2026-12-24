/** Front pages never show internal or checkout network wording. Stored
 * content is cleaned here so older saved text cannot leak to the front. */
export function cleanFrontText(value: unknown): string {
  let text = typeof value === "string" ? value : "";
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
