import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import { CreateRubricSetSchema } from "@llm-judge/shared";

async function getProject(slug: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { slug },
    include: { members: { select: { userId: true } } },
  });
  if (!project || !project.members.some((m) => m.userId === userId)) return null;
  return project;
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = await params;
  const project = await getProject(slug, session.user.id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const rubricSets = await prisma.rubricSet.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
    include: {
      metrics: {
        orderBy: [{ parentId: "asc" }, { sortOrder: "asc" }],
      },
    },
  });

  return NextResponse.json({ rubricSets });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug } = await params;
  const project = await getProject(slug, session.user.id);
  if (!project) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = CreateRubricSetSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const rubricSet = await prisma.rubricSet.create({
    data: { ...parsed.data, projectId: project.id },
    include: { metrics: true },
  });

  return NextResponse.json({ rubricSet }, { status: 201 });
}
