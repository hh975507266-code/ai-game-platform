export type StageStatus = "idle" | "working" | "done" | "error";

export type CharacterProfile = {
  id: string;
  name: string;
  gender: string;
  age: string;
  appearance: string;
  personality: string;
  identity: string;
  portraitPrompt: string;
  portraitImage?: string;
};

export type StoryOption = {
  id: string;
  label: string;
  detail: string;
  targetNodeId: string;
};

export type QteConfig = {
  prompt: string;
  targetClicks: number;
  durationMs: number;
  successNodeId: string;
  failureNodeId: string;
};

export type StoryNodeType = "story" | "branch" | "qte" | "ending";

export type StoryNode = {
  id: string;
  type: StoryNodeType;
  level: number;
  title: string;
  text: string;
  summary: string;
  sceneTitle: string;
  sceneDescription: string;
  scenePrompt: string;
  sceneImage?: string;
  speakerId?: string;
  characterIds: string[];
  nextNodeId?: string;
  options?: StoryOption[];
  qte?: QteConfig;
  endingLabel?: string;
};

export type CharacterRelationship = {
  id: string;
  sourceCharacterId: string;
  targetCharacterId: string;
  relation: string;
  detail: string;
};

export type SceneOutline = {
  id: string;
  title: string;
  description: string;
  nodeIds: string[];
  characterIds: string[];
  sceneImage?: string;
};

export type StudioProject = {
  title: string;
  scriptText: string;
  characters: CharacterProfile[];
  nodes: StoryNode[];
  entryNodeId: string;
};

export type ApiTemplate = {
  id: string;
  title: string;
  description: string;
  endpoint: string;
  method: "POST";
  headers: Record<string, string>;
  request: Record<string, unknown>;
  response: Record<string, unknown>;
};

export type PipelineState = {
  script: StageStatus;
  characters: StageStatus;
  portraits: StageStatus;
  story: StageStatus;
  scenes: StageStatus;
  export: StageStatus;
};

export type TextGenerationProvider = "mock" | "longcat" | "doubao";

export type TextModelSettings = {
  provider: TextGenerationProvider;
  apiKey: string;
  model: string;
  endpoint: string;
  temperature: number;
  maxTokens: number;
};

export type ImageGenerationProvider = "mock" | "seedream";

export type ImageModelSettings = {
  provider: ImageGenerationProvider;
  apiKey: string;
  model: string;
  endpoint: string;
  portraitSize: string;
  sceneSize: string;
  responseFormat: "url" | "b64_json";
  watermark: boolean;
  concurrency: number;
};
