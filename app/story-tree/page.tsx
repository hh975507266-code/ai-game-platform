"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useStudioWorkspace } from "@/components/studio-workspace-provider";
import type { StoryNode } from "@/types/studio";

type StoryTreeEdge = {
  targetNodeId: string;
  label: string;
  tone?: "default" | "success" | "failure";
};

type StoryTreeItem = {
  node: StoryNode;
  edgeLabel?: string;
  edgeTone?: StoryTreeEdge["tone"];
  children: StoryTreeItem[];
};

function getChildEdges(node: StoryNode): StoryTreeEdge[] {
  if (node.type === "story" && node.nextNodeId) {
    return [
      {
        targetNodeId: node.nextNodeId,
        label: "继续剧情",
        tone: "default"
      }
    ] satisfies StoryTreeEdge[];
  }

  if (node.type === "branch") {
    return (
      node.options?.map((option) => ({
        targetNodeId: option.targetNodeId,
        label: option.label,
        tone: "default" as const
      })) ?? []
    );
  }

  if (node.type === "qte" && node.qte) {
    return [
      {
        targetNodeId: node.qte.successNodeId,
        label: "QTE 成功",
        tone: "success"
      },
      {
        targetNodeId: node.qte.failureNodeId,
        label: "QTE 失败",
        tone: "failure"
      }
    ] satisfies StoryTreeEdge[];
  }

  return [] satisfies StoryTreeEdge[];
}

function buildStoryTree(
  nodeMap: Map<string, StoryNode>,
  nodeId: string,
  edgeLabel?: string,
  edgeTone?: StoryTreeEdge["tone"],
  path: string[] = []
): StoryTreeItem | null {
  const node = nodeMap.get(nodeId);

  if (!node) {
    return null;
  }

  if (path.includes(nodeId)) {
    return {
      node,
      edgeLabel,
      edgeTone,
      children: []
    };
  }

  const nextPath = [...path, nodeId];
  const children = getChildEdges(node)
    .map((edge) =>
      buildStoryTree(nodeMap, edge.targetNodeId, edge.label, edge.tone, nextPath)
    )
    .filter(Boolean) as StoryTreeItem[];

  return {
    node,
    edgeLabel,
    edgeTone,
    children
  };
}

