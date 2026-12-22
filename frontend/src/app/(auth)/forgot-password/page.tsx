"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowLeft, MailCheck, KeyRound, AlertCircle } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { apiRequest, ApiError } from "@/lib/api";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await apiRequest("/auth/forgot-password", {
        method: "POST",
        body: { email: email.trim() },
        skipAuthRetry: true,
      });
      setSubmitted(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal memproses permintaan. Silakan coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#EEEEEE] flex flex-col items-center justify-center px-4 py-12">
      <div className="mb-8">
        <BrandLogo variant="dark" />
      </div>

      <div className="w-full max-w-[440px] rounded-2xl border border-[#DDE3E7] bg-white p-7 sm:p-8 shadow-sm">
        {submitted ? (
          <div className="space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#DCFCE7] text-[#166534] flex items-center justify-center">
              <MailCheck className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold text-[#071B2B]">
              Periksa email Anda
            </h1>
            <p className="text-sm text-[#64748B] leading-relaxed">
              Jika email <strong>{email}</strong> terdaftar di sistem, kami telah
              mengirimkan instruksi untuk mengatur ulang kata sandi Anda.
            </p>
            <Link
              href="/login"
              className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-[#167D8D] hover:text-[#116471]"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke halaman masuk</span>
            </Link>
          </div>
        ) : (
          <>
            <div className="w-11 h-11 rounded-xl bg-[#B9E4E8]/35 text-[#167D8D] flex items-center justify-center mb-5">
              <KeyRound className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold text-[#071B2B]">
              Lupa kata sandi?
            </h1>
            <p className="mt-1.5 text-sm text-[#64748B]">
              Masukkan email perusahaan Anda untuk menerima tautan reset kata
              sandi.
            </p>

            {error && (
              <div className="mt-4 rounded-lg border border-[#FECACA] bg-[#FEE2E2]/55 px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#B91C1C]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="forgot-email"
                  className="block text-sm font-semibold text-[#071B2B]"
                >
                  Email perusahaan
                </label>
                <input
                  id="forgot-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.co.id"
                  required
                  className="w-full h-[42px] rounded-lg border border-[#DDE3E7] bg-white px-3.5 text-sm text-[#071B2B] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full h-[44px] rounded-lg bg-[#167D8D] text-sm font-semibold text-white hover:bg-[#116471] disabled:opacity-60 transition-colors"
              >
                {submitting ? "Mengirim..." : "Kirim instruksi reset"}
              </button>
            </form>

            <div className="mt-6 pt-4 border-t border-[#DDE3E7]">
              <Link
                href="/login"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#167D8D] hover:text-[#116471]"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke halaman masuk</span>
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
