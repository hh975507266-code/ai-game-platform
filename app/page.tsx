"use client";

import Link from "next/link";
import { useStudioWorkspace } from "@/components/studio-workspace-provider";

const featureCards = [
  {
    title: "LongCat 剧本解析",
    detail: "自动抽取角色、性格、场景、剧情节点，并生成结构化可玩数据。"
  },
  {
    title: "角色与场景生图",
    detail: "角色立绘、场景图按节点生成，支持单个和批量生产。"
  },
  {
    title: "互动网页导出",
    detail: "把剧情树、QTE、多结局整合成独立 HTML，可直接试玩和交付。"
  }
];

const productTracks = [
  {
    title: "脚本理解",
    detail: "角色、关系、场景与剧情节点统一抽取成结构化资产。"
  },
  {
    title: "资产生产",
    detail: "角色立绘、场景图支持单个生成和批量补齐。"
  },
  {
    title: "互动装配",
    detail: "分支、QTE、多结局直接整合为可玩的网页运行时。"
  }
];

const quickSteps = [
  "上传 txt / docx 剧本",
  "自动解析角色和剧情节点",
  "批量生成角色图与场景图",
  "在线试玩并导出独立 HTML"
];

export default function HomePage() {
  const {
    project,
    pipeline,
    sceneOutlines,
    relationships,
    hasRecoverableWorkspace,
    loadDemoProject,
    restoreSavedWorkspace
  } = useStudioWorkspace();
  const completedCount = Object.values(pipeline).filter(
    (status) => status === "done"
  ).length;
  const generatedPortraitCount = project.characters.filter(
    (character) => character.portraitImage
  ).length;
  const generatedSceneCount = project.nodes.filter((node) => node.sceneImage).length;

  return (
    <main className="studio-page">
      <section className="studio-hero">
        <div className="studio-hero-copy">
          <p className="eyebrow">AI Game Production Platform</p>
          <h1>从剧本到可玩网页的一体化 AI 互动游戏生产线</h1>
          <p className="hero-text">
            平台面向互动影游和剧情向产品团队，把“剧本理解、资产生产、互动装配、试玩导出”串成一个可跳转、
            可恢复、可交付的完整前端产品流程。
          </p>

          <div className="actions">
            <Link className="button button-primary" href="/parse">
              进入剧本解析
            </Link>
            <Link className="button button-secondary" href="/builder">
              直接查看生成器
            </Link>
            <button
              className="button button-secondary"
              onClick={loadDemoProject}
              type="button"
            >
              加载示例剧本
            </button>
            {hasRecoverableWorkspace ? (
              <button
                className="button button-secondary"
                onClick={restoreSavedWorkspace}
                type="button"
              >
                恢复上次项目
              </button>
            ) : null}
          </div>

          <div className="studio-inline-meta">
            <span className="pill">多页面产品</span>
            <span className="pill">纯前端</span>
            <span className="pill">默认接入 API</span>
          </div>

          <div className="product-track-grid">
            {productTracks.map((track) => (
              <div className="product-track-card" key={track.title}>
                <strong>{track.title}</strong>
                <p>{track.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="product-hero-panel">
          <div className="product-hero-status">
            <div>
              <span className="metric-label">当前项目</span>
              <strong>{project.title}</strong>
            </div>
            <span className="pill">已完成 {completedCount}/6</span>
          </div>

          <div className="product-health-grid">
            <div className="metric-card">
              <span className="metric-label">角色数量</span>
              <strong>{project.characters.length}</strong>
            </div>
            <div className="metric-card">
              <span className="metric-label">剧情节点</span>
              <strong>{project.nodes.length}</strong>
            </div>
            <div className="metric-card">
              <span className="metric-label">角色图完成</span>
              <strong>{generatedPortraitCount}</strong>
            </div>
            <div className="metric-card">
              <span className="metric-label">场景图完成</span>
              <strong>{generatedSceneCount}</strong>
            </div>
          </div>

          <div className="product-highlight-strip">
            <div className="product-highlight-item">
              <span>场景抽取</span>
              <strong>{sceneOutlines.length} 个</strong>
            </div>
            <div className="product-highlight-item">
              <span>角色关系</span>
              <strong>{relationships.length} 条</strong>
            </div>
            <div className="product-highlight-item">
              <span>导出形态</span>
              <strong>Standalone HTML</strong>
            </div>
          </div>
        </div>
      </section>

      <section className="studio-sections">
        {hasRecoverableWorkspace ? (
          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Recovery</p>
                <h2>检测到上次工作区</h2>
              </div>
            </div>

            <div className="studio-note">
              平台不再自动恢复旧项目。你可以手动恢复浏览器缓存中的上次工作区，或者继续从空白项目开始。
            </div>

            <div className="actions">
              <button
                className="button button-primary"
                onClick={restoreSavedWorkspace}
                type="button"
              >
                恢复上次项目
              </button>
              <button
                className="button button-secondary"
                onClick={loadDemoProject}
                type="button"
              >
                改为加载示例剧本
              </button>
            </div>
          </article>
        ) : null}

        <article className="surface studio-panel">
          <div className="studio-panel-head">
            <div>
              <p className="section-kicker">Quick Start</p>
              <h2>产品流程</h2>
            </div>
          </div>

          <div className="product-step-grid">
            {quickSteps.map((step, index) => (
              <div className="product-step-card" key={step}>
                <span className="product-step-index">0{index + 1}</span>
                <strong>{step}</strong>
              </div>
            ))}
          </div>

          <div className="actions">
            <Link className="button button-secondary" href="/parse">
              进入解析页
            </Link>
            <Link className="button button-secondary" href="/play">
              查看试玩页
            </Link>
          </div>
        </article>

        <div className="product-dual-grid">
          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Feature Overview</p>
                <h2>核心能力</h2>
              </div>
            </div>

            <div className="api-grid">
              {featureCards.map((item) => (
                <div className="api-card" key={item.title}>
                  <strong>{item.title}</strong>
                  <p>{item.detail}</p>
                </div>
              ))}
            </div>
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Pipeline Status</p>
                <h2>当前进度</h2>
              </div>
            </div>

            <div className="product-pipeline-list">
              {Object.entries(pipeline).map(([key, status], index) => (
                <div className="product-pipeline-item" key={key}>
                  <div className="product-pipeline-order">0{index + 1}</div>
                  <div className="product-pipeline-body">
                    <div className="studio-step-topline">
                      <strong>{key}</strong>
                      <span className={`status-pill status-${status}`}>{status}</span>
                    </div>
                    <p>当前步骤状态会同步到所有页面，并决定下一步推荐动作。</p>
                  </div>
                </div>
              ))}
            </div>
          </article>
        </div>
      </section>
    </main>
  );
}
