// Clerk is bundled from npm with no remotely hosted code (`no-rhc`), so nothing
// is fetched from a CDN at run time. It is imported on demand: the SDK is large
// and nothing behind the gate should parse it until sign-in starts.
import type { Clerk } from "@clerk/clerk-js/no-rhc";

const PUBLISHABLE_KEY = "pk_test_aW5jbHVkZWQtZGFuZS00MzYwLmNsZXJrLmFjY291bnRzLmRldiQ";
const CALLBACK = "sso";

let instance: Clerk | null = null;
let pending: Promise<Clerk> | null = null;

/** The one Clerk client, imported and constructed on first use. */
export function getClerk(): Promise<Clerk> {
  if (instance) return Promise.resolve(instance);
  if (!pending) {
    pending = import("@clerk/clerk-js/no-rhc")
      .then(({ Clerk }) => (instance = new Clerk(PUBLISHABLE_KEY)))
      .catch((e) => {
        pending = null;
        throw e;
      });
  }
  return pending;
}

const home = () => `${location.origin}${location.pathname}`;

export const isCallback = () => new URLSearchParams(location.search).has(CALLBACK);

export async function loadClerk(): Promise<Clerk> {
  const clerk = await getClerk();
  await clerk.load();
  if (!isCallback()) return clerk;
  const done = () => history.replaceState(null, "", home());
  try {
    await clerk.handleRedirectCallback(
      { signInForceRedirectUrl: home(), signUpForceRedirectUrl: home() },
      async () => done(),
    );
  } finally {
    done();
  }
  return clerk;
}

export async function signInWithGoogle(): Promise<void> {
  const clerk = await getClerk();
  if (!clerk.client) throw new Error("Sign-in is not ready yet");
  return clerk.client.signIn.authenticateWithRedirect({
    strategy: "oauth_google",
    redirectUrl: `${home()}?${CALLBACK}=1`,
    redirectUrlComplete: home(),
  });
}

export async function signOut(): Promise<void> {
  const clerk = await getClerk();
  await clerk.signOut();
}
