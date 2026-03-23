import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";

async function getProjectAndVerifyAccess(slug: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { slug },
    include: {
      members: true,
      _count: {
        select: { evaluationRuns: true, instructionDocs: true, datasets: true, rubricSets: true },
      },
    },
  });

  if (!project) return null;
  const isMember = project.members.some((m) => m.userId === userId);
  if (!isMember) return null;

  return project;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = await params;
  const project = await getProjectAndVerifyAccess(slug, session.user.id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ project });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = await params;
  const project = await getProjectAndVerifyAccess(slug, session.user.id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const member = project.members.find((m) => m.userId === session.user.id);
  if (member?.role !== "owner" && member?.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.project.delete({ where: { slug } });
  return new NextResponse(null, { status: 204 });
}
