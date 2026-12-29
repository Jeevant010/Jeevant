"use client";

import Link from "next/link";
import { login } from "@/lib/actions/auth.actions";
import { Fingerprint, Lock } from "lucide-react";
import { useFormStatus } from "react-dom";
import { useState } from "react";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button 
      disabled={pending}
      className={`mt-6 w-full rounded-lg border py-4 text-sm font-semibold transition-colors ${pending ? 'border-shell-border text-shell-muted animate-pulse' : 'border-[#d8c7a0] bg-[#d8c7a0] text-[#0a0a0b] hover:border-white hover:bg-white'}`}
    >
      {pending ? "Checking…" : "Sign in"}
    </button>
  );
}

export default function LoginPage() {
  const [error, setError] = useState("");

  return (
    <div className="min-h-screen bg-shell-bg flex flex-col items-center justify-center p-4 relative overflow-hidden">
      
      {/* Abstract Background */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(255,255,255,0.03),transparent_50%)] animate-pulse-slow pointer-events-none" />
      <div className="absolute w-full h-[1px] bg-gradient-to-r from-transparent via-white/20 to-transparent top-1/2 -translate-y-1/2" />
      
      <div className="relative z-10 w-full max-w-sm">
        
        {/* Icon */}
        <div className="flex justify-center mb-8">
          <div className="w-20 h-20 rounded-full border border-shell-border flex items-center justify-center relative">
            <div className="absolute inset-0 border border-shell-border rounded-full animate-ping opacity-20" />
            <Fingerprint className="w-9 h-9 text-[#d8c7a0]" />
          </div>
        </div>

        <h1 className="mb-2 text-center font-serif text-4xl text-shell-text">Operator login</h1>
        <p className="mb-8 text-center text-sm text-shell-muted">Private workspace. Enter your access key.</p>

        {/* The Form */}
        <form 
          action={async (formData) => {
            const res = await login(formData);
            if (res?.error) setError(res.error);
          }} 
          className="text-center"
        >
          <div className="relative group">
            <input 
              name="password" 
              type="password" 
              placeholder="Access key"
              aria-label="Access key"
              autoComplete="current-password" 
              required
              autoFocus
              className="w-full rounded-lg border border-white/20 bg-shell-surface px-4 py-4 pr-11 text-base text-shell-text outline-none transition-colors placeholder:text-shell-muted focus:border-[#d8c7a0]"
            />
            <Lock className="w-4 h-4 text-shell-muted absolute right-4 top-1/2 -translate-y-1/2 group-focus-within:text-shell-text transition-colors" />
          </div>

          {error && (
            <div role="alert" className="mt-4 text-sm text-red-400">
               {error}
            </div>
          )}

          <SubmitButton />
        </form>

        <div className="mt-10 text-center">
          <Link href="/" className="text-sm text-shell-muted transition-colors hover:text-shell-text">
            ← Back to the public site
          </Link>
        </div>
      </div>
    </div>
  );
}