"use client";

import { AppShell } from "@/components/layout/AppShell";
import { RoleGuard } from "@/components/layout/RoleGuard";
import { BorrowForm } from "@/components/employee/BorrowForm";

export default function BorrowDocumentPage() {
  return (
    <RoleGuard allowedRole="employee">
      <AppShell role="employee" breadcrumb="Pinjam dokumen">
        <BorrowForm assetType="document" />
      </AppShell>
    </RoleGuard>
  );
}
