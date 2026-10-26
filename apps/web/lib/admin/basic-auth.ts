/**
 * Shared-password check for /admin (HTTP Basic auth, any username).
 * Used by proxy.ts for page requests and by requireAdmin() inside every admin read and Server Action,
 * because Server Actions can be POSTed to directly.
 */
export function isAdminAuthorized(authorization: string | null, password: string | undefined) {
  if (!password || !authorization) return false;
  const [scheme, encoded] = authorization.split(" ");
  if (scheme !== "Basic" || !encoded) return false;
  try {
    const decoded = atob(encoded);
    return decoded.slice(decoded.indexOf(":") + 1) === password;
  } catch {
    return false;
  }
}
