import "server-only";

/**
 * Avisos por email al administrador (no a clientes): contacto nuevo, pedido de hablar con
 * una persona, resumen semanal. Usa la API REST de Resend. Si no está configurado, solo
 * lo registra en la consola: la app sigue funcionando sin email.
 */
export async function sendAdminEmail(subject: string, text: string): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.NOTIFY_EMAIL || process.env.ADMIN_EMAIL;
  const from = process.env.EMAIL_FROM || "Copiloto <onboarding@resend.dev>";
  if (!apiKey || !to) {
    console.info(`[email no configurado] ${subject}`);
    return false;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [to], subject, text }),
    });
    if (!response.ok) {
      console.error("Resend respondió", response.status, await response.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error("No se pudo enviar el email", error);
    return false;
  }
}

export function appUrl(path = ""): string {
  const base = process.env.APP_URL || (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000");
  return `${base.replace(/\/$/, "")}${path}`;
}
