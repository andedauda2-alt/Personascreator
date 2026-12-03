"use client";

import Link from "next/link";
import { useState } from "react";
import { ShieldCheck, Building2, Sparkles } from "lucide-react";
import Button from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import Card from "@/components/ui/Card";

type AccountType = "BRAND" | "INFLUENCER";

export default function RegisterPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accountType, setAccountType] = useState<AccountType>("BRAND");
  const [isLoading, setIsLoading] = useState(false);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setIsLoading(true);
    // TODO (backend integration): POST /api/v1/auth/register
    setTimeout(() => setIsLoading(false), 800);
  }

  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center px-4 py-10">
      {/* Logo */}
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
            Start verifying your campaigns today.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Account type selector */}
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
                  {type === "BRAND" ? (
                    <Building2 size={20} aria-hidden="true" />
                  ) : (
                    <Sparkles size={20} aria-hidden="true" />
                  )}
                  <span>{type === "BRAND" ? "Brand / Agency" : "Influencer"}</span>
                </button>
              ))}
            </div>
          </div>

          <Input
            label="Full name"
            type="text"
            placeholder={accountType === "BRAND" ? "Company or contact name" : "Your name"}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            autoComplete="name"
          />

          <Input
            label="Email address"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoComplete="email"
          />

          <Input
            label="Password"
            type="password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete="new-password"
            hint="Minimum 8 characters."
          />

          <Button
            type="submit"
            fullWidth
            size="lg"
            isLoading={isLoading}
            className="mt-1"
          >
            Create account
          </Button>
        </form>

        <p className="text-sm text-center text-text-secondary mt-5">
          Already have an account?{" "}
          <Link href="/login" className="text-accent hover:underline font-medium">
            Log in
          </Link>
        </p>
      </Card>
    </div>
  );
}
