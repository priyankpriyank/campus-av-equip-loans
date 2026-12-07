import type { Metadata } from "next";
import { EquipmentEditForm, NewEquipmentForm } from "@/components/coordinator/EquipmentForms";
import { getCategories, getEquipmentWithAvailability } from "@/lib/equipment";

export const metadata: Metadata = { title: "Manage equipment" };
export const dynamic = "force-dynamic";

export default function CoordinatorEquipmentPage() {
  const items = getEquipmentWithAvailability(true);
  const categories = getCategories();

  return (
    <div className="space-y-8">
      <div>
        <h1 className="page-title">Equipment inventory</h1>
        <p className="mt-1 text-sm text-slate-600">
          Adjust quantities, put items into maintenance, or add new equipment. Changes immediately refresh the public
          catalogue.
        </p>
      </div>

      <section className="card space-y-3">
        <h2 className="font-semibold text-slate-900">Add new equipment</h2>
        <NewEquipmentForm categories={categories} />
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-500">Current inventory ({items.length})</h2>
        <div className="space-y-3">
          {items.map((item) => (
            <div key={item.id} className="card space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h3 className="font-semibold text-slate-900">{item.name}</h3>
                  <p className="text-xs text-slate-500">
                    {item.category} &middot; {item.description}
                  </p>
                </div>
                <span className="text-xs font-medium text-slate-600">
                  {item.availableNow} on shelf / {item.totalQuantity} owned
                </span>
              </div>
              <EquipmentEditForm item={item} checkedOutNow={item.checkedOutNow} />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
