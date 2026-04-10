"use client";

import { useEffect, useRef, useState } from "react";
import type { GameData, GameNode } from "@/types/game";

type PreviewRuntimeProps = {
  game: GameData;
};

export function PreviewRuntime({ game }: PreviewRuntimeProps) {
  const nodeMap = new Map(game.nodes.map((node) => [node.id, node]));
  const assetMap = new Map(game.assets.map((asset) => [asset.id, asset]));
  const characterMap = new Map(
    game.characters.map((character) => [character.id, character])
  );
  const sceneMap = new Map(game.scenes.map((scene) => [scene.id, scene]));

  const [currentNodeId, setCurrentNodeId] = useState(game.entryNodeId);
  const [history, setHistory] = useState<string[]>([game.entryNodeId]);
  const [qteRemainingMs, setQteRemainingMs] = useState<number | null>(null);
  const [qteProgress, setQteProgress] = useState(0);
  const qteResolved = useRef(false);

  const currentNode = nodeMap.get(currentNodeId);

  useEffect(() => {
    if (!currentNode || currentNode.type !== "qte") {
      qteResolved.current = false;
      setQteProgress(0);
      setQteRemainingMs(null);
      return;
    }

    qteResolved.current = false;
    setQteProgress(0);
    setQteRemainingMs(currentNode.qte.durationMs);

    const startedAt = Date.now();

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(currentNode.qte.durationMs - elapsed, 0);
      setQteRemainingMs(remaining);

      if (remaining === 0 && !qteResolved.current) {
        qteResolved.current = true;
        jumpTo(currentNode.qte.failureNodeId);
      }
    }, 100);

    return () => {
      window.clearInterval(timer);
    };
  }, [currentNode]);

  if (!currentNode) {
    return (
      <section className="surface center-panel">
        <h2>当前节点不存在</h2>
      </section>
    );
  }

  const currentScene = sceneMap.get(currentNode.sceneId);
  const currentSceneBackground =
    currentScene && assetMap.get(currentScene.backgroundAssetId);
  const currentEndingAsset =
    currentNode.type === "ending"
      ? assetMap.get(currentNode.endingAssetId)
      : undefined;
  const currentBackground = currentEndingAsset ?? currentSceneBackground;
  const currentSpeaker =
    "speakerId" in currentNode && currentNode.speakerId
      ? characterMap.get(currentNode.speakerId)
      : undefined;
  const currentPortrait =
    "portraitAssetId" in currentNode && currentNode.portraitAssetId
      ? assetMap.get(currentNode.portraitAssetId)
      : currentSpeaker
        ? assetMap.get(currentSpeaker.portraitAssetId)
        : undefined;

  function jumpTo(nodeId: string) {
    setCurrentNodeId(nodeId);
    setHistory((previous) => [...previous, nodeId]);
  }

  function goToNextDialogue(node: Extract<GameNode, { type: "dialogue" }>) {
    if (node.nextNodeId) {
      jumpTo(node.nextNodeId);
    }
  }

  function restart() {
    setCurrentNodeId(game.entryNodeId);
    setHistory([game.entryNodeId]);
    qteResolved.current = false;
    setQteProgress(0);
    setQteRemainingMs(null);
  }

  function handleQteTap() {
    if (currentNode?.type !== "qte" || qteResolved.current) {
      return;
    }

    const nextProgress = qteProgress + 1;
    setQteProgress(nextProgress);

    if (nextProgress >= currentNode.qte.target) {
      qteResolved.current = true;
      jumpTo(currentNode.qte.successNodeId);
    }
  }

  const sceneStyle = currentBackground
    ? { backgroundImage: `url(${currentBackground.url})` }
    : undefined;

  return (
    <section className="preview-layout">
      <div className="preview-scene" style={sceneStyle}>
        <div className="stage-header">
          <span className="stage-scene-name">
            {currentScene?.name ?? "Unknown Scene"}
          </span>
          <span className="pill">{currentNode.type}</span>
        </div>

        <div className="stage-portraits">
          {currentPortrait ? (
            <div
              aria-hidden
              className="portrait"
              style={{ backgroundImage: `url(${currentPortrait.url})` }}
            />
          ) : null}
        </div>

        {currentNode.type === "dialogue" ? (
          <article className="dialogue-card">
            <div className="dialogue-meta">
              <strong>{currentSpeaker?.name ?? "Narration"}</strong>
              <span>{currentNode.title}</span>
            </div>
            <p className="dialogue-text">{currentNode.text}</p>
            {currentNode.nextNodeId ? (
              <button
                className="button button-primary next-button"
                onClick={() => goToNextDialogue(currentNode)}
                type="button"
              >
                下一步
              </button>
            ) : null}
          </article>
        ) : null}

        {currentNode.type === "branch" ? (
          <article className="branch-card">
            <div className="dialogue-meta">
              <strong>{currentNode.title}</strong>
              <span>选择分支</span>
            </div>
            <p>{currentNode.text}</p>
            <div className="option-list">
              {currentNode.options.map((option) => (
                <button
                  className="button button-secondary option-button"
                  key={option.id}
                  onClick={() => jumpTo(option.targetNodeId)}
                  type="button"
                >
                  {option.text}
                </button>
              ))}
            </div>
          </article>
        ) : null}

        {currentNode.type === "qte" ? (
          <article className="qte-card">
            <div className="dialogue-meta">
              <strong>{currentNode.title}</strong>
              <span>{Math.ceil((qteRemainingMs ?? 0) / 1000)}s</span>
            </div>
            <p>{currentNode.text}</p>
            <div className="sidebar-block" style={{ marginTop: 18 }}>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${(qteProgress / currentNode.qte.target) * 100}%` }}
                />
              </div>
              <button
                className="button button-primary"
                onClick={handleQteTap}
                type="button"
              >
                连点躲避
              </button>
            </div>
          </article>
        ) : null}

        {currentNode.type === "ending" ? (
          <article className="ending-card">
            <div className="ending-meta">
              <strong>{currentNode.title}</strong>
              <span>Ending</span>
            </div>
            <p className="ending-text">{currentNode.text}</p>
            <div className="actions">
              <button
                className="button button-primary"
                onClick={restart}
                type="button"
              >
                重新开始
              </button>
            </div>
          </article>
        ) : null}
      </div>

      <aside className="preview-sidebar">
        <section className="sidebar-block">
          <p className="section-kicker">Runtime</p>
          <h2>当前节点</h2>
          <div className="sidebar-list-item">
            <strong>{currentNode.title}</strong>
            <span>{currentNode.id}</span>
          </div>
        </section>

        <section className="sidebar-block">
          <p className="section-kicker">Assets</p>
          <h2>当前画面</h2>
          <div className="sidebar-list">
            <div className="sidebar-list-item">
              <strong>背景</strong>
              <span>{currentBackground?.id ?? "none"}</span>
            </div>
            <div className="sidebar-list-item">
              <strong>立绘</strong>
              <span>{currentPortrait?.id ?? "none"}</span>
            </div>
          </div>
        </section>

        <section className="sidebar-block">
          <p className="section-kicker">Flow</p>
          <h2>最近路径</h2>
          <div className="sidebar-list">
            {history.slice(-6).map((nodeId, index) => {
              const node = nodeMap.get(nodeId);

              return (
                <div className="sidebar-list-item" key={`${nodeId}-${index}`}>
                  <strong>{node?.title ?? nodeId}</strong>
                  <span>{nodeId}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="sidebar-block">
          <button className="button button-secondary" onClick={restart} type="button">
            回到开头
          </button>
        </section>
      </aside>
    </section>
  );
}
