import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { FileText, SlidersHorizontal, Cpu, Database, PlayCircle, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function ProjectPage({ params }: Props) {
  const session = await auth();
  const { slug } = await params;

  const project = await prisma.project.findUnique({
    where: { slug },
    include: {
      members: { select: { userId: true, role: true } },
      _count: {
        select: {
          evaluationRuns: true,
          instructionDocs: true,
          datasets: true,
          rubricSets: true,
          modelConfigs: true,
        },
      },
    },
  });

  if (!project) notFound();

  const recentRuns = await prisma.evaluationRun.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: { id: true, name: true, status: true, mode: true, createdAt: true },
  });

  const quickLinks = [
    { label: "Instructions", href: `instructions`, icon: FileText, count: project._count.instructionDocs },
    { label: "Rubrics", href: `rubrics`, icon: SlidersHorizontal, count: project._count.rubricSets },
    { label: "Models", href: `models`, icon: Cpu, count: project._count.modelConfigs },
    { label: "Datasets", href: `datasets`, icon: Database, count: project._count.datasets },
    { label: "Evaluations", href: `evaluations`, icon: PlayCircle, count: project._count.evaluationRuns },
  ];

  const statusColors: Record<string, string> = {
    pending: "text-yellow-600 bg-yellow-50",
    running: "text-blue-600 bg-blue-50",
    completed: "text-green-600 bg-green-50",
    failed: "text-red-600 bg-red-50",
    cancelled: "text-gray-600 bg-gray-50",
  };

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-2xl font-bold">{project.name}</h1>
        {project.description && (
          <p className="text-muted-foreground mt-1">{project.description}</p>
        )}
        <p className="text-xs text-muted-foreground mt-1">
          Created {formatDate(project.createdAt)}
        </p>
      </div>

      {/* Quick links */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 mb-8">
        {quickLinks.map((item) => (
          <Card key={item.label} className="hover:shadow-md transition-shadow">
            <CardContent className="p-4">
              <Link href={`/projects/${slug}/${item.href}`} className="flex flex-col gap-2">
                <item.icon className="h-5 w-5 text-primary" />
                <div>
                  <div className="text-xl font-bold">{item.count}</div>
                  <div className="text-xs text-muted-foreground">{item.label}</div>
                </div>
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent eval runs */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Recent Evaluations</h2>
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/projects/${slug}/evaluations`} className="flex items-center gap-1">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {recentRuns.length === 0 ? (
        <Card className="p-8 text-center">
          <PlayCircle className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
          <p className="text-muted-foreground">No evaluation runs yet.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {recentRuns.map((run) => (
            <Card key={run.id}>
              <CardContent className="flex items-center justify-between py-3 px-4">
                <div>
                  <p className="font-medium text-sm">{run.name}</p>
                  <p className="text-xs text-muted-foreground capitalize">{run.mode} mode</p>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full font-medium capitalize ${
                      statusColors[run.status] ?? "text-gray-600 bg-gray-50"
                    }`}
                  >
                    {run.status}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {formatDate(run.createdAt)}
                  </span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
