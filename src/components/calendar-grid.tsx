"use client";

import { useOptimistic, useState, useTransition } from "react";
import { CHANNEL_LABELS, FORMAT_LABELS } from "@/lib/constants";
import type { PostView } from "@/lib/posts";
import { movePostAction } from "@/app/(dashboard)/bandeja/actions";
import { PostCard } from "./post-card";

const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];

const CHANNEL_COLORS: Record<PostView["channel"], string> = {
  instagram: "border-l-pink-500",
  tiktok: "border-l-slate-900",
  linkedin: "border-l-sky-600",
};

const STATUS_BG: Record<PostView["status"], string> = {
  pending: "bg-amber-50",
  approved: "bg-green-50",
  rejected: "bg-red-50 line-through opacity-60",
  scheduled: "bg-blue-50",
  published: "bg-slate-100",
};

function buildDays(month: string): (string | null)[] {
  const [year, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, m - 1, 1));
  const total = new Date(Date.UTC(year, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7; // lunes = 0
  const cells: (string | null)[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= total; d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

export function CalendarGrid({ month, posts }: { month: string; posts: PostView[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  // Movemos el post en pantalla al instante y después confirmamos con el servidor.
  const [optimisticPosts, movePost] = useOptimistic(posts, (state, move: { id: string; date: string }) =>
    state.map((p) => (p.id === move.id ? { ...p, date: move.date } : p)),
  );
  const selected = optimisticPosts.find((p) => p.id === selectedId) ?? null;

  function onDrop(date: string, e: React.DragEvent) {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    const post = optimisticPosts.find((p) => p.id === id);
    if (!post || post.date === date) return;
    setError(null);
    startTransition(async () => {
      movePost({ id, date });
      const result = await movePostAction(id, date);
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="grid gap-6 2xl:grid-cols-[1fr_28rem]">
      <div>
        {error && <p className="mb-2 text-sm text-red-600">{error}</p>}
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-slate-200 bg-slate-200 text-xs">
          {WEEKDAYS.map((d) => (
            <div key={d} className="bg-slate-50 p-2 text-center font-medium text-slate-500">
              {d}
            </div>
          ))}
          {buildDays(month).map((date, i) => (
            <div
              key={date ?? `empty-${i}`}
              className={`min-h-28 p-1 ${date ? "bg-white" : "bg-slate-50"}`}
              onDragOver={date ? (e) => e.preventDefault() : undefined}
              onDrop={date ? (e) => onDrop(date, e) : undefined}
            >
              {date && <div className="mb-1 text-right text-slate-400">{Number(date.slice(8))}</div>}
              <div className="space-y-1">
                {optimisticPosts
                  .filter((p) => p.date === date)
                  .map((p) => (
                    <button
                      key={p.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", p.id)}
                      onClick={() => setSelectedId(p.id)}
                      title={p.hook}
                      className={`block w-full cursor-grab truncate rounded border-l-4 px-1 py-0.5 text-left ${CHANNEL_COLORS[p.channel]} ${STATUS_BG[p.status]} ${selectedId === p.id ? "ring-2 ring-brand-500" : ""}`}
                    >
                      <span className="font-medium">{CHANNEL_LABELS[p.channel]}</span> · {FORMAT_LABELS[p.format]}
                      <span className="block truncate text-slate-500">{p.hook}</span>
                    </button>
                  ))}
              </div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Arrastrá un post a otro día para cambiar la fecha. Colores: borde por red; fondo amarillo pendiente, verde aprobado.
        </p>
      </div>
      <div>
        {selected ? (
          <PostCard key={`${selected.id}-${selected.version}`} post={selected} />
        ) : (
          <div className="card text-sm text-slate-500">Elegí un post del calendario para verlo, aprobarlo o copiarlo.</div>
        )}
      </div>
    </div>
  );
}
