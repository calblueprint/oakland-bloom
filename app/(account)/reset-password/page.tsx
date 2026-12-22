import { getAccount } from "@/actions/supabase/queries/account";
import { hasRecentEmailLinkSession } from "@/lib/auth/emailLinkSession";
import ResetPasswordForm from "./ResetPasswordForm";

// where the password reset email lands. the session is in the URL hash, which
// the server can't see, so the form decides what to show. no redirect() here:
// someone already signed in may be opening a link for another account
export default async function ResetPasswordPage() {
  const account = await getAccount();
  const canReset = !!account && (await hasRecentEmailLinkSession());

  return (
    <ResetPasswordForm
      email={canReset ? account.email : null}
      isSignedIn={!!account}
    />
  );
}
