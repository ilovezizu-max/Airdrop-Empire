import crypto from "node:crypto";

const TELEGRAM_API_BASE = "https://api.telegram.org";

function getBotToken(): string {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    throw new Error("TELEGRAM_BOT_TOKEN is not configured on the server.");
  }
  return token;
}

export function isBotTokenConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
}

export function getMaskedBotToken(): string {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return "NOT_SET";
  if (token.length < 14) return "****";
  return `${token.slice(0, 6)}••••••••${token.slice(-4)}`;
}

export function getWebhookSecret(): string {
  return (
    process.env.TELEGRAM_WEBHOOK_SECRET?.trim() ||
    crypto
      .createHash("sha256")
      .update(`empire_wh_${getBotToken()}`)
      .digest("hex")
      .slice(0, 32)
  );
}

export interface TelegramWebAppUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
  photo_url?: string;
}

export interface ValidatedWebAppData {
  user: TelegramWebAppUser;
  authDate: number;
  startParam?: string;
  queryId?: string;
}

/**
 * Official Telegram Mini App initData HMAC-SHA256 verification:
 * secretKey = HMAC_SHA256("WebAppData", botToken)
 * hash      = HMAC_SHA256(secretKey, dataCheckString)
 */
export function validateTelegramWebAppData(
  initData: string
): { valid: true; data: ValidatedWebAppData } | { valid: false; error: string } {
  try {
    if (!initData || typeof initData !== "string") {
      return { valid: false, error: "Missing initData" };
    }

    const params = new URLSearchParams(initData);
    const providedHash = params.get("hash");
    if (!providedHash) {
      return { valid: false, error: "Missing hash parameter" };
    }

    const authDateStr = params.get("auth_date");
    const authDate = authDateStr ? Number(authDateStr) : 0;
    if (!authDate || Number.isNaN(authDate)) {
      return { valid: false, error: "Invalid auth_date" };
    }

    // Reject initData older than 24 hours
    const nowSec = Math.floor(Date.now() / 1000);
    if (nowSec - authDate > 86400) {
      return { valid: false, error: "Telegram auth session expired" };
    }

    const entries: [string, string][] = [];
    for (const [key, value] of params.entries()) {
      if (key === "hash") continue;
      entries.push([key, value]);
    }
    entries.sort(([a], [b]) => a.localeCompare(b));
    const dataCheckString = entries.map(([k, v]) => `${k}=${v}`).join("\n");

    const botToken = getBotToken();
    const secretKey = crypto
      .createHmac("sha256", "WebAppData")
      .update(botToken)
      .digest();

    const calculatedHash = crypto
      .createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest("hex");

    const aBuf = Buffer.from(calculatedHash, "hex");
    const bBuf = Buffer.from(providedHash, "hex");
    if (aBuf.length !== bBuf.length || !crypto.timingSafeEqual(aBuf, bBuf)) {
      return { valid: false, error: "Invalid Telegram WebApp signature" };
    }

    const userJson = params.get("user");
    if (!userJson) {
      return { valid: false, error: "Missing Telegram user payload" };
    }

    const user = JSON.parse(userJson) as TelegramWebAppUser;
    if (!user?.id) {
      return { valid: false, error: "Invalid Telegram user ID" };
    }

    return {
      valid: true,
      data: {
        user,
        authDate,
        startParam: params.get("start_param") || undefined,
        queryId: params.get("query_id") || undefined,
      },
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : "Validation error",
    };
  }
}

export interface TelegramApiResponse<T = unknown> {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
}

export async function telegramApi<T = unknown>(
  method: string,
  payload?: Record<string, unknown>
): Promise<TelegramApiResponse<T>> {
  const token = getBotToken();
  const url = `${TELEGRAM_API_BASE}/bot${token}/${method}`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload ?? {}),
      cache: "no-store",
    });
    const json = (await res.json()) as TelegramApiResponse<T>;
    return json;
  } catch (err) {
    return {
      ok: false,
      description:
        err instanceof Error ? err.message : "Network error contacting Telegram API",
    };
  }
}

export interface TelegramBotMe {
  id: number;
  is_bot: boolean;
  first_name: string;
  username: string;
  can_join_groups?: boolean;
  can_read_all_group_messages?: boolean;
  supports_inline_queries?: boolean;
}

export interface TelegramWebhookInfo {
  url: string;
  has_custom_certificate: boolean;
  pending_update_count: number;
  last_error_date?: number;
  last_error_message?: string;
  max_connections?: number;
}

export async function getBotInfo() {
  return telegramApi<TelegramBotMe>("getMe");
}

export async function getWebhookInfo() {
  return telegramApi<TelegramWebhookInfo>("getWebhookInfo");
}

export async function setWebhook(webhookUrl: string) {
  return telegramApi<boolean>("setWebhook", {
    url: webhookUrl,
    secret_token: getWebhookSecret(),
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: false,
  });
}

export async function setChatMenuButton(webAppUrl: string, text = "🚀 Open Airdrop Empire") {
  return telegramApi<boolean>("setChatMenuButton", {
    menu_button: {
      type: "web_app",
      text,
      web_app: {
        url: webAppUrl,
      },
    },
  });
}

export async function setBotCommands() {
  return telegramApi<boolean>("setMyCommands", {
    commands: [
      { command: "start", description: "🚀 Start Airdrop Empire & Open Mini App" },
      { command: "mine", description: "⛏ Check Mining Status & Claim Points" },
      { command: "airdrops", description: "🪂 Latest Active Airdrops" },
      { command: "ref", description: "👥 Your Referral Link & Invite Stats" },
      { command: "balance", description: "💎 Your Points & Empire Rank" },
      { command: "help", description: "ℹ️ Commands & Support" },
    ],
  });
}

export async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  replyMarkup?: Record<string, unknown>
) {
  return telegramApi<{ message_id: number }>("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
  });
}

export async function answerCallbackQuery(
  callbackQueryId: string,
  text?: string
) {
  return telegramApi<boolean>("answerCallbackQuery", {
    callback_query_id: callbackQueryId,
    ...(text ? { text } : {}),
  });
}

export interface TelegramChatMember {
  status: "creator" | "administrator" | "member" | "restricted" | "left" | "kicked";
  user?: { id: number };
}

export async function getChatMember(chatId: string, userId: string | number) {
  return telegramApi<TelegramChatMember>("getChatMember", {
    chat_id: chatId,
    user_id: userId,
  });
}

export function isChatMemberStatus(status?: string): boolean {
  return status === "member" || status === "administrator" || status === "creator";
}

export function isRealTelegramUserId(telegramId: string): boolean {
  return /^\d{5,20}$/.test(telegramId);
}
