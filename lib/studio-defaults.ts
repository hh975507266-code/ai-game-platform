import type {
  ImageModelSettings,
  PipelineState,
  StudioProject,
  TextModelSettings
} from "@/types/studio";

export const DEFAULT_UPLOADED_FILE_NAME = "未上传剧本";
export const STUDIO_STORAGE_KEY = "ai-game-studio.workspace.v2";

const DEFAULT_LONGCAT_API_KEY = process.env.NEXT_PUBLIC_LONGCAT_API_KEY ?? "";
const DEFAULT_LONGCAT_MODEL =
  process.env.NEXT_PUBLIC_LONGCAT_MODEL ?? "LongCat-Flash-Chat";
const DEFAULT_LONGCAT_ENDPOINT =
  process.env.NEXT_PUBLIC_LONGCAT_ENDPOINT ??
  "https://api.longcat.chat/openai/v1/chat/completions";

const DEFAULT_SEEDREAM_API_KEY = process.env.NEXT_PUBLIC_SEEDREAM_API_KEY ?? "";
const DEFAULT_SEEDREAM_MODEL =
  process.env.NEXT_PUBLIC_SEEDREAM_MODEL ?? "ep-20251208180304-dl4v9";
const DEFAULT_SEEDREAM_ENDPOINT =
  process.env.NEXT_PUBLIC_SEEDREAM_ENDPOINT ??
  "https://ark.cn-beijing.volces.com/api/v3/images/generations";
const DEFAULT_SEEDREAM_PORTRAIT_SIZE =
  process.env.NEXT_PUBLIC_SEEDREAM_PORTRAIT_SIZE ?? "1024x1536";
const DEFAULT_SEEDREAM_SCENE_SIZE =
  process.env.NEXT_PUBLIC_SEEDREAM_SCENE_SIZE ?? "1536x1024";

export const DEFAULT_TEXT_SETTINGS: TextModelSettings = {
  provider: "longcat",
  apiKey: DEFAULT_LONGCAT_API_KEY,
  model: DEFAULT_LONGCAT_MODEL,
  endpoint: DEFAULT_LONGCAT_ENDPOINT,
  temperature: 0.25,
  maxTokens: 8192
};

export const DEFAULT_IMAGE_SETTINGS: ImageModelSettings = {
  provider: "seedream",
  apiKey: DEFAULT_SEEDREAM_API_KEY,
  model: DEFAULT_SEEDREAM_MODEL,
  endpoint: DEFAULT_SEEDREAM_ENDPOINT,
  portraitSize: DEFAULT_SEEDREAM_PORTRAIT_SIZE,
  sceneSize: DEFAULT_SEEDREAM_SCENE_SIZE,
  responseFormat: "url",
  watermark: false,
  concurrency: 2
};

type PersistedWorkspace = {
  version: 2;
  project: StudioProject;
  uploadedFileName: string;
  textSettings: TextModelSettings;
  imageSettings: ImageModelSettings;
};

function stripInlineImage(source?: string) {
  if (!source) {
    return undefined;
  }

  return source.startsWith("data:image/") ? undefined : source;
}

export function sanitizeProjectForPersistence(project: StudioProject): StudioProject {
  return {
    ...project,
    characters: project.characters.map((character) => ({
      ...character,
      portraitImage: stripInlineImage(character.portraitImage)
    })),
    nodes: project.nodes.map((node) => ({
      ...node,
      sceneImage: stripInlineImage(node.sceneImage)
    }))
  };
}

export function derivePipelineFromProject(project: StudioProject): PipelineState {
  return {
    script: project.scriptText.trim() ? "done" : "idle",
    characters: project.characters.length > 0 ? "done" : "idle",
    portraits:
      project.characters.length > 0 &&
      project.characters.every((character) => Boolean(character.portraitImage))
        ? "done"
        : "idle",
    story: project.nodes.length > 0 ? "done" : "idle",
    scenes:
      project.nodes.length > 0 && project.nodes.every((node) => Boolean(node.sceneImage))
        ? "done"
        : "idle",
    export: "idle"
  };
}

export function mergeTextSettings(
  settings?: Partial<TextModelSettings> | null
): TextModelSettings {
  const shouldMigrateLegacySeedConfig =
    settings?.provider === "longcat" &&
    (settings.endpoint?.includes("ark-cn-beijing.bytedance.net") ||
      settings.model === "ep-20250730180927-n7rlf");

  const normalizedSettings = shouldMigrateLegacySeedConfig
    ? {
        ...settings,
        apiKey: DEFAULT_TEXT_SETTINGS.apiKey,
        model: DEFAULT_TEXT_SETTINGS.model,
        endpoint: DEFAULT_TEXT_SETTINGS.endpoint
      }
    : settings;

  return {
    ...DEFAULT_TEXT_SETTINGS,
    ...normalizedSettings
  };
}

export function mergeImageSettings(
  settings?: Partial<ImageModelSettings> | null
): ImageModelSettings {
  return {
    ...DEFAULT_IMAGE_SETTINGS,
    ...settings,
    concurrency: Math.max(1, Math.min(4, Number(settings?.concurrency) || DEFAULT_IMAGE_SETTINGS.concurrency))
  };
}

export function readPersistedWorkspace() {
  if (typeof window === "undefined") {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(STUDIO_STORAGE_KEY);

    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw) as Partial<PersistedWorkspace>;

    if (!parsed || typeof parsed !== "object" || !parsed.project) {
      return null;
    }

    return {
      version: 2,
      project: sanitizeProjectForPersistence(parsed.project),
      uploadedFileName:
        typeof parsed.uploadedFileName === "string" && parsed.uploadedFileName.trim()
          ? parsed.uploadedFileName
          : DEFAULT_UPLOADED_FILE_NAME,
      textSettings: mergeTextSettings(parsed.textSettings),
      imageSettings: mergeImageSettings(parsed.imageSettings)
    } satisfies PersistedWorkspace;
  } catch {
    return null;
  }
}

export function savePersistedWorkspace(workspace: PersistedWorkspace) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(STUDIO_STORAGE_KEY, JSON.stringify(workspace));
  } catch {
    // Ignore persistence errors so the studio stays interactive.
  }
}

export function clearPersistedWorkspace() {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(STUDIO_STORAGE_KEY);
  } catch {
    // Ignore persistence errors so the reset action can still continue.
  }
}
