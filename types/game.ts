export type Asset = {
  id: string;
  type: "character_image" | "background_image" | "key_art";
  url: string;
  prompt: string;
};

export type Character = {
  id: string;
  name: string;
  description: string;
  portraitAssetId: string;
};

export type Scene = {
  id: string;
  name: string;
  description: string;
  backgroundAssetId: string;
};

export type DialogueNode = {
  id: string;
  type: "dialogue";
  title: string;
  sceneId: string;
  speakerId?: string;
  portraitAssetId?: string;
  text: string;
  nextNodeId?: string;
};

export type BranchNode = {
  id: string;
  type: "branch";
  title: string;
  sceneId: string;
  text: string;
  options: Array<{
    id: string;
    text: string;
    targetNodeId: string;
  }>;
};

export type QteNode = {
  id: string;
  type: "qte";
  title: string;
  sceneId: string;
  text: string;
  qte: {
    mode: "tap";
    target: number;
    durationMs: number;
    successNodeId: string;
    failureNodeId: string;
  };
};

export type EndingNode = {
  id: string;
  type: "ending";
  title: string;
  sceneId: string;
  text: string;
  endingAssetId: string;
};

export type GameNode = DialogueNode | BranchNode | QteNode | EndingNode;

export type GameData = {
  project: {
    id: string;
    name: string;
    version: number;
  };
  characters: Character[];
  scenes: Scene[];
  assets: Asset[];
  nodes: GameNode[];
  entryNodeId: string;
};
