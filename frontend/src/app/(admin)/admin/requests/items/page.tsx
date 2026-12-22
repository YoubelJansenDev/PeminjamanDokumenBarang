"use client";

import { AppShell } from "@/components/layout/AppShell";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { AdminRequestsView } from "@/components/admin/AdminRequestsView";

export default function AdminItemRequestsPage() {
  return (
    <RoleGuard allowedRole="admin">
      <AppShell role="admin" breadcrumb="Permintaan barang">
        <AdminRequestsView assetType="item" />
      </AppShell>
    </RoleGuard>
  );
}
