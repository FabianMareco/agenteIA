import Link from "next/link";
import { Types } from "mongoose";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { connectDb } from "@/lib/db/connect";
import { Post } from "@/lib/db/models/Post";
import { ContentPlan } from "@/lib/db/models/ContentPlan";
import { toPostView } from "@/lib/posts";
import { STATUS_LABELS, type PostStatus } from "@/lib/constants";
import { EmptyBusiness } from "@/components/empty-business";
import { PostCard } from "@/components/post-card";

// "Regenerar con corrección" llama al modelo desde esta página: le damos margen.
export const maxDuration = 120;

const TABS: PostStatus[] = ["pending", "approved", "rejected"];

export default async function InboxPage({ searchParams }: PageProps<"/bandeja">) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;

  const params = await searchParams;
  const status = TABS.find((t) => t === params.estado) ?? "pending";

  await connectDb();
  const [docs, counts, generating] = await Promise.all([
    Post.find({ businessId: business.id, status }).sort({ date: 1, channel: 1 }).limit(300).lean(),
    Post.aggregate<{ _id: PostStatus; n: number }>([
      { $match: { businessId: new Types.ObjectId(business.id) } },
      { $group: { _id: "$status", n: { $sum: 1 } } },
    ]),
    ContentPlan.countDocuments({ businessId: business.id, status: "generating" }),
  ]);
  const posts = docs.map(toPostView);
  const countOf = (s: PostStatus) => counts.find((c) => c._id === s)?.n ?? 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Bandeja</h1>
          <p className="text-sm text-slate-500">
            Nada se publica sin tu aprobación. Aprobá, editá, rechazá o pedile al agente que corrija.
          </p>
        </div>
        <Link href="/plan/nuevo" className="btn-primary">
          Generar plan
        </Link>
      </div>

      <nav className="flex gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab}
            href={`/bandeja?estado=${tab}`}
            className={`rounded-full px-3 py-1 text-sm ${
              tab === status ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            {STATUS_LABELS[tab]} ({countOf(tab)})
          </Link>
        ))}
      </nav>

      {generating > 0 && (
        <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">Hay un plan generándose. Recargá en unos minutos.</p>
      )}

      {posts.length === 0 ? (
        <div className="card text-center text-sm text-slate-500">No hay posts en esta sección.</div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {posts.map((post) => (
            <PostCard key={`${post.id}-${post.version}`} post={post} />
          ))}
        </div>
      )}
    </div>
  );
}
