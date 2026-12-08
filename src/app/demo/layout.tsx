import Link from "next/link";

export const metadata = { title: "Copiloto · Demo", robots: { index: false } };

export default function DemoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <div className="bg-brand-600 px-4 py-2 text-center text-sm text-white">
        Modo demo: negocios y datos <strong>ficticios</strong>, solo lectura. Nada se publica ni se envía.
      </div>
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
        <Link href="/demo" className="text-xl font-bold text-brand-600">Copiloto</Link>
        <span className="text-sm text-slate-500">Agentes de IA con aprobación humana para pequeños negocios</span>
      </header>
      <main className="mx-auto max-w-6xl p-6">{children}</main>
    </div>
  );
}
