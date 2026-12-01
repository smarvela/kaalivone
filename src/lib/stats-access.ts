import { secretsMatch } from "./analytics";

export function statsAuthorized(
  expected: string | undefined,
  queryToken: string | undefined,
  authorization: string | null,
): boolean {
  if (!expected) return false;
  if (queryToken && secretsMatch(queryToken, expected)) return true;
  if (!authorization) return false;
  const match = /^Basic\s+([A-Za-z0-9+/=]+)$/i.exec(authorization.trim());
  if (!match?.[1]) return false;
  let decoded = "";
  try {
    decoded = Buffer.from(match[1], "base64").toString("utf8");
  } catch {
    return false;
  }
  const separator = decoded.indexOf(":");
  if (separator < 0) return false;
  return secretsMatch(decoded.slice(separator + 1), expected);
}
