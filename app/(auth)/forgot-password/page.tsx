import { parseEmailParam } from "@/lib/auth/validation";
import ForgotPasswordForm from "./ForgotPasswordForm";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string | string[] }>;
}) {
  const email = parseEmailParam((await searchParams).email);
  return <ForgotPasswordForm initialEmail={email ?? ""} />;
}
