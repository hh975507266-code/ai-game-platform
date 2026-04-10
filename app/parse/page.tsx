"use client";

import type { Route } from "next";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStudioWorkspace } from "@/components/studio-workspace-provider";

export default function ParsePage() {
  const router = useRouter();
  const {
    project,
    uploadedFileName,
    hasRecoverableWorkspace,
    handleFileUpload,
    loadDemoProject,
    restoreSavedWorkspace,
    setProjectTitle,
    setScriptText,
    parseScript,
    relationships,
    sceneOutlines,
    apiTemplates,
    activeError,
    busyLabel,
    clearActiveError
  } = useStudioWorkspace();

  async function handleParseAndGo(nextHref?: Route) {
    try {
      clearActiveError();
      await parseScript();

      if (nextHref) {
        router.push(nextHref);
      }
    } catch {
      // Provider already surfaces the error state.
    }
  }

  return (
    <main className="studio-page">
      <section className="product-page-head">
        <div>
          <p className="eyebrow">Parse</p>
          <h1>剧本解析页</h1>
          <p className="hero-text">
            上传 txt / docx 剧本后，系统会调用 LongCat 自动解析角色、关系、场景和剧情节点，并把结果结构化展示出来。
          </p>
        </div>
        <div className="actions">
          <button
            className="button button-primary"
            onClick={() => {
              void handleParseAndGo();
            }}
            type="button"
          >
            {busyLabel || "开始解析"}
          </button>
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
      </section>

      <section className="studio-grid">
        <div className="studio-stack">
          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Script Input</p>
                <h2>上传剧本</h2>
              </div>
              <label className="studio-upload">
                上传 txt / docx
                <input
                  accept=".txt,.md,.markdown,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={(event) => {
                    void handleFileUpload(event);
                  }}
                  type="file"
                />
              </label>
            </div>

            <div className="studio-fields">
              <label className="studio-field">
                <span>项目标题</span>
                <input
                  onChange={(event) => setProjectTitle(event.target.value)}
                  type="text"
                  value={project.title}
                />
              </label>

              <div className="studio-file-meta">
                <span className="section-kicker">Current File</span>
                <strong>{uploadedFileName}</strong>
                <span>{project.scriptText.length} 字符</span>
              </div>
            </div>

            <label className="studio-field studio-field-full">
              <span>剧本文本</span>
              <textarea
                className="studio-script-area"
                onChange={(event) => setScriptText(event.target.value)}
                value={project.scriptText}
              />
            </label>

            <div className="actions">
              <button
                className="button button-primary"
                onClick={() => {
                  void handleParseAndGo();
                }}
                type="button"
              >
                执行解析
              </button>
              <button
                className="button button-secondary"
                onClick={() => {
                  void handleParseAndGo("/characters");
                }}
                type="button"
              >
                解析后去生成角色图
              </button>
              <button
                className="button button-secondary"
                onClick={() => {
                  void handleParseAndGo("/story-tree");
                }}
                type="button"
              >
                解析后去生成剧情树
              </button>
            </div>

            {activeError ? <div className="studio-error">{activeError}</div> : null}
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Parsed Characters</p>
                <h2>角色卡片</h2>
              </div>
            </div>

            {project.characters.length > 0 ? (
              <div className="character-grid">
                {project.characters.map((character) => (
                  <div className="character-card" key={character.id}>
                    <div className="character-body">
                      <div className="player-meta">
                        <strong>{character.name}</strong>
                        <span>
                          {character.gender} · {character.age}岁
                        </span>
                      </div>
                      <p className="character-line">
                        <span>身份</span>
                        {character.identity}
                      </p>
                      <p className="character-line">
                        <span>外貌</span>
                        {character.appearance}
                      </p>
                      <p className="character-line">
                        <span>性格</span>
                        {character.personality}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="studio-empty">解析后这里会显示角色卡片。</div>
            )}
          </article>
        </div>

        <div className="studio-stack">
          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Relationships</p>
                <h2>角色关系</h2>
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
              <div className="studio-empty">解析剧情节点后，这里会自动归纳角色关系。</div>
            )}
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Scenes & Nodes</p>
                <h2>场景与剧情节点</h2>
              </div>
            </div>

            {sceneOutlines.length > 0 ? (
              <div className="scene-grid">
                {sceneOutlines.map((scene) => (
                  <div className="scene-card" key={scene.id}>
                    <div className="scene-body">
                      <strong>{scene.title}</strong>
                      <p>{scene.description}</p>
                      <p>覆盖节点：{scene.nodeIds.join(" / ")}</p>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="studio-empty">解析后会自动归纳场景卡片和剧情节点。</div>
            )}
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">API Format</p>
                <h2>LongCat 调用格式</h2>
              </div>
            </div>

            <div className="api-grid">
              {apiTemplates
                .filter((template) =>
                  ["parse-characters", "build-story-tree"].includes(template.id)
                )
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
        </div>
      </section>

      <section className="studio-sections">
        <article className="surface studio-panel">
          <div className="actions">
            <Link className="button button-secondary" href="/characters">
              去角色生图页
            </Link>
            <Link className="button button-secondary" href="/story-tree">
              去剧情树页
            </Link>
          </div>
        </article>
      </section>
    </main>
  );
}
