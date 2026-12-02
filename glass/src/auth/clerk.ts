// Clerk, bundled from npm with no remotely hosted code (`no-rhc`), so nothing
// is fetched from a CDN at run time. The publishable key is public by design.
import { Clerk } from "@clerk/clerk-js/no-rhc";

const PUBLISHABLE_KEY = "pk_test_aW5jbHVkZWQtZGFuZS00MzYwLmNsZXJrLmFjY291bnRzLmRldiQ";
const CALLBACK = "sso";

export const clerk = new Clerk(PUBLISHABLE_KEY);

const home = () => `${location.origin}${location.pathname}`;

export const isCallback = () => new URLSearchParams(location.search).has(CALLBACK);

export async function loadClerk(): Promise<void> {
  await clerk.load();
  if (!isCallback()) return;
  const done = () => history.replaceState(null, "", home());
  try {
    await clerk.handleRedirectCallback(
      { signInForceRedirectUrl: home(), signUpForceRedirectUrl: home() },
      async () => done(),
    );
  } finally {
    done();
  }
}

export function signInWithGoogle(): Promise<void> {
  if (!clerk.client) throw new Error("Sign-in is not ready yet");
  return clerk.client.signIn.authenticateWithRedirect({
    strategy: "oauth_google",
    redirectUrl: `${home()}?${CALLBACK}=1`,
    redirectUrlComplete: home(),
  });
}

export const signOut = () => clerk.signOut();
