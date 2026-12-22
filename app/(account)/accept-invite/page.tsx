import { getAccount } from "@/actions/supabase/queries/account";
import AcceptInviteForm from "./AcceptInviteForm";

// where the administrator invite email lands. the session is in the URL hash,
// which the server can't see, so the form decides what to show
export default async function AcceptInvitePage() {
  const account = await getAccount();
  const canFinish =
    !!account?.isAdmin && !account.saved.firstName && !account.saved.lastName;

  // no redirect() here: someone already signed in may be opening an invite for
  // a different account, and browsers carry the hash (and tokens) along
  return (
    <AcceptInviteForm
      email={canFinish ? account.email : null}
      homePath={account && !canFinish ? account.homePath : null}
    />
  );
}
