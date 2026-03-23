import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import { deleteFile } from "@/lib/storage";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string; docId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug, docId } = await params;

  const project = await prisma.project.findUnique({
    where: { slug },
    include: { members: { select: { userId: true } } },
  });

  if (!project || !project.members.some((m) => m.userId === session.user.id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const doc = await prisma.instructionDoc.findFirst({
    where: { id: docId, projectId: project.id },
  });

  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  // Delete from MinIO if key exists
  if (doc.s3Key) {
    try {
      await deleteFile(doc.s3Key);
    } catch {
      // Non-fatal; file may not exist in MinIO
    }
  }

  await prisma.instructionDoc.delete({ where: { id: docId } });

  return new NextResponse(null, { status: 204 });
}
