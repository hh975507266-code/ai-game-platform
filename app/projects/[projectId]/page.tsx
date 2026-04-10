import Link from "next/link";
import { notFound } from "next/navigation";
import { getDemoGameData } from "@/lib/game";

type ProjectPageProps = {
  params: Promise<{ projectId: string }>;
};

export default async function ProjectPage({ params }: ProjectPageProps) {
  const { projectId } = await params;

  if (projectId !== "demo") {
    notFound();
  }

  const game = await getDemoGameData();
  const dialogueCount = game.nodes.filter((node) => node.type === "dialogue").length;
  const branchCount = game.nodes.filter((node) => node.type === "branch").length;
  const qteCount = game.nodes.filter((node) => node.type === "qte").length;
  const endingCount = game.nodes.filter((node) => node.type === "ending").length;

  return (
    <main className="shell">
      <div className="page-header">
        <div>
          <p className="eyebrow">Project</p>
          <h1>{game.project.name}</h1>
          <p className="hero-text">
            示例项目展示了纯生图版本的最小工作台，数据直接来自本地
            `examples/game.image-only.json`。
          </p>
        </div>
        <div className="actions">
          <Link className="button button-secondary" href="/">
            返回首页
          </Link>
          <Link className="button button-primary" href="/projects/demo/preview">
            打开预览
          </Link>
        </div>
      </div>

      <section className="stats-grid">
        <article className="surface">
          <span className="metric-label">角色</span>
          <strong>{game.characters.length}</strong>
        </article>
        <article className="surface">
          <span className="metric-label">场景</span>
          <strong>{game.scenes.length}</strong>
        </article>
        <article className="surface">
          <span className="metric-label">资产</span>
          <strong>{game.assets.length}</strong>
        </article>
        <article className="surface">
          <span className="metric-label">入口节点</span>
          <strong>{game.entryNodeId}</strong>
        </article>
      </section>

      <section className="grid-section">
        <article className="surface">
          <p className="section-kicker">节点概览</p>
          <h2>剧情结构</h2>
          <ul className="plain-list">
            <li>对话节点：{dialogueCount}</li>
            <li>分支节点：{branchCount}</li>
            <li>QTE 节点：{qteCount}</li>
            <li>结局节点：{endingCount}</li>
          </ul>
        </article>

        <article className="surface">
          <p className="section-kicker">图片资产</p>
          <h2>当前生成范围</h2>
          <ul className="plain-list">
            {game.assets.map((asset) => (
              <li key={asset.id}>
                <strong>{asset.type}</strong>: {asset.id}
              </li>
            ))}
          </ul>
        </article>
      </section>

      <section className="surface">
        <p className="section-kicker">节点清单</p>
        <h2>流程图数据</h2>
        <div className="node-list">
          {game.nodes.map((node) => (
            <article className="node-card" key={node.id}>
              <div className="node-topline">
                <span className="pill">{node.type}</span>
                <span className="node-id">{node.id}</span>
              </div>
              <h3>{node.title}</h3>
              <p>{node.text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
