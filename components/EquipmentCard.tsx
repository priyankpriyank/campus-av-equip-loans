import Link from "next/link";
import type { EquipmentWithAvailability } from "@/lib/types";

interface EquipmentCardProps {
  item: EquipmentWithAvailability;
}

export default function EquipmentCard({ item }: EquipmentCardProps) {
  const inMaintenance = item.status === "maintenance";
  const allOut = !inMaintenance && item.availableNow === 0;

  return (
    <article className="card flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-slate-900">{item.name}</h3>
        {inMaintenance ? (
          <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-xs font-semibold text-slate-700">
            In maintenance
          </span>
        ) : allOut ? (
          <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
            All out right now
          </span>
        ) : (
          <span className="shrink-0 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
            Available
          </span>
        )}
      </div>
      <p className="flex-1 text-sm text-slate-600">{item.description}</p>
      {inMaintenance && item.statusNote && <p className="text-xs italic text-slate-500">{item.statusNote}</p>}
      <dl className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2 text-center text-xs">
        <div>
          <dt className="text-slate-500">Owned</dt>
          <dd className="text-base font-bold text-slate-800">{item.totalQuantity}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Out now</dt>
          <dd className="text-base font-bold text-slate-800">{item.checkedOutNow}</dd>
        </div>
        <div>
          <dt className="text-slate-500">On shelf</dt>
          <dd className="text-base font-bold text-slate-800">{item.availableNow}</dd>
        </div>
      </dl>
      <Link href={`/request?item=${item.id}`} className="btn-secondary w-full">
        Request this item
      </Link>
    </article>
  );
}
