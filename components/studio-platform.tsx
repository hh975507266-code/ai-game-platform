"use client";

import type { ChangeEvent } from "react";
import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_IMAGE_SETTINGS,
  DEFAULT_TEXT_SETTINGS,
  DEFAULT_UPLOADED_FILE_NAME,
  clearPersistedWorkspace,
  derivePipelineFromProject,
  mergeImageSettings,
  mergeTextSettings,
  readPersistedWorkspace,
  sanitizeProjectForPersistence,
  savePersistedWorkspace
} from "@/lib/studio-defaults";
import { buildStandaloneGameHtml } from "@/lib/export-game-html";
import {
  apiTemplates,
  buildStoryTreeWithLongcat,
  generateCharacterPortraitsWithSeedream,
  generateSceneImagesWithSeedream,
  mockBuildStoryTree,
  mockGenerateCharacterPortraits,
  mockGenerateSceneImages,
  mockParseCharacters,
  parseCharactersWithLongcat
} from "@/lib/mock-ai";
import { GamePlayer } from "@/components/game-player";
import type {
  CharacterProfile,
  ImageModelSettings,
  PipelineState,
  StoryNode,
  StudioProject,
  TextModelSettings
} from "@/types/studio";

const defaultScript = `【项目标题】午夜图书馆

林澈：图书馆应该在两小时前就熄灯了，可最深处的阅览区还亮着一盏冷白色的灯。

顾言：我查过档案，这里七年前封馆过一次。有人在刻意抹掉那段记录。

他们沿着回声走廊继续深入，墙面上的旧广播忽然自动响起，像是在提醒他们立刻离开。

一排被锁死的书架后方传来金属摩擦声，尘封的暗门缓缓打开，里面是从未出现在平面图上的隐藏密室。

房间中央的装置开始闪烁红光，倒计时滚动。只要再晚一步，所有证据都会被抹除。`;

const initialProject: StudioProject = {
  title: "午夜图书馆",
  scriptText: defaultScript,
  characters: [],
  nodes: [],
  entryNodeId: ""
};

const initialPipeline: PipelineState = derivePipelineFromProject(initialProject);
const initialTextSettings: TextModelSettings = DEFAULT_TEXT_SETTINGS;
const initialImageSettings: ImageModelSettings = DEFAULT_IMAGE_SETTINGS;
const startupLog = [
  "工作台已就绪，当前使用内置示例剧本。",
  "默认已启用豆包与 Seedream，设置会自动保存在本机浏览器。"
];

type StepKey = keyof PipelineState;

function getTextProviderLabel(provider: TextModelSettings["provider"]) {
  if (provider === "doubao") {
    return "豆包";
  }

  if (provider === "longcat") {
    return "LongCat";
  }

  return "Mock";
}

const stepDefinitions: Array<{
  key: StepKey;
  title: string;
  detail: string;
}> = [
  {
    key: "script",
    title: "上传剧本",
    detail: "读取 txt / md / markdown / docx 内容并注入工作台"
  },
  {
    key: "characters",
    title: "解析角色",
    detail: "调用文本模型返回角色卡"
  },
  {
    key: "portraits",
    title: "生成角色图",
    detail: "按 prompt 生成角色立绘"
  },
  {
    key: "story",
    title: "生成剧情树",
    detail: "拆分节点、分支、QTE、结局"
  },
  {
    key: "scenes",
    title: "生成场景图",
    detail: "按节点场景返回背景图"
  },
  {
    key: "export",
    title: "导出 HTML",
    detail: "输出独立可玩的网页文件"
  }
];

