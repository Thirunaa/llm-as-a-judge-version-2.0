import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import { notFound, redirect } from "next/navigation";
import { Sidebar } from "@/components/sidebar";

interface Props {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function ProjectLayout({ children, params }: Props) {
  const session = await auth();
  if (!session?.user?.id) redirect("/auth/signin");

  const { slug } = await params;

  const project = await prisma.project.findUnique({
    where: { slug },
    include: { members: { select: { userId: true } } },
  });

  if (!project) notFound();

  const isMember = project.members.some((m) => m.userId === session.user.id);
  if (!isMember) notFound();

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar projectSlug={project.slug} projectName={project.name} />
      <main className="flex-1 overflow-y-auto bg-background">{children}</main>
    </div>
  );
}
