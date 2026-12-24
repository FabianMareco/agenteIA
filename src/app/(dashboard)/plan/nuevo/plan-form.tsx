"use client";

import { useState } from "react";
import Link from "next/link";
import { CHANNEL_LABELS, LANGUAGE_LABELS, type Channel, type Language } from "@/lib/constants";
import type { ContentStreamEvent } from "@/app/api/agents/content/route";

interface Props {
  channels: Channel[];
  languages: Language[];
  defaultMonth: string;
  defaultGoals?: string;
}

const TOOL_LABELS: Record<string, string> = {
  getBusinessProfile: "Leyendo el perfil del negocio",
  listRecentPosts: "Revisando posts anteriores para no repetir",
  savePlan: "Guardando el plan",
};

function describe(event: ContentStreamEvent): string | null {
  switch (event.type) {
    case "llm_call":
      return event.iteration === 1 ? "Pensando la estrategia…" : `Trabajando (vuelta ${event.iteration})…`;
    case "tool_call":
      return `${TOOL_LABELS[event.name] ?? event.name}…`;
    case "tool_result":
      return event.isError ? `El agente tiene que corregir algo: ${event.summary}` : null;
    case "error":
      return `Error: ${event.message}`;
    default:
      return null;
  }
}

export function PlanForm({ channels, languages, defaultMonth, defaultGoals = "" }: Props) {
  const [month, setMonth] = useState(defaultMonth);
  const [goals, setGoals] = useState(defaultGoals);
  const [pillars, setPillars] = useState("");
  const [selectedChannels, setSelectedChannels] = useState<Channel[]>(channels);
  const [selectedLanguages, setSelectedLanguages] = useState<Language[]>([languages[0] ?? "es"]);
  const [frequency, setFrequency] = useState<Record<string, number>>(
    Object.fromEntries(channels.map((c) => [c, 3])),
  );
  const [log, setLog] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<{ postCount: number; tokensIn: number; tokensOut: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true);
    setLog([]);
    setResult(null);
    setError(null);

    const body = {
      month,
      goals: goals.split("\n").map((g) => g.trim()).filter(Boolean),
      pillars: pillars.split(",").map((p) => p.trim()).filter(Boolean),
      channels: selectedChannels,
      languages: selectedLanguages,
      frequency: Object.fromEntries(selectedChannels.map((c) => [c, frequency[c] ?? 3])),
    };

    try {
      const response = await fetch("/api/agents/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok || !response.body) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error ?? "No se pudo iniciar el agente");
      }
      // Leemos el progreso línea por línea a medida que llega.
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as ContentStreamEvent;
          if (event.type === "done") setResult(event);
          if (event.type === "error") setError(event.message);
          const text = describe(event);
          if (text) setLog((l) => [...l, text]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error desconocido");
    } finally {
      setRunning(false);
    }
  }

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
      <form onSubmit={submit} className="card space-y-4">
        <label className="block">
          <span className="label">Mes</span>
          <input type="month" className="input mt-1 w-48" required value={month} onChange={(e) => setMonth(e.target.value)} />
        </label>
        <label className="block">
          <span className="label">Objetivos del mes (uno por línea)</span>
          <textarea
            className="input mt-1"
            rows={3}
            required
            placeholder="Ej.: dar a conocer el servicio de páginas web para comercios"
            value={goals}
            onChange={(e) => setGoals(e.target.value)}
          />
        </label>
        <label className="block">
          <span className="label">Pilares (opcional, separados por coma)</span>
          <input className="input mt-1" placeholder="Si lo dejás vacío, el agente los propone" value={pillars} onChange={(e) => setPillars(e.target.value)} />
        </label>
        <fieldset>
          <legend className="label">Redes y publicaciones por semana</legend>
          <div className="mt-2 space-y-2">
            {channels.map((c) => (
              <div key={c} className="flex items-center gap-3 text-sm">
                <label className="flex w-32 items-center gap-2">
                  <input type="checkbox" checked={selectedChannels.includes(c)} onChange={() => setSelectedChannels(toggle(selectedChannels, c))} />
                  {CHANNEL_LABELS[c]}
                </label>
                <input
                  type="number"
                  min={1}
                  max={7}
                  className="input w-20"
                  disabled={!selectedChannels.includes(c)}
                  value={frequency[c] ?? 3}
                  onChange={(e) => setFrequency({ ...frequency, [c]: Number(e.target.value) })}
                />
              </div>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="label">Idiomas</legend>
          <div className="mt-1 flex gap-3">
            {languages.map((l) => (
              <label key={l} className="flex items-center gap-1 text-sm">
                <input type="checkbox" checked={selectedLanguages.includes(l)} onChange={() => setSelectedLanguages(toggle(selectedLanguages, l))} />
                {LANGUAGE_LABELS[l]}
              </label>
            ))}
          </div>
        </fieldset>
        <button type="submit" className="btn-primary" disabled={running || selectedChannels.length === 0 || selectedLanguages.length === 0}>
          {running ? "Generando…" : "Generar plan"}
        </button>
      </form>

      <aside className="card h-fit space-y-3">
        <h2 className="font-semibold">Progreso del agente</h2>
        {log.length === 0 && !running && <p className="text-sm text-slate-500">Todavía no se lanzó.</p>}
        <ol className="space-y-1 text-sm">
          {log.map((line, i) => (
            <li key={i} className="text-slate-700">• {line}</li>
          ))}
          {running && <li className="animate-pulse text-slate-400">…</li>}
        </ol>
        {error && <p className="text-sm text-red-600">{error}</p>}
        {result && (
          <div className="rounded-lg bg-green-50 p-3 text-sm text-green-800">
            <p>Listo: {result.postCount} posts pendientes de aprobación.</p>
            <p className="text-xs">Tokens: {result.tokensIn.toLocaleString("es-AR")} de entrada, {result.tokensOut.toLocaleString("es-AR")} de salida.</p>
            <Link href="/bandeja" className="btn-primary mt-2">Ir a la bandeja</Link>
          </div>
        )}
      </aside>
    </div>
  );
}
