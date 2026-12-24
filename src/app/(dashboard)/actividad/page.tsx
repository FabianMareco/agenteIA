import { Types } from "mongoose";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { connectDb } from "@/lib/db/connect";
import { ActivityLog } from "@/lib/db/models/ActivityLog";
import { EmptyBusiness } from "@/components/empty-business";

interface DailyUsage {
  _id: { day: string; agent: string };
  calls: number;
  tokensIn: number;
  tokensOut: number;
}

/** Fecha de hace N días (fuera del componente: es un cálculo del momento del pedido). */
function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

const fmt = (n: number) => n.toLocaleString("es-AR");

export default async function ActivityPage() {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;

  await connectDb();
  const since = daysAgo(30);
  const [usage, recent] = await Promise.all([
    ActivityLog.aggregate<DailyUsage>([
      { $match: { businessId: new Types.ObjectId(business.id), action: "llm_call", at: { $gte: since } } },
      {
        $group: {
          _id: { day: { $dateToString: { format: "%Y-%m-%d", date: "$at" } }, agent: "$actorName" },
          calls: { $sum: 1 },
          tokensIn: { $sum: "$tokensIn" },
          tokensOut: { $sum: "$tokensOut" },
        },
      },
      { $sort: { "_id.day": -1 } },
    ]),
    ActivityLog.find({ businessId: business.id, action: { $ne: "llm_call" } }).sort({ at: -1 }).limit(50).lean(),
  ]);

  const totalIn = usage.reduce((s, u) => s + u.tokensIn, 0);
  const totalOut = usage.reduce((s, u) => s + u.tokensOut, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Actividad y costos</h1>
        <p className="text-sm text-slate-500">
          Tokens usados por día y por agente (últimos 30 días). Multiplicalos por el precio del modelo para saber cuánto cuesta cada agente.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card">
          <p className="text-sm text-slate-500">Tokens de entrada (30 días)</p>
          <p className="text-2xl font-semibold">{fmt(totalIn)}</p>
        </div>
        <div className="card">
          <p className="text-sm text-slate-500">Tokens de salida (30 días)</p>
          <p className="text-2xl font-semibold">{fmt(totalOut)}</p>
        </div>
      </div>

      <section className="card overflow-x-auto">
        <h2 className="mb-3 font-semibold">Uso por día</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-1">Día</th>
              <th>Agente</th>
              <th className="text-right">Llamadas</th>
              <th className="text-right">Entrada</th>
              <th className="text-right">Salida</th>
            </tr>
          </thead>
          <tbody>
            {usage.map((u) => (
              <tr key={`${u._id.day}-${u._id.agent}`} className="border-t border-slate-100">
                <td className="py-1">{u._id.day}</td>
                <td>{u._id.agent}</td>
                <td className="text-right">{u.calls}</td>
                <td className="text-right">{fmt(u.tokensIn)}</td>
                <td className="text-right">{fmt(u.tokensOut)}</td>
              </tr>
            ))}
            {usage.length === 0 && (
              <tr>
                <td colSpan={5} className="py-3 text-center text-slate-400">
                  Sin llamadas al modelo todavía.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>

      <section className="card overflow-x-auto">
        <h2 className="mb-3 font-semibold">Últimas acciones</h2>
        <table className="w-full text-sm">
          <thead className="text-left text-slate-500">
            <tr>
              <th className="py-1">Fecha</th>
              <th>Quién</th>
              <th>Acción</th>
              <th>Detalle</th>
            </tr>
          </thead>
          <tbody>
            {recent.map((r) => (
              <tr key={String(r._id)} className="border-t border-slate-100">
                <td className="py-1 whitespace-nowrap">
                  {r.at.toLocaleString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}
                </td>
                <td>{r.actor === "agent" ? `agente ${r.actorName}` : "vos"}</td>
                <td>{r.action}</td>
                <td className="text-slate-500">{r.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}
