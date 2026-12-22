"use client";

import { AppShell } from "@/components/layout/AppShell";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { AdminRequestsView } from "@/components/admin/AdminRequestsView";

export default function AdminDocumentRequestsPage() {
  return (
    <RoleGuard allowedRole="admin">
      <AppShell role="admin" breadcrumb="Permintaan dokumen">
        <AdminRequestsView assetType="document" />
      </AppShell>
    </RoleGuard>
  );
}
