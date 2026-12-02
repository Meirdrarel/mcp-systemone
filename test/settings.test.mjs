import { test } from "node:test";
import assert from "node:assert/strict";

import { fastSettings, joinUrl, readSettings } from "../src/settings.js";

test("readSettings defaults", () => {
  assert.deepEqual(readSettings({}), {
    url: "http://localhost:11434/v1/systemone",
    apiKey: undefined,
    model: "clef",
    fastModel: "clef-flash",
    fastUrl: "http://localhost:11434/v1/systemone",
    fastApiKey: undefined,
    fastEnvPrefix: "SYSTEMONE",
    timeoutMs: 30000,
    minConfidence: 0.2,
  });
});

test("readSettings composes base + path and reads overrides", () => {
  const s = readSettings({
    SYSTEMONE_BASE_URL: "https://ollama.com/",
    SYSTEMONE_PATH: "v2/so",
    SYSTEMONE_API_KEY: "k",
    SYSTEMONE_MODEL: "m",
    SYSTEMONE_FAST_MODEL: "f",
    SYSTEMONE_TIMEOUT_MS: "50",
    SYSTEMONE_MIN_CONFIDENCE: "0.35",
  });
  assert.deepEqual(s, {
    url: "https://ollama.com/v2/so",
    apiKey: "k",
    model: "m",
    fastModel: "f",
    fastUrl: "https://ollama.com/v2/so",
    fastApiKey: "k",
    fastEnvPrefix: "SYSTEMONE",
    timeoutMs: 50,
    minConfidence: 0.35,
  });
});

test("SYSTEMONE_URL overrides base and path", () => {
  assert.equal(
    readSettings({ SYSTEMONE_URL: "http://x:1/y", SYSTEMONE_BASE_URL: "http://z" }).url,
    "http://x:1/y",
  );
});

test("OLLAMA_API_KEY is ignored and blank key is undefined", () => {
  assert.equal(readSettings({ OLLAMA_API_KEY: "o" }).apiKey, undefined);
  assert.equal(readSettings({ SYSTEMONE_API_KEY: "  " }).apiKey, undefined);
});

test("joinUrl keeps base path prefixes", () => {
  assert.equal(joinUrl("http://host/proxy/", "/v1/systemone"), "http://host/proxy/v1/systemone");
  assert.equal(joinUrl("http://host/proxy", "v1/systemone"), "http://host/proxy/v1/systemone");
});

test("invalid timeout is rejected", () => {
  for (const v of ["abc", "0", "-5", "1.5", "50ms"]) {
    assert.throws(
      () => readSettings({ SYSTEMONE_TIMEOUT_MS: v }),
      /SYSTEMONE_TIMEOUT_MS must be a positive integer/,
      `value ${JSON.stringify(v)}`,
    );
  }
});

test("blank values fall back to defaults", () => {
  const s = readSettings({
    SYSTEMONE_BASE_URL: "",
    SYSTEMONE_PATH: " ",
    SYSTEMONE_URL: "",
    SYSTEMONE_MODEL: "",
    SYSTEMONE_FAST_MODEL: "",
    SYSTEMONE_TIMEOUT_MS: "",
    SYSTEMONE_MIN_CONFIDENCE: " ",
    SYSTEMONE_FAST_URL: "",
    SYSTEMONE_FAST_BASE_URL: " ",
    SYSTEMONE_FAST_API_KEY: "",
  });
  assert.deepEqual(s, readSettings({}));
});

test("SYSTEMONE_MIN_CONFIDENCE accepts 0 to 1 and rejects anything else", () => {
  assert.equal(readSettings({ SYSTEMONE_MIN_CONFIDENCE: "0" }).minConfidence, 0);
  assert.equal(readSettings({ SYSTEMONE_MIN_CONFIDENCE: "1" }).minConfidence, 1);
  assert.equal(readSettings({ SYSTEMONE_MIN_CONFIDENCE: ".5" }).minConfidence, 0.5);
  for (const v of ["abc", "-0.1", "1.5", "0.2x", "NaN", "Infinity", "1e-1"]) {
    assert.throws(
      () => readSettings({ SYSTEMONE_MIN_CONFIDENCE: v }),
      /SYSTEMONE_MIN_CONFIDENCE must be a number between 0 and 1/,
      `value ${JSON.stringify(v)}`,
    );
  }
});

test("fast endpoint defaults to the main endpoint and key", () => {
  const s = readSettings({ SYSTEMONE_URL: "http://x/y", SYSTEMONE_API_KEY: "k", SYSTEMONE_FAST_API_KEY: "f" });
  assert.equal(s.fastUrl, "http://x/y");
  assert.equal(s.fastApiKey, "k");
  assert.equal(s.fastEnvPrefix, "SYSTEMONE");
});

test("SYSTEMONE_FAST_BASE_URL joins SYSTEMONE_PATH and never inherits the main key", () => {
  const s = readSettings({
    SYSTEMONE_URL: "http://x/y",
    SYSTEMONE_API_KEY: "k",
    SYSTEMONE_FAST_BASE_URL: "http://l/p/",
  });
  assert.equal(s.url, "http://x/y");
  assert.equal(s.fastUrl, "http://l/p/v1/systemone");
  assert.equal(s.fastApiKey, undefined);
  assert.equal(s.fastEnvPrefix, "SYSTEMONE_FAST");
  assert.equal(
    readSettings({ SYSTEMONE_PATH: "/v2/so", SYSTEMONE_FAST_BASE_URL: "http://l" }).fastUrl,
    "http://l/v2/so",
  );
});

test("SYSTEMONE_FAST_URL wins over SYSTEMONE_FAST_BASE_URL and uses SYSTEMONE_FAST_API_KEY", () => {
  const s = readSettings({
    SYSTEMONE_API_KEY: "k",
    SYSTEMONE_FAST_URL: "http://f:1/z",
    SYSTEMONE_FAST_BASE_URL: "http://l",
    SYSTEMONE_FAST_API_KEY: "f",
  });
  assert.equal(s.fastUrl, "http://f:1/z");
  assert.equal(s.fastApiKey, "f");
  assert.equal(s.apiKey, "k");
});

test("fastSettings points the settings at the fast endpoint", () => {
  const s = readSettings({ SYSTEMONE_API_KEY: "k", SYSTEMONE_FAST_URL: "http://f/z", SYSTEMONE_FAST_API_KEY: "f" });
  const f = fastSettings(s);
  assert.equal(f.url, "http://f/z");
  assert.equal(f.apiKey, "f");
  assert.equal(f.envPrefix, "SYSTEMONE_FAST");
  assert.equal(f.timeoutMs, s.timeoutMs);
  assert.equal(s.url, "http://localhost:11434/v1/systemone");
});
