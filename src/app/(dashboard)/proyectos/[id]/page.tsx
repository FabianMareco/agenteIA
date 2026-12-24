import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/session";
import { getCurrentBusiness } from "@/lib/business";
import { getProjectWithTasks } from "@/lib/project-service";
import { EmptyBusiness } from "@/components/empty-business";
import { ProjectDetail } from "@/components/project-detail";

// Generar el plan y "Destrabar" llaman al modelo desde esta página.
export const maxDuration = 300;

export default async function ProjectPage({ params }: PageProps<"/proyectos/[id]">) {
  await requireAdmin();
  const business = await getCurrentBusiness();
  if (!business) return <EmptyBusiness />;
  const { id } = await params;
  const data = await getProjectWithTasks(business.id, id);
  if (!data) notFound();
  return <ProjectDetail project={data.project} tasks={data.tasks} />;
}
