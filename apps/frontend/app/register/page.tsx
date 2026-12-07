"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { ShieldCheck, Building2, Sparkles } from "lucide-react";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import Card from "@/components/ui/Card";
import { apiFetch, type AuthResponse } from "@/lib/api";

type AccountType = "BRAND" | "INFLUENCER";

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("token");
  const inviteEmail = searchParams.get("email") ?? "";

  const [name, setName] = useState("");
  const [email, setEmail] = useState(inviteEmail);
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState<AccountType>(inviteToken ? "INFLUENCER" : "BRAND");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (inviteEmail) setEmail(inviteEmail);
  }, [inviteEmail]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      const { user } = await apiFetch<AuthResponse>("/auth/register", {
        method: "POST",
        body: { email, password, name, role: accountType },
      });
      // After register, accept the invitation if one is pending
      if (inviteToken && user.role === "INFLUENCER") {
        try {
          await apiFetch("/invitations/accept", { method: "POST", body: { token: inviteToken } });
        } catch {}
        router.push("/influencer");
      } else {
        router.push(user.role === "INFLUENCER" ? "/influencer" : "/dashboard");
      }
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-4 py-10">
      <Link href="/" className="flex items-center gap-2 mb-8">
        <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
          <ShieldCheck size={16} className="text-white" aria-hidden="true" />
        </div>
        <span className="font-semibold text-text">PersonasCreator</span>
      </Link>

      <Card className="w-full max-w-md">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-text">Create an account</h1>
          <p className="text-sm text-text-secondary mt-1">
            {inviteToken
              ? "Create an influencer account to accept this campaign invitation."
              : "Start verifying your campaigns today."}
          </p>
        </div>

        {error && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-status-danger-bg text-status-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {!inviteToken && (
            <div>
              <p className="text-sm font-medium text-text mb-2">I am a…</p>
              <div className="grid grid-cols-2 gap-3">
                {(["BRAND", "INFLUENCER"] as AccountType[]).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setAccountType(type)}
                    className={`flex flex-col items-center gap-2 px-4 py-3 rounded-lg border-2 text-sm font-medium transition-all cursor-pointer ${
                      accountType === type
                        ? "border-accent bg-accent-light dark:bg-accent/15 text-accent"
                        : "border-border text-text-secondary hover:border-accent/40 hover:bg-surface-sunken"
                    }`}
                  >
                    {type === "BRAND" ? <Building2 size={20} aria-hidden="true" /> : <Sparkles size={20} aria-hidden="true" />}
                    <span>{type === "BRAND" ? "Brand / Agency" : "Influencer"}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <Input label="Full name" type="text" placeholder={accountType === "BRAND" ? "Company or contact name" : "Your name"} value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
          <Input label="Email address" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" readOnly={!!inviteEmail} hint={inviteEmail ? "This email was specified in your invitation." : undefined} />
          <Input label="Password" type="password" placeholder="At least 8 characters" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" hint="Minimum 8 characters." />

          <Button type="submit" fullWidth size="lg" isLoading={isLoading} className="mt-1">
            {inviteToken ? "Create account & accept invitation" : "Create account"}
          </Button>
        </form>

        <p className="text-sm text-center text-text-secondary mt-5">
          Already have an account?{" "}
          <Link href={inviteToken ? `/login?token=${inviteToken}` : "/login"} className="text-accent hover:underline font-medium">
            Log in
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function RegisterPage() {
  return (
    <Suspense>
      <RegisterForm />
    </Suspense>
  );
}
