import { redirect } from "next/navigation";
import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { getUser } from "@/lib/auth";
import { serverFetch, type InvitationPreview } from "@/lib/api";
import { cookies } from "next/headers";
import AcceptButton from "./AcceptButton";

interface Props {
  searchParams: Promise<{ token?: string }>;
}

export default async function InvitationAcceptPage({ searchParams }: Props) {
  const { token } = await searchParams;
  if (!token) redirect("/login");

  // Preview the invitation (public — no auth needed)
  let preview: InvitationPreview | null = null;
  let previewError = "";
  try {
    preview = await serverFetch<InvitationPreview>(`/invitations/accept?token=${encodeURIComponent(token)}`, "");
  } catch (err) {
    previewError = err instanceof Error ? err.message : "Invalid or expired invitation";
  }

  const user = await getUser();

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="flex items-center gap-2 mb-8">
        <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
          <ShieldCheck size={16} className="text-white" aria-hidden="true" />
        </div>
        <span className="font-semibold text-text">PersonasCreator</span>
      </Link>

      <Card className="w-full max-w-md">
        {previewError ? (
          <div>
            <h1 className="text-xl font-semibold text-text mb-2">Invitation unavailable</h1>
            <p className="text-sm text-status-danger mb-4">{previewError}</p>
            <Link href="/login"><Button fullWidth>Go to login</Button></Link>
          </div>
        ) : preview ? (
          <div>
            <h1 className="text-xl font-semibold text-text mb-1">Campaign invitation</h1>
            <p className="text-sm text-text-secondary mb-4">
              You have been invited to join a campaign on PersonasCreator.
            </p>

            <div className="rounded-lg bg-surface-sunken border border-border p-4 mb-5 text-sm flex flex-col gap-2">
              <div>
                <p className="text-xs text-text-tertiary">Campaign</p>
                <p className="font-semibold text-text">{preview.campaignName}</p>
              </div>
              {preview.campaignDescription && (
                <div>
                  <p className="text-xs text-text-tertiary">Description</p>
                  <p className="text-text-secondary">{preview.campaignDescription}</p>
                </div>
              )}
              <div>
                <p className="text-xs text-text-tertiary">Platform</p>
                <p className="text-text">{preview.platform}</p>
              </div>
              <div>
                <p className="text-xs text-text-tertiary">Invited email</p>
                <p className="text-text">{preview.invitedEmail}</p>
              </div>
              <div>
                <p className="text-xs text-text-tertiary">Expires</p>
                <p className="text-text">{new Date(preview.expiresAt).toLocaleDateString("en-NG")}</p>
              </div>
            </div>

            {!user ? (
              <div className="flex flex-col gap-3">
                <p className="text-sm text-text-secondary">
                  You need an account to accept this invitation. Register with{" "}
                  <strong>{preview.invitedEmail}</strong> or log in if you already have one.
                </p>
                <Link href={`/register?token=${token}&email=${encodeURIComponent(preview.invitedEmail)}`}>
                  <Button fullWidth>Create account &amp; accept</Button>
                </Link>
                <Link href={`/login?token=${token}`}>
                  <Button fullWidth variant="secondary">Log in &amp; accept</Button>
                </Link>
              </div>
            ) : user.role !== "INFLUENCER" ? (
              <p className="text-sm text-status-danger">
                Only influencer accounts can accept invitations. You are logged in as a brand.
              </p>
            ) : user.email !== preview.invitedEmail ? (
              <div>
                <p className="text-sm text-status-danger mb-3">
                  This invitation was sent to <strong>{preview.invitedEmail}</strong> but you are logged in as{" "}
                  <strong>{user.email}</strong>. Please log in with the correct account.
                </p>
                <Link href={`/login?token=${token}`}>
                  <Button fullWidth variant="secondary">Log in with correct account</Button>
                </Link>
              </div>
            ) : (
              <AcceptButton token={token} />
            )}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
