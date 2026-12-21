/** Unicode-safe Base64 encode (matches backend Buffer.from(..., "base64")). */
function toBase64(value) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Encrypt a JSON object/string for auth APIs.
 * Backend decrypts via { keys: "<base64>" }.
 */
export function encryptJsonData(data) {
  const jsonString =
    typeof data === "string" ? data : JSON.stringify(data ?? {});
  return toBase64(jsonString);
}

/** Wrap a payload as the encrypted body shape expected by the API. */
export function encryptRequestBody(payload) {
  return { keys: encryptJsonData(payload) };
}