function downloadTextFile(fileName: string, content: string) {
  const blob = new Blob([content], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

function fileSafeName(input: string) {
  return input
    .trim()
    .replace(/[^\u4e00-\u9fa5a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
}

async function readScriptFile(file: File) {
  const lowerName = file.name.toLowerCase();

  if (
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".md") ||
    lowerName.endsWith(".markdown")
  ) {
    return file.text();
  }

  if (lowerName.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    const arrayBuffer = await file.arrayBuffer();
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value.trim();
  }

  if (lowerName.endsWith(".doc")) {
    throw new Error("旧版 .doc 格式暂不支持，请先另存为 .docx。");
  }

  throw new Error("暂只支持 .txt、.md、.markdown、.docx 文件。");
}

export function StudioPlatform() {
  const [project, setProject] = useState<StudioProject>(initialProject);
  const [pipeline, setPipeline] = useState<PipelineState>(initialPipeline);
  const [uploadedFileName, setUploadedFileName] = useState(DEFAULT_UPLOADED_FILE_NAME);
  const [activityLog, setActivityLog] = useState<string[]>(startupLog);
  const [activeError, setActiveError] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState<string>("");
  const [textSettings, setTextSettings] =
    useState<TextModelSettings>(initialTextSettings);
  const [imageSettings, setImageSettings] =
    useState<ImageModelSettings>(initialImageSettings);
  const hasHydratedWorkspace = useRef(false);

  function addLog(message: string) {
    const timestamp = new Date().toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });
    setActivityLog((previous) => [`${timestamp} · ${message}`, ...previous].slice(0, 12));
  }

  function updateStage(stage: StepKey, status: PipelineState[StepKey]) {
    setPipeline((previous) => ({
      ...previous,
      [stage]: status
    }));
  }

  function handleProjectTitleChange(nextTitle: string) {
    setProject((previous) => ({
      ...previous,
      title: nextTitle
    }));
  }

  function updateTextSettings(patch: Partial<TextModelSettings>) {
    setTextSettings((previous) => ({
      ...previous,
      ...patch
    }));
  }

  function updateImageSettings(patch: Partial<ImageModelSettings>) {
    setImageSettings((previous) => ({
      ...previous,
      ...patch
    }));
  }

  function normalizeRuntimeError(
    error: unknown,
    providerLabel: string,
    fallbackMessage: string
  ) {
    if (error instanceof Error) {
      if (error.message.includes("Failed to fetch")) {
        return `${providerLabel} 请求失败，浏览器可能被跨域或网络策略拦截。`;
      }

      return error.message;
    }

    return fallbackMessage;
  }

  useEffect(() => {
    const restored = readPersistedWorkspace();

    if (restored) {
      setProject(restored.project);
      setPipeline(derivePipelineFromProject(restored.project));
      setUploadedFileName(restored.uploadedFileName);
      setTextSettings(mergeTextSettings(restored.textSettings));
      setImageSettings(mergeImageSettings(restored.imageSettings));
      setActivityLog((previous) => [
        "已从本机浏览器恢复上次工作区。",
        ...previous
      ].slice(0, 12));
    }

    hasHydratedWorkspace.current = true;
  }, []);

  useEffect(() => {
    if (!hasHydratedWorkspace.current) {
      return;
    }

    savePersistedWorkspace({
      version: 2,
      project: sanitizeProjectForPersistence(project),
      uploadedFileName,
      textSettings,
      imageSettings
    });
  }, [project, uploadedFileName, textSettings, imageSettings]);

  function handleScriptChange(nextText: string) {
    setProject((previous) => ({
      ...previous,
      scriptText: nextText,
      characters: [],
      nodes: [],
      entryNodeId: ""
    }));
    setPipeline({
      ...initialPipeline,
      script: "done"
    });
    setActiveError(null);
  }

  async function handleFileUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      return;
    }

    try {
      const text = await readScriptFile(file);
      const title =
        file.name.replace(/\.(txt|md|markdown|docx)$/i, "") || "AI 游戏项目";

      if (!text.trim()) {
        throw new Error("文件读取成功，但内容为空。");
      }

      setUploadedFileName(file.name);
      setProject({
        title,
        scriptText: text,
        characters: [],
        nodes: [],
        entryNodeId: ""
      });
      setPipeline({
        ...initialPipeline,
        script: "done"
      });
      setActiveError(null);
      addLog(`已载入剧本文件 ${file.name}。`);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "剧本文件读取失败。";
      setActiveError(message);
      addLog(`文件读取失败：${message}`);
    } finally {
      event.target.value = "";
    }
  }

  async function parseCharactersStep(sourceProject = project) {
    if (!sourceProject.scriptText.trim()) {
      throw new Error("请先上传或粘贴剧本文本。");
    }

    setBusyLabel("正在解析角色信息...");
    updateStage("characters", "working");
    setActiveError(null);

    try {
      let characters: CharacterProfile[];
      let providerUsed = getTextProviderLabel(textSettings.provider);

      if (textSettings.provider !== "mock") {
        try {
          characters = await parseCharactersWithLongcat(
            sourceProject.scriptText,
            textSettings
          );
        } catch (error) {
          const providerLabel = getTextProviderLabel(textSettings.provider);
          const message = normalizeRuntimeError(
            error,
            providerLabel,
            `${providerLabel} 角色解析失败。`
          );
          addLog(`${providerLabel} 角色解析失败，已自动回退到 Mock：${message}`);
          characters = await mockParseCharacters(sourceProject.scriptText);
          providerUsed = "Mock 回退";
        }
      } else {
        characters = await mockParseCharacters(sourceProject.scriptText);
      }

      const nextProject = {
        ...sourceProject,
        characters
      };
      setProject(nextProject);
      updateStage("characters", "done");
      addLog(`角色解析完成，共识别 ${characters.length} 个角色。来源：${providerUsed}。`);
      return nextProject;
    } catch (error) {
      updateStage("characters", "error");
      const message = error instanceof Error ? error.message : "角色解析失败。";
      setActiveError(message);
      addLog(message);
      throw error;
    } finally {
      setBusyLabel("");
    }
  }

  async function generatePortraitsStep(sourceProject = project) {
    let nextProject = sourceProject;

    if (nextProject.characters.length === 0) {
      nextProject = await parseCharactersStep(nextProject);
    }

    setBusyLabel("正在生成角色立绘...");
    updateStage("portraits", "working");
    setActiveError(null);

    try {
      let characters: CharacterProfile[];
      let providerUsed = imageSettings.provider === "seedream" ? "Seedream" : "Mock";

      if (imageSettings.provider === "seedream") {
        try {
          characters = await generateCharacterPortraitsWithSeedream(
            nextProject.characters,
            imageSettings
          );
        } catch (error) {
          const message = normalizeRuntimeError(
            error,
            "Seedream",
            "Seedream 角色图生成失败。"
          );
          addLog(`Seedream 角色图生成失败，已自动回退到 Mock：${message}`);
          characters = await mockGenerateCharacterPortraits(nextProject.characters);
          providerUsed = "Mock 回退";
        }
      } else {
        characters = await mockGenerateCharacterPortraits(nextProject.characters);
      }

      nextProject = {
        ...nextProject,
        characters
      };
      setProject(nextProject);
      updateStage("portraits", "done");
      addLog(`角色立绘已生成。来源：${providerUsed}。`);
      return nextProject;
    } catch (error) {
      updateStage("portraits", "error");
      const message = normalizeRuntimeError(
        error,
        "Seedream",
        "角色立绘生成失败。"
      );
      setActiveError(message);
      addLog(message);
      throw error;
    } finally {
      setBusyLabel("");
    }
  }

  async function buildStoryTreeStep(sourceProject = project) {
    let nextProject = sourceProject;

    if (nextProject.characters.length === 0) {
      nextProject = await parseCharactersStep(nextProject);
    }

    setBusyLabel("正在拆解剧情树...");
    updateStage("story", "working");
    setActiveError(null);

    try {
      let generatedProject: StudioProject;
      let providerUsed = getTextProviderLabel(textSettings.provider);

      if (textSettings.provider !== "mock") {
        try {
          generatedProject = await buildStoryTreeWithLongcat(
            nextProject.scriptText,
            nextProject.characters,
            textSettings,
            nextProject.title
          );
        } catch (error) {
          const providerLabel = getTextProviderLabel(textSettings.provider);
          const message = normalizeRuntimeError(
            error,
            providerLabel,
            `${providerLabel} 剧情树生成失败。`
          );
          addLog(`${providerLabel} 剧情树生成失败，已自动回退到 Mock：${message}`);
          generatedProject = await mockBuildStoryTree(
            nextProject.scriptText,
            nextProject.characters
          );
          providerUsed = "Mock 回退";
        }
      } else {
        generatedProject = await mockBuildStoryTree(
          nextProject.scriptText,
          nextProject.characters
        );
      }

      nextProject = {
        ...generatedProject,
        title: nextProject.title
      };
      setProject(nextProject);
      updateStage("story", "done");
      addLog(`剧情树生成完成，共输出 ${nextProject.nodes.length} 个节点。来源：${providerUsed}。`);
      return nextProject;
    } catch (error) {
      updateStage("story", "error");
      const message = error instanceof Error ? error.message : "剧情树生成失败。";
      setActiveError(message);
      addLog(message);
      throw error;
    } finally {
      setBusyLabel("");
    }
  }

  async function generateSceneImagesStep(sourceProject = project) {
    let nextProject = sourceProject;

    if (nextProject.nodes.length === 0) {
      nextProject = await buildStoryTreeStep(nextProject);
    }

    setBusyLabel("正在生成场景图...");
    updateStage("scenes", "working");
    setActiveError(null);

    try {
      let nodes: StoryNode[];
      let providerUsed = imageSettings.provider === "seedream" ? "Seedream" : "Mock";

      if (imageSettings.provider === "seedream") {
        try {
          nodes = await generateSceneImagesWithSeedream(
            nextProject.nodes,
            imageSettings
          );
        } catch (error) {
          const message = normalizeRuntimeError(
            error,
            "Seedream",
            "Seedream 场景图生成失败。"
          );
          addLog(`Seedream 场景图生成失败，已自动回退到 Mock：${message}`);
          nodes = await mockGenerateSceneImages(nextProject.nodes);
          providerUsed = "Mock 回退";
        }
      } else {
        nodes = await mockGenerateSceneImages(nextProject.nodes);
      }

      nextProject = {
        ...nextProject,
        nodes
      };
      setProject(nextProject);
      updateStage("scenes", "done");
      addLog(`场景图生成完成。来源：${providerUsed}。`);
      return nextProject;
    } catch (error) {
      updateStage("scenes", "error");
      const message = normalizeRuntimeError(
        error,
        "Seedream",
        "场景图生成失败。"
      );
      setActiveError(message);
      addLog(message);
      throw error;
    } finally {
      setBusyLabel("");
    }
  }

  async function runFullPipeline() {
    try {
      let nextProject = await parseCharactersStep(project);
      nextProject = await generatePortraitsStep(nextProject);
      nextProject = await buildStoryTreeStep(nextProject);
      await generateSceneImagesStep(nextProject);
    } catch {
      // Errors are already handled in each step.
    }
  }

  async function exportStandaloneHtml() {
    if (project.nodes.length === 0 || !project.nodes.some((node) => node.sceneImage)) {
      setActiveError("请先生成剧情树和场景图，再导出独立 HTML。");
      updateStage("export", "error");
      return;
    }

    updateStage("export", "working");
    setBusyLabel("正在导出独立 HTML...");
    setActiveError(null);

    try {
      const html = buildStandaloneGameHtml(project);
      downloadTextFile(
        `${fileSafeName(project.title || "ai-game-export") || "ai-game-export"}.html`,
        html
      );
      updateStage("export", "done");
      addLog("独立 HTML 导出完成。");
    } catch (error) {
      updateStage("export", "error");
      const message = error instanceof Error ? error.message : "HTML 导出失败。";
      setActiveError(message);
      addLog(message);
    } finally {
      setBusyLabel("");
    }
  }

  function restoreDefaultProviders() {
    setTextSettings(DEFAULT_TEXT_SETTINGS);
    setImageSettings(DEFAULT_IMAGE_SETTINGS);
    setActiveError(null);
    addLog("已恢复默认模型配置。");
  }

  function resetWorkspace() {
    clearPersistedWorkspace();
    setProject(initialProject);
    setPipeline(initialPipeline);
    setUploadedFileName(DEFAULT_UPLOADED_FILE_NAME);
    setTextSettings(DEFAULT_TEXT_SETTINGS);
    setImageSettings(DEFAULT_IMAGE_SETTINGS);
    setActivityLog(startupLog);
    setActiveError(null);
    setBusyLabel("");
  }

  const uniqueScenes: StoryNode[] = [];
  const seenSceneKeys = new Set<string>();

  project.nodes.forEach((node) => {
    const key = node.scenePrompt;

    if (!seenSceneKeys.has(key)) {
      uniqueScenes.push(node);
      seenSceneKeys.add(key);
    }
  });

  const columns = Array.from(
    { length: Math.max(...project.nodes.map((node) => node.level), 0) + 1 },
    (_, level) => project.nodes.filter((node) => node.level === level)
  );

  return (
    <main className="studio-page">
      <section className="studio-hero">
        <div className="studio-hero-copy">
          <p className="eyebrow">Front-end Only AI Game Studio</p>
          <h1>纯前端 AI 游戏自动化生产平台</h1>
          <p className="hero-text">
            上传 txt、Markdown 或 docx 剧本后，前端会直接调用默认接入的豆包与
            Seedream，完成角色解析、角色图生成、剧情树构建、场景图生成，并导出一个独立可玩的
            HTML 游戏文件。
          </p>
          <div className="actions">
            <button
              className="button button-primary"
              onClick={runFullPipeline}
              type="button"
            >
              完整生成
            </button>
            <button
              className="button button-secondary"
              onClick={exportStandaloneHtml}
              type="button"
            >
              导出独立 HTML
            </button>
          </div>
          <div className="studio-inline-meta">
            <span className="pill">纯前端</span>
            <span className="pill">默认接入 API</span>
            <span className="pill">本地自动保存</span>
          </div>
        </div>

        <div className="studio-stats">
          <div className="metric-card">
            <span className="metric-label">角色数</span>
            <strong>{project.characters.length}</strong>
          </div>
          <div className="metric-card">
            <span className="metric-label">剧情节点</span>
            <strong>{project.nodes.length}</strong>
          </div>
          <div className="metric-card">
            <span className="metric-label">场景数</span>
            <strong>{uniqueScenes.length}</strong>
          </div>
          <div className="metric-card">
            <span className="metric-label">当前剧本</span>
            <strong>{uploadedFileName}</strong>
          </div>
        </div>
      </section>

      <section className="studio-grid">
        <div className="studio-stack">
          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Step 1</p>
                <h2>上传与编辑剧本</h2>
              </div>
              <label className="studio-upload">
                上传剧本文件
                <input
                  accept=".txt,.md,.markdown,.docx,text/plain,text/markdown,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  onChange={handleFileUpload}
                  type="file"
                />
              </label>
            </div>

            <div className="studio-fields">
              <label className="studio-field">
                <span>项目标题</span>
                <input
                  onChange={(event) => handleProjectTitleChange(event.target.value)}
                  type="text"
                  value={project.title}
                />
              </label>

              <div className="studio-file-meta">
                <span className="section-kicker">Current Script</span>
                <strong>{uploadedFileName}</strong>
                <span>{project.scriptText.length} 字符 · 支持 txt / md / docx</span>
              </div>
            </div>

            <label className="studio-field studio-field-full">
              <span>剧本文本</span>
              <textarea
                className="studio-script-area"
                onChange={(event) => handleScriptChange(event.target.value)}
                value={project.scriptText}
              />
            </label>
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">LLM Settings</p>
                <h2>豆包文本模型接入</h2>
              </div>
            </div>

            <div className="studio-fields">
              <label className="studio-field">
                <span>文本生成来源</span>
                <select
                  className="studio-select"
                  onChange={(event) =>
                    updateTextSettings({
                      provider: event.target.value as TextModelSettings["provider"]
                    })
                  }
                  value={textSettings.provider}
                >
                  <option value="doubao">豆包（默认）</option>
                  <option value="longcat">LongCat（兼容旧配置）</option>
                  <option value="mock">Mock</option>
                </select>
              </label>

              <label className="studio-field">
                <span>模型名</span>
                <input
                  onChange={(event) => updateTextSettings({ model: event.target.value })}
                  type="text"
                  value={textSettings.model}
                />
              </label>
            </div>

            <div className="studio-fields">
              <label className="studio-field">
                <span>豆包 Endpoint</span>
                <input
                  onChange={(event) =>
                    updateTextSettings({ endpoint: event.target.value })
                  }
                  type="text"
                  value={textSettings.endpoint}
                />
              </label>

              <label className="studio-field">
                <span>API Key（默认已填充，并自动保存在本机浏览器）</span>
                <input
                  autoComplete="off"
                  onChange={(event) => updateTextSettings({ apiKey: event.target.value })}
                  placeholder="豆包 API Key"
                  type="password"
                  value={textSettings.apiKey}
                />
              </label>
            </div>

            <div className="studio-fields">
              <label className="studio-field">
                <span>temperature</span>
                <input
                  max="1.5"
                  min="0"
                  onChange={(event) =>
                    updateTextSettings({
                      temperature: Number(event.target.value) || 0
                    })
                  }
                  step="0.05"
                  type="number"
                  value={textSettings.temperature}
                />
              </label>

              <label className="studio-field">
                <span>max_tokens</span>
                <input
                  min="256"
                  onChange={(event) =>
                    updateTextSettings({
                      maxTokens: Number(event.target.value) || 4096
                    })
                  }
                  step="256"
                  type="number"
                  value={textSettings.maxTokens}
                />
              </label>
            </div>

            <div className="studio-note">
              豆包目前接入文本理解步骤：角色解析、剧情树生成。请求失败时会自动回退到 Mock，
              保证工作流不会因为一次脏响应直接中断。
            </div>
            <div className="studio-note studio-note-warning">
              这是纯前端直连方案，浏览器网络面板中可以看到请求。本版本会把模型配置缓存到本机浏览器，
              方便你反复测试。
            </div>
            <div className="studio-inline-actions">
              <button
                className="button button-secondary"
                onClick={restoreDefaultProviders}
                type="button"
              >
                恢复默认模型配置
              </button>
              <button
                className="button button-secondary"
                onClick={resetWorkspace}
                type="button"
              >
                清空本地缓存
              </button>
            </div>
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Image Settings</p>
                <h2>Seedream 生图接入</h2>
              </div>
            </div>

            <div className="studio-fields">
              <label className="studio-field">
                <span>图像生成来源</span>
                <select
                  className="studio-select"
                  onChange={(event) =>
                    updateImageSettings({
                      provider: event.target.value as ImageModelSettings["provider"]
                    })
                  }
                  value={imageSettings.provider}
                >
                  <option value="seedream">Seedream 4.0（默认）</option>
                  <option value="mock">Mock</option>
                </select>
              </label>

              <label className="studio-field">
                <span>模型 ID</span>
                <input
                  onChange={(event) => updateImageSettings({ model: event.target.value })}
                  type="text"
                  value={imageSettings.model}
                />
              </label>
            </div>

            <div className="studio-fields">
              <label className="studio-field">
                <span>Seedream Endpoint</span>
                <input
                  onChange={(event) =>
                    updateImageSettings({ endpoint: event.target.value })
                  }
                  type="text"
                  value={imageSettings.endpoint}
                />
              </label>

              <label className="studio-field">
                <span>API Key（默认已填充，并自动保存在本机浏览器）</span>
                <input
                  autoComplete="off"
                  onChange={(event) =>
                    updateImageSettings({ apiKey: event.target.value })
                  }
                  placeholder="Seedream / Ark API Key"
                  type="password"
                  value={imageSettings.apiKey}
                />
              </label>
            </div>

            <div className="studio-fields">
              <label className="studio-field">
                <span>角色图尺寸</span>
                <input
                  onChange={(event) =>
                    updateImageSettings({ portraitSize: event.target.value })
                  }
                  type="text"
                  value={imageSettings.portraitSize}
                />
              </label>

              <label className="studio-field">
                <span>场景图尺寸</span>
                <input
                  onChange={(event) =>
                    updateImageSettings({ sceneSize: event.target.value })
                  }
                  type="text"
                  value={imageSettings.sceneSize}
                />
              </label>
            </div>

            <div className="studio-fields">
              <label className="studio-field">
                <span>response_format</span>
                <select
                  className="studio-select"
                  onChange={(event) =>
                    updateImageSettings({
                      responseFormat: event.target.value as ImageModelSettings["responseFormat"]
                    })
                  }
                  value={imageSettings.responseFormat}
                >
                  <option value="url">url</option>
                  <option value="b64_json">b64_json</option>
                </select>
              </label>

              <label className="studio-field">
                <span>并发数</span>
                <input
                  min="1"
                  onChange={(event) =>
                    updateImageSettings({
                      concurrency: Number(event.target.value) || 1
                    })
                  }
                  step="1"
                  type="number"
                  value={imageSettings.concurrency}
                />
              </label>
            </div>

            <label className="studio-checkbox">
              <input
                checked={imageSettings.watermark}
                onChange={(event) =>
                  updateImageSettings({ watermark: event.target.checked })
                }
                type="checkbox"
              />
              <span>保留水印</span>
            </label>

            <div className="studio-note">
              角色图和场景图都可以切到 Seedream 4.0。请求失败时会自动回退到 Mock，占位图仍然能继续跑通整条流程。
            </div>
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Pipeline</p>
                <h2>自动化生产流程</h2>
              </div>
              <div className="studio-busy">{busyLabel || "等待执行"}</div>
            </div>

            <div className="studio-step-grid">
              {stepDefinitions.map((step) => (
                <div className="studio-step-card" key={step.key}>
                  <div className="studio-step-topline">
                    <strong>{step.title}</strong>
                    <span className={`status-pill status-${pipeline[step.key]}`}>
                      {pipeline[step.key]}
                    </span>
                  </div>
                  <p>
                    {step.key === "characters" || step.key === "story"
                      ? `${step.detail} · ${getTextProviderLabel(textSettings.provider)}`
                      : step.key === "portraits" || step.key === "scenes"
                        ? `${step.detail} · ${imageSettings.provider === "seedream" ? "Seedream" : "Mock"}`
                      : step.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="actions">
              <button
                className="button button-secondary"
                onClick={() => {
                  void parseCharactersStep();
                }}
                type="button"
              >
                解析角色
              </button>
              <button
                className="button button-secondary"
                onClick={() => {
                  void generatePortraitsStep();
                }}
                type="button"
              >
                生成角色图
              </button>
              <button
                className="button button-secondary"
                onClick={() => {
                  void buildStoryTreeStep();
                }}
                type="button"
              >
                生成剧情树
              </button>
              <button
                className="button button-secondary"
                onClick={() => {
                  void generateSceneImagesStep();
                }}
                type="button"
              >
                生成场景图
              </button>
            </div>

            <div className="studio-note">
              当前工作台会自动保存剧本、模型配置和可恢复的项目状态。外部 API 超时、限流或返回脏数据时，
              会优先自动回退到 Mock，避免整页直接报错。
            </div>
            {activeError ? <div className="studio-error">{activeError}</div> : null}
          </article>

          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Live Log</p>
                <h2>运行记录</h2>
              </div>
            </div>
            <div className="studio-log-list">
              {activityLog.map((item) => (
                <div className="studio-log-item" key={item}>
                  {item}
                </div>
              ))}
            </div>
          </article>
        </div>

        <div className="studio-stack">
          <article className="surface studio-panel">
            <div className="studio-panel-head">
              <div>
                <p className="section-kicker">Playable Preview</p>
                <h2>实时试玩区</h2>
              </div>
            </div>
            <GamePlayer project={project.nodes.length > 0 ? project : null} />
          </article>
        </div>
      </section>

      <section className="studio-sections">
        <article className="surface studio-panel">
          <div className="studio-panel-head">
            <div>
              <p className="section-kicker">Characters</p>
              <h2>角色解析与角色图</h2>
            </div>
          </div>

          {project.characters.length > 0 ? (
            <div className="character-grid">
              {project.characters.map((character) => (
                <div className="character-card" key={character.id}>
                  <div
                    className="character-art"
                    style={{
                      backgroundImage: character.portraitImage
                        ? `url(${character.portraitImage})`
                        : undefined
                    }}
                  />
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
                    <div className="code-block">
                      <code>{character.portraitPrompt}</code>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="studio-empty">
              还没有角色数据。先执行“解析角色”或“一键完整生成”。
            </div>
          )}
        </article>

        <article className="surface studio-panel">
          <div className="studio-panel-head">
            <div>
              <p className="section-kicker">Story Tree</p>
              <h2>剧情节点树</h2>
            </div>
          </div>

          {project.nodes.length > 0 ? (
            <div className="tree-board">
              {columns.map((nodes, level) => (
                <div className="tree-column" key={`level-${level}`}>
                  <div className="tree-level">Level {level}</div>
                  {nodes.map((node) => (
                    <div className="tree-node" key={node.id}>
                      <div className="studio-step-topline">
                        <strong>{node.title}</strong>
                        <span className={`status-pill status-${node.type}`}>
                          {node.type}
                        </span>
                      </div>
                      <p>{node.summary}</p>
                      <div className="tree-scene">{node.sceneTitle}</div>
                      {node.options?.length ? (
                        <div className="tree-option-list">
                          {node.options.map((option) => (
                            <div className="tree-option" key={option.id}>
                              <strong>{option.label}</strong>
                              <span>
                                {option.detail} → {option.targetNodeId}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {node.qte ? (
                        <div className="tree-option">
                          <strong>QTE</strong>
                          <span>
                            {node.qte.prompt} · {node.qte.targetClicks} 次点击 /{" "}
                            {node.qte.durationMs}ms
                          </span>
                        </div>
                      ) : null}
                      {node.nextNodeId ? (
                        <div className="tree-link">Next → {node.nextNodeId}</div>
                      ) : null}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="studio-empty">
              还没有剧情树。先执行“生成剧情树”。
            </div>
          )}
        </article>

        <article className="surface studio-panel">
          <div className="studio-panel-head">
            <div>
              <p className="section-kicker">Scenes</p>
              <h2>场景图资产</h2>
            </div>
          </div>

          {uniqueScenes.length > 0 ? (
            <div className="scene-grid">
              {uniqueScenes.map((node) => (
                <div className="scene-card" key={`${node.sceneTitle}-${node.id}`}>
                  <div
                    className="scene-art"
                    style={{
                      backgroundImage: node.sceneImage
                        ? `url(${node.sceneImage})`
                        : undefined
                    }}
                  />
                  <div className="scene-body">
                    <strong>{node.sceneTitle}</strong>
                    <p>{node.sceneDescription}</p>
                    <div className="code-block">
                      <code>{node.scenePrompt}</code>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="studio-empty">
              还没有场景图。先执行“生成场景图”。
            </div>
          )}
        </article>

        <article className="surface studio-panel">
          <div className="studio-panel-head">
            <div>
              <p className="section-kicker">API Format</p>
              <h2>你后续替换真实 API 的调用结构</h2>
            </div>
          </div>

          <div className="api-grid">
            {apiTemplates.map((item) => (
              <div className="api-card" key={item.id}>
                <div className="studio-step-topline">
                  <strong>{item.title}</strong>
                  <span className="status-pill status-done">{item.method}</span>
                </div>
                <p>{item.description}</p>
                <div className="api-endpoint">{item.endpoint}</div>
                <div className="code-block">
                  <code>
                    {JSON.stringify(
                      {
                        headers: item.headers,
                        request: item.request,
                        response: item.response
                      },
                      null,
                      2
                    )}
                  </code>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>
    </main>
  );
}
