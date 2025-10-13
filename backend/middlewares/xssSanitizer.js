import { sanitizeInput } from "../utils/sanitizer.js";

const SENSITIVE_KEYS = new Set([
  "password",
  "confirmPassword",
  "oldPassword",
  "newPassword",
  "token",
  "accessToken",
  "refreshToken",
  "authorization",
]);

const FILE_KEYS = new Set(["docAvatar", "file", "files"]);

// Recursively sanitize strings in objects/arrays, skipping sensitive fields
const sanitizeDeep = (value, key) => {
  if (typeof value === "string") {
    if (key && SENSITIVE_KEYS.has(key)) return value; // do not touch sensitive fields
    return sanitizeInput(value);
  }
  if (Array.isArray(value)) return value.map((v) => sanitizeDeep(v));
  if (value && typeof value === "object") {
    for (const k of Object.keys(value)) {
      if (FILE_KEYS.has(k)) continue; // skip uploaded files
      value[k] = sanitizeDeep(value[k], k);
    }
    return value;
  }
  return value;
};

export const xssSanitizer = (req, res, next) => {
  try {
    if (req.body) req.body = sanitizeDeep(req.body);
    if (req.query) req.query = sanitizeDeep(req.query);
    if (req.params) req.params = sanitizeDeep(req.params);
  } catch {
    // fail-open
  }
  next();
};