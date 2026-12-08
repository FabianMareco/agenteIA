import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { z } from "zod";

const credentialsSchema = z.object({
  email: z.email(),
  password: z.string().min(1),
});

/**
 * Auth.js con un único administrador. El email y el hash de la contraseña vienen de
 * variables de entorno: no hay tabla de usuarios ni registro público.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  // Confiamos en el host del pedido (Vercel y `next start` local). Si desplegás detrás de otro
  // proxy, configurá AUTH_URL con la URL pública.
  trustHost: true,
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Contraseña", type: "password" },
      },
      async authorize(raw) {
        const parsed = credentialsSchema.safeParse(raw);
        const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const adminHash = process.env.ADMIN_PASSWORD_HASH?.trim();
        if (!parsed.success || !adminEmail || !adminHash) throw new CredentialsSignin();

        const emailOk = parsed.data.email.toLowerCase() === adminEmail;
        // Comparamos siempre el hash (aunque el email no coincida) para no filtrar por tiempos.
        const passwordOk = await bcrypt.compare(parsed.data.password, adminHash);
        if (!emailOk || !passwordOk) throw new CredentialsSignin();

        return { id: "admin", email: adminEmail, name: "Administrador" };
      },
    }),
  ],
});
