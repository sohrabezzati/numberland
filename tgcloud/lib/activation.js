/** Virtual-number status codes and price formatting (the provider is called by the main server only). */

export const DEFAULT_BASE_URL = 'https://secondnumber.io/stubs/handler_api.php';
export const DEFAULT_MARKUP_PERCENT = 20;

export const ActivationSetStatus = {
  SMS_SENT: 1,
  REQUEST_MORE_SMS: 3,
  COMPLETE: 6,
  CANCEL: 8,
};

export function applyMarkup(basePrice, markupPercent = DEFAULT_MARKUP_PERCENT) {
  const num = Number(basePrice);
  if (!Number.isFinite(num) || num < 0) return null;
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_MARKUP_PERCENT;
  return Math.round(num * (1 + pct / 100) * 100) / 100;
}

export function removeMarkup(retailPrice, markupPercent = DEFAULT_MARKUP_PERCENT) {
  const num = Number(retailPrice);
  if (!Number.isFinite(num) || num <= 0) return null;
  const pct = Number.isFinite(Number(markupPercent)) ? Number(markupPercent) : DEFAULT_MARKUP_PERCENT;
  const divisor = 1 + pct / 100;
  if (divisor <= 0) return num;
  return Math.floor((num / divisor) * 100) / 100;
}

export function formatPrice(price) {
  const num = Number(price);
  if (!Number.isFinite(num)) return 'N/A';
  return `$${num.toFixed(2)}`;
}
