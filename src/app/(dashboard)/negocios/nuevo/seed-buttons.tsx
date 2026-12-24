"use client";

import { useState, useTransition } from "react";
import { seedDemoAction, seedStarterProfilesAction, type SeedResult } from "./actions";

export function SeedButtons() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<SeedResult | null>(null);

  const run = (action: () => Promise<SeedResult>) =>
    startTransition(async () => {
      setResult(null);
      setResult(await action());
    });

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap gap-2">
        <button className="btn" disabled={pending} onClick={() => run(seedStarterProfilesAction)}>
          Cargar perfiles de partida
        </button>
        <button
          className="btn"
          disabled={pending}
          onClick={() => {
            if (confirm("Se borran y se vuelven a crear los negocios ficticios de la demo. Los negocios reales no se tocan. ¿Seguir?")) {
              run(seedDemoAction);
            }
          }}
        >
          Cargar o reiniciar la demo
        </button>
      </div>
      {pending && <p className="text-slate-500">Cargando…</p>}
      {result?.ok === false && <p className="text-red-600">{result.error}</p>}
      {result?.ok && (
        <ul className="list-disc pl-5 text-slate-600">
          {result.lines.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
