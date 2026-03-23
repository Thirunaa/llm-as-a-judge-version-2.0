import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import { notFound } from "next/navigation";
import { InstructionsClient } from "./instructions-client";

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function InstructionsPage({ params }: Props) {
  const session = await auth();
  const { slug } = await params;

  const project = await prisma.project.findUnique({
    where: { slug },
    include: { members: { select: { userId: true } } },
  });

  if (!project) notFound();
  if (!project.members.some((m) => m.userId === session?.user?.id)) notFound();

  const docs = await prisma.instructionDoc.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
  });

  return <InstructionsClient slug={slug} initialDocs={docs} />;
}
