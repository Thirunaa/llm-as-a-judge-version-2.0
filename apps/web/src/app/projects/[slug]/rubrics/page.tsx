import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import { notFound } from "next/navigation";
import { RubricsClient } from "./rubrics-client";

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function RubricsPage({ params }: Props) {
  const session = await auth();
  const { slug } = await params;

  const project = await prisma.project.findUnique({
    where: { slug },
    include: { members: { select: { userId: true } } },
  });

  if (!project) notFound();
  if (!project.members.some((m) => m.userId === session?.user?.id)) notFound();

  const rubricSets = await prisma.rubricSet.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
    include: {
      metrics: {
        orderBy: [{ sortOrder: "asc" }],
      },
    },
  });

  return <RubricsClient slug={slug} initialRubricSets={rubricSets} />;
}
