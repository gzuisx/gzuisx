"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Hibiscus, Monstera } from "@/components/botanicals/botanicals";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: fd.get("email"), password: fd.get("password") }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Não foi possível entrar.");
      router.replace("/admin");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível entrar.");
      setBusy(false);
    }
  };

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-5 py-16">
      <Monstera className="pointer-events-none absolute -left-20 -top-10 w-72 rotate-[30deg] opacity-15" />
      <Hibiscus className="pointer-events-none absolute -bottom-6 -right-6 w-40" />
      <form onSubmit={submit} className="relative w-full max-w-sm bg-[#fffaf0] p-8 shadow-[0_30px_60px_-30px_rgba(42,23,32,.45)]">
        <p className="kicker text-hibisco-deep">Área do casal</p>
        <h1 className="display-soft mt-2 text-4xl">Entrar no painel</h1>
        <p className="mt-2 text-[0.95rem] text-ink-soft">Gerencie convidados e acompanhe as confirmações.</p>
        <label className="mt-7 block">
          <span className="mb-2 block text-[0.9rem] font-semibold">E-mail</span>
          <input name="email" type="email" required autoComplete="username" className="field" />
        </label>
        <label className="mt-4 block">
          <span className="mb-2 block text-[0.9rem] font-semibold">Senha</span>
          <input name="password" type="password" required autoComplete="current-password" className="field" />
        </label>
        {error && (
          <p role="alert" className="mt-5 border-l-[3px] border-hibisco bg-blush/60 px-3 py-2 text-[0.95rem]">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn mt-7 w-full">
          {busy ? "Entrando…" : "Entrar"}
        </button>
        <Link href="/" className="ink-link mt-6 inline-block text-[0.9rem] text-ink-soft">
          Voltar ao site
        </Link>
      </form>
    </main>
  );
}
