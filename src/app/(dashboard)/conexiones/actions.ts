"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { disconnect } from "@/lib/publish-service";
import { SOCIAL_NETWORKS, type SocialNetwork } from "@/lib/social/types";

export async function disconnectAction(network: string) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business || !SOCIAL_NETWORKS.includes(network as SocialNetwork)) return;
  await disconnect(business.id, network as SocialNetwork);
  revalidatePath("/conexiones");
}
