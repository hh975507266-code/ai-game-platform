"use client";

import type { ChangeEvent, ReactNode } from "react";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState
} from "react";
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
import { readScriptFile } from "@/lib/read-script-file";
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
import {
  deriveRelationships,
  deriveSceneOutlines
} from "@/lib/studio-insights";
import type {
  ApiTemplate,
  CharacterProfile,
  CharacterRelationship,
  ImageModelSettings,
  PipelineState,
  SceneOutline,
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
  title: "新项目",
  scriptText: "",
  characters: [],
  nodes: [],
  entryNodeId: ""
};

const demoProject: StudioProject = {
  title: "午夜图书馆",
  scriptText: defaultScript,
  characters: [],
  nodes: [],
  entryNodeId: ""
};

const initialPipeline: PipelineState = derivePipelineFromProject(initialProject);

const startupLog = [
  "平台已就绪，当前为空白项目。",
  "默认接入豆包文本模型和 Seedream 图像接口。"
];

function getTextProviderLabel(provider: TextModelSettings["provider"]) {
  if (provider === "doubao") {
    return "豆包";
  }

  if (provider === "longcat") {
    return "LongCat";
  }

  return "Mock";
}

type StudioWorkspaceContextValue = {
  project: StudioProject;
  pipeline: PipelineState;
  uploadedFileName: string;
  activityLog: string[];
  activeError: string | null;
  busyLabel: string;
  textSettings: TextModelSettings;
  imageSettings: ImageModelSettings;
  sceneOutlines: SceneOutline[];
  relationships: CharacterRelationship[];
  apiTemplates: ApiTemplate[];
  hasRecoverableWorkspace: boolean;
  setProjectTitle: (title: string) => void;
  setScriptText: (scriptText: string) => void;
  handleFileUpload: (event: ChangeEvent<HTMLInputElement>) => Promise<void>;
  loadDemoProject: () => void;
  restoreSavedWorkspace: () => void;
  parseScript: () => Promise<StudioProject>;
  generatePortraits: (characterIds?: string[]) => Promise<StudioProject>;
  generateScenes: (nodeIds?: string[]) => Promise<StudioProject>;
  buildPlayableGame: () => Promise<StudioProject>;
  exportStandaloneHtml: () => Promise<void>;
  clearActiveError: () => void;
  restoreDefaultProviders: () => void;
  resetWorkspace: () => void;
  updateTextSettings: (patch: Partial<TextModelSettings>) => void;
  updateImageSettings: (patch: Partial<ImageModelSettings>) => void;
};

const StudioWorkspaceContext = createContext<StudioWorkspaceContextValue | null>(
  null
);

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

function mergeCharacters(
  currentCharacters: CharacterProfile[],
  updates: CharacterProfile[]
) {
  const updateMap = new Map(updates.map((character) => [character.id, character]));

  return currentCharacters.map((character) => updateMap.get(character.id) ?? character);
}

function mergeNodes(currentNodes: StoryNode[], updates: StoryNode[]) {
  const updateMap = new Map(updates.map((node) => [node.id, node]));

  return currentNodes.map((node) => updateMap.get(node.id) ?? node);
}

