export function normalizeEmail(email) {
  return typeof email === "string" ? email.toLowerCase().trim() : "";
}

export function getAdminEmails() {
  const envEmails = process.env.ADMIN_EMAILS || "";
  return envEmails
    .split(",")
    .map((e) => normalizeEmail(e))
    .filter(Boolean);
}

export function isAdminEmail(email) {
  if (!email) return false;
  const normalized = normalizeEmail(email);
  return getAdminEmails().includes(normalized);
}

export function isAdmin(sessionOrUser) {
  if (!sessionOrUser) return false;

  // Direct role check
  const role = sessionOrUser.role || sessionOrUser.user?.role;
  if (role === "admin") return true;

  // Email-based admin check
  const email = sessionOrUser.email || sessionOrUser.user?.email;
  return isAdminEmail(email);
}

export function getEffectiveRole(user) {
  if (!user) return "user";
  if (user.role === "admin" || isAdminEmail(user.email)) {
    return "admin";
  }
  return user.role || "user";
}

