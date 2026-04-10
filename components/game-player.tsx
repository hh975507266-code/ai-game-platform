"use client";

import { useEffect, useRef, useState } from "react";
import type { CharacterProfile, StoryNode, StudioProject } from "@/types/studio";

type GamePlayerProps = {
  project: StudioProject | null;
  storageKey?: string;
};

function findCharacter(project: StudioProject, id?: string) {
  return project.characters.find((character) => character.id === id);
}

function findNode(project: StudioProject, id: string) {
  return project.nodes.find((node) => node.id === id);
}

function findCast(project: StudioProject, ids: string[]) {
  return ids
    .map((id) => findCharacter(project, id))
    .filter(Boolean) as CharacterProfile[];
}

export function GamePlayer({ project, storageKey }: GamePlayerProps) {
  const [currentNodeId, setCurrentNodeId] = useState<string>("");
  const [history, setHistory] = useState<string[]>([]);
  const [qteClicks, setQteClicks] = useState(0);
  const [qteRemainingMs, setQteRemainingMs] = useState<number | null>(null);
  const qteResolved = useRef(false);

  useEffect(() => {
    if (!project || !project.entryNodeId) {
      setCurrentNodeId("");
      setHistory([]);
      return;
    }

    const storedProgress =
      storageKey && typeof window !== "undefined"
        ? window.localStorage.getItem(storageKey)
        : null;

    if (storedProgress) {
      try {
        const parsed = JSON.parse(storedProgress) as {
          currentNodeId?: string;
          history?: string[];
        };
        const recoveredNodeId =
          parsed.currentNodeId &&
          findNode(project, parsed.currentNodeId)
            ? parsed.currentNodeId
            : project.entryNodeId;
        const recoveredHistory =
          Array.isArray(parsed.history) && parsed.history.length > 0
            ? parsed.history.filter((nodeId) => Boolean(findNode(project, nodeId)))
            : [recoveredNodeId];

        setCurrentNodeId(recoveredNodeId);
        setHistory(recoveredHistory.length > 0 ? recoveredHistory : [recoveredNodeId]);
      } catch {
        setCurrentNodeId(project.entryNodeId);
        setHistory([project.entryNodeId]);
      }
    } else {
      setCurrentNodeId(project.entryNodeId);
      setHistory([project.entryNodeId]);
    }

    setQteClicks(0);
    setQteRemainingMs(null);
    qteResolved.current = false;
  }, [project, storageKey]);

  useEffect(() => {
    if (!storageKey || !project || !currentNodeId || typeof window === "undefined") {
      return;
    }

    window.localStorage.setItem(
      storageKey,
      JSON.stringify({
        currentNodeId,
        history
      })
    );
  }, [currentNodeId, history, project, storageKey]);

  if (!project || project.nodes.length === 0) {
    return (
      <section className="player-shell player-empty">
        <div className="player-placeholder">
          <p className="section-kicker">Live Preview</p>
          <h3>还没有可试玩内容</h3>
          <p className="hero-text">
            先上传剧本，然后点击“完整生成”或按步骤执行角色解析、剧情树和场景图生成。
          </p>
        </div>
      </section>
    );
  }

  const currentProject = project;
  const currentNode =
    findNode(currentProject, currentNodeId) ?? currentProject.nodes[0];
  const speaker = findCharacter(currentProject, currentNode.speakerId);
  const cast = findCast(currentProject, currentNode.characterIds).slice(0, 2);

  function jumpTo(nextNodeId: string) {
    setCurrentNodeId(nextNodeId);
    setHistory((previous) => [...previous, nextNodeId]);
  }

  function resetPreview() {
    setCurrentNodeId(currentProject.entryNodeId);
    setHistory([currentProject.entryNodeId]);
    setQteClicks(0);
    setQteRemainingMs(null);
    qteResolved.current = false;
  }

  useEffect(() => {
    if (currentNode.type !== "qte" || !currentNode.qte) {
      setQteClicks(0);
      setQteRemainingMs(null);
      qteResolved.current = false;
      return;
    }

    qteResolved.current = false;
    setQteClicks(0);
    setQteRemainingMs(currentNode.qte.durationMs);
    const startedAt = Date.now();

    const timer = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const remaining = Math.max(currentNode.qte!.durationMs - elapsed, 0);
      setQteRemainingMs(remaining);

      if (remaining === 0 && !qteResolved.current) {
        qteResolved.current = true;
        jumpTo(currentNode.qte!.failureNodeId);
      }
    }, 100);

    return () => {
      window.clearInterval(timer);
    };
  }, [currentNode.id, currentNode.type]);

  function handleQteClick() {
    if (currentNode.type !== "qte" || !currentNode.qte || qteResolved.current) {
      return;
    }

    setQteClicks((previous) => {
      const nextValue = previous + 1;

      if (nextValue >= currentNode.qte!.targetClicks) {
        qteResolved.current = true;
        window.setTimeout(() => {
          jumpTo(currentNode.qte!.successNodeId);
        }, 120);
      }

      return nextValue;
    });
  }

  const stageStyle = currentNode.sceneImage
    ? { backgroundImage: `url(${currentNode.sceneImage})` }
    : undefined;
  const qteProgress =
    currentNode.type === "qte" && currentNode.qte
      ? Math.min((qteClicks / currentNode.qte.targetClicks) * 100, 100)
      : 0;

  return (
    <section className="player-shell">
      <div className="player-stage" style={stageStyle}>
        <div className="player-topline">
          <span className="pill">{currentNode.sceneTitle}</span>
          <span className="pill">{currentNode.type}</span>
        </div>

        <div className="player-cast">
          {cast.map((character) => (
            <div
              aria-hidden
              className="player-portrait"
              key={character.id}
              style={{
                backgroundImage: character.portraitImage
                  ? `url(${character.portraitImage})`
                  : undefined
              }}
            />
          ))}
        </div>

        <article className="player-dialogue">
          {currentNode.type === "story" ? (
            <>
              <div className="player-meta">
                <strong>{speaker?.name ?? "旁白"}</strong>
                <span>{currentNode.summary}</span>
              </div>
              <p>{currentNode.text}</p>
              {currentNode.nextNodeId ? (
                <div className="actions">
                  <button
                    className="button button-primary"
                    onClick={() => jumpTo(currentNode.nextNodeId!)}
                    type="button"
                  >
                    继续剧情
                  </button>
                </div>
              ) : null}
            </>
          ) : null}

          {currentNode.type === "branch" ? (
            <>
              <div className="player-meta">
                <strong>{currentNode.title}</strong>
                <span>选择分支</span>
              </div>
              <p>{currentNode.text}</p>
              <div className="player-options">
                {currentNode.options?.map((option) => (
                  <button
                    className="player-option"
                    key={option.id}
                    onClick={() => jumpTo(option.targetNodeId)}
                    type="button"
                  >
                    <strong>{option.label}</strong>
                    <span>{option.detail}</span>
                  </button>
                ))}
              </div>
            </>
          ) : null}

          {currentNode.type === "qte" ? (
            <>
              <div className="player-meta">
                <strong>{currentNode.title}</strong>
                <span>{Math.ceil((qteRemainingMs ?? 0) / 1000)}s</span>
              </div>
              <p>{currentNode.text}</p>
              <div className="qte-progress">
                <span style={{ width: `${qteProgress}%` }} />
              </div>
              <div className="player-qte-meta">
                {currentNode.qte?.prompt} · 点击 {qteClicks}/
                {currentNode.qte?.targetClicks}
              </div>
              <div className="actions">
                <button
                  className="button button-primary"
                  onClick={handleQteClick}
                  type="button"
                >
                  限时点击
                </button>
              </div>
            </>
          ) : null}

          {currentNode.type === "ending" ? (
            <>
              <div className="player-meta">
                <strong>{currentNode.title}</strong>
                <span>{currentNode.endingLabel ?? "结局"}</span>
              </div>
              <p>{currentNode.text}</p>
              <div className="actions">
                <button
                  className="button button-primary"
                  onClick={resetPreview}
                  type="button"
                >
                  从头开始
                </button>
              </div>
            </>
          ) : null}
        </article>
      </div>

      <aside className="player-sidebar">
        <div className="studio-mini-panel">
          <p className="section-kicker">Current Node</p>
          <h3>{currentNode.title}</h3>
          <p className="hero-text">
            {currentNode.id} · {currentNode.sceneTitle}
          </p>
        </div>

        <div className="studio-mini-panel">
          <p className="section-kicker">Cast</p>
          <div className="player-side-list">
            {cast.length > 0 ? (
              cast.map((character) => (
                <div className="player-side-item" key={character.id}>
                  <strong>{character.name}</strong>
                  <span>
                    {character.identity} · {character.personality}
                  </span>
                </div>
              ))
            ) : (
              <div className="player-side-item">
                <strong>暂无角色立绘</strong>
                <span>当前节点没有绑定角色信息。</span>
              </div>
            )}
          </div>
        </div>

        <div className="studio-mini-panel">
          <p className="section-kicker">Recent Path</p>
          <div className="player-side-list">
            {history.slice(-6).map((nodeId, index) => {
              const node = findNode(currentProject, nodeId);

              return (
                <div className="player-side-item" key={`${nodeId}-${index}`}>
                  <strong>{node?.title ?? nodeId}</strong>
                  <span>{nodeId}</span>
                </div>
              );
            })}
          </div>
        </div>
      </aside>
    </section>
  );
}
