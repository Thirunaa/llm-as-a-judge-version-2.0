import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import { CreateMetricSchema } from "@llm-judge/shared";

async function verifyAccess(slug: string, rubricId: string, userId: string) {
  const rubricSet = await prisma.rubricSet.findFirst({
    where: {
      id: rubricId,
      project: {
        slug,
        members: { some: { userId } },
      },
    },
  });
  return rubricSet;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string; rubricId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug, rubricId } = await params;
  const rubricSet = await verifyAccess(slug, rubricId, session.user.id);
  if (!rubricSet) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = CreateMetricSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  const metric = await prisma.metric.create({
    data: { ...parsed.data, rubricSetId: rubricId },
  });

  return NextResponse.json({ metric }, { status: 201 });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string; rubricId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug, rubricId } = await params;
  const rubricSet = await verifyAccess(slug, rubricId, session.user.id);
  if (!rubricSet) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const { id, ...data } = body;
  if (!id) return NextResponse.json({ error: "Missing metric id" }, { status: 400 });

  const metric = await prisma.metric.update({
    where: { id },
    data,
  });

  return NextResponse.json({ metric });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string; rubricId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug, rubricId } = await params;
  const rubricSet = await verifyAccess(slug, rubricId, session.user.id);
  if (!rubricSet) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const { searchParams } = new URL(req.url);
  const metricId = searchParams.get("metricId");
  if (!metricId) return NextResponse.json({ error: "Missing metricId" }, { status: 400 });

  // Delete sub-metrics first
  await prisma.metric.deleteMany({ where: { parentId: metricId } });
  await prisma.metric.delete({ where: { id: metricId } });

  return new NextResponse(null, { status: 204 });
}
