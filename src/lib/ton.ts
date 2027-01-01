import { TON_DEPOSIT_ADDRESS, TON_VERIFY_AMOUNT_NANO } from "./game-logic";

const TONCENTER_BASE = "https://toncenter.com/api/v2";

interface ToncenterMessage {
  source?: string;
  destination?: string;
  value?: string;
  message?: string;
  fwd_fee?: string;
}

interface ToncenterTransaction {
  hash?: string;
  success?: boolean;
  in_msg?: ToncenterMessage;
  out_msgs?: ToncenterMessage[];
}

interface ToncenterResponse {
  ok: boolean;
  result?: ToncenterTransaction[];
  error?: string;
}

export interface TonVerificationResult {
  found: boolean;
  txHash?: string;
  amountNano?: string;
  message?: string;
}

function normalizeAddress(addr: string): string {
  return addr.trim().toLowerCase();
}

/**
 * Checks the TON blockchain (via toncenter) for a real, successful incoming
 * transfer of >= 0.35 TON to the deposit address sent FROM the user's own
 * connected wallet. Only an on-chain transaction from that exact wallet
 * counts — a button press or pasted tx ID is never enough.
 */
export async function findVerificationTransaction(
  userWalletAddress: string
): Promise<TonVerificationResult> {
  const url = `${TONCENTER_BASE}/getTransactions?address=${encodeURIComponent(
    TON_DEPOSIT_ADDRESS
  )}&limit=100`;

  let data: ToncenterResponse;
  try {
    const res = await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    data = (await res.json()) as ToncenterResponse;
  } catch (err) {
    return {
      found: false,
      message:
        err instanceof Error
          ? `Network error reaching TON network: ${err.message}`
          : "Network error reaching TON network",
    };
  }

  if (!data.ok || !Array.isArray(data.result)) {
    return {
      found: false,
      message: "TON network did not return transaction data. Try again shortly.",
    };
  }

  const userAddr = normalizeAddress(userWalletAddress);

  for (const tx of data.result) {
    if (tx.success === false) continue;
    const inMsg = tx.in_msg;
    if (!inMsg) continue;

    // Must come from the user's own connected wallet
    const sender = normalizeAddress(inMsg.source || "");
    if (!sender || sender !== userAddr) continue;

    const value = BigInt(inMsg.value || "0");
    if (value < BigInt(TON_VERIFY_AMOUNT_NANO)) continue;

    if (!tx.hash) continue;

    return {
      found: true,
      txHash: tx.hash,
      amountNano: inMsg.value,
      message: inMsg.message,
    };
  }

  return {
    found: false,
    message:
      "No 0.35 TON payment from your connected wallet was found on the TON network yet. Use the Pay button, confirm in your wallet, wait for the transaction, then verify again.",
  };
}

export function isValidTonAddress(address: string): boolean {
  const a = address.trim();
  return /^(EQ|UQ)[A-Za-z0-9_-]{46}$/.test(a) || /^0:[a-fA-F0-9]{64}$/.test(a);
}
