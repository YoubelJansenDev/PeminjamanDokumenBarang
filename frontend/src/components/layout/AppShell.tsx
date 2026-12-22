"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutGrid,
  FileText,
  Box,
  Layers,
  LogOut,
  Menu,
  X,
  User as UserIcon,
  Building2,
  Briefcase,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { useAuth } from "@/hooks/useAuth";

interface NavItem {
  label: string;
  href: string;
  icon: "grid" | "doc" | "box" | "layers";
}

interface AppShellProps {
  role: "employee" | "admin";
  breadcrumb: string;
  children: ReactNode;
}

const EMPLOYEE_NAV: NavItem[] = [
  { label: "Beranda", href: "/dashboard", icon: "grid" },
  { label: "Pinjam dokumen", href: "/borrow/document", icon: "doc" },
  { label: "Pinjam barang", href: "/borrow/item", icon: "box" },
];

const ADMIN_NAV: NavItem[] = [
  { label: "Permintaan dokumen", href: "/admin/requests/documents", icon: "doc" },
  { label: "Permintaan barang", href: "/admin/requests/items", icon: "box" },
  { label: "Ketersediaan", href: "/admin/availability", icon: "layers" },
];

function renderNavIcon(icon: NavItem["icon"], active: boolean) {
  const cls = `w-[18px] h-[18px] shrink-0 ${
    active ? "text-[#167D8D]" : "text-[#64748B]"
  }`;
  switch (icon) {
    case "grid":
      return <LayoutGrid className={cls} strokeWidth={1.75} />;
    case "doc":
      return <FileText className={cls} strokeWidth={1.75} />;
    case "box":
      return <Box className={cls} strokeWidth={1.75} />;
    case "layers":
      return <Layers className={cls} strokeWidth={1.75} />;
  }
}

export function AppShell({ role, breadcrumb, children }: AppShellProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = role === "admin" ? ADMIN_NAV : EMPLOYEE_NAV;
  const sectionLabel = role === "admin" ? "PENGELOLAAN" : "RUANG KERJA";
  const rootCrumb = role === "admin" ? "Admin" : "Portal karyawan";
  const badgeText = role === "admin" ? "ADMIN INVENTARIS" : "PORTAL INTERNAL";
  const portalSubtitle = role === "admin" ? "Panel admin" : "Portal karyawan";
  const companyName = user?.company_name || "PT Arunika Nusantara";

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white">
      {/* Brand header */}
      <div className="px-6 pt-6 pb-5 flex items-center justify-between">
        <BrandLogo variant="dark" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-[#64748B] hover:bg-[#EEEEEE]"
          aria-label="Tutup menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tenant badge card */}
      <div className="px-4 mb-6">
        <div className="flex items-center gap-3 rounded-xl border border-[#DDE3E7] bg-[#F8FAFB] px-3.5 py-3">
          <div className="w-9 h-9 rounded-lg bg-[#B9E4E8]/35 text-[#167D8D] flex items-center justify-center shrink-0">
            {role === "admin" ? (
              <Briefcase className="w-[18px] h-[18px]" strokeWidth={1.75} />
            ) : (
              <Building2 className="w-[18px] h-[18px]" strokeWidth={1.75} />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#071B2B] truncate">
              {companyName}
            </p>
            <p className="text-[11px] text-[#64748B] truncate">{portalSubtitle}</p>
          </div>
        </div>
      </div>

      {/* Nav links */}
      <nav className="flex-1 px-4 space-y-1">
        <p className="px-3 mb-2 text-[11px] font-semibold tracking-[0.06em] uppercase text-[#64748B]">
          {sectionLabel}
        </p>
        {navItems.map((item) => {
          const active = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                active
                  ? "bg-[#B9E4E8]/35 text-[#167D8D] font-semibold"
                  : "text-[#071B2B] font-medium hover:bg-[#EEEEEE]"
              }`}
            >
              {renderNavIcon(item.icon, active)}
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Profile footer */}
      <div className="mt-auto border-t border-[#DDE3E7] px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#B9E4E8]/30 text-[#167D8D] flex items-center justify-center shrink-0">
              <UserIcon className="w-[18px] h-[18px]" strokeWidth={1.75} />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#071B2B] truncate">
                {user?.full_name || "Memuat..."}
              </p>
              <p className="text-xs text-[#64748B] truncate">
                {user?.department || ""}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            title="Keluar"
            aria-label="Keluar dari akun"
            className="p-2 rounded-lg text-[#64748B] hover:text-[#B91C1C] hover:bg-[#FEE2E2]/50 transition-colors shrink-0"
          >
            <LogOut className="w-[18px] h-[18px]" strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#EEEEEE] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-[248px] lg:fixed lg:inset-y-0 lg:left-0 border-r border-[#DDE3E7] bg-white z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#071B2B]/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-[264px] max-w-[85vw] h-full border-r border-[#DDE3E7] bg-white z-10 shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-[#DDE3E7] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#071B2B] hover:bg-[#EEEEEE]"
              aria-label="Buka menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#64748B] truncate">{rootCrumb}</span>
              <span className="text-[#94A3B8]">&gt;</span>
              <span className="font-semibold text-[#071B2B] truncate">
                {breadcrumb}
              </span>
            </div>
          </div>

          <span className="inline-flex items-center rounded-full bg-[#B9E4E8]/35 px-3 py-1 text-[11px] font-semibold tracking-[0.05em] text-[#167D8D] whitespace-nowrap shrink-0">
            {badgeText}
          </span>
        </header>

        {/* Page Canvas (Base #EEEEEE) */}
        <main className="flex-1 px-4 sm:px-8 py-6 sm:py-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
