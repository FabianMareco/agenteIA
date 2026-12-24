"use client";

import { useState, useTransition } from "react";
import type { BusinessProfile } from "@/lib/schemas/business";
import type { ProfileDraft } from "@/lib/agents/profile-import";
import { DRAFT_FIELDS, mergeDraft, type DraftField } from "@/lib/profile-merge";
import { importProfileAction } from "@/app/(dashboard)/perfil/import-actions";
import { ProfileForm } from "./profile-form";

function preview(draft: ProfileDraft, key: DraftField): string {
  const value = draft[key];
  if (Array.isArray(value)) {
    return value.map((v) => (typeof v === "string" ? v : "title" in v ? v.title : v.name)).join(", ");
  }
  if (typeof value === "object") return Object.values(value).filter(Boolean).join(" · ");
  return value;
}

export function ProfileEditor({ businessId, initial }: { businessId: string; initial: BusinessProfile }) {
  const [base, setBase] = useState(initial);
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState(false);
  const [urls, setUrls] = useState(initial.website ? [initial.website, "", ""] : ["", "", ""]);
  const [draft, setDraft] = useState<ProfileDraft | null>(null);
  const [selected, setSelected] = useState<Set<DraftField>>(new Set());
  const [info, setInfo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function read() {
    setError(null);
    setInfo(null);
    setDraft(null);
    startTransition(async () => {
      const result = await importProfileAction(urls);
      if (!result.ok) return setError(result.error);
      setDraft(result.draft);
      setSelected(new Set(DRAFT_FIELDS.map(([k]) => k).filter((k) => preview(result.draft, k))));
      setInfo(
        `Leídas: ${result.pages.join(", ")}${result.failed.length ? `. No se pudieron leer: ${result.failed.join(" · ")}` : ""}`,
      );
    });
  }

  function apply() {
    if (!draft) return;
    setBase((b) => mergeDraft(b, draft, selected));
    setVersion((v) => v + 1);
    setDraft(null);
    setInfo("Campos aplicados al formulario. Revisalos y tocá Guardar para que queden en el perfil.");
  }

  return (
    <div className="space-y-4">
      <section className="card max-w-3xl space-y-3 text-sm">
        <button type="button" className="font-semibold text-brand-700" onClick={() => setOpen(!open)}>
          {open ? "▾" : "▸"} Importar desde la web
        </button>
        {open && (
          <>
            <p className="text-slate-500">
              El agente lee hasta 3 páginas públicas (inicio, servicios, contacto) y propone datos. Nada se guarda hasta
              que lo revises y toques Guardar. Si tenés cambios sin guardar abajo, guardalos antes de aplicar.
            </p>
            {urls.map((u, i) => (
              <input
                key={i}
                className="input"
                placeholder={i === 0 ? "https://tusitio.com" : "Otra página (opcional)"}
                value={u}
                onChange={(e) => setUrls(urls.map((x, j) => (j === i ? e.target.value : x)))}
              />
            ))}
            <button type="button" className="btn-primary" disabled={pending || !urls.some((u) => u.trim())} onClick={read}>
              {pending ? "Leyendo…" : "Leer y proponer"}
            </button>
          </>
        )}
        {error && <p className="text-red-600">{error}</p>}
        {info && <p className="text-slate-600">{info}</p>}
        {draft && (
          <div className="space-y-2 border-t border-slate-200 pt-3">
            <p className="font-medium">Borrador propuesto: elegí qué aplicar</p>
            {DRAFT_FIELDS.map(([key, label]) => {
              const text = preview(draft, key);
              if (!text) return null;
              return (
                <label key={key} className="flex gap-2">
                  <input
                    type="checkbox"
                    checked={selected.has(key)}
                    onChange={() => {
                      const next = new Set(selected);
                      if (next.has(key)) next.delete(key);
                      else next.add(key);
                      setSelected(next);
                    }}
                  />
                  <span>
                    <span className="font-medium">{label}:</span> {text}
                  </span>
                </label>
              );
            })}
            {draft.notes.length > 0 && (
              <ul className="list-disc pl-5 text-amber-700">
                {draft.notes.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            )}
            <div className="flex gap-2">
              <button type="button" className="btn-primary" disabled={selected.size === 0} onClick={apply}>
                Aplicar al formulario
              </button>
              <button type="button" className="btn" onClick={() => setDraft(null)}>
                Descartar
              </button>
            </div>
          </div>
        )}
      </section>
      <ProfileForm key={version} businessId={businessId} initial={base} />
    </div>
  );
}
