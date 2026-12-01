/** Payment method labels and display helpers (verification happens on the main server). */

export const PAYMENT_METHODS = {
  binance: {
    id: 'binance',
    title: 'Binance Pay',
    emoji: '🟡',
    currency: 'USD',
    network: 'Binance Pay',
    hasQr: false,
    sessionMinutes: 15,
  },
  usdt_bep20: {
    id: 'usdt_bep20',
    title: 'USDT (BEP20)',
    emoji: '🟢',
    currency: 'USDT',
    network: 'BEP20 (BSC)',
    tokenContract: '0x55d398326f99059ff775485246999027b3197955',
    decimals: 18,
    hasQr: true,
    sessionMinutes: 10,
  },
  usdc_bep20: {
    id: 'usdc_bep20',
    title: 'USDC (BEP20)',
    emoji: '🔵',
    currency: 'USDC',
    network: 'BEP20 (BSC)',
    tokenContract: '0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d',
    decimals: 18,
    hasQr: true,
    sessionMinutes: 10,
  },
};

const BSC_RPC_URLS = [
  'https://bsc-dataseed.binance.org/',
  'https://bsc-dataseed1.defibit.io/',
  'https://bsc-dataseed1.ninicoin.io/',
];

const ERC20_TRANSFER_TOPIC =
  '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

/**
 * Formats a Date into HH:MM in Asia/Kabul time (UTC+4:30).
 */
export function formatKabulTime(date) {
  const d = date instanceof Date ? date : new Date(date);
  const kabulMs = d.getTime() + (4 * 60 + 30) * 60 * 1000;
  const kd = new Date(kabulMs);
  const hh = String(kd.getUTCHours()).padStart(2, '0');
  const mm = String(kd.getUTCMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function buildQrImageUrl(address) {
  return `https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=12&data=${encodeURIComponent(
    String(address || '').trim()
  )}`;
}
