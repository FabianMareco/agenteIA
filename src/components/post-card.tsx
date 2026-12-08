"use client";

import { useState, useTransition } from "react";
import { CHANNEL_LABELS, FORMAT_LABELS, LANGUAGE_LABELS, STATUS_LABELS } from "@/lib/constants";
import type { PostView } from "@/lib/posts";
import {
  approvePostAction,
  regeneratePostAction,
  rejectPostAction,
  reopenPostAction,
  updatePostAction,
  type ActionResult,
} from "@/app/(dashboard)/bandeja/actions";
import { PublishPanel } from "./publish-panel";

const STATUS_STYLES: Record<PostView["status"], string> = {
  pending: "bg-amber-100 text-amber-800",
  approved: "bg-green-100 text-green-800",
  rejected: "bg-red-100 text-red-700",
  scheduled: "bg-blue-100 text-blue-800",
  published: "bg-slate-200 text-slate-700",
};

/** Texto listo para pegar en la red social. */
export function postToClipboardText(post: PostView): string {
  const hashtags = post.hashtags.map((h) => (h.startsWith("#") ? h : `#${h}`)).join(" ");
  return [post.caption, post.cta, hashtags].filter(Boolean).join("\n\n");
}

/** Documento con guion o láminas e indicaciones visuales, para descargar. */
export function postToBrief(post: PostView): string {
  const lines = [
    `# ${CHANNEL_LABELS[post.channel]} · ${FORMAT_LABELS[post.format]} · ${post.date}`,
    `Idioma: ${LANGUAGE_LABELS[post.language]} · Pilar: ${post.pillar}`,
    "",
    `## Gancho\n${post.hook}`,
    `## Texto\n${post.caption}`,
  ];
  if (post.slides.length) lines.push(`## Láminas\n${post.slides.map((s, i) => `${i + 1}. ${s}`).join("\n")}`);
  if (post.script) lines.push(`## Guion\n${post.script}`);
  lines.push(`## Llamado a la acción\n${post.cta}`);
  if (post.hashtags.length) lines.push(`## Hashtags\n${post.hashtags.join(" ")}`);
  lines.push(`## Indicaciones para la imagen o el video\n${post.visualBrief}`);
  return lines.join("\n\n");
}

