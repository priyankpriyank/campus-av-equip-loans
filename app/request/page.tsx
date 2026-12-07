import type { Metadata } from "next";
import RequestForm from "@/components/RequestForm";
import { todayLocal } from "@/lib/dates";
import { getRequestableEquipment } from "@/lib/equipment";

export const metadata: Metadata = { title: "Request equipment" };

export default async function RequestPage({
  searchParams,
}: {
  searchParams: Promise<{ item?: string }>;
}) {
  const { item } = await searchParams;
  const equipment = await getRequestableEquipment();
  const initialEquipmentId = typeof item === "string" ? Number(item) : undefined;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="page-title">Request equipment</h1>
        <p className="mt-1 text-sm text-slate-600">
          Tell us what you need, when, and why. The Equipment Coordinator reviews every request personally.
        </p>
      </div>
      <RequestForm equipment={equipment} initialEquipmentId={initialEquipmentId} today={todayLocal()} />
    </div>
  );
}
