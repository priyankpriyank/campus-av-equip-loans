import { revalidatePath } from "next/cache";

/**
 * On-demand revalidation after any change to a request, so the statically
 * generated public pages (equipment catalogue, status lookup) and the staff
 * dashboards show the new state immediately instead of waiting for the
 * time-based revalidation window.
 */
export function revalidateAfterRequestChange(trackingCode: string) {
  revalidatePath(`/status/${trackingCode}`); // public status page for this request
  revalidatePath("/equipment"); // "out now / on shelf" counts may have changed
  revalidatePath("/coordinator", "layout"); // all coordinator pages
  revalidatePath("/depot", "layout"); // all depot pages
}

export function revalidateAfterEquipmentChange() {
  revalidatePath("/equipment");
  revalidatePath("/request");
  revalidatePath("/coordinator", "layout");
  revalidatePath("/depot", "layout");
}
