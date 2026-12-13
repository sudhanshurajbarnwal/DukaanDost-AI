import { GoogleGenAI } from '@google/genai';

const DEFAULT_MODEL = 'gemini-3.8-flash';
const DEFAULT_TIMEOUT_MS = 25000;

export class GeminiServiceError extends Error {
  constructor(message, { code = 'GEMINI_ERROR', statusCode = 502, details = null } = {}) {
    super(message);
    this.name = 'GeminiServiceError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = details;
  }
}

export function getConfiguredModel() {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured || DEFAULT_MODEL;
}

export function isApiKeyConfigured() {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key !== 'your_gemini_api_key_here');
}

export function getGeminiConfigStatus() {
  return {
    configured: isApiKeyConfigured(),
    model: getConfiguredModel(),
    provider: 'Google Gemini Interactions API',
  };
}

function createClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'your_gemini_api_key_here') {
    throw new GeminiServiceError(
      'GEMINI_API_KEY is not configured on the server. Add a valid GEMINI_API_KEY to server/.env and restart the backend.',
      {
        code: 'MISSING_API_KEY',
        statusCode: 503,
        details: {
          setupHint: 'Set GEMINI_API_KEY in server/.env and restart the server.',
          model: getConfiguredModel(),
        },
      }
    );
  }

  return new GoogleGenAI({ apiKey });
}

export function sanitizeErrorText(text) {
  let cleaned = String(text || '')
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_KEY]')
    .replace(/AQ\.[0-9A-Za-z_-]{15,}/g, '[REDACTED_KEY]');

  const activeKey = process.env.GEMINI_API_KEY?.trim();
  if (activeKey && activeKey.length >= 8) {
    cleaned = cleaned.split(activeKey).join('[REDACTED_KEY]');
  }

  return cleaned.trim();
}

export function classifyGeminiError(error, model) {
  if (error instanceof GeminiServiceError) {
    return error;
  }

  const status = error?.status ?? error?.statusCode ?? error?.cause?.status;
  const bodyText = typeof error?.body === 'string' ? error.body : JSON.stringify(error?.body || '');
  const innerErrorText = typeof error?.error === 'string' ? error.error : JSON.stringify(error?.error || '');
  const rawMessage = sanitizeErrorText(`${error?.message || ''} ${bodyText} ${innerErrorText}`);
  const lower = rawMessage.toLowerCase();

  if (
    lower.includes('abort') ||
    lower.includes('timeout') ||
    lower.includes('timed out') ||
    error?.name === 'AbortError' ||
    error?.name === 'TimeoutError' ||
    error?.name === 'ContinuationInterruptedError'
  ) {
    return new GeminiServiceError(
      'Gemini took too long to respond. Please try again in a moment.',
      {
        code: 'GEMINI_TIMEOUT',
        statusCode: 504,
      }
    );
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api key not valid') ||
    lower.includes('api_key_invalid') ||
    lower.includes('invalid api key') ||
    lower.includes('permission denied') ||
    lower.includes('unauthenticated')
  ) {
    return new GeminiServiceError(
      'The configured GEMINI_API_KEY appears invalid or lacks permission. Please verify GEMINI_API_KEY in server/.env.',
      {
        code: 'INVALID_API_KEY',
        statusCode: 401,
      }
    );
  }

  if (
    status === 404 ||
    status === 503 ||
    lower.includes('not found') ||
    lower.includes('service_unavailable') ||
    lower.includes('experiencing high demand') ||
    lower.includes('unsupported model') ||
    (lower.includes('model') && (lower.includes('invalid') || lower.includes('unavailable') || lower.includes('not supported')))
  ) {
    const isHighDemand = status === 503 || lower.includes('high demand') || lower.includes('service_unavailable');
    return new GeminiServiceError(
      isHighDemand
        ? `Configured Gemini model "${model}" is currently unavailable due to high demand (503). Wait and retry, or update GEMINI_MODEL in server/.env.`
        : `Configured Gemini model "${model}" is unavailable or not supported for Interactions API with this key. Update GEMINI_MODEL in server/.env and restart the server.`,
      {
        code: 'MODEL_UNAVAILABLE',
        statusCode: isHighDemand ? 503 : 400,
        details: {
          configuredModel: model,
          suggestion: 'Set GEMINI_MODEL=gemini-3.5-flash-lite in server/.env if your current model is unavailable.',
        },
      }
    );
  }

  if (status === 429 || lower.includes('quota') || lower.includes('rate limit') || lower.includes('resource_exhausted')) {
    return new GeminiServiceError(
      'Gemini API rate limit or quota exceeded. Please wait briefly and try again.',
      {
        code: 'GEMINI_RATE_LIMIT',
        statusCode: 429,
      }
    );
  }

  return new GeminiServiceError(
    'Unable to reach Gemini right now. Please check server configuration and network connectivity.',
    {
      code: 'GEMINI_UPSTREAM_ERROR',
      statusCode: 502,
      details: {
        reason: rawMessage || 'Upstream error',
      },
    }
  );
}

/**
 * Wrapper around Gemini Interactions API (`ai.interactions.create`) with timeout and safe error handling.
 */
export async function createInteraction({
  input,
  previousInteractionId,
  systemInstruction,
  tools,
  model = getConfiguredModel(),
}) {
  const client = createClient();
  const timeoutMs = Number(process.env.GEMINI_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS;

  const params = {
    model,
    input,
    store: true,
    generation_config: {
      temperature: 0.2,
    },
  };

  if (previousInteractionId) {
    params.previous_interaction_id = previousInteractionId;
  }

  if (systemInstruction) {
    params.system_instruction = systemInstruction;
  }

  if (Array.isArray(tools) && tools.length > 0) {
    params.tools = tools;
  }

  try {
    return await client.interactions.create(params, {
      timeout_ms: timeoutMs,
      fetchOptions: {
        signal: AbortSignal.timeout(timeoutMs),
      },
      retries: {
        strategy: 'attempt-count-backoff',
        maxRetries: 1,
      },
    });
  } catch (error) {
    throw classifyGeminiError(error, model);
  }
}