function download(filename: string, text: string) {
  const blob = new Blob([text], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

type Mode = "view" | "edit" | "reject" | "regenerate";

export function PostCard({ post }: { post: PostView }) {
  const [mode, setMode] = useState<Mode>("view");
  const [draft, setDraft] = useState({
    pillar: post.pillar,
    hook: post.hook,
    caption: post.caption,
    script: post.script,
    slides: post.slides.join("\n"),
    hashtags: post.hashtags.join(" "),
    cta: post.cta,
    visualBrief: post.visualBrief,
  });
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(action: () => Promise<ActionResult>, after?: () => void) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (result.ok) {
        setMode("view");
        setNote("");
        after?.();
      } else {
        setError(result.error);
      }
    });
  }

  function saveEdit() {
    run(() =>
      updatePostAction(post.id, {
        ...draft,
        slides: draft.slides.split("\n").map((s) => s.trim()).filter(Boolean),
        hashtags: draft.hashtags.split(/\s+/).filter(Boolean),
      }),
    );
  }

  async function copy() {
    await navigator.clipboard.writeText(postToClipboardText(post));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <article className="card space-y-3">
      <header className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded bg-brand-50 px-2 py-0.5 font-semibold text-brand-700">
          {CHANNEL_LABELS[post.channel]}
        </span>
        <span className="rounded bg-slate-100 px-2 py-0.5">{FORMAT_LABELS[post.format]}</span>
        <span className="rounded bg-slate-100 px-2 py-0.5">{post.date}</span>
        <span className="rounded bg-slate-100 px-2 py-0.5 uppercase">{post.language}</span>
        <span className={`rounded px-2 py-0.5 ${STATUS_STYLES[post.status]}`}>{STATUS_LABELS[post.status]}</span>
        {post.editedByAdmin && <span className="text-slate-400">editado</span>}
        <span className="ml-auto text-slate-500">{post.pillar}</span>
      </header>

      {mode === "edit" ? (
        <div className="space-y-2 text-sm">
          {(
            [
              ["hook", "Gancho", 2],
              ["caption", "Texto", 5],
              ["slides", "Láminas (una por línea)", 4],
              ["script", "Guion", 4],
              ["cta", "Llamado a la acción", 1],
              ["hashtags", "Hashtags (separados por espacio)", 1],
              ["visualBrief", "Indicaciones para la imagen", 2],
            ] as const
          ).map(([key, label, rows]) => (
            <label key={key} className="block">
              <span className="label">{label}</span>
              <textarea
                className="input mt-1"
                rows={rows}
                value={draft[key]}
                onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
              />
            </label>
          ))}
        </div>
      ) : (
        <div className="space-y-2 text-sm">
          <p className="font-semibold">{post.hook}</p>
          <p className="whitespace-pre-line text-slate-700">{post.caption}</p>
          {post.slides.length > 0 && (
            <ol className="list-decimal space-y-1 pl-5 text-slate-600">
              {post.slides.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ol>
          )}
          {post.script && (
            <details className="text-slate-600">
              <summary className="cursor-pointer text-slate-500">Guion</summary>
              <p className="mt-1 whitespace-pre-line">{post.script}</p>
            </details>
          )}
          <p className="text-slate-700">
            <span className="font-medium">CTA:</span> {post.cta}
          </p>
          {post.hashtags.length > 0 && <p className="text-brand-600">{post.hashtags.join(" ")}</p>}
          <p className="text-xs text-slate-500">
            <span className="font-medium">Imagen:</span> {post.visualBrief}
          </p>
          {post.feedback && <p className="text-xs text-slate-400">Última corrección: {post.feedback}</p>}
        </div>
      )}

      {(mode === "reject" || mode === "regenerate") && (
        <textarea
          className="input"
          rows={2}
          autoFocus
          placeholder={
            mode === "reject"
              ? "Motivo del rechazo (opcional, ayuda a mejorar los próximos planes)"
              : "¿Qué querés cambiar? Ej.: más corto, sin emojis, enfocado en el servicio de mantenimiento"
          }
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}

      {mode === "view" && <PublishPanel post={post} />}

      <footer className="flex flex-wrap gap-2">
        {mode === "view" && post.status === "pending" && (
          <>
            <button className="btn-primary py-1.5" disabled={pending} onClick={() => run(() => approvePostAction(post.id))}>
              Aprobar
            </button>
            <button className="btn" disabled={pending} onClick={() => setMode("edit")}>
              Editar
            </button>
            <button className="btn" disabled={pending} onClick={() => setMode("regenerate")}>
              Regenerar con corrección
            </button>
            <button className="btn-danger" disabled={pending} onClick={() => setMode("reject")}>
              Rechazar
            </button>
          </>
        )}
        {mode === "view" && ["approved", "scheduled", "published"].includes(post.status) && (
          <>
            {/* Exportación manual (TikTok o si preferís publicar a mano). Solo lo aprobado. */}
            <button className="btn-primary py-1.5" onClick={copy}>
              {copied ? "¡Copiado!" : "Copiar texto"}
            </button>
            <button
              className="btn"
              onClick={() => download(`${post.date}-${post.channel}-${post.format}.md`, postToBrief(post))}
            >
              Descargar guion
            </button>
          </>
        )}
        {mode === "view" && (post.status === "approved" || post.status === "rejected") && (
          <button className="btn" disabled={pending} onClick={() => run(() => reopenPostAction(post.id))}>
            Volver a pendiente
          </button>
        )}
        {mode === "edit" && (
          <>
            <button className="btn-primary py-1.5" disabled={pending} onClick={saveEdit}>
              Guardar cambios
            </button>
            <button className="btn" disabled={pending} onClick={() => setMode("view")}>
              Cancelar
            </button>
          </>
        )}
        {mode === "reject" && (
          <>
            <button className="btn-danger" disabled={pending} onClick={() => run(() => rejectPostAction(post.id, note))}>
              Confirmar rechazo
            </button>
            <button className="btn" disabled={pending} onClick={() => setMode("view")}>
              Cancelar
            </button>
          </>
        )}
        {mode === "regenerate" && (
          <>
            <button
              className="btn-primary py-1.5"
              disabled={pending || !note.trim()}
              onClick={() => run(() => regeneratePostAction(post.id, note))}
            >
              {pending ? "Regenerando…" : "Regenerar"}
            </button>
            <button className="btn" disabled={pending} onClick={() => setMode("view")}>
              Cancelar
            </button>
          </>
        )}
      </footer>
    </article>
  );
}
