// Second check after Clerk's own allowlist: only the owner's verified email
// opens the app. The email is stored as a SHA-256 hash so the public bundle
// and repo do not carry it. This check runs in the browser, so it is not a
// server-side lock; Clerk's allowlist and restricted sign-up are the real gate.
const OWNER_SHA256 = "4f95c6a6ca99783bf5feb337b2ddc7f111d9f2c2aad670376f175b1f8a358110";

export type GateUser = {
  primaryEmailAddress: { emailAddress: string; verification: { status: string | null } | null } | null;
} | null;

async function sha256(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function isAllowed(user: GateUser): Promise<boolean> {
  const email = user?.primaryEmailAddress;
  if (!email || email.verification?.status !== "verified") return false;
  return (await sha256(email.emailAddress.trim().toLowerCase())) === OWNER_SHA256;
}
