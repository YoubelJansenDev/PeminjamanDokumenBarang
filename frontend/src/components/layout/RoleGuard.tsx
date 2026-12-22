"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { KpiGridSkeleton, TableSkeleton } from "@/components/ui/Skeletons";
import type { UserRole } from "@/types";

interface RoleGuardProps {
  allowedRole: UserRole;
  children: ReactNode;
}

export function RoleGuard({ allowedRole, children }: RoleGuardProps) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (user.role !== allowedRole) {
      router.replace(
        user.role === "admin" ? "/admin/requests/documents" : "/dashboard"
      );
    }
  }, [user, loading, allowedRole, router]);

  if (loading || !user || user.role !== allowedRole) {
    return (
      <div className="min-h-screen bg-[#EEEEEE] p-6 sm:p-10 space-y-6 max-w-6xl mx-auto">
        <KpiGridSkeleton count={3} />
        <TableSkeleton rows={5} />
      </div>
    );
  }

  return <>{children}</>;
}
