import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import { z } from "zod";

// ─── Structured extraction schema ─────────────────────────────────────────────

const MetricSchema = z.object({
  name: z.string(),
  description: z.string(),
  weight: z.number().min(0).max(10).default(1),
  guidanceText: z.string().optional(),
  subMetrics: z
    .array(
      z.object({
        name: z.string(),
        description: z.string(),
        weight: z.number().min(0).max(10).default(1),
        guidanceText: z.string().optional(),
      })
    )
    .optional(),
});

const ExtractionResultSchema = z.object({
  rubricSetName: z.string(),
  scaleType: z
    .enum(["binary", "discrete_1_3", "discrete_1_5", "discrete_1_10", "pairwise"])
    .default("discrete_1_5"),
  metrics: z.array(MetricSchema),
});

type ExtractionResult = z.infer<typeof ExtractionResultSchema>;

// ─── LLM call ─────────────────────────────────────────────────────────────────

async function extractRubricWithLLM(
  docContent: string,
  apiKey: string,
  provider: "openai" | "anthropic"
): Promise<ExtractionResult> {
  const systemPrompt = `You are an expert at analyzing instruction documents and extracting evaluation rubrics.
Extract a structured rubric from the provided instruction document.
Return ONLY valid JSON matching the schema — no markdown, no prose.

Schema:
{
  "rubricSetName": "string — short descriptive name for this rubric",
  "scaleType": "discrete_1_5" | "discrete_1_3" | "discrete_1_10" | "binary" | "pairwise",
  "metrics": [
    {
      "name": "string",
      "description": "string — what this metric measures",
      "weight": number (1.0 default),
      "guidanceText": "string — specific scoring guidance for the judge",
      "subMetrics": [
        {
          "name": "string",
          "description": "string",
          "weight": number,
          "guidanceText": "string"
        }
      ]
    }
  ]
}

Rules:
- Extract 3–8 top-level metrics from the document
- Decompose complex criteria into sub-metrics (atomic sub-dimensions)
- guidanceText should specify what score values mean (e.g. "Score 1: completely wrong, 5: fully correct")
- Choose scaleType based on the nature of evaluation described`;

  const userPrompt = `Instruction document:\n\n${docContent.substring(0, 12000)}`;

  if (provider === "anthropic") {
    const Anthropic = (await import("@anthropic-ai/sdk")).default;
    const client = new Anthropic({ apiKey });
    const response = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 2048,
      system: systemPrompt,
      messages: [{ role: "user", content: userPrompt }],
    });
    const text = response.content[0].type === "text" ? response.content[0].text : "";
    return ExtractionResultSchema.parse(JSON.parse(text));
  }

  // Default: OpenAI
  const OpenAI = (await import("openai")).default;
  const client = new OpenAI({ apiKey });
  const response = await client.chat.completions.create({
    model: "gpt-4o",
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    max_tokens: 2048,
  });
  const text = response.choices[0].message.content ?? "{}";
  return ExtractionResultSchema.parse(JSON.parse(text));
}

// ─── Route handler ─────────────────────────────────────────────────────────────

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ slug: string; docId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug, docId } = await params;

  const project = await prisma.project.findUnique({
    where: { slug },
    include: {
      members: { select: { userId: true } },
      apiKeys: { where: { isActive: true } },
    },
  });

  if (!project || !project.members.some((m) => m.userId === session.user.id)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const doc = await prisma.instructionDoc.findFirst({
    where: { id: docId, projectId: project.id },
  });

  if (!doc) return NextResponse.json({ error: "Document not found" }, { status: 404 });

  // Find a usable API key (prefer anthropic, fall back to openai)
  const anthropicKey = project.apiKeys.find((k) => k.provider === "anthropic");
  const openaiKey = project.apiKeys.find((k) => k.provider === "openai");

  let apiKey: string;
  let provider: "openai" | "anthropic";

  if (anthropicKey) {
    apiKey = anthropicKey.encryptedKey; // In production: decrypt here
    provider = "anthropic";
  } else if (openaiKey) {
    apiKey = openaiKey.encryptedKey;
    provider = "openai";
  } else {
    // Fall back to env vars for development
    if (process.env.ANTHROPIC_API_KEY) {
      apiKey = process.env.ANTHROPIC_API_KEY;
      provider = "anthropic";
    } else if (process.env.OPENAI_API_KEY) {
      apiKey = process.env.OPENAI_API_KEY;
      provider = "openai";
    } else {
      return NextResponse.json(
        { error: "No API key configured. Add an API key in the Models section first." },
        { status: 422 }
      );
    }
  }

  let extracted: ExtractionResult;
  try {
    extracted = await extractRubricWithLLM(doc.content, apiKey, provider);
  } catch (err) {
    console.error("LLM extraction failed:", err);
    return NextResponse.json({ error: "LLM extraction failed. Check your API key and try again." }, { status: 502 });
  }

  // Persist: create RubricSet + Metrics in a transaction
  const rubricSet = await prisma.$transaction(async (tx) => {
    const rs = await tx.rubricSet.create({
      data: {
        projectId: project.id,
        name: extracted.rubricSetName,
        scaleType: extracted.scaleType,
      },
    });

    for (let i = 0; i < extracted.metrics.length; i++) {
      const m = extracted.metrics[i];
      const parent = await tx.metric.create({
        data: {
          rubricSetId: rs.id,
          name: m.name,
          description: m.description,
          weight: m.weight,
          guidanceText: m.guidanceText,
          sortOrder: i,
        },
      });

      if (m.subMetrics) {
        for (let j = 0; j < m.subMetrics.length; j++) {
          const sm = m.subMetrics[j];
          await tx.metric.create({
            data: {
              rubricSetId: rs.id,
              parentId: parent.id,
              name: sm.name,
              description: sm.description,
              weight: sm.weight,
              guidanceText: sm.guidanceText,
              sortOrder: j,
            },
          });
        }
      }
    }

    return rs;
  });

  const metricsCount = extracted.metrics.reduce(
    (acc, m) => acc + 1 + (m.subMetrics?.length ?? 0),
    0
  );

  return NextResponse.json({
    rubricSetId: rubricSet.id,
    rubricSetName: rubricSet.name,
    metricsCount,
  });
}
