"use client";

import { useState, useTransition } from "react";
import type { PostView } from "@/lib/posts";
import {
  publishNowAction,
  schedulePostAction,
  setPostMediaAction,
  unschedulePostAction,
  type ActionResult,
} from "@/app/(dashboard)/bandeja/actions";

/** Programar o publicar un post aprobado en Instagram o LinkedIn (Fase 4). */
export function PublishPanel({ post }: { post: PostView }) {
  const auto = post.channel === "instagram" || post.channel === "linkedin";
  const [media, setMedia] = useState(post.mediaUrls.join("\n"));
  const [when, setWhen] = useState(post.scheduledAt || `${post.date}T10:00`);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<ActionResult>) {
    setError(null);
    startTransition(async () => {
      const r = await fn();
      if (!r.ok) setError(r.error);
    });
  }

  if (post.status === "published") {
    return (
      <p className="rounded-lg bg-slate-50 p-2 text-sm">
        Publicado {post.publishedAt.replace("T", " ")}
        {post.externalUrl && (
          <>
            {" · "}
            <a href={post.externalUrl} target="_blank" rel="noreferrer" className="text-brand-600 hover:underline">
              Ver en la red
            </a>
          </>
        )}
      </p>
    );
  }
  if (!auto || (post.status !== "approved" && post.status !== "scheduled")) {
    return post.publishError ? <p className="text-sm text-red-600">{post.publishError}</p> : null;
  }

  const mediaChanged = media.trim() !== post.mediaUrls.join("\n");
  return (
    <div className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm">
      <p className="font-medium">Publicación automática</p>
      {post.publishError && <p className="text-red-600">Último intento: {post.publishError}</p>}
      {post.status === "scheduled" ? (
        <div className="flex flex-wrap items-center gap-2">
          <span>Programado para el {post.scheduledAt.replace("T", " a las ")}</span>
          <button className="btn py-1 text-xs" disabled={pending} onClick={() => run(() => unschedulePostAction(post.id))}>
            Cancelar programación
          </button>
        </div>
      ) : (
        <>
          <label className="block">
            <span className="label">
              Imágenes o video (URL pública https, una por línea){post.channel === "instagram" ? " · obligatorio en Instagram" : " · opcional"}
            </span>
            <textarea className="input mt-1" rows={2} value={media} onChange={(e) => setMedia(e.target.value)} placeholder="https://…/imagen.jpg" />
          </label>
          {mediaChanged && (
            <button className="btn py-1 text-xs" disabled={pending} onClick={() => run(() => setPostMediaAction(post.id, media.split("\n")))}>
              Guardar archivos
            </button>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <input type="datetime-local" className="input w-auto" value={when} onChange={(e) => setWhen(e.target.value)} aria-label="Fecha y hora" />
            <button className="btn-primary py-1.5" disabled={pending || mediaChanged} onClick={() => run(() => schedulePostAction(post.id, when))}>
              Programar
            </button>
            <button className="btn" disabled={pending || mediaChanged} onClick={() => run(() => publishNowAction(post.id))}>
              {pending ? "Trabajando…" : "Publicar ahora"}
            </button>
          </div>
          <p className="text-xs text-slate-500">Hora de Buenos Aires. Se publica dentro de los 15 minutos siguientes.</p>
        </>
      )}
      {error && <p className="text-red-600">{error}</p>}
    </div>
  );
}
