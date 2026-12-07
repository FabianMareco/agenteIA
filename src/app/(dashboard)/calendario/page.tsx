import Link from "next/link";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { connectDb } from "@/lib/db/connect";
import { Post } from "@/lib/db/models/Post";
import { ContentPlan } from "@/lib/db/models/ContentPlan";
import { toPostView } from "@/lib/posts";
import { EmptyBusiness } from "@/components/empty-business";
import { CalendarGrid } from "@/components/calendar-grid";

export const maxDuration = 120;

function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const label = new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("es-AR", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default async function CalendarPage({ searchParams }: PageProps<"/calendario">) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;

  await connectDb();
  const params = await searchParams;
  let month = typeof params.mes === "string" && /^\d{4}-\d{2}$/.test(params.mes) ? params.mes : null;
  if (!month) {
    // Por defecto, el mes del último plan generado (o el mes actual).
    const lastPlan = await ContentPlan.findOne({ businessId: business.id }).sort({ createdAt: -1 }).lean();
    month = lastPlan?.month ?? new Date().toISOString().slice(0, 7);
  }

  const docs = await Post.find({
    businessId: business.id,
    date: { $gte: `${month}-01`, $lte: `${month}-31` },
  })
    .sort({ date: 1 })
    .lean();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Calendario · {monthLabel(month)}</h1>
        <div className="flex gap-2">
          <Link className="btn" href={`/calendario?mes=${shiftMonth(month, -1)}`}>
            ← Anterior
          </Link>
          <Link className="btn" href={`/calendario?mes=${shiftMonth(month, 1)}`}>
            Siguiente →
          </Link>
        </div>
      </div>
      <CalendarGrid key={`${business.id}-${month}`} month={month} posts={docs.map(toPostView)} />
    </div>
  );
}
