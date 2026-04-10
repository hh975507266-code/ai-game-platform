import type {
  CharacterProfile,
  CharacterRelationship,
  SceneOutline,
  StoryNode
} from "@/types/studio";

function relationshipLabel(count: number) {
  if (count >= 4) {
    return "核心同盟";
  }

  if (count >= 2) {
    return "高频互动";
  }

  return "剧情关联";
}

export function deriveSceneOutlines(nodes: StoryNode[]): SceneOutline[] {
  const grouped = new Map<string, SceneOutline>();

  nodes.forEach((node) => {
    const key = `${node.sceneTitle}::${node.sceneDescription}`;
    const existing = grouped.get(key);

    if (existing) {
      existing.nodeIds.push(node.id);
      node.characterIds.forEach((characterId) => {
        if (!existing.characterIds.includes(characterId)) {
          existing.characterIds.push(characterId);
        }
      });
      existing.sceneImage = existing.sceneImage ?? node.sceneImage;
      return;
    }

    grouped.set(key, {
      id: `scene-${grouped.size + 1}`,
      title: node.sceneTitle,
      description: node.sceneDescription,
      nodeIds: [node.id],
      characterIds: [...node.characterIds],
      sceneImage: node.sceneImage
    });
  });

  return Array.from(grouped.values());
}

export function deriveRelationships(
  characters: CharacterProfile[],
  nodes: StoryNode[]
): CharacterRelationship[] {
  const pairMap = new Map<
    string,
    {
      sourceCharacterId: string;
      targetCharacterId: string;
      count: number;
      sceneTitles: string[];
    }
  >();

  nodes.forEach((node) => {
    const uniqueIds = Array.from(new Set(node.characterIds));

    for (let left = 0; left < uniqueIds.length; left += 1) {
      for (let right = left + 1; right < uniqueIds.length; right += 1) {
        const sourceCharacterId = uniqueIds[left];
        const targetCharacterId = uniqueIds[right];
        const pairKey = [sourceCharacterId, targetCharacterId].sort().join("::");
        const existing = pairMap.get(pairKey);

        if (existing) {
          existing.count += 1;

          if (!existing.sceneTitles.includes(node.sceneTitle)) {
            existing.sceneTitles.push(node.sceneTitle);
          }
        } else {
          pairMap.set(pairKey, {
            sourceCharacterId,
            targetCharacterId,
            count: 1,
            sceneTitles: [node.sceneTitle]
          });
        }
      }
    }
  });

  const relationships = Array.from(pairMap.values())
    .map((pair, index) => {
      const source = characters.find(
        (character) => character.id === pair.sourceCharacterId
      );
      const target = characters.find(
        (character) => character.id === pair.targetCharacterId
      );

      if (!source || !target) {
        return null;
      }

      return {
        id: `relation-${index + 1}`,
        sourceCharacterId: source.id,
        targetCharacterId: target.id,
        relation: relationshipLabel(pair.count),
        detail: `${source.name} 与 ${target.name} 在 ${pair.count} 个剧情节点共同出现，关键场景：${pair.sceneTitles.slice(0, 3).join(" / ")}。`
      } satisfies CharacterRelationship;
    })
    .filter(Boolean) as CharacterRelationship[];

  if (relationships.length > 0) {
    return relationships;
  }

  if (characters.length >= 2) {
    return [
      {
        id: "relation-default",
        sourceCharacterId: characters[0].id,
        targetCharacterId: characters[1].id,
        relation: "基础搭档",
        detail: `${characters[0].name} 与 ${characters[1].name} 是当前故事的主要行动组合。`
      }
    ];
  }

  return [];
}
