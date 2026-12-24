import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/auth";

/**
 * Corta la ejecución si no hay sesión de administrador.
 * Se llama en cada página privada, server action y route handler: el layout solo
 * no alcanza, porque las server actions se pueden invocar directamente.
 */
export async function requireAdmin(): Promise<{ email: string }> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) redirect("/login");
  return { email };
}

/** Variante para route handlers: devuelve null en vez de redirigir. */
export async function getAdmin(): Promise<{ email: string } | null> {
  const session = await auth();
  const email = session?.user?.email;
  return email ? { email } : null;
}
