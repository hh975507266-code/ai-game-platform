import { promises as fs } from "node:fs";
import path from "node:path";
import type { GameData } from "@/types/game";

const gameDataPath = path.join(
  process.cwd(),
  "examples",
  "game.image-only.json"
);

export async function getDemoGameData(): Promise<GameData> {
  const raw = await fs.readFile(gameDataPath, "utf8");
  return JSON.parse(raw) as GameData;
}

export async function getDemoProjectSummary() {
  const game = await getDemoGameData();

  return {
    characters: game.characters.length,
    scenes: game.scenes.length,
    nodes: game.nodes.length,
    assets: game.assets.length
  };
}
