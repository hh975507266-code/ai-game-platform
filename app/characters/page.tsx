"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStudioWorkspace } from "@/components/studio-workspace-provider";

export default function CharactersPage() {
  const router = useRouter();
  const {
    project,
    generatePortraits,
    parseScript,
    relationships,
    apiTemplates,
    activeError,
    busyLabel
  } = useStudioWorkspace();
  const generatedPortraitCount = project.characters.filter(
    (character) => character.portraitImage
  ).length;
  const completionRate =
    project.characters.length > 0
      ? Math.round((generatedPortraitCount / project.characters.length) * 100)
      : 0;

  async function ensureCharacters() {
    if (project.characters.length === 0) {
      await parseScript();
    }
  }

  return (
    <main className="studio-page">
      <section className="product-page-head">
        <div>
          <p className="eyebrow">Character</p>
          <h1>角色生图页</h1>
          <p className="hero-text">
            展示解析出的所有角色，每个角色都支持单独生成立绘，也可以批量生成后直接进入剧情树页面。
          </p>
        </div>

        <div className="actions">
          <button
            className="button button-secondary"
            onClick={() => {
              void ensureCharacters().catch(() => undefined);
            }}
            type="button"
          >
            先加载角色
          </button>
          <button
            className="button button-primary"
            onClick={() => {
              void generatePortraits().catch(() => undefined);
            }}
            type="button"
          >
            {busyLabel || "批量生成立绘"}
          </button>
        </div>
      </section>

      {project.characters.length === 0 ? (
        <section className="studio-sections">
          <article className="surface studio-panel">
            <div className="studio-empty">
              还没有角色数据。先去 <Link href="/parse">剧本解析页</Link>，或点击上方“先加载角色”。
            </div>
          </article>
        </section>
      ) : (
        <section className="studio-grid">
          <div className="studio-stack">
            <article className="surface studio-panel">
              <div className="studio-panel-head">
                <div>
                  <p className="section-kicker">Asset Overview</p>
                  <h2>角色资产概览</h2>
                </div>
              </div>

              <div className="studio-stats">
                <div className="metric-card">
                  <span className="metric-label">角色总数</span>
                  <strong>{project.characters.length}</strong>
                </div>
                <div className="metric-card">
                  <span className="metric-label">已生成立绘</span>
                  <strong>{generatedPortraitCount}</strong>
                </div>
                <div className="metric-card">
                  <span className="metric-label">完成率</span>
                  <strong>{completionRate}%</strong>
                </div>
                <div className="metric-card">
                  <span className="metric-label">产出方式</span>
                  <strong>单个 / 批量</strong>
                </div>
              </div>
            </article>

            <article className="surface studio-panel">
              <div className="studio-panel-head">
                <div>
                  <p className="section-kicker">Character List</p>
                  <h2>角色立绘工作台</h2>
                </div>
              </div>

              <div className="character-grid">
                {project.characters.map((character) => (
                  <div className="character-card" key={character.id}>
                    <div
                      className="character-art character-art-large"
                      style={{
                        backgroundImage: character.portraitImage
                          ? `url(${character.portraitImage})`
                          : undefined
                      }}
                    />
                    <div className="character-body">
                      <div className="character-card-head">
                        <div>
                          <strong>{character.name}</strong>
                          <p className="character-card-subtitle">{character.identity}</p>
                        </div>
                        <span
                          className={`status-pill ${
                            character.portraitImage ? "status-done" : "status-idle"
                          }`}
                        >
                          {character.portraitImage ? "ready" : "pending"}
                        </span>
                      </div>
                      <div className="character-tag-row">
                        <span className="character-tag">
                          {character.gender} · {character.age}岁
                        </span>
                        <span className="character-tag">{character.identity}</span>
                      </div>
                      <p className="character-line">
                        <span>外貌设定</span>
                        {character.appearance}
                      </p>
                      <p className="character-line">
                        <span>性格设定</span>
                        {character.personality}
                      </p>
                      <p className="character-line character-prompt">
                        <span>Prompt</span>
                        {character.portraitPrompt}
                      </p>
                      <div className="actions character-card-actions">
                        <button
                          className="button button-secondary"
                          onClick={() => {
                            void generatePortraits([character.id]).catch(() => undefined);
                          }}
                          type="button"
                        >
                          生成立绘
                        </button>
                        {character.portraitImage ? (
                          <a
                            className="button button-secondary"
                            href={character.portraitImage}
                            rel="noreferrer"
                            target="_blank"
                          >
                            查看原图
                          </a>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {activeError ? <div className="studio-error">{activeError}</div> : null}
            </article>
          </div>

          <div className="studio-stack">
            <article className="surface studio-panel">
              <div className="studio-panel-head">
                <div>
                  <p className="section-kicker">Relationship Summary</p>
                  <h2>角色关系概览</h2>
                </div>
              </div>

              {relationships.length > 0 ? (
                <div className="api-grid">
                  {relationships.map((relationship) => {
                    const source = project.characters.find(
                      (character) => character.id === relationship.sourceCharacterId
                    );
                    const target = project.characters.find(
                      (character) => character.id === relationship.targetCharacterId
                    );

                    return (
                      <div className="api-card" key={relationship.id}>
                        <strong>
                          {source?.name} × {target?.name}
                        </strong>
                        <p>{relationship.relation}</p>
                        <p>{relationship.detail}</p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="studio-empty">解析剧情树后，这里会归纳角色关系。</div>
              )}
            </article>

            <article className="surface studio-panel">
              <div className="studio-panel-head">
                <div>
                  <p className="section-kicker">Image API</p>
                  <h2>画图调用格式</h2>
                </div>
              </div>

              <div className="api-grid">
                {apiTemplates
                  .filter((template) => template.id === "generate-portrait")
                  .map((template) => (
                    <div className="api-card" key={template.id}>
                      <strong>{template.title}</strong>
                      <p>{template.description}</p>
                      <div className="api-endpoint">{template.endpoint}</div>
                      <div className="code-block">
                        <code>{JSON.stringify(template.request, null, 2)}</code>
                      </div>
                    </div>
                  ))}
              </div>
            </article>

            <article className="surface studio-panel">
              <div className="studio-panel-head">
                <div>
                  <p className="section-kicker">Next Step</p>
                  <h2>继续流程</h2>
                </div>
              </div>

              <div className="actions">
                <button
                  className="button button-primary"
                  onClick={() => {
                    router.push("/story-tree");
                  }}
                  type="button"
                >
                  下一步：剧情树与场景图
                </button>
                <Link className="button button-secondary" href="/builder">
                  跳到游戏生成页
                </Link>
              </div>
            </article>
          </div>
        </section>
      )}
    </main>
  );
}
