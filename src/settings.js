export const DEFAULT_BASE_URL = "http://localhost:11434";
export const DEFAULT_PATH = "/v1/systemone";
export const DEFAULT_MODEL = "clef";
export const DEFAULT_FAST_MODEL = "clef-flash";
export const DEFAULT_TIMEOUT_MS = 30_000;
export const DEFAULT_MIN_CONFIDENCE = 0.2;

function nonBlank(value) {
  if (typeof value !== "string") {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/** Join a base URL and a path without dropping a base path prefix (unlike `new URL(path, base)`). */
export function joinUrl(base, path) {
  const trimmedBase = base.replace(/\/+$/, "");
  const trimmedPath = path.startsWith("/") ? path : `/${path}`;
  return `${trimmedBase}${trimmedPath}`;
}

function parseTimeout(raw) {
  if (raw === undefined) {
    return DEFAULT_TIMEOUT_MS;
  }
  if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
    throw new Error("SYSTEMONE_TIMEOUT_MS must be a positive integer");
  }
  return Number(raw);
}

function parseMinConfidence(raw) {
  if (raw === undefined) {
    return DEFAULT_MIN_CONFIDENCE;
  }
  if (!/^(?:[01](?:\.\d*)?|\.\d+)$/.test(raw) || Number(raw) > 1) {
    throw new Error("SYSTEMONE_MIN_CONFIDENCE must be a number between 0 and 1");
  }
  return Number(raw);
}

/** Resolve connection settings from environment variables. Pure: takes `env` explicitly. */
export function readSettings(env = process.env) {
  const url =
    nonBlank(env.SYSTEMONE_URL) ??
    joinUrl(nonBlank(env.SYSTEMONE_BASE_URL) ?? DEFAULT_BASE_URL, nonBlank(env.SYSTEMONE_PATH) ?? DEFAULT_PATH);
  const apiKey = nonBlank(env.SYSTEMONE_API_KEY);
  // The fast model gets its own endpoint only when one is set; then it never inherits the main key.
  const fastBaseUrl = nonBlank(env.SYSTEMONE_FAST_BASE_URL);
  const fastUrl =
    nonBlank(env.SYSTEMONE_FAST_URL) ??
    (fastBaseUrl === undefined ? undefined : joinUrl(fastBaseUrl, nonBlank(env.SYSTEMONE_PATH) ?? DEFAULT_PATH));
  const fastSeparate = fastUrl !== undefined;
  return {
    url,
    apiKey,
    model: nonBlank(env.SYSTEMONE_MODEL) ?? DEFAULT_MODEL,
    fastModel: nonBlank(env.SYSTEMONE_FAST_MODEL) ?? DEFAULT_FAST_MODEL,
    fastUrl: fastSeparate ? fastUrl : url,
    fastApiKey: fastSeparate ? nonBlank(env.SYSTEMONE_FAST_API_KEY) : apiKey,
    fastEnvPrefix: fastSeparate ? "SYSTEMONE_FAST" : "SYSTEMONE",
    timeoutMs: parseTimeout(nonBlank(env.SYSTEMONE_TIMEOUT_MS)),
    minConfidence: parseMinConfidence(nonBlank(env.SYSTEMONE_MIN_CONFIDENCE)),
  };
}

/** Settings for a fast-model request: same options, pointed at the fast endpoint and key. */
export function fastSettings(settings) {
  return { ...settings, url: settings.fastUrl, apiKey: settings.fastApiKey, envPrefix: settings.fastEnvPrefix };
}
