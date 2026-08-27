import { messages, type Locale, type MessageKey } from './messages';
import { NextResponse } from 'next/server';
import { jsonError } from '@/lib/server/api-helpers';

export interface ApiErrorPayload {
  code?: string | null;
  message?: string | null;
  messageFa?: string | null;
  messageEn?: string | null;
  error?: string | ApiErrorPayload | null;
}

export interface BilingualApiMessage {
  code: string;
  messageFa: string;
  messageEn: string;
}

export class LocalizedApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly messageFa: string;
  readonly messageEn: string;

  constructor(status: number, message: BilingualApiMessage) {
    super(message.messageFa);
    this.name = 'LocalizedApiError';
    this.status = status;
    this.code = message.code;
    this.messageFa = message.messageFa;
    this.messageEn = message.messageEn;
  }
}

/** Preserves the legacy `error` field while exposing both localized messages. */
export function localizedJsonError(error: unknown) {
  if (error instanceof LocalizedApiError) {
    return NextResponse.json(
      {
        code: error.code,
        messageFa: error.messageFa,
        messageEn: error.messageEn,
        error: error.messageFa,
      },
      { status: error.status },
    );
  }
  return jsonError(error);
}

type LocalizedMessage = Readonly<Record<Locale, string>>;

const API_ERROR_BY_CODE: Readonly<Record<string, LocalizedMessage>> = {
  UNAUTHORIZED: {
    fa: messages.fa.unauthorizedError,
    en: messages.en.unauthorizedError,
  },
  FORBIDDEN: {
    fa: messages.fa.forbiddenError,
    en: messages.en.forbiddenError,
  },
  NOT_FOUND: {
    fa: messages.fa.notFoundError,
    en: messages.en.notFoundError,
  },
  VALIDATION_ERROR: {
    fa: messages.fa.validationError,
    en: messages.en.validationError,
  },
  NETWORK_ERROR: {
    fa: messages.fa.networkError,
    en: messages.en.networkError,
  },
};

function nonEmpty(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function asPayload(value: unknown): ApiErrorPayload | undefined {
  if (!value || typeof value !== 'object') return undefined;
  return value as ApiErrorPayload;
}

/** Returns a localized dictionary fallback without requiring a React hook. */
export function getGenericErrorMessage(
  locale: Locale,
  key: MessageKey = 'genericError',
): string {
  const value = messages[locale][key];
  return typeof value === 'string' ? value : messages[locale].genericError;
}

/**
 * Selects the best user-facing API error. Localized server text wins, followed
 * by a known error code, a legacy `message`/string `error`, then the fallback.
 */
export function resolveApiErrorMessage(
  value: unknown,
  locale: Locale,
  fallback: MessageKey | string = 'genericError',
): string {
  const payload = asPayload(value);

  if (!payload) {
    return nonEmpty(value) ?? resolveFallback(locale, fallback);
  }

  const nested = asPayload(payload.error);
  const localized =
    locale === 'fa'
      ? nonEmpty(payload.messageFa) ?? nonEmpty(nested?.messageFa)
      : nonEmpty(payload.messageEn) ?? nonEmpty(nested?.messageEn);
  if (localized) return localized;

  const code = nonEmpty(payload.code) ?? nonEmpty(nested?.code);
  if (code) {
    const known = API_ERROR_BY_CODE[code.toUpperCase()];
    if (known) return known[locale];
  }

  return (
    nonEmpty(payload.message) ??
    nonEmpty(nested?.message) ??
    nonEmpty(payload.error) ??
    resolveFallback(locale, fallback)
  );
}

function resolveFallback(locale: Locale, fallback: MessageKey | string): string {
  if (fallback in messages[locale]) {
    return getGenericErrorMessage(locale, fallback as MessageKey);
  }
  return nonEmpty(fallback) ?? messages[locale].genericError;
}
