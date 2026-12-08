import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user) redirect("/bandeja");
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-brand-600">Copiloto</h1>
        <p className="mb-6 text-sm text-slate-500">Ingresá al panel de aprobación.</p>
        <LoginForm />
        <p className="mt-6 text-center text-sm text-slate-500">
          ¿Querés ver cómo funciona? <Link href="/demo" className="text-brand-600 hover:underline">Probá la demo</Link>
        </p>
      </div>
    </main>
  );
}
