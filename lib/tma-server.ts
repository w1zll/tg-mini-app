import "server-only";

import {
  AuthDateInvalidError,
  ExpiredError,
  parse,
  SignatureInvalidError,
  SignatureMissingError,
  validate,
} from "@telegram-apps/init-data-node";

const INIT_DATA_MAX_AGE_SECONDS = 60 * 60 * 24;

export type VerifiedInitData = {
  ok: true;
  user: unknown;
  chat: unknown;
  authDate: string;
  expiresAt: string;
  startParam: string | null;
};

export type VerificationFailure = {
  ok: false;
  code:
    | "bot_token_missing"
    | "init_data_missing"
    | "expired"
    | "signature_missing"
    | "signature_invalid"
    | "auth_date_invalid"
    | "invalid_payload";
  message: string;
};

export type VerificationResult = VerifiedInitData | VerificationFailure;

export function getTmaHealth() {
  return {
    ok: true,
    botTokenConfigured: Boolean(process.env.BOT_TOKEN),
    appUrlConfigured: Boolean(process.env.NEXT_PUBLIC_APP_URL),
    botUsernameConfigured: Boolean(process.env.NEXT_PUBLIC_TG_BOT_USERNAME),
    runtime: "next-route-handler",
  };
}

export function verifyInitData(initData: unknown): VerificationResult {
  if (typeof process.env.BOT_TOKEN !== "string" || !process.env.BOT_TOKEN) {
    return {
      ok: false,
      code: "bot_token_missing",
      message: "BOT_TOKEN is not configured on the server.",
    };
  }

  if (typeof initData !== "string" || !initData.trim()) {
    return {
      ok: false,
      code: "init_data_missing",
      message: "Telegram initData is missing.",
    };
  }

  try {
    validate(initData, process.env.BOT_TOKEN, {
      expiresIn: INIT_DATA_MAX_AGE_SECONDS,
    });

    const parsed = parse(initData);
    const authDateValue = parsed.authDate;
    const authDate =
      authDateValue instanceof Date
        ? authDateValue
        : typeof authDateValue === "string" || typeof authDateValue === "number"
          ? new Date(authDateValue)
          : new Date(0);
    const expiresAt = new Date(
      authDate.getTime() + INIT_DATA_MAX_AGE_SECONDS * 1000,
    );

    return {
      ok: true,
      user: parsed.user ?? null,
      chat: parsed.chat ?? null,
      authDate: authDate.toISOString(),
      expiresAt: expiresAt.toISOString(),
      startParam:
        typeof parsed.startParam === "string" ? parsed.startParam : null,
    };
  } catch (error) {
    if (error instanceof ExpiredError) {
      return {
        ok: false,
        code: "expired",
        message: "Telegram initData is older than the accepted max age.",
      };
    }

    if (error instanceof SignatureMissingError) {
      return {
        ok: false,
        code: "signature_missing",
        message: "Telegram initData does not include a signature hash.",
      };
    }

    if (error instanceof SignatureInvalidError) {
      return {
        ok: false,
        code: "signature_invalid",
        message: "Telegram initData signature is invalid.",
      };
    }

    if (error instanceof AuthDateInvalidError) {
      return {
        ok: false,
        code: "auth_date_invalid",
        message: "Telegram initData auth_date is missing or invalid.",
      };
    }

    return {
      ok: false,
      code: "invalid_payload",
      message: error instanceof Error ? error.message : "Invalid initData.",
    };
  }
}
