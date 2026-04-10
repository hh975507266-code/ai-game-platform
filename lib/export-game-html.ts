import type { StudioProject } from "@/types/studio";

function serializeProject(project: StudioProject) {
  return JSON.stringify(project).replace(/</g, "\\u003c");
}

export function buildStandaloneGameHtml(project: StudioProject) {
  const serializedProject = serializeProject(project);

  return `<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${project.title}</title>
    <style>
      :root {
        color-scheme: dark;
        --bg: #050b15;
        --panel: rgba(10, 18, 35, 0.8);
        --text: #edf3ff;
        --muted: #9fb1cd;
        --accent: #7ce0ff;
        --accent-soft: #85f4c6;
        --line: rgba(156, 193, 255, 0.2);
      }

      * { box-sizing: border-box; }
      body {
        margin: 0;
        min-height: 100vh;
        font-family: "Segoe UI", "PingFang SC", sans-serif;
        color: var(--text);
        background:
          radial-gradient(circle at top, rgba(124, 224, 255, 0.12), transparent 28%),
          linear-gradient(180deg, #07111f 0%, #050b15 100%);
      }

      .shell {
        width: min(1180px, calc(100vw - 28px));
        margin: 0 auto;
        padding: 24px 0 56px;
      }

      .header,
      .stage,
      .layout {
        display: grid;
        gap: 18px;
      }

      .header {
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: end;
      }

      .pill,
      .button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-height: 42px;
        padding: 0 14px;
        border-radius: 999px;
        border: 1px solid var(--line);
      }

      .button {
        background: linear-gradient(135deg, rgba(124, 224, 255, 0.22), rgba(133, 244, 198, 0.18));
        color: var(--text);
        cursor: pointer;
      }

      .layout {
        grid-template-columns: minmax(0, 1.3fr) minmax(280px, 0.7fr);
        margin-top: 20px;
      }

      .stage {
        min-height: 720px;
        border-radius: 28px;
        overflow: hidden;
        padding: 24px;
        background-size: cover;
        background-position: center;
        border: 1px solid var(--line);
        position: relative;
      }

      .stage::before {
        content: "";
        position: absolute;
        inset: 0;
        background:
          linear-gradient(180deg, rgba(4, 8, 16, 0.1), rgba(4, 8, 16, 0.8)),
          linear-gradient(90deg, rgba(4, 8, 16, 0.18), transparent 46%);
      }

      .stage > * { position: relative; z-index: 1; }

      .topline,
      .meta {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        align-items: center;
      }

      .portraits {
        display: flex;
        align-items: flex-end;
        gap: 16px;
        min-height: 360px;
        margin-top: auto;
      }

      .portrait {
        width: min(32vw, 260px);
        aspect-ratio: 4 / 5;
        border-radius: 24px;
        border: 1px solid rgba(255,255,255,.08);
        background-size: cover;
        background-position: center;
        box-shadow: 0 18px 48px rgba(0,0,0,.24);
      }

      .panel,
      .sidebar {
        border-radius: 24px;
        border: 1px solid var(--line);
        background: var(--panel);
        backdrop-filter: blur(14px);
      }

      .panel {
        padding: 22px;
      }

      .sidebar {
        padding: 22px;
        display: grid;
        gap: 16px;
      }

      .block {
        display: grid;
        gap: 12px;
      }

      .muted {
        color: var(--muted);
        line-height: 1.65;
      }

      .actions,
      .options {
        display: flex;
        flex-wrap: wrap;
        gap: 10px;
        margin-top: 16px;
      }

      .options {
        flex-direction: column;
      }

      .option {
        width: 100%;
        justify-content: flex-start;
        background: rgba(255,255,255,.02);
      }

      .progress {
        width: 100%;
        height: 10px;
        border-radius: 999px;
        overflow: hidden;
        background: rgba(255,255,255,.08);
      }

      .progress > span {
        display: block;
        height: 100%;
        width: 0;
        background: linear-gradient(90deg, var(--accent), var(--accent-soft));
      }

      @media (max-width: 900px) {
        .layout,
        .header {
          grid-template-columns: 1fr;
        }

        .stage {
          min-height: 580px;
        }
      }
    </style>
  </head>
  <body>
    <main class="shell">
      <section class="header">
        <div>
          <div class="muted">Standalone Game Export</div>
          <h1>${project.title}</h1>
        </div>
        <button class="button" id="restartButton" type="button">重新开始</button>
      </section>

      <section class="layout">
        <section class="stage" id="stage">
          <div class="topline">
            <span class="pill" id="sceneLabel">Scene</span>
            <span class="pill" id="nodeType">story</span>
          </div>
          <div class="portraits" id="portraits"></div>
          <article class="panel" id="contentPanel"></article>
        </section>

        <aside class="sidebar">
          <section class="block">
            <div class="muted">当前节点</div>
            <strong id="nodeTitle">-</strong>
            <div class="muted" id="nodeId">-</div>
          </section>
          <section class="block">
            <div class="muted">最近路径</div>
            <div id="historyList" class="muted"></div>
          </section>
          <section class="block">
            <div class="muted">QTE 状态</div>
            <div class="progress"><span id="qteFill"></span></div>
            <div class="muted" id="qteMeta">等待进入 QTE</div>
          </section>
        </aside>
      </section>
    </main>

    <script>
      const project = ${serializedProject};
      const nodeMap = Object.fromEntries(project.nodes.map((node) => [node.id, node]));
      const characterMap = Object.fromEntries(project.characters.map((character) => [character.id, character]));
      let currentNodeId = project.entryNodeId;
      let history = [project.entryNodeId];
      let qteTimer = null;
      let qteClicks = 0;
      let qteResolved = false;

      const stage = document.getElementById("stage");
      const sceneLabel = document.getElementById("sceneLabel");
      const nodeType = document.getElementById("nodeType");
      const nodeTitle = document.getElementById("nodeTitle");
      const nodeId = document.getElementById("nodeId");
      const portraits = document.getElementById("portraits");
      const contentPanel = document.getElementById("contentPanel");
      const historyList = document.getElementById("historyList");
      const qteFill = document.getElementById("qteFill");
      const qteMeta = document.getElementById("qteMeta");
      const restartButton = document.getElementById("restartButton");

      function renderHistory() {
        historyList.innerHTML = history.slice(-6).map((id) => {
          const node = nodeMap[id];
          return "<div>" + (node ? node.title : id) + " · " + id + "</div>";
        }).join("");
      }

      function jumpTo(nodeIdValue) {
        currentNodeId = nodeIdValue;
        history.push(nodeIdValue);
        render();
      }

      function stopQte() {
        if (qteTimer) {
          window.clearInterval(qteTimer);
          qteTimer = null;
        }
        qteClicks = 0;
        qteResolved = false;
        qteFill.style.width = "0%";
        qteMeta.textContent = "等待进入 QTE";
      }

      function renderPortraits(node) {
        portraits.innerHTML = "";
        node.characterIds.slice(0, 2).forEach((characterId) => {
          const character = characterMap[characterId];
          if (!character || !character.portraitImage) return;
          const card = document.createElement("div");
          card.className = "portrait";
          card.style.backgroundImage = "url(" + character.portraitImage + ")";
          portraits.appendChild(card);
        });
      }

      function renderStoryNode(node) {
        const speaker = node.speakerId ? characterMap[node.speakerId] : null;
        contentPanel.innerHTML = [
          "<div class=\\"meta\\"><strong>" + (speaker ? speaker.name : "旁白") + "</strong><span>" + node.summary + "</span></div>",
          "<p class=\\"muted\\">" + node.text + "</p>",
          node.nextNodeId ? "<div class=\\"actions\\"><button class=\\"button\\" id=\\"nextButton\\" type=\\"button\\">继续</button></div>" : ""
        ].join("");

        if (node.nextNodeId) {
          document.getElementById("nextButton").addEventListener("click", () => jumpTo(node.nextNodeId));
        }
      }

      function renderBranchNode(node) {
        contentPanel.innerHTML = [
          "<div class=\\"meta\\"><strong>" + node.title + "</strong><span>分支选择</span></div>",
          "<p class=\\"muted\\">" + node.text + "</p>",
          "<div class=\\"options\\" id=\\"optionList\\"></div>"
        ].join("");
        const optionList = document.getElementById("optionList");
        node.options.forEach((option) => {
          const button = document.createElement("button");
          button.className = "button option";
          button.type = "button";
          button.innerHTML = "<strong>" + option.label + "</strong><span style=\\"margin-left:10px;color:var(--muted)\\">" + option.detail + "</span>";
          button.addEventListener("click", () => jumpTo(option.targetNodeId));
          optionList.appendChild(button);
        });
      }

      function renderEndingNode(node) {
        contentPanel.innerHTML = [
          "<div class=\\"meta\\"><strong>" + node.title + "</strong><span>" + (node.endingLabel || "结局") + "</span></div>",
          "<p class=\\"muted\\">" + node.text + "</p>",
          "<div class=\\"actions\\"><button class=\\"button\\" id=\\"restartInner\\" type=\\"button\\">重新开始</button></div>"
        ].join("");
        document.getElementById("restartInner").addEventListener("click", restart);
      }

      function renderQteNode(node) {
        contentPanel.innerHTML = [
          "<div class=\\"meta\\"><strong>" + node.title + "</strong><span>QTE</span></div>",
          "<p class=\\"muted\\">" + node.text + "</p>",
          "<div class=\\"actions\\"><button class=\\"button\\" id=\\"qteButton\\" type=\\"button\\">快速点击</button></div>"
        ].join("");
        const qteButton = document.getElementById("qteButton");
        qteButton.addEventListener("click", () => {
          if (qteResolved) return;
          qteClicks += 1;
          const progress = Math.min((qteClicks / node.qte.targetClicks) * 100, 100);
          qteFill.style.width = progress + "%";
          qteMeta.textContent = "点击进度 " + qteClicks + " / " + node.qte.targetClicks;
          if (qteClicks >= node.qte.targetClicks) {
            qteResolved = true;
            stopQte();
            jumpTo(node.qte.successNodeId);
          }
        });

        const startedAt = Date.now();
        qteMeta.textContent = node.qte.prompt;

        qteTimer = window.setInterval(() => {
          const elapsed = Date.now() - startedAt;
          const remaining = Math.max(node.qte.durationMs - elapsed, 0);
          qteMeta.textContent = node.qte.prompt + " · 剩余 " + Math.ceil(remaining / 1000) + "s";
          if (remaining === 0 && !qteResolved) {
            qteResolved = true;
            stopQte();
            jumpTo(node.qte.failureNodeId);
          }
        }, 100);
      }

      function restart() {
        stopQte();
        history = [project.entryNodeId];
        currentNodeId = project.entryNodeId;
        render();
      }

      function render() {
        stopQte();
        const node = nodeMap[currentNodeId];
        stage.style.backgroundImage = node.sceneImage ? "url(" + node.sceneImage + ")" : "";
        sceneLabel.textContent = node.sceneTitle;
        nodeType.textContent = node.type;
        nodeTitle.textContent = node.title;
        nodeId.textContent = node.id;
        renderPortraits(node);
        renderHistory();

        if (node.type === "story") renderStoryNode(node);
        if (node.type === "branch") renderBranchNode(node);
        if (node.type === "qte") renderQteNode(node);
        if (node.type === "ending") renderEndingNode(node);
      }

      restartButton.addEventListener("click", restart);
      render();
    </script>
  </body>
</html>`;
}
