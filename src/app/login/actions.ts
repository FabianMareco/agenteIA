"use server";

import { AuthError } from "next-auth";
import { signIn } from "@/auth";

export async function loginAction(_prev: string | null, formData: FormData): Promise<string | null> {
  try {
    await signIn("credentials", {
      email: formData.get("email"),
      password: formData.get("password"),
      redirectTo: "/bandeja",
    });
    return null;
  } catch (error) {
    // signIn redirige lanzando una excepción especial: solo capturamos los errores de login.
    if (error instanceof AuthError) return "Email o contraseña incorrectos.";
    throw error;
  }
}
