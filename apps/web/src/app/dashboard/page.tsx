import { auth } from "@/lib/auth";
import { prisma } from "@llm-judge/db";
import Link from "next/link";
import { FolderOpen, PlayCircle, FileText, Users, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDate } from "@/lib/utils";

export default async function DashboardPage() {
  const session = await auth();
  const userId = session?.user?.id;

  const [projectCount, evalCount, docCount] = await Promise.all([
    prisma.projectMember.count({ where: { userId } }),
    prisma.evaluationRun.count({
      where: { project: { members: { some: { userId } } } },
    }),
    prisma.instructionDoc.count({
      where: { project: { members: { some: { userId } } } },
    }),
  ]);

  const recentProjects = await prisma.project.findMany({
    where: { members: { some: { userId } } },
    orderBy: { updatedAt: "desc" },
    take: 5,
    select: { id: true, name: true, slug: true, description: true, updatedAt: true },
  });

  const stats = [
    { label: "Projects", value: projectCount, icon: FolderOpen, href: "/projects" },
    { label: "Eval Runs", value: evalCount, icon: PlayCircle, href: "/projects" },
    { label: "Documents", value: docCount, icon: FileText, href: "/projects" },
  ];

  return (
    <div className="p-8">
      <div className="mb-8">
        <h1 className="text-2xl font-bold">
          Welcome back{session?.user?.name ? `, ${session.user.name}` : ""}
        </h1>
        <p className="text-muted-foreground mt-1">
          Here&apos;s an overview of your evaluation workspace.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 mb-8">
        {stats.map((stat) => (
          <Card key={stat.label}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                {stat.label}
              </CardTitle>
              <stat.icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-3xl font-bold">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Recent projects */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold">Recent Projects</h2>
        <Button variant="ghost" size="sm" asChild>
          <Link href="/projects" className="flex items-center gap-1">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>
      </div>

      {recentProjects.length === 0 ? (
        <Card className="p-8 text-center">
          <Users className="h-8 w-8 mx-auto mb-3 text-muted-foreground" />
          <p className="text-muted-foreground mb-4">No projects yet.</p>
          <Button asChild>
            <Link href="/projects/new">Create your first project</Link>
          </Button>
        </Card>
      ) : (
        <div className="space-y-2">
          {recentProjects.map((project) => (
            <Card key={project.id} className="hover:shadow-md transition-shadow">
              <CardContent className="flex items-center justify-between py-4">
                <div>
                  <Link
                    href={`/projects/${project.slug}`}
                    className="font-medium hover:text-primary"
                  >
                    {project.name}
                  </Link>
                  {project.description && (
                    <p className="text-sm text-muted-foreground mt-0.5 line-clamp-1">
                      {project.description}
                    </p>
                  )}
                </div>
                <span className="text-xs text-muted-foreground shrink-0 ml-4">
                  {formatDate(project.updatedAt)}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
