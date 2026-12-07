"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CHANNELS,
  CHANNEL_LABELS,
  CURRENCIES,
  LANGUAGES,
  LANGUAGE_LABELS,
  type Channel,
  type Language,
} from "@/lib/constants";
import type { BusinessProfile } from "@/lib/schemas/business";
import { saveProfileAction } from "@/app/(dashboard)/perfil/actions";

type Service = BusinessProfile["services"][number];
type Case = BusinessProfile["cases"][number];


function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

interface Props {
  businessId: string | null;
  initial: BusinessProfile;
}

export function ProfileForm({ businessId, initial }: Props) {
  const router = useRouter();
  const [profile, setProfile] = useState<BusinessProfile>(initial);
  const [rulesText, setRulesText] = useState(initial.rules.join("\n"));
  const [errors, setErrors] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function update<K extends keyof BusinessProfile>(key: K, value: BusinessProfile[K]) {
    setProfile((p) => ({ ...p, [key]: value }));
    setSaved(false);
  }

  function updateService(index: number, patch: Partial<Service>) {
    update(
      "services",
      profile.services.map((s, i) => (i === index ? { ...s, ...patch } : s)),
    );
  }

  function updateCase(index: number, patch: Partial<Case>) {
    update(
      "cases",
      profile.cases.map((c, i) => (i === index ? { ...c, ...patch } : c)),
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const data: BusinessProfile = {
      ...profile,
      rules: rulesText
        .split("\n")
        .map((r) => r.trim())
        .filter(Boolean),
    };
    startTransition(async () => {
      const result = await saveProfileAction(businessId, data);
      if (result.ok) {
        setErrors([]);
        setSaved(true);
        if (!businessId) router.push("/perfil");
      } else {
        setErrors(result.errors);
      }
    });
  }

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6">
      <section className="card space-y-4">
        <h2 className="font-semibold">Datos generales</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">Nombre</span>
            <input
              className="input mt-1"
              required
              value={profile.name}
              onChange={(e) => {
                update("name", e.target.value);
                if (!businessId) update("slug", slugify(e.target.value));
              }}
            />
          </label>
          <label className="block">
            <span className="label">Identificador (slug)</span>
            <input
              className="input mt-1"
              required
              value={profile.slug}
              onChange={(e) => update("slug", slugify(e.target.value))}
            />
            <span className="text-xs text-slate-500">Se usa en la URL del chat público: /chat/{profile.slug || "…"}</span>
          </label>
          <label className="block">
            <span className="label">Rubro</span>
            <input className="input mt-1" value={profile.industry} onChange={(e) => update("industry", e.target.value)} />
          </label>
          <label className="block">
            <span className="label">Responsable (quien revisa todo)</span>
            <input className="input mt-1" value={profile.ownerName} onChange={(e) => update("ownerName", e.target.value)} />
          </label>
        </div>
        <label className="block">
          <span className="label">Descripción</span>
          <textarea className="input mt-1" rows={3} value={profile.description} onChange={(e) => update("description", e.target.value)} />
        </label>
        <label className="block">
          <span className="label">Público</span>
          <textarea className="input mt-1" rows={2} value={profile.audience} onChange={(e) => update("audience", e.target.value)} />
        </label>
        <label className="block">
          <span className="label">Tono</span>
          <input className="input mt-1" placeholder="Ej.: cercano, claro, sin tecnicismos" value={profile.tone} onChange={(e) => update("tone", e.target.value)} />
        </label>
        <div className="flex flex-wrap gap-8">
          <fieldset>
            <legend className="label">Idiomas</legend>
            <div className="mt-1 flex gap-3">
              {LANGUAGES.map((l: Language) => (
                <label key={l} className="flex items-center gap-1 text-sm">
                  <input type="checkbox" checked={profile.languages.includes(l)} onChange={() => update("languages", toggle(profile.languages, l))} />
                  {LANGUAGE_LABELS[l]}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="label">Redes</legend>
            <div className="mt-1 flex gap-3">
              {CHANNELS.map((c: Channel) => (
                <label key={c} className="flex items-center gap-1 text-sm">
                  <input type="checkbox" checked={profile.channels.includes(c)} onChange={() => update("channels", toggle(profile.channels, c))} />
                  {CHANNEL_LABELS[c]}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Servicios</h2>
          <button
            type="button"
            className="btn"
            onClick={() =>
              update("services", [...profile.services, { id: "", name: "", description: "", currency: "USD" }])
            }
          >
            + Agregar servicio
          </button>
        </div>
        {profile.services.length === 0 && <p className="text-sm text-slate-500">Sin servicios cargados.</p>}
        {profile.services.map((service, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-slate-200 p-3">
            <div className="grid gap-2 sm:grid-cols-[1fr_1fr_8rem_6rem]">
              <input
                className="input"
                placeholder="Nombre"
                value={service.name}
                onChange={(e) =>
                  updateService(i, { name: e.target.value, id: service.id || slugify(e.target.value) })
                }
              />
              <input className="input" placeholder="id" value={service.id} onChange={(e) => updateService(i, { id: slugify(e.target.value) })} />
              <input
                className="input"
                type="number"
                min={0}
                placeholder="Desde (opcional)"
                value={service.priceFrom ?? ""}
                onChange={(e) =>
                  updateService(i, { priceFrom: e.target.value === "" ? undefined : Number(e.target.value) })
                }
              />
              <select className="input" value={service.currency} onChange={(e) => updateService(i, { currency: e.target.value as Service["currency"] })}>
                {CURRENCIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <textarea className="input" rows={2} placeholder="Descripción" value={service.description} onChange={(e) => updateService(i, { description: e.target.value })} />
            <button type="button" className="btn-danger" onClick={() => update("services", profile.services.filter((_, j) => j !== i))}>
              Quitar
            </button>
          </div>
        ))}
      </section>

      <section className="card space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold">Casos reales</h2>
            <p className="text-xs text-slate-500">Los agentes solo mencionan casos que estén acá. Nunca inventan otros.</p>
          </div>
          <button type="button" className="btn" onClick={() => update("cases", [...profile.cases, { title: "", summary: "", url: "" }])}>
            + Agregar caso
          </button>
        </div>
        {profile.cases.map((item, i) => (
          <div key={i} className="space-y-2 rounded-lg border border-slate-200 p-3">
            <div className="grid gap-2 sm:grid-cols-2">
              <input className="input" placeholder="Título" value={item.title} onChange={(e) => updateCase(i, { title: e.target.value })} />
              <input className="input" placeholder="URL (opcional)" value={item.url} onChange={(e) => updateCase(i, { url: e.target.value })} />
            </div>
            <textarea className="input" rows={2} placeholder="Resumen" value={item.summary} onChange={(e) => updateCase(i, { summary: e.target.value })} />
            <button type="button" className="btn-danger" onClick={() => update("cases", profile.cases.filter((_, j) => j !== i))}>
              Quitar
            </button>
          </div>
        ))}
      </section>

      <section className="card space-y-4">
        <h2 className="font-semibold">Contacto y reglas</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="label">Sitio web</span>
            <input className="input mt-1" placeholder="https://" value={profile.website} onChange={(e) => update("website", e.target.value)} />
          </label>
          <label className="block">
            <span className="label">Email</span>
            <input className="input mt-1" value={profile.contact.email} onChange={(e) => update("contact", { ...profile.contact, email: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">WhatsApp</span>
            <input className="input mt-1" value={profile.contact.whatsapp} onChange={(e) => update("contact", { ...profile.contact, whatsapp: e.target.value })} />
          </label>
          <label className="block">
            <span className="label">Instagram</span>
            <input className="input mt-1" value={profile.contact.instagram} onChange={(e) => update("contact", { ...profile.contact, instagram: e.target.value })} />
          </label>
        </div>
        <label className="block">
          <span className="label">Lo que nunca se dice (una regla por línea)</span>
          <textarea className="input mt-1" rows={4} value={rulesText} onChange={(e) => { setRulesText(e.target.value); setSaved(false); }} />
        </label>
      </section>

      {errors.length > 0 && (
        <ul className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {errors.map((err) => (
            <li key={err}>{err}</li>
          ))}
        </ul>
      )}
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Guardando…" : businessId ? "Guardar perfil" : "Crear negocio"}
        </button>
        {saved && <span className="text-sm text-green-700">Guardado.</span>}
      </div>
    </form>
  );
}
