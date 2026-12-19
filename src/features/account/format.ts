import { freeTier } from "@/content/plans";
import type { AccessInfo } from "@/types/session";

/** The account's plan in one line, for headings and the profile. */
export function planName(access: AccessInfo): string {
  if (access.admin) return "Полный доступ";
  if (access.pack && access.base) return "IDX FULL";
  if (access.base) return "IDX BASE";
  if (access.pack) return "IDX PACK";
  return freeTier.name;
}