export function StudioWorkspaceProvider({
  children
}: {
  children: ReactNode;
}) {
  const [project, setProject] = useState<StudioProject>(initialProject);
  const [pipeline, setPipeline] = useState<PipelineState>(initialPipeline);
  const [uploadedFileName, setUploadedFileName] =
    useState(DEFAULT_UPLOADED_FILE_NAME);
  const [activityLog, setActivityLog] = useState<string[]>(startupLog);
  const [activeError, setActiveError] = useState<string | null>(null);
  const [busyLabel, setBusyLabel] = useState("");
  const [textSettings, setTextSettings] =
    useState<TextModelSettings>(DEFAULT_TEXT_SETTINGS);
  const [imageSettings, setImageSettings] =
    useState<ImageModelSettings>(DEFAULT_IMAGE_SETTINGS);
  const hasHydratedWorkspace = useRef(false);
  const hasInitializedPersistence = useRef(false);
  const [recoverableWorkspace, setRecoverableWorkspace] =
    useState<ReturnType<typeof readPersistedWorkspace>>(null);

  function addLog(message: string) {
    const timestamp = new Date().toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit"
    });

    setActivityLog((previous) => [`${timestamp} · ${message}`, ...previous].slice(0, 14));
  }

  function updateStage(stage: keyof PipelineState, status: PipelineState[keyof PipelineState]) {
    setPipeline((previous) => ({
      ...previous,
      [stage]: status
    }));
  }

  function applyProject(nextProject: StudioProject) {
    setProject(nextProject);
    setPipeline({
      ...derivePipelineFromProject(nextProject),
      export: "idle"
    });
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
      setRecoverableWorkspace(restored);
      setActivityLog((previous) => [
        "检测到上次项目缓存，可手动恢复。",
        ...previous
      ].slice(0, 14));
    }

    hasHydratedWorkspace.current = true;
  }, []);

  useEffect(() => {
    if (!hasHydratedWorkspace.current) {
      return;
    }

    if (!hasInitializedPersistence.current) {
      hasInitializedPersistence.current = true;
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

  function loadDemoProject() {
    applyProject(demoProject);
    setUploadedFileName("示例剧本 / 午夜图书馆");
    setActiveError(null);
    addLog("已加载示例剧本，可直接测试解析、生图和导出。");
  }

  function restoreSavedWorkspace() {
    if (!recoverableWorkspace) {
      return;
    }

    setProject(recoverableWorkspace.project);
    setPipeline(derivePipelineFromProject(recoverableWorkspace.project));
    setUploadedFileName(recoverableWorkspace.uploadedFileName);
    setTextSettings(mergeTextSettings(recoverableWorkspace.textSettings));
    setImageSettings(mergeImageSettings(recoverableWorkspace.imageSettings));
    setRecoverableWorkspace(null);
    setActiveError(null);
    addLog("已恢复上次保存的项目工作区。");
  }

  function setProjectTitle(title: string) {
    setProject((previous) => ({
      ...previous,
      title
    }));
  }

  function setScriptText(scriptText: string) {
    const nextProject = {
      ...project,
      scriptText,
      characters: [],
      nodes: [],
      entryNodeId: ""
    };

    setProject(nextProject);
    setPipeline({
      ...initialPipeline,
      script: scriptText.trim() ? "done" : "idle"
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

  async function parseScript(sourceProject = project) {
    if (!sourceProject.scriptText.trim()) {
      throw new Error("请先上传或粘贴剧本文本。");
    }

    setBusyLabel("正在解析剧本...");
    updateStage("characters", "working");
    updateStage("story", "working");
    setActiveError(null);

    try {
      let characters: CharacterProfile[];
      let characterProviderUsed = getTextProviderLabel(textSettings.provider);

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
          characterProviderUsed = "Mock 回退";
        }
      } else {
        characters = await mockParseCharacters(sourceProject.scriptText);
      }

      let parsedProject: StudioProject;
      let storyProviderUsed = getTextProviderLabel(textSettings.provider);

      if (textSettings.provider !== "mock") {
        try {
          parsedProject = await buildStoryTreeWithLongcat(
            sourceProject.scriptText,
            characters,
            textSettings,
            sourceProject.title
          );
        } catch (error) {
          const providerLabel = getTextProviderLabel(textSettings.provider);
          const message = normalizeRuntimeError(
            error,
            providerLabel,
            `${providerLabel} 剧情树生成失败。`
          );
          addLog(`${providerLabel} 剧情树生成失败，已自动回退到 Mock：${message}`);
          parsedProject = await mockBuildStoryTree(
            sourceProject.scriptText,
            characters
          );
          storyProviderUsed = "Mock 回退";
        }
      } else {
        parsedProject = await mockBuildStoryTree(sourceProject.scriptText, characters);
      }

      const nextProject = {
        ...parsedProject,
        title: sourceProject.title
      };

      applyProject(nextProject);
      setActiveError(null);
      addLog(
        `剧本解析完成：${characters.length} 个角色，${nextProject.nodes.length} 个节点。角色来源：${characterProviderUsed}；剧情树来源：${storyProviderUsed}。`
      );
      return nextProject;
    } catch (error) {
      updateStage("characters", "error");
      updateStage("story", "error");
      const message = error instanceof Error ? error.message : "剧本解析失败。";
      setActiveError(message);
      addLog(message);
      throw error;
    } finally {
      setBusyLabel("");
    }
  }

  async function generatePortraits(characterIds?: string[]) {
    let nextProject = project;

    if (nextProject.characters.length === 0) {
      nextProject = await parseScript(nextProject);
    }

    const targetIds = characterIds?.length
      ? characterIds
      : nextProject.characters.map((character) => character.id);
    const targetCharacters = nextProject.characters.filter((character) =>
      targetIds.includes(character.id)
    );

    if (targetCharacters.length === 0) {
      throw new Error("当前没有可生成立绘的角色。");
    }

    setBusyLabel("正在生成角色立绘...");
    updateStage("portraits", "working");
    setActiveError(null);

    try {
      let generatedCharacters: CharacterProfile[];
      let providerUsed = imageSettings.provider === "seedream" ? "Seedream" : "Mock";

      if (imageSettings.provider === "seedream") {
        try {
          generatedCharacters = await generateCharacterPortraitsWithSeedream(
            targetCharacters,
            imageSettings
          );
        } catch (error) {
          const message = normalizeRuntimeError(
            error,
            "Seedream",
            "Seedream 角色图生成失败。"
          );
          addLog(`Seedream 角色图生成失败，已自动回退到 Mock：${message}`);
          generatedCharacters = await mockGenerateCharacterPortraits(targetCharacters);
          providerUsed = "Mock 回退";
        }
      } else {
        generatedCharacters = await mockGenerateCharacterPortraits(targetCharacters);
      }

      const mergedProject = {
        ...nextProject,
        characters: mergeCharacters(nextProject.characters, generatedCharacters)
      };

      applyProject(mergedProject);
      addLog(
        `角色立绘生成完成，共处理 ${generatedCharacters.length} 个角色。来源：${providerUsed}。`
      );
      return mergedProject;
    } catch (error) {
      updateStage("portraits", "error");
      const message = normalizeRuntimeError(error, "Seedream", "角色图生成失败。");
      setActiveError(message);
      addLog(message);
      throw error;
    } finally {
      setBusyLabel("");
    }
  }

  async function generateScenes(nodeIds?: string[]) {
    let nextProject = project;

    if (nextProject.nodes.length === 0) {
      nextProject = await parseScript(nextProject);
    }

    const targetIds = nodeIds?.length ? nodeIds : nextProject.nodes.map((node) => node.id);
    const targetNodes = nextProject.nodes.filter((node) => targetIds.includes(node.id));

    if (targetNodes.length === 0) {
      throw new Error("当前没有可生成场景图的剧情节点。");
    }

    setBusyLabel("正在生成场景图...");
    updateStage("scenes", "working");
    setActiveError(null);

    try {
      let generatedNodes: StoryNode[];
      let providerUsed = imageSettings.provider === "seedream" ? "Seedream" : "Mock";

      if (imageSettings.provider === "seedream") {
        try {
          generatedNodes = await generateSceneImagesWithSeedream(
            targetNodes,
            imageSettings
          );
        } catch (error) {
          const message = normalizeRuntimeError(
            error,
            "Seedream",
            "Seedream 场景图生成失败。"
          );
          addLog(`Seedream 场景图生成失败，已自动回退到 Mock：${message}`);
          generatedNodes = await mockGenerateSceneImages(targetNodes);
          providerUsed = "Mock 回退";
        }
      } else {
        generatedNodes = await mockGenerateSceneImages(targetNodes);
      }

      const mergedProject = {
        ...nextProject,
        nodes: mergeNodes(nextProject.nodes, generatedNodes)
      };

      applyProject(mergedProject);
      addLog(
        `场景图生成完成，共处理 ${generatedNodes.length} 个节点。来源：${providerUsed}。`
      );
      return mergedProject;
    } catch (error) {
      updateStage("scenes", "error");
      const message = normalizeRuntimeError(error, "Seedream", "场景图生成失败。");
      setActiveError(message);
      addLog(message);
      throw error;
    } finally {
      setBusyLabel("");
    }
  }

  async function buildPlayableGame() {
    let nextProject = project;

    if (nextProject.nodes.length === 0 || nextProject.characters.length === 0) {
      nextProject = await parseScript(nextProject);
    }

    const missingPortraitIds = nextProject.characters
      .filter((character) => !character.portraitImage)
      .map((character) => character.id);

    if (missingPortraitIds.length > 0) {
      nextProject = await generatePortraits(missingPortraitIds);
    }

    const missingSceneIds = nextProject.nodes
      .filter((node) => !node.sceneImage)
      .map((node) => node.id);

    if (missingSceneIds.length > 0) {
      nextProject = await generateScenes(missingSceneIds);
    }

    addLog("可玩游戏资源已齐备，可以预览和导出。");
    return nextProject;
  }

  async function exportStandaloneHtml() {
    let nextProject = project;

    if (
      nextProject.nodes.length === 0 ||
      nextProject.nodes.some((node) => !node.sceneImage) ||
      nextProject.characters.some((character) => !character.portraitImage)
    ) {
      nextProject = await buildPlayableGame();
    }

    updateStage("export", "working");
    setBusyLabel("正在导出独立 HTML...");
    setActiveError(null);

    try {
      const html = buildStandaloneGameHtml(nextProject);
      downloadTextFile(
        `${fileSafeName(nextProject.title || "ai-game-export") || "ai-game-export"}.html`,
        html
      );
      setPipeline((previous) => ({
        ...previous,
        export: "done"
      }));
      addLog("独立 HTML 导出完成。");
    } catch (error) {
      updateStage("export", "error");
      const message = error instanceof Error ? error.message : "HTML 导出失败。";
      setActiveError(message);
      addLog(message);
      throw error;
    } finally {
      setBusyLabel("");
    }
  }

  function clearActiveError() {
    setActiveError(null);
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
    setActivityLog(startupLog);
    setActiveError(null);
    setBusyLabel("");
    setTextSettings(DEFAULT_TEXT_SETTINGS);
    setImageSettings(DEFAULT_IMAGE_SETTINGS);
    setRecoverableWorkspace(null);
  }

  const sceneOutlines = useMemo(() => deriveSceneOutlines(project.nodes), [project.nodes]);
  const relationships = useMemo(
    () => deriveRelationships(project.characters, project.nodes),
    [project.characters, project.nodes]
  );

  const value: StudioWorkspaceContextValue = {
    project,
    pipeline,
    uploadedFileName,
    activityLog,
    activeError,
    busyLabel,
    textSettings,
    imageSettings,
    sceneOutlines,
    relationships,
    apiTemplates,
    hasRecoverableWorkspace: Boolean(recoverableWorkspace),
    setProjectTitle,
    setScriptText,
    handleFileUpload,
    loadDemoProject,
    restoreSavedWorkspace,
    parseScript,
    generatePortraits,
    generateScenes,
    buildPlayableGame,
    exportStandaloneHtml,
    clearActiveError,
    restoreDefaultProviders,
    resetWorkspace,
    updateTextSettings: (patch: Partial<TextModelSettings>) => {
      setTextSettings((previous) => ({
        ...previous,
        ...patch
      }));
    },
    updateImageSettings: (patch: Partial<ImageModelSettings>) => {
      setImageSettings((previous) => ({
        ...previous,
        ...patch,
        concurrency: Math.max(
          1,
          Math.min(4, Number(patch.concurrency ?? previous.concurrency) || 1)
        )
      }));
    }
  };

  return (
    <StudioWorkspaceContext.Provider value={value}>
      {children}
    </StudioWorkspaceContext.Provider>
  );
}

export function useStudioWorkspace() {
  const context = useContext(StudioWorkspaceContext);

  if (!context) {
    throw new Error("useStudioWorkspace 必须在 StudioWorkspaceProvider 内使用。");
  }

  return context;
}
