import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import { uploadFile } from "@/lib/storage";
import { extractText, mimeFromFilename } from "@/lib/extract-text";
import { randomUUID } from "crypto";

async function getProject(slug: string, userId: string) {
  const project = await prisma.project.findUnique({
    where: { slug },
    include: { members: { select: { userId: true } } },
  });
  if (!project) return null;
  if (!project.members.some((m) => m.userId === userId)) return null;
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

  const docs = await prisma.instructionDoc.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({ docs });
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

  const formData = await req.formData();
  const file = formData.get("file") as File | null;
  const name = formData.get("name") as string | null;

  if (!file) {
    return NextResponse.json({ error: "No file provided" }, { status: 400 });
  }

  const mimeType = file.type || mimeFromFilename(file.name);
  const allowedTypes = [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/msword",
    "text/plain",
  ];

  if (!allowedTypes.includes(mimeType)) {
    return NextResponse.json({ error: "Unsupported file type. Upload PDF, DOCX, or TXT." }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const sizeBytes = buffer.length;

  if (sizeBytes > 10 * 1024 * 1024) {
    return NextResponse.json({ error: "File too large. Maximum 10 MB." }, { status: 400 });
  }

  // Extract text content
  let content: string;
  try {
    content = await extractText(buffer, mimeType);
  } catch (err) {
    return NextResponse.json({ error: "Failed to extract text from file." }, { status: 422 });
  }

  // Upload to MinIO
  const s3Key = `projects/${project.id}/instructions/${randomUUID()}-${file.name}`;
  try {
    await uploadFile(s3Key, buffer, mimeType);
  } catch (err) {
    console.error("MinIO upload failed:", err);
    // Continue without S3 if MinIO is unavailable (dev mode)
  }

  const doc = await prisma.instructionDoc.create({
    data: {
      projectId: project.id,
      name: (name ?? file.name).substring(0, 200),
      content,
      s3Key,
      mimeType,
      sizeBytes,
    },
  });

  return NextResponse.json({ doc }, { status: 201 });
}
