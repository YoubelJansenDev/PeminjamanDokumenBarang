"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Lock,
  Eye,
  EyeOff,
  ArrowRight,
  FileText,
  Check,
  Box,
  AlertCircle,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, login } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!loading && user) {
      router.replace(
        user.role === "admin" ? "/admin/requests/documents" : "/dashboard"
      );
    }
  }, [user, loading, router]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const loggedIn = await login(email.trim(), password, rememberMe);
      router.replace(
        loggedIn.role === "admin" ? "/admin/requests/documents" : "/dashboard"
      );
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Gagal masuk. Periksa koneksi Anda dan coba lagi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-white">
      {/* Left Brand Showcase Panel (#071B2B) */}
      <div className="hidden lg:flex flex-col justify-between bg-[#071B2B] text-white px-12 xl:px-16 py-12 relative overflow-hidden">
        {/* Top logo */}
        <div className="relative z-10">
          <BrandLogo variant="light" />
        </div>

        {/* Center copy */}
        <div className="relative z-10 max-w-lg space-y-6 my-auto">
          <span className="inline-flex items-center rounded-full bg-[#167D8D]/25 border border-[#167D8D]/40 px-3.5 py-1 text-[11px] font-semibold tracking-[0.08em] uppercase text-[#B9E4E8]">
            RUANG KERJA PERUSAHAAN
          </span>

          <h1 className="text-[42px] xl:text-[48px] font-bold leading-[1.12] tracking-[-0.02em] text-white">
            Dokumen dan barang,
            <br />
            lebih mudah dipinjam.
          </h1>

          <p className="text-base text-[#B9E4E8]/85 leading-relaxed">
            Ajukan peminjaman, pantau persetujuan, dan cek ketersediaan dalam
            satu ruang kerja.
          </p>

          {/* 3-Step workflow box */}
          <div className="mt-8 rounded-2xl border border-[#167D8D]/35 bg-[#0C263B]/80 p-5">
            <p className="text-[11px] font-semibold tracking-[0.08em] uppercase text-[#B9E4E8]/80 mb-3.5">
              SATU ALUR, TIGA LANGKAH
            </p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { num: "01", label: "Ajukan", icon: FileText },
                { num: "02", label: "Persetujuan", icon: Check },
                { num: "03", label: "Ambil", icon: Box },
              ].map((step) => (
                <div
                  key={step.num}
                  className="rounded-xl bg-[#102E44] border border-[#167D8D]/25 px-3.5 py-3.5 space-y-2.5"
                >
                  <step.icon className="w-4 h-4 text-[#B9E4E8]" strokeWidth={1.75} />
                  <p className="text-xs text-[#B9E4E8]/80">
                    <span className="font-semibold text-white">{step.num}</span>{" "}
                    / {step.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer metadata */}
        <div className="relative z-10 flex items-center justify-between text-[11px] font-semibold tracking-[0.08em] uppercase text-[#B9E4E8]/70">
          <span>PT ARUNIKA NUSANTARA</span>
          <span>PORTAL INTERNAL</span>
        </div>
      </div>

      {/* Right Login Form Panel */}
      <div className="flex flex-col justify-center items-center px-6 sm:px-12 py-12 bg-white">
        <div className="w-full max-w-[400px]">
          <div className="lg:hidden mb-8">
            <BrandLogo variant="dark" />
          </div>

          <div className="w-11 h-11 rounded-xl bg-[#B9E4E8]/35 text-[#167D8D] flex items-center justify-center mb-6">
            <Lock className="w-5 h-5" strokeWidth={1.75} />
          </div>

          <h2 className="text-3xl font-bold tracking-[-0.02em] text-[#071B2B]">
            Masuk ke Titip
          </h2>
          <p className="mt-1.5 text-sm text-[#64748B]">
            Gunakan akun perusahaan untuk melanjutkan.
          </p>

          {error && (
            <div className="mt-5 rounded-lg border border-[#FECACA] bg-[#FEE2E2]/55 px-3.5 py-3 flex items-start gap-2.5 text-sm text-[#B91C1C]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5">
            <div className="space-y-1.5">
              <label
                htmlFor="login-email"
                className="block text-sm font-semibold text-[#071B2B]"
              >
                Email perusahaan
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@perusahaan.co.id"
                required
                className="w-full h-[44px] rounded-lg border border-[#DDE3E7] bg-white px-3.5 text-sm text-[#071B2B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="login-password"
                className="block text-sm font-semibold text-[#071B2B]"
              >
                Kata sandi
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  required
                  className="w-full h-[44px] rounded-lg border border-[#DDE3E7] bg-white pl-3.5 pr-11 text-sm text-[#071B2B] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#167D8D] focus:ring-2 focus:ring-[#167D8D]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? "Sembunyikan kata sandi" : "Lihat kata sandi"
                  }
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#071B2B]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="inline-flex items-center gap-2 text-[#071B2B] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="w-4 h-4 rounded border-[#DDE3E7] text-[#167D8D] focus:ring-[#167D8D]"
                />
                <span>Ingat saya</span>
              </label>
              <Link
                href="/forgot-password"
                className="font-semibold text-[#167D8D] hover:text-[#116471]"
              >
                Lupa kata sandi?
              </Link>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-[46px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#167D8D] text-sm font-semibold text-white hover:bg-[#116471] disabled:opacity-60 transition-colors"
            >
              <span>{submitting ? "Memeriksa akun..." : "Masuk"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <div className="mt-7 pt-5 border-t border-[#DDE3E7]">
            <p className="text-xs text-[#64748B]">
              Butuh bantuan? Hubungi tim IT perusahaan.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
