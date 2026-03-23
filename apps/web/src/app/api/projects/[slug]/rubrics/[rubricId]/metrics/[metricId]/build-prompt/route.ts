import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string; rubricId: string; metricId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { slug, rubricId, metricId } = await params;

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

  const metric = await prisma.metric.findFirst({
    where: { id: metricId, rubricSetId: rubricId },
    include: { subMetrics: true, rubricSet: true },
  });

  if (!metric) return NextResponse.json({ error: "Metric not found" }, { status: 404 });

  const body = await req.json();
  const { context } = body as { context?: string };

  // Resolve API key
  let apiKey: string;
  let provider: "openai" | "anthropic";

  const anthropicKey = project.apiKeys.find((k) => k.provider === "anthropic");
  const openaiKey = project.apiKeys.find((k) => k.provider === "openai");

  if (anthropicKey) {
    apiKey = anthropicKey.encryptedKey;
    provider = "anthropic";
  } else if (openaiKey) {
    apiKey = openaiKey.encryptedKey;
    provider = "openai";
  } else if (process.env.ANTHROPIC_API_KEY) {
    apiKey = process.env.ANTHROPIC_API_KEY;
    provider = "anthropic";
  } else if (process.env.OPENAI_API_KEY) {
    apiKey = process.env.OPENAI_API_KEY;
    provider = "openai";
  } else {
    return NextResponse.json({ error: "No API key configured." }, { status: 422 });
  }

  const scaleType = metric.rubricSet.scaleType;
  const scaleGuide: Record<string, string> = {
    binary: "Score 0 or 1 only. 0 = does not meet criteria, 1 = meets criteria.",
    discrete_1_3: "Score 1, 2, or 3. 1 = poor, 2 = adequate, 3 = excellent.",
    discrete_1_5: "Score 1–5. 1 = very poor, 2 = poor, 3 = adequate, 4 = good, 5 = excellent.",
    discrete_1_10: "Score 1–10. 1–3 = poor, 4–6 = adequate, 7–8 = good, 9–10 = excellent.",
    pairwise: "Verdict: A, B, or tie. Choose which response better satisfies the criterion.",
  };

  const subMetricsText =
    metric.subMetrics.length > 0
      ? `\nSub-criteria to evaluate:\n${metric.subMetrics.map((s) => `- ${s.name}: ${s.description ?? ""}`).join("\n")}`
      : "";

  const contextText = context ? `\nAdditional context: ${context}` : "";

  const systemPrompt = `You are an expert at writing LLM judge prompts.
Write a complete, production-ready judge prompt for evaluating a single metric.

Requirements from research (arXiv:2411.15594):
1. Include 2-3 few-shot examples with reasoning and score SEPARATELY
2. Generate reasoning BEFORE the final score (Chain-of-Thought)
3. Use clear, atomic criteria — no ambiguity
4. End with a JSON output format: {"reasoning": "...", "score": N}
5. Penalize verbosity if it's not relevant to the metric

Return ONLY the prompt text — no explanation, no markdown wrapping.`;

  const userPrompt = `Metric: ${metric.name}
Description: ${metric.description ?? ""}
${metric.guidanceText ? `Scoring guidance: ${metric.guidanceText}` : ""}
Scale: ${scaleGuide[scaleType] ?? scaleType}${subMetricsText}${contextText}

Write a complete judge prompt for this metric.`;

  let prompt: string;

  try {
    if (provider === "anthropic") {
      const Anthropic = (await import("@anthropic-ai/sdk")).default;
      const client = new Anthropic({ apiKey });
      const response = await client.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 2048,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      });
      prompt = response.content[0].type === "text" ? response.content[0].text : "";
    } else {
      const OpenAI = (await import("openai")).default;
      const client = new OpenAI({ apiKey });
      const response = await client.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        max_tokens: 2048,
      });
      prompt = response.choices[0].message.content ?? "";
    }
  } catch (err) {
    console.error("Prompt builder LLM error:", err);
    return NextResponse.json({ error: "LLM call failed. Check your API key." }, { status: 502 });
  }

  // Persist the generated prompt back to the metric's guidanceText
  await prisma.metric.update({
    where: { id: metricId },
    data: { guidanceText: prompt },
  });

  return NextResponse.json({ prompt });
}
