"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import Card from "@/components/ui/Card";
import { apiFetch, type AuthResponse } from "@/lib/api";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const inviteToken = searchParams.get("token");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setIsLoading(true);
    try {
      const { user } = await apiFetch<AuthResponse>("/auth/login", {
        method: "POST",
        body: { email, password },
      });
      // If there's a pending invitation token, accept it then redirect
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
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-4">
      <Link href="/" className="flex items-center gap-2 mb-8">
        <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
          <ShieldCheck size={16} className="text-white" aria-hidden="true" />
        </div>
        <span className="font-semibold text-text">PersonasCreator</span>
      </Link>

      <Card className="w-full max-w-md">
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-text">Welcome back</h1>
          <p className="text-sm text-text-secondary mt-1">
            {inviteToken ? "Log in to accept your campaign invitation." : "Log in to your account to continue."}
          </p>
        </div>

        {error && (
          <div className="mb-4 px-3 py-2 rounded-lg bg-status-danger-bg text-status-danger text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <Input label="Email address" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
          <Input label="Password" type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
          <Button type="submit" fullWidth size="lg" isLoading={isLoading} className="mt-1">
            {inviteToken ? "Log in & accept invitation" : "Log in"}
          </Button>
        </form>

        <p className="text-sm text-center text-text-secondary mt-5">
          Don&apos;t have an account?{" "}
          <Link href={inviteToken ? `/register?token=${inviteToken}` : "/register"} className="text-accent hover:underline font-medium">
            Create one
          </Link>
        </p>
      </Card>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
