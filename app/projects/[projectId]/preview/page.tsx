import Link from "next/link";
import { notFound } from "next/navigation";
import { PreviewRuntime } from "@/components/preview-runtime";
import { getDemoGameData } from "@/lib/game";

type PreviewPageProps = {
  params: Promise<{ projectId: string }>;
};

export default async function PreviewPage({ params }: PreviewPageProps) {
  const { projectId } = await params;

  if (projectId !== "demo") {
    notFound();
  }

  const game = await getDemoGameData();

  return (
    <main className="preview-shell">
      <div className="preview-header">
        <div>
          <p className="eyebrow">Preview</p>
          <h1>{game.project.name}</h1>
        </div>
        <div className="actions">
          <Link className="button button-secondary" href="/projects/demo">
            返回项目
          </Link>
        </div>
      </div>
      <PreviewRuntime game={game} />
    </main>
  );
}
