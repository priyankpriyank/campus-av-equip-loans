import type { Metadata } from "next";
import EquipmentCard from "@/components/EquipmentCard";
import { formatDateTime } from "@/lib/dates";
import { getEquipmentWithAvailability } from "@/lib/equipment";
import type { EquipmentWithAvailability } from "@/lib/types";

export const metadata: Metadata = { title: "Available equipment" };

/**
 * Static generation with time-based revalidation (ISR): this page is built
 * once and regenerated at most every 5 minutes. Server actions that change
 * availability (pickup, return, equipment edits) also call
 * revalidatePath("/equipment") so it updates on demand.
 */
export const revalidate = 300;

export default async function EquipmentPage() {
  const items = await getEquipmentWithAvailability();
  const generatedAt = new Date().toISOString();

  const byCategory: { [category: string]: EquipmentWithAvailability[] } = {};
  for (const item of items) {
    if (!byCategory[item.category]) {
      byCategory[item.category] = [];
    }
    byCategory[item.category].push(item);
  }
  const onShelf = items.reduce((n, i) => n + i.availableNow, 0);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="page-title">Available equipment</h1>
          <p className="mt-1 text-sm text-slate-600">
            {items.length} item types &middot; {onShelf} units on the shelf at the Equipment Depot right now.
          </p>
        </div>
        <p className="text-xs text-slate-500">Last updated {formatDateTime(generatedAt)}</p>
      </div>

      {Object.entries(byCategory).map(([category, list]) => (
        <section key={category}>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-slate-500">{category}</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((item) => (
              <EquipmentCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      ))}

      <p className="text-xs text-slate-500">
        &ldquo;On shelf&rdquo; shows what is physically at the Depot right now. Future bookings are checked by the
        Coordinator when they review your request.
      </p>
    </div>
  );
}
