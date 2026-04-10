"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { GamePlayer } from "@/components/game-player";
import { useStudioWorkspace } from "@/components/studio-workspace-provider";

export default function BuilderPage() {
  const router = useRouter();
  const {
    project,
    pipeline,
    buildPlayableGame,
    exportStandaloneHtml,
    activeError,
    busyLabel,
    sceneOutlines
  } = useStudioWorkspace();

  const endingsCount = project.nodes.filter((node) => node.type === "ending").length;
  const qteCount = project.nodes.filter((node) => node.type === "qte").length;
  const branchCount = project.nodes.filter((node) => node.type === "branch").length;

  return (
    <main className="studio-page">
      <section className="product-page-head">
        <div>
          <p className="eyebrow">GameBuilder</p>
          <h1>游戏生成页</h1>
          <p className="hero-text">
            整合角色图、场景图与剧情树，一键生成完整可玩的互动网页，支持选项跳转、QTE 事件和多结局。
          </p>
        </div>

        <div className="actions">
          <button
            className="button button-primary"
            onClick={() => {
              void buildPlayableGame().catch(() => undefined);
            }}
            type="button"
          >
            {busyLabel || "一键生成游戏"}
          </button>
          <button
            className="button button-secondary"
            onClick={() => {
              void exportStandaloneHtml().catch(() => undefined);
            }}
            type="button"
          >
            导出 HTML
          </button>
        </div>
      </section>

      <section className="studio-grid">
        <div className="studio-stack">
          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Build Status</p>
                <h2>构建准备度</h2>
              </div>
            </div>

            <div className="studio-step-grid">
              {Object.entries(pipeline).map(([key, status]) => (
                <div className="studio-step-card" key={key}>
                  <div className="studio-step-topline">
                    <strong>{key}</strong>
                    <span className={`status-pill status-${status}`}>{status}</span>
                  </div>
                  <p>构建器会自动补齐当前缺失的步骤。</p>
                </div>
              ))}
            </div>

            <div className="studio-note">
              生成逻辑：若未解析剧本，将自动解析；若缺少角色图或场景图，将自动补齐对应资产后再进入可玩构建状态。
            </div>
            {activeError ? <div className="studio-error">{activeError}</div> : null}
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Playable Runtime</p>
                <h2>内嵌运行时预览</h2>
              </div>
            </div>

            <GamePlayer project={project.nodes.length > 0 ? project : null} />
          </article>
        </div>

        <div className="studio-stack">
          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Composition</p>
                <h2>游戏构成</h2>
              </div>
            </div>

            <div className="studio-stats">
              <div className="metric-card">
                <span className="metric-label">角色图</span>
                <strong>{project.characters.filter((item) => item.portraitImage).length}</strong>
              </div>
              <div className="metric-card">
                <span className="metric-label">场景图</span>
                <strong>{project.nodes.filter((item) => item.sceneImage).length}</strong>
              </div>
              <div className="metric-card">
                <span className="metric-label">分支数</span>
                <strong>{branchCount}</strong>
              </div>
              <div className="metric-card">
                <span className="metric-label">多结局</span>
                <strong>{endingsCount}</strong>
              </div>
            </div>

            <div className="studio-note">
              当前项目包含 {sceneOutlines.length} 个场景、{qteCount} 个 QTE 事件、{endingsCount}
              个结局节点，满足互动网页导出的基本条件。
            </div>
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Next Actions</p>
                <h2>交付与试玩</h2>
              </div>
            </div>

            <div className="actions">
              <button
                className="button button-primary"
                onClick={() => {
                  void exportStandaloneHtml().catch(() => undefined);
                }}
                type="button"
              >
                下载独立 HTML
              </button>
              <button
                className="button button-secondary"
                onClick={() => {
                  router.push("/play");
                }}
                type="button"
              >
                进入试玩页
              </button>
              <Link className="button button-secondary" href="/story-tree">
                返回剧情树页
              </Link>
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
