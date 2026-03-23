import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import Link from "next/link";
import { Plus, FolderOpen, PlayCircle, Database, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";

export default async function ProjectsPage() {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) return null;

  const projects = await prisma.project.findMany({
    where: { members: { some: { userId } } },
    orderBy: { updatedAt: "desc" },
    include: {
      members: { select: { role: true, userId: true } },
      _count: {
        select: { evaluationRuns: true, instructionDocs: true, datasets: true },
      },
    },
  });

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Projects</h1>
          <p className="text-muted-foreground mt-1">Manage your evaluation workspaces</p>
        </div>
        <Button asChild>
          <Link href="/projects/new">
            <Plus className="h-4 w-4" />
            New Project
          </Link>
        </Button>
      </div>

      {projects.length === 0 ? (
        <Card className="p-12 text-center">
          <FolderOpen className="h-10 w-10 mx-auto mb-4 text-muted-foreground" />
          <h2 className="text-lg font-semibold mb-2">No projects yet</h2>
          <p className="text-muted-foreground mb-6">
            Create a project to start uploading datasets and running evaluations.
          </p>
          <Button asChild>
            <Link href="/projects/new">
              <Plus className="h-4 w-4" />
              Create Project
            </Link>
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => {
            const myRole = project.members.find((m) => m.userId === userId)?.role;
            return (
              <Card key={project.id} className="hover:shadow-md transition-shadow">
                <CardHeader>
                  <div className="flex items-start justify-between gap-2">
                    <CardTitle className="text-base">
                      <Link
                        href={`/projects/${project.slug}`}
                        className="hover:text-primary"
                      >
                        {project.name}
                      </Link>
                    </CardTitle>
                    {myRole && (
                      <Badge variant="outline" className="shrink-0 capitalize text-xs">
                        {myRole}
                      </Badge>
                    )}
                  </div>
                  {project.description && (
                    <CardDescription className="line-clamp-2">
                      {project.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <PlayCircle className="h-3.5 w-3.5" />
                      {project._count.evaluationRuns} runs
                    </span>
                    <span className="flex items-center gap-1">
                      <Database className="h-3.5 w-3.5" />
                      {project._count.datasets} datasets
                    </span>
                    <span className="flex items-center gap-1">
                      <FileText className="h-3.5 w-3.5" />
                      {project._count.instructionDocs} docs
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-3">
                    Updated {formatDate(project.updatedAt)}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
