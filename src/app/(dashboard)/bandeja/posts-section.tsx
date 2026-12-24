import Link from "next/link";
import { Types } from "mongoose";
import { connectDb } from "@/lib/db/connect";
import { Post } from "@/lib/db/models/Post";
import { ContentPlan } from "@/lib/db/models/ContentPlan";
import { toPostView } from "@/lib/posts";
import { STATUS_LABELS, type PostStatus } from "@/lib/constants";
import { PostCard } from "@/components/post-card";

const TABS: PostStatus[] = ["pending", "approved", "scheduled", "published", "rejected"];

export async function PostsSection({ businessId, estado }: { businessId: string; estado?: string }) {
  const status = TABS.find((t) => t === estado) ?? "pending";
  await connectDb();
  const [docs, counts, generating] = await Promise.all([
    Post.find({ businessId, status }).sort({ date: 1, channel: 1 }).limit(300).lean(),
    Post.aggregate<{ _id: PostStatus; n: number }>([
      { $match: { businessId: new Types.ObjectId(businessId) } },
      { $group: { _id: "$status", n: { $sum: 1 } } },
    ]),
    ContentPlan.countDocuments({ businessId, status: "generating" }),
  ]);
  const posts = docs.map(toPostView);
  const countOf = (s: PostStatus) => counts.find((c) => c._id === s)?.n ?? 0;

  return (
    <div className="space-y-4">
      <nav className="flex flex-wrap gap-2">
        {TABS.map((tab) => (
          <Link
            key={tab}
            href={`/bandeja?tipo=posts&estado=${tab}`}
            className={`rounded-full px-3 py-1 text-sm ${
              tab === status ? "bg-slate-800 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
            }`}
          >
            {STATUS_LABELS[tab]} ({countOf(tab)})
          </Link>
        ))}
        <Link href="/plan/nuevo" className="btn-primary ml-auto">
          Generar plan
        </Link>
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
