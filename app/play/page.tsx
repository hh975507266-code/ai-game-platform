"use client";

import Link from "next/link";
import { GamePlayer } from "@/components/game-player";
import { useStudioWorkspace } from "@/components/studio-workspace-provider";

export default function PlayPage() {
  const { project, activityLog } = useStudioWorkspace();

  return (
    <main className="studio-page">
      <section className="product-page-head">
        <div>
          <p className="eyebrow">Play</p>
          <h1>游戏预览页</h1>
          <p className="hero-text">
            直接在网页内试玩，支持按钮选择、QTE 和多结局。进度会自动写入浏览器缓存，刷新页面后仍可继续。
          </p>
        </div>

        <div className="actions">
          <Link className="button button-secondary" href="/builder">
            返回游戏生成页
          </Link>
        </div>
      </section>

      <section className="studio-grid">
        <div className="studio-stack">
          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Web Playtest</p>
                <h2>在线试玩</h2>
              </div>
            </div>

            <GamePlayer
              project={project.nodes.length > 0 ? project : null}
              storageKey="ai-game-studio.play-progress.v1"
            />
          </article>
        </div>

        <div className="studio-stack">
          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Progress Record</p>
                <h2>运行记录</h2>
              </div>
            </div>

            <div className="studio-log-list">
              {activityLog.slice(0, 8).map((item) => (
                <div className="studio-log-item" key={item}>
                  {item}
                </div>
              ))}
            </div>
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Current Project</p>
                <h2>试玩说明</h2>
              </div>
            </div>

            <div className="studio-note">
              当前项目：{project.title}。如果你已经在生成页完成构建，这里会直接加载角色图、场景图、分支选项和
              QTE 流程。
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