function StoryTreeBranch({
  item,
  selectedNodeId,
  onSelectNode
}: {
  item: StoryTreeItem;
  selectedNodeId: string;
  onSelectNode: (nodeId: string) => void;
}) {
  return (
    <div className="story-tree-item">
      {item.edgeLabel ? (
        <div className={`tree-edge-label tone-${item.edgeTone ?? "default"}`}>
          {item.edgeLabel}
        </div>
      ) : null}

      <button
        className={`tree-node tree-node-button story-tree-node ${
          selectedNodeId === item.node.id ? "tree-node-active" : ""
        }`}
        onClick={() => onSelectNode(item.node.id)}
        type="button"
      >
        <div className="tree-node-index">#{item.node.id}</div>
        <div className="studio-step-topline">
          <strong>{item.node.title}</strong>
          <span className={`status-pill status-${item.node.type}`}>{item.node.type}</span>
        </div>
        <p>{item.node.summary}</p>
        {item.node.endingLabel ? (
          <div className="tree-link">{item.node.endingLabel}</div>
        ) : null}
      </button>

      {item.children.length > 0 ? (
        <div className="story-tree-children">
          {item.children.map((child) => (
            <StoryTreeBranch
              item={child}
              key={`${item.node.id}-${child.node.id}-${child.edgeLabel ?? "edge"}`}
              onSelectNode={onSelectNode}
              selectedNodeId={selectedNodeId}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function StoryTreePage() {
  const router = useRouter();
  const {
    project,
    parseScript,
    generateScenes,
    apiTemplates,
    activeError,
    busyLabel
  } = useStudioWorkspace();
  const [selectedNodeId, setSelectedNodeId] = useState("");

  useEffect(() => {
    if (!selectedNodeId && project.nodes[0]) {
      setSelectedNodeId(project.nodes[0].id);
    }
  }, [project.nodes, selectedNodeId]);

  const selectedNode =
    project.nodes.find((node) => node.id === selectedNodeId) ?? project.nodes[0];
  const branchCount = project.nodes.filter((node) => node.type === "branch").length;
  const endingCount = project.nodes.filter((node) => node.type === "ending").length;
  const qteCount = project.nodes.filter((node) => node.type === "qte").length;

  const nodeMap = useMemo(
    () => new Map(project.nodes.map((node) => [node.id, node])),
    [project.nodes]
  );
  const treeRoot = useMemo(() => {
    const entryNodeId = project.entryNodeId || project.nodes[0]?.id;

    if (!entryNodeId) {
      return null;
    }

    return buildStoryTree(nodeMap, entryNodeId);
  }, [nodeMap, project.entryNodeId, project.nodes]);

  return (
    <main className="studio-page">
      <section className="product-page-head">
        <div>
          <p className="eyebrow">StoryTree</p>
          <h1>剧情分支树页</h1>
          <p className="hero-text">
            查看解析后的剧情节点结构、分支关系和结局，并按节点或批量生成场景图，再进入游戏生成页面。
          </p>
        </div>

        <div className="actions">
          <button
            className="button button-secondary"
            onClick={() => {
              void parseScript().catch(() => undefined);
            }}
            type="button"
          >
            生成剧情树
          </button>
          <button
            className="button button-primary"
            onClick={() => {
              router.push("/builder");
            }}
            type="button"
          >
            去生成游戏
          </button>
        </div>
      </section>

      {project.nodes.length === 0 ? (
        <section className="studio-sections">
          <article className="surface studio-panel">
            <div className="studio-empty">
              当前还没有剧情节点。先去 <Link href="/parse">解析页</Link> 生成剧情树。
            </div>
          </article>
        </section>
      ) : (
        <section className="studio-grid">
          <div className="studio-stack">
            <article className="surface studio-panel">
              <div className="studio-panel-head">
                <div>
                  <p className="section-kicker">Narrative Overview</p>
                  <h2>剧情结构概览</h2>
                </div>
              </div>

              <div className="studio-stats">
                <div className="metric-card">
                  <span className="metric-label">剧情节点</span>
                  <strong>{project.nodes.length}</strong>
                </div>
                <div className="metric-card">
                  <span className="metric-label">分支节点</span>
                  <strong>{branchCount}</strong>
                </div>
                <div className="metric-card">
                  <span className="metric-label">QTE</span>
                  <strong>{qteCount}</strong>
                </div>
                <div className="metric-card">
                  <span className="metric-label">结局数</span>
                  <strong>{endingCount}</strong>
                </div>
              </div>
            </article>

            <article className="surface studio-panel">
              <div className="studio-panel-head">
                <div>
                  <p className="section-kicker">Node Graph</p>
                  <h2>剧情分支树</h2>
                </div>
              </div>

              {treeRoot ? (
                <div className="tree-canvas">
                  <div className="tree-root">
                    <StoryTreeBranch
                      item={treeRoot}
                      onSelectNode={setSelectedNodeId}
                      selectedNodeId={selectedNode?.id ?? ""}
                    />
                  </div>
                </div>
              ) : (
                <div className="studio-empty">当前还没有可渲染的树结构。</div>
              )}
            </article>
          </div>

          <div className="studio-stack">
            <article className="surface studio-panel">
              <div className="studio-panel-head">
                <div>
                  <p className="section-kicker">Selected Node</p>
                  <h2>节点详情</h2>
                </div>
              </div>

              {selectedNode ? (
                <>
                  <div
                    className="scene-art scene-preview-large"
                    style={{
                      backgroundImage: selectedNode.sceneImage
                        ? `url(${selectedNode.sceneImage})`
                        : undefined
                    }}
                  />
                  <div className="scene-body">
                    <strong>{selectedNode.title}</strong>
                    <p>{selectedNode.text}</p>
                    <p>场景：{selectedNode.sceneTitle}</p>
                    <p>描述：{selectedNode.sceneDescription}</p>
                    {selectedNode.characterIds.length > 0 ? (
                      <div className="character-tag-row">
                        {selectedNode.characterIds.map((characterId) => {
                          const character = project.characters.find(
                            (item) => item.id === characterId
                          );

                          return character ? (
                            <span className="character-tag" key={character.id}>
                              {character.name}
                            </span>
                          ) : null;
                        })}
                      </div>
                    ) : null}
                    {selectedNode.qte ? (
                      <div className="story-node-meta-card">
                        <strong>QTE 参数</strong>
                        <p>
                          {selectedNode.qte.prompt} · {selectedNode.qte.targetClicks} 次点击 ·{" "}
                          {Math.round(selectedNode.qte.durationMs / 1000)} 秒
                        </p>
                      </div>
                    ) : null}
                  </div>
                  <div className="actions">
                    <button
                      className="button button-secondary"
                      onClick={() => {
                        void generateScenes([selectedNode.id]).catch(() => undefined);
                      }}
                      type="button"
                    >
                      生成当前节点场景图
                    </button>
                    <button
                      className="button button-primary"
                      onClick={() => {
                        void generateScenes().catch(() => undefined);
                      }}
                      type="button"
                    >
                      {busyLabel || "批量生成全部场景图"}
                    </button>
                  </div>
                  {activeError ? <div className="studio-error">{activeError}</div> : null}
                </>
              ) : (
                <div className="studio-empty">请选择一个节点。</div>
              )}
            </article>

            <article className="surface studio-panel">
              <div className="studio-panel-head">
                <div>
                  <p className="section-kicker">Build Handoff</p>
                  <h2>下一步动作</h2>
                </div>
              </div>

              <div className="studio-note">
                当关键节点的场景图生成完成后，就可以直接进入 GameBuilder，把剧情树、角色图、QTE 和结局装配成可玩网页。
              </div>
              <div className="actions">
                <button
                  className="button button-primary"
                  onClick={() => {
                    router.push("/builder");
                  }}
                  type="button"
                >
                  去生成游戏
                </button>
                <Link className="button button-secondary" href="/play">
                  直接试玩当前版本
                </Link>
              </div>
            </article>

            <article className="surface studio-panel">
              <div className="studio-panel-head">
                <div>
                  <p className="section-kicker">Scene API</p>
                  <h2>场景图调用格式</h2>
                </div>
              </div>

              <div className="api-grid">
                {apiTemplates
                  .filter((template) => template.id === "generate-scene")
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
      )}
    </main>
  );
}
