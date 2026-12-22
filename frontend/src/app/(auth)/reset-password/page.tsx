"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ShieldCheck, CheckCircle2, AlertCircle } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { apiRequest, ApiError } from "@/lib/api";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get("token") || "";

  const [token, setToken] = useState(initialToken);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (newPassword.length < 8) {
      setError("Kata sandi baru minimal 8 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("Konfirmasi kata sandi tidak cocok.");
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest("/auth/reset-password", {
        method: "POST",
        body: { token: token.trim(), new_password: newPassword },
        skipAuthRetry: true,
      });
      setDone(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal mengatur ulang kata sandi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <div className="space-y-4">
        <div className="w-11 h-11 rounded-xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center">
          <CheckCircle2 className="w-5 h-5" />
        </div>
        <h1 className="text-2xl font-bold text-[#071B2B]">
          Kata sandi diperbarui
        </h1>
        <p className="text-sm text-[#64748B]">
          Kata sandi Anda berhasil diubah. Silakan masuk kembali dengan kata
          sandi baru.
        </p>
        <Link
          href="/login"
          className="inline-flex items-center justify-center w-full h-[44px] rounded-lg bg-[#167D8D] text-sm font-semibold text-white hover:bg-[#116471]"
        >
          Masuk ke Titip
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="w-11 h-11 rounded-xl bg-[#B9E4E8]/35 text-[#167D8D] flex items-center justify-center mb-5">
        <ShieldCheck className="w-5 h-5" />
      </div>
      <h1 className="text-2xl font-bold text-[#071B2B]">Atur ulang kata sandi</h1>
      <p className="mt-1.5 text-sm text-[#64748B]">
        Masukkan token reset dan kata sandi baru minimal 8 karakter.
      </p>

      {error && (
        <div className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEE2E2]/55 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#B91C1C]">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[#071B2B]">
            Token reset
          </label>
          <input
            type="text"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
            className="w-full h-[42px] rounded-lg border border-[#DDE3E7] px-3.5 text-sm focus:outline-none focus:border-[#167D8D]"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[#071B2B]">
            Kata sandi baru
          </label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            minLength={8}
            className="w-full h-[42px] rounded-lg border border-[#DDE3E7] px-3.5 text-sm focus:outline-none focus:border-[#167D8D]"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-sm font-semibold text-[#071B2B]">
            Konfirmasi kata sandi baru
          </label>
          <input
            type="password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            minLength={8}
            className="w-full h-[42px] rounded-lg border border-[#DDE3E7] px-3.5 text-sm focus:outline-none focus:border-[#167D8D]"
          />
        </div>
        <button
          type="submit"
          disabled={submitting}
          className="w-full h-[44px] rounded-lg bg-[#167D8D] text-sm font-semibold text-white hover:bg-[#116471] disabled:opacity-60"
        >
          {submitting ? "Menyimpan..." : "Simpan kata sandi baru"}
        </button>
      </form>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-[#EEEEEE] flex flex-col items-center justify-center px-4 py-12">
      <div className="mb-8">
        <BrandLogo variant="dark" />
      </div>
      <div className="w-full max-w-[440px] rounded-2xl border border-[#DDE3E7] bg-white p-7 sm:p-8 shadow-sm">
        <Suspense fallback={<p className="text-sm text-[#64748B]">Memuat...</p>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}
