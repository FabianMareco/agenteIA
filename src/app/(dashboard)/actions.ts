"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { signOut } from "@/auth";
import { requireAdmin } from "@/lib/session";
import { BUSINESS_COOKIE, getBusinessById } from "@/lib/business";

export async function selectBusinessAction(businessId: string) {
  await requireAdmin();
  const business = await getBusinessById(businessId);
  if (!business) return;
  const cookieStore = await cookies();
  cookieStore.set(BUSINESS_COOKIE, business.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
  revalidatePath("/", "layout");
}

export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
