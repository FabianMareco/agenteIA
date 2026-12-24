/*
 * Métricas para el caso de estudio, sacadas de la base (ActivityLog y colecciones).
 * Uso: npm run metrics -- <slug> [días]     (por ejemplo: npm run metrics -- thalia 30)
 *
 * El costo en dólares solo se calcula si cargás los precios del modelo en
 * PRICE_INPUT_PER_MTOK y PRICE_OUTPUT_PER_MTOK (USD por millón de tokens): los precios
 * cambian, así que no están escritos en el código.
 */
import mongoose from "mongoose";
import { Business } from "../src/lib/db/models/Business";
import { ActivityLog } from "../src/lib/db/models/ActivityLog";
import { Post } from "../src/lib/db/models/Post";
import { Lead } from "../src/lib/db/models/Lead";
import { Proposal } from "../src/lib/db/models/Proposal";
import { Project } from "../src/lib/db/models/Project";

async function main() {
  const [slug, daysArg] = process.argv.slice(2);
  if (!slug) throw new Error("Uso: npm run metrics -- <slug> [días]");
  const days = Number(daysArg) || 30;
  await mongoose.connect(process.env.MONGODB_URI ?? "");
  const business = await Business.findOne({ slug }).lean();
  if (!business) throw new Error(`No existe el negocio ${slug}`);
  const businessId = business._id;
  const since = new Date(Date.now() - days * 86_400_000);
  const createdSince = { businessId, createdAt: { $gte: since } };

  const logs = await ActivityLog.aggregate<{ _id: string; n: number; tokensIn: number; tokensOut: number }>([
    { $match: { businessId, at: { $gte: since } } },
    { $group: { _id: "$action", n: { $sum: 1 }, tokensIn: { $sum: "$tokensIn" }, tokensOut: { $sum: "$tokensOut" } } },
  ]);
  const count = (action: string) => logs.find((l) => l._id === action)?.n ?? 0;
  const tokensIn = logs.reduce((a, l) => a + (l.tokensIn ?? 0), 0);
  const tokensOut = logs.reduce((a, l) => a + (l.tokensOut ?? 0), 0);

  const [posts, leads, proposals, projects] = await Promise.all([
    Post.countDocuments(createdSince),
    Lead.countDocuments(createdSince),
    Proposal.find(createdSince, { status: 1, totalUsd: 1 }).lean(),
    Project.find({ businessId }, { status: 1 }).lean(),
  ]);
  const approved = count("post_approved");
  const rejected = count("post_rejected");
  const won = proposals.filter((p) => p.status === "won");
  const priceIn = Number(process.env.PRICE_INPUT_PER_MTOK);
  const priceOut = Number(process.env.PRICE_OUTPUT_PER_MTOK);

  const rows: [string, string | number][] = [
    ["Período", `últimos ${days} días`],
    ["Posts generados", posts],
    ["Posts aprobados / rechazados", `${approved} / ${rejected}`],
    ["Tasa de aprobación", approved + rejected ? `${Math.round((approved / (approved + rejected)) * 100)}%` : "-"],
    ["Posts editados a mano", count("post_edited")],
    ["Regeneraciones con corrección", count("post_regenerated")],
    ["Posts publicados automáticamente", count("post_published")],
    ["Contactos nuevos (chat)", leads],
    ["Diagnósticos aprobados", count("diagnosis_approved")],
    ["Respuestas bloqueadas por el filtro", count("reply_blocked")],
    ["Propuestas creadas / ganadas", `${proposals.length} / ${won.length}`],
    ["Monto ganado (USD)", won.reduce((a, p) => a + (p.totalUsd ?? 0), 0)],
    ["Proyectos activos / terminados", `${projects.filter((p) => p.status === "active").length} / ${projects.filter((p) => p.status === "done").length}`],
    ["Llamadas al modelo", count("llm_call")],
    ["Tokens (entrada / salida)", `${tokensIn.toLocaleString("es-AR")} / ${tokensOut.toLocaleString("es-AR")}`],
    ["Costo estimado (USD)", priceIn && priceOut ? ((tokensIn * priceIn + tokensOut * priceOut) / 1_000_000).toFixed(2) : "cargá PRICE_INPUT_PER_MTOK y PRICE_OUTPUT_PER_MTOK"],
  ];
  console.log(`\nMétricas de ${business.name}\n`);
  for (const [label, value] of rows) console.log(`${label.padEnd(38)} ${value}`);
  console.log("\nPegá esta tabla en docs/caso-de-estudio.md.");
  await mongoose.disconnect();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
