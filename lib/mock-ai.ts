import type {
  ApiTemplate,
  CharacterProfile,
  ImageModelSettings,
  StoryNode,
  StudioProject,
  TextModelSettings
} from "@/types/studio";

const identityKeywords = [
  { keyword: "警", value: "调查员" },
  { keyword: "侦探", value: "侦探" },
  { keyword: "学生", value: "学生" },
  { keyword: "老师", value: "教师" },
  { keyword: "记者", value: "记者" },
  { keyword: "医生", value: "医生" },
  { keyword: "队长", value: "行动队长" },
  { keyword: "少女", value: "神秘少女" },
  { keyword: "工程师", value: "工程师" }
];

const personalityBank = [
  "冷静克制，善于观察细节",
  "行动果断，对未知保持好奇",
  "嘴硬心软，关键时刻会挺身而出",
  "警觉敏锐，擅长在混乱中做判断",
  "外表平静，内心带着强烈执念",
  "理性谨慎，但会被真相驱动"
];

const appearanceBank = [
  "深色短发，轮廓利落，穿着机能风外套",
  "银灰长发，面色冷白，眼神带一点疏离",
  "棕色卷发，穿旧风衣，肩上总背着工具包",
  "黑色碎发，身形修长，常穿暗色制服",
  "浅色长发，五官锋利，佩戴旧式金属饰品",
  "短发清爽，神态镇定，衣着偏极简都市风"
];

const sceneMoodBank = [
  "cinematic, moody lighting, atmospheric depth",
  "dark fantasy, volumetric light, dramatic focus",
  "neo-noir, rainy reflection, suspense mood",
  "anime background, layered depth, high contrast",
  "mystery thriller, cold light, subtle fog"
];

const fallbackNames = ["林澈", "顾言", "沈星", "白鸢"];

function wait(ms = 680) {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function fetchJsonWithRetry<TPayload>(
  url: string,
  init: RequestInit,
  options: {
    providerLabel: string;
    timeoutMs: number;
    retries: number;
    retryDelayMs: number;
  }
) {
  let lastError: unknown = null;

  for (let attempt = 0; attempt <= options.retries; attempt += 1) {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => {
      controller.abort();
    }, options.timeoutMs);

    try {
      const response = await fetch(url, {
        ...init,
        signal: controller.signal
      });
      const payload = (await response.json().catch(() => null)) as TPayload | null;

      window.clearTimeout(timeoutId);

      if (
        attempt < options.retries &&
        (response.status === 429 || response.status >= 500)
      ) {
        await wait(options.retryDelayMs * (attempt + 1));
        continue;
      }

      return {
        response,
        payload
      };
    } catch (error) {
      window.clearTimeout(timeoutId);

      lastError =
        error instanceof DOMException && error.name === "AbortError"
          ? new Error(
              `${options.providerLabel} 请求超时（>${Math.round(
                options.timeoutMs / 1000
              )}s）。`
            )
          : error;

      if (attempt >= options.retries) {
        break;
      }

      await wait(options.retryDelayMs * (attempt + 1));
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`${options.providerLabel} 请求失败。`);
}

function hashString(input: string) {
  let hash = 0;

  for (let index = 0; index < input.length; index += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(index);
    hash |= 0;
  }

  return Math.abs(hash);
}

function pickByHash<T>(items: T[], seed: string) {
  return items[hashString(seed) % items.length];
}

function slugify(input: string) {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^\u4e00-\u9fa5a-z0-9]+/gi, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 24);
}

function escapeSvg(input: string) {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toDataUrl(svg: string) {
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function excerpt(input: string, length = 68) {
  return input.replace(/\s+/g, " ").trim().slice(0, length) || "未提供描述";
}

function breakIntoLines(input: string, chunkLength: number) {
  const normalized = input.replace(/\s+/g, " ").trim();
  const lines: string[] = [];

  for (let index = 0; index < normalized.length; index += chunkLength) {
    lines.push(normalized.slice(index, index + chunkLength));
  }

  return lines.slice(0, 3);
}

function buildPalette(seed: string) {
  const hue = hashString(seed) % 360;
  const accent = `hsl(${hue} 78% 66%)`;
  const accentSoft = `hsl(${(hue + 46) % 360} 62% 54%)`;
  const deep = `hsl(${(hue + 320) % 360} 54% 16%)`;

  return { accent, accentSoft, deep };
}

function buildPortraitDataUrl(name: string, prompt: string) {
  const palette = buildPalette(`${name}-${prompt}`);
  const promptLines = breakIntoLines(prompt, 22);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 1080" fill="none">
      <rect width="840" height="1080" rx="42" fill="#081220"/>
      <rect x="28" y="28" width="784" height="1024" rx="34" fill="${palette.deep}"/>
      <circle cx="610" cy="152" r="124" fill="${palette.accent}" fill-opacity=".18"/>
      <circle cx="208" cy="902" r="148" fill="${palette.accentSoft}" fill-opacity=".18"/>
      <path d="M268 712C268 568.369 384.369 452 528 452H538C681.631 452 798 568.369 798 712V934H268V712Z" fill="#EEF5FF"/>
      <path d="M222 934C222 808.072 324.072 706 450 706H514C639.928 706 742 808.072 742 934V1002H222V934Z" fill="${palette.accentSoft}"/>
      <circle cx="524" cy="310" r="148" fill="${palette.accent}"/>
      <path d="M408 292C408 219.099 467.099 160 540 160C612.901 160 672 219.099 672 292V332H408V292Z" fill="${palette.deep}"/>
      <text x="72" y="118" fill="#EDF4FF" font-size="42" font-family="Arial, sans-serif">Character Illustration</text>
      <text x="72" y="188" fill="#FFFFFF" font-size="78" font-weight="700" font-family="Arial, sans-serif">${escapeSvg(name)}</text>
      ${promptLines
        .map(
          (line, index) =>
            `<text x="72" y="${808 + index * 42}" fill="#B8CAE6" font-size="28" font-family="Arial, sans-serif">${escapeSvg(line)}</text>`
        )
        .join("")}
    </svg>
  `;

  return toDataUrl(svg);
}

function buildSceneDataUrl(title: string, prompt: string) {
  const palette = buildPalette(`${title}-${prompt}`);
  const promptLines = breakIntoLines(prompt, 28);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" fill="none">
      <rect width="1600" height="900" fill="#040A16"/>
      <rect width="1600" height="900" fill="url(#bg)"/>
      <circle cx="1248" cy="182" r="140" fill="${palette.accent}" fill-opacity=".22"/>
      <circle cx="324" cy="742" r="220" fill="${palette.accentSoft}" fill-opacity=".15"/>
      <rect y="620" width="1600" height="280" fill="rgba(5,10,20,.54)"/>
      <path d="M124 698L332 434L498 612L698 352L914 624L1128 286L1476 698H124Z" fill="rgba(245,249,255,.18)"/>
      <text x="86" y="118" fill="#EDF4FF" font-size="58" font-weight="700" font-family="Arial, sans-serif">${escapeSvg(title)}</text>
      ${promptLines
        .map(
          (line, index) =>
            `<text x="86" y="${176 + index * 42}" fill="#B8CAE6" font-size="30" font-family="Arial, sans-serif">${escapeSvg(line)}</text>`
        )
        .join("")}
      <defs>
        <linearGradient id="bg" x1="800" y1="0" x2="800" y2="900" gradientUnits="userSpaceOnUse">
          <stop stop-color="${palette.deep}"/>
          <stop offset="1" stop-color="#040A16"/>
        </linearGradient>
      </defs>
    </svg>
  `;

  return toDataUrl(svg);
}

function splitParagraphs(scriptText: string) {
  const cleaned = scriptText
    .replace(/\r/g, "")
    .split(/\n{2,}/)
    .map((item) => item.trim())
    .filter(Boolean);

  if (cleaned.length > 0) {
    return cleaned.slice(0, 8);
  }

  return scriptText
    .split(/(?<=[。！？!?])/)
    .map((item) => item.trim())
    .filter(Boolean)
    .reduce<string[]>((chunks, sentence) => {
      const last = chunks.at(-1);

      if (!last || last.length > 60) {
        chunks.push(sentence);
      } else {
        chunks[chunks.length - 1] = `${last}${sentence}`;
      }

      return chunks;
    }, [])
    .slice(0, 8);
}

function extractNames(scriptText: string) {
  const matches = Array.from(
    scriptText.matchAll(/(^|[\n])([A-Za-z\u4e00-\u9fa5]{2,12})[：:]/g)
  )
    .map((match) => match[2])
    .filter((name) => !["旁白", "系统", "Narrator"].includes(name));

  return Array.from(new Set(matches)).slice(0, 4);
}

function inferIdentity(scriptText: string, name: string) {
  const nearText = scriptText.slice(
    Math.max(scriptText.indexOf(name), 0),
    Math.max(scriptText.indexOf(name), 0) + 90
  );

  const matchedIdentity = identityKeywords.find(
    (item) => nearText.includes(item.keyword) || scriptText.includes(item.keyword)
  );

  return matchedIdentity?.value ?? pickByHash(identityKeywords, name).value;
}

function inferGender(scriptText: string, name: string) {
  const nearText = scriptText.slice(
    Math.max(scriptText.indexOf(name), 0),
    Math.max(scriptText.indexOf(name), 0) + 70
  );

  if (nearText.includes("她") || nearText.includes("少女") || nearText.includes("女孩")) {
    return "女";
  }

  if (nearText.includes("他") || nearText.includes("男")) {
    return "男";
  }

  return hashString(name) % 2 === 0 ? "女" : "男";
}

function inferAge(identity: string, seed: string) {
  if (identity.includes("学生")) {
    return "18";
  }

  if (identity.includes("教师") || identity.includes("医生")) {
    return "32";
  }

  if (identity.includes("队长") || identity.includes("侦探")) {
    return "29";
  }

  return `${21 + (hashString(seed) % 13)}`;
}

function buildCharacterPrompt(character: CharacterProfile) {
  return [
    "high detail anime character design",
    character.name,
    `${character.gender}，${character.age}岁`,
    character.identity,
    character.appearance,
    character.personality,
    "full body, standing pose, dramatic rim light, dark cinematic background"
  ].join(", ");
}

function inferSceneTitle(text: string, index: number) {
  if (text.includes("图书馆")) {
    return "旧图书馆深夜";
  }

  if (text.includes("走廊")) {
    return "回声走廊";
  }

  if (text.includes("地下") || text.includes("暗门")) {
    return "隐藏密室";
  }

  if (text.includes("屋顶")) {
    return "风暴屋顶";
  }

  return `关键场景 ${index + 1}`;
}

function buildScenePrompt(title: string, text: string) {
  return [
    title,
    excerpt(text, 72),
    pickByHash(sceneMoodBank, text),
    "detailed environment concept art"
  ].join(", ");
}

function buildSummary(text: string) {
  return excerpt(text, 44);
}

function clipText(input: string, length = 220) {
  return input.replace(/\s+/g, " ").trim().slice(0, length);
}

function extractJsonPayload(rawText: string) {
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced?.[1] ?? rawText)
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .replace(/^\uFEFF/, "")
    .trim();

  function tryParseJson(input: string) {
    try {
      return JSON.parse(input) as unknown;
    } catch {
      return null;
    }
  }

  function extractBalancedJson(input: string) {
    const startIndex = [...input].findIndex(
      (char) => char === "{" || char === "["
    );

    if (startIndex === -1) {
      return null;
    }

    const opener = input[startIndex];
    const closer = opener === "{" ? "}" : "]";
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let index = startIndex; index < input.length; index += 1) {
      const char = input[index];

      if (inString) {
        if (escaped) {
          escaped = false;
          continue;
        }

        if (char === "\\") {
          escaped = true;
          continue;
        }

        if (char === "\"") {
          inString = false;
        }

        continue;
      }

      if (char === "\"") {
        inString = true;
        continue;
      }

      if (char === opener) {
        depth += 1;
        continue;
      }

      if (char === closer) {
        depth -= 1;

        if (depth === 0) {
          return input.slice(startIndex, index + 1);
        }
      }
    }

    return null;
  }

  const direct = tryParseJson(candidate);

  if (direct !== null) {
    return direct;
  }

  const balanced = extractBalancedJson(candidate);

  if (balanced) {
    const parsed = tryParseJson(balanced);

    if (parsed !== null) {
      return parsed;
    }
  }

  throw new Error("模型返回内容不是合法 JSON。");
}

async function callLongcatChat(
  settings: TextModelSettings,
  systemPrompt: string,
  userPrompt: string
) {
  const providerLabel = settings.provider === "doubao" ? "豆包" : "LongCat";

  if (!settings.apiKey.trim()) {
    throw new Error(`${providerLabel} API Key 为空。纯前端模式下请在页面设置中输入。`);
  }

  const { response, payload } = await fetchJsonWithRetry<{
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  }>(
    settings.endpoint,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.apiKey.trim()}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: settings.model,
        messages: [
          {
            role: "system",
            content: systemPrompt
          },
          {
            role: "user",
            content: userPrompt
          }
        ],
        stream: false,
        temperature: settings.temperature,
        max_tokens: settings.maxTokens
      })
    },
    {
      providerLabel,
      timeoutMs: 25000,
      retries: 1,
      retryDelayMs: 1200
    }
  );

  if (!response.ok) {
    throw new Error(
      payload?.error?.message ?? `${providerLabel} 请求失败（HTTP ${response.status}）。`
    );
  }

  const content = payload?.choices?.[0]?.message?.content;

  if (!content) {
    throw new Error(`${providerLabel} 没有返回可解析的文本内容。`);
  }

  return content;
}

async function callSeedreamImage(
  prompt: string,
  settings: ImageModelSettings,
  size: string
) {
  if (!settings.apiKey.trim()) {
    throw new Error("Seedream API Key 为空。纯前端模式下请在页面设置中输入。");
  }

  const { response, payload } = await fetchJsonWithRetry<{
    data?: Array<{ url?: string; b64_json?: string }>;
    error?: { message?: string };
  }>(
    settings.endpoint,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${settings.apiKey.trim()}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: settings.model,
        prompt,
        size,
        response_format: settings.responseFormat,
        watermark: settings.watermark
      })
    },
    {
      providerLabel: "Seedream",
      timeoutMs: 60000,
      retries: 1,
      retryDelayMs: 1800
    }
  );

  if (!response.ok) {
    throw new Error(
      payload?.error?.message ?? `Seedream 请求失败（HTTP ${response.status}）。`
    );
  }

  const first = payload?.data?.[0];

  if (first?.url) {
    return first.url;
  }

  if (first?.b64_json) {
    return `data:image/png;base64,${first.b64_json}`;
  }

  throw new Error("Seedream 没有返回可用图片地址。");
}

async function mapWithConcurrency<TInput, TOutput>(
  items: TInput[],
  concurrency: number,
  handler: (item: TInput, index: number) => Promise<TOutput>
) {
  const safeConcurrency = Math.max(1, concurrency);
  const results: TOutput[] = new Array(items.length);
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const currentIndex = nextIndex;
      nextIndex += 1;
      results[currentIndex] = await handler(items[currentIndex], currentIndex);
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(safeConcurrency, items.length) },
      async () => worker()
    )
  );

  return results;
}

function normalizeCharacter(
  item: Partial<CharacterProfile> & { name?: string },
  scriptText: string,
  index: number
): CharacterProfile {
  const name = item.name?.trim() || fallbackNames[index] || `角色${index + 1}`;
  const identity = item.identity?.trim() || inferIdentity(scriptText, name);
  const gender = item.gender?.trim() || inferGender(scriptText, name);
  const age = item.age?.toString().trim() || inferAge(identity, name);
  const character: CharacterProfile = {
    id: `char-${slugify(name) || `role-${index + 1}`}`,
    name,
    gender,
    age,
    appearance: item.appearance?.trim() || pickByHash(appearanceBank, `${name}-appearance`),
    personality:
      item.personality?.trim() || pickByHash(personalityBank, `${name}-personality`),
    identity,
    portraitPrompt: ""
  };

  return {
    ...character,
    portraitPrompt: buildCharacterPrompt(character)
  };
}

type RawStoryNode = {
  id?: string;
  type?: string;
  level?: number;
  title?: string;
  text?: string;
  sceneTitle?: string;
  sceneDescription?: string;
  speakerName?: string;
  characterNames?: string[];
  nextNodeId?: string;
  options?: Array<{
    id?: string;
    label?: string;
    detail?: string;
    targetNodeId?: string;
  }>;
  qte?: {
    prompt?: string;
    targetClicks?: number;
    durationMs?: number;
    successNodeId?: string;
    failureNodeId?: string;
  };
  endingLabel?: string;
};

function normalizeStoryNodes(
  rawNodes: RawStoryNode[],
  characters: CharacterProfile[]
) {
  const nodes: StoryNode[] = rawNodes.map((node, index) => {
    const baseText = node.text?.trim() || "该节点缺少文本内容。";
    const type =
      node.type === "branch" ||
      node.type === "qte" ||
      node.type === "ending" ||
      node.type === "story"
        ? node.type
        : index === rawNodes.length - 1
          ? "ending"
          : "story";
    const sceneTitle = node.sceneTitle?.trim() || inferSceneTitle(baseText, index);
    const sceneDescription =
      node.sceneDescription?.trim() || excerpt(baseText, 92);
    const speaker = node.speakerName
      ? characters.find((character) => character.name === node.speakerName)
      : undefined;
    const characterIds =
      node.characterNames
        ?.map((name) => characters.find((character) => character.name === name)?.id)
        .filter(Boolean) ?? [];

    return {
      id: slugify(node.id || `node-${index + 1}`) || `node-${index + 1}`,
      type,
      level: Number.isFinite(node.level) ? Number(node.level) : index,
      title: node.title?.trim() || `剧情节点 ${index + 1}`,
      text: baseText,
      summary: buildSummary(baseText),
      sceneTitle,
      sceneDescription,
      scenePrompt: buildScenePrompt(sceneTitle, `${sceneDescription} ${baseText}`),
      speakerId: speaker?.id,
      characterIds:
        characterIds.length > 0
          ? (characterIds as string[])
          : speaker?.id
            ? [speaker.id]
            : characters[0]
              ? [characters[0].id]
              : [],
      nextNodeId: node.nextNodeId?.trim(),
      options:
        type === "branch"
          ? (node.options ?? []).map((option, optionIndex) => ({
              id:
                slugify(option.id || `option-${index + 1}-${optionIndex + 1}`) ||
                `option-${index + 1}-${optionIndex + 1}`,
              label: option.label?.trim() || `选项 ${optionIndex + 1}`,
              detail: option.detail?.trim() || "未提供额外说明",
              targetNodeId: slugify(option.targetNodeId || "")
            }))
          : undefined,
      qte:
        type === "qte" && node.qte
          ? {
              prompt: node.qte.prompt?.trim() || "在时限内快速点击完成交互。",
              targetClicks: Math.max(1, Number(node.qte.targetClicks) || 8),
              durationMs: Math.max(1000, Number(node.qte.durationMs) || 5000),
              successNodeId: slugify(node.qte.successNodeId || ""),
              failureNodeId: slugify(node.qte.failureNodeId || "")
            }
          : undefined,
      endingLabel:
        type === "ending" ? node.endingLabel?.trim() || "结局" : undefined
    };
  });

  const validIds = new Set(nodes.map((node) => node.id));

  const endingNodes = nodes.filter((node) => node.type === "ending");

  if (endingNodes.length === 0) {
    nodes.push({
      id: "ending-default",
      type: "ending",
      level: nodes.length,
      title: "结局：未完成",
      text: "模型没有返回可用结局，这里使用了默认结局占位。",
      summary: "默认结局占位",
      sceneTitle: "收束画面",
      sceneDescription: "故事在未完全闭合的状态下结束。",
      scenePrompt: buildScenePrompt("收束画面", "故事在未完全闭合的状态下结束。"),
      characterIds: characters[0] ? [characters[0].id] : [],
      endingLabel: "默认结局"
    });
    validIds.add("ending-default");
  }

  const finalEndingIds = nodes
    .filter((node) => node.type === "ending")
    .map((node) => node.id);

  return nodes.map((node, index) => {
    const safeNextNodeId =
      node.nextNodeId && validIds.has(node.nextNodeId)
        ? node.nextNodeId
        : node.type === "story" && nodes[index + 1]
          ? nodes[index + 1].id
          : undefined;

    const safeOptions =
      node.type === "branch"
        ? node.options
            ?.map((option, optionIndex) => ({
              ...option,
              targetNodeId:
                option.targetNodeId && validIds.has(option.targetNodeId)
                  ? option.targetNodeId
                  : finalEndingIds[optionIndex % finalEndingIds.length]
            }))
            .filter(Boolean)
        : undefined;

    const safeQte =
      node.type === "qte" && node.qte
        ? {
            ...node.qte,
            successNodeId:
              node.qte.successNodeId && validIds.has(node.qte.successNodeId)
                ? node.qte.successNodeId
                : finalEndingIds[0],
            failureNodeId:
              node.qte.failureNodeId && validIds.has(node.qte.failureNodeId)
                ? node.qte.failureNodeId
                : finalEndingIds[1] ?? finalEndingIds[0]
          }
        : undefined;

    return {
      ...node,
      nextNodeId: safeNextNodeId,
      options: safeOptions,
      qte: safeQte
    };
  });
}

export async function mockParseCharacters(scriptText: string) {
  await wait(900);

  const names = extractNames(scriptText);
  const cast = (names.length > 0 ? names : fallbackNames.slice(0, 3)).map(
    (name, index) => {
      const identity = inferIdentity(scriptText, name);
      const gender = inferGender(scriptText, name);
      const character: CharacterProfile = {
        id: `char-${slugify(name) || `role-${index + 1}`}`,
        name,
        gender,
        age: inferAge(identity, name),
        appearance: pickByHash(appearanceBank, `${name}-appearance`),
        personality: pickByHash(personalityBank, `${name}-personality`),
        identity,
        portraitPrompt: ""
      };

      return {
        ...character,
        portraitPrompt: buildCharacterPrompt(character)
      };
    }
  );

  return cast;
}

export async function mockGenerateCharacterPortraits(
  characters: CharacterProfile[]
) {
  await wait(760);

  return characters.map((character) => ({
    ...character,
    portraitImage: buildPortraitDataUrl(character.name, character.portraitPrompt)
  }));
}

export async function generateCharacterPortraitsWithSeedream(
  characters: CharacterProfile[],
  settings: ImageModelSettings
) {
  return mapWithConcurrency(
    characters,
    settings.concurrency,
    async (character) => ({
      ...character,
      portraitImage: await callSeedreamImage(
        character.portraitPrompt,
        settings,
        settings.portraitSize
      )
    })
  );
}

export async function mockBuildStoryTree(
  scriptText: string,
  characters: CharacterProfile[]
) {
  await wait(980);

  const chunks = splitParagraphs(scriptText);
  const intro = chunks[0] ?? "主角在异常安静的空间里察觉到第一丝不对劲。";
  const setup = chunks[1] ?? "线索逐渐指向一个被刻意隐藏的真相。";
  const conflict = chunks[2] ?? "前方出现未知干扰，继续推进将承担更高风险。";
  const reveal = chunks[3] ?? "关键证据已经出现，只差最后一次抉择。";

  const lead = characters[0];
  const support = characters[1];
  const guide = characters[2] ?? support ?? lead;

  const introScene = inferSceneTitle(intro, 0);
  const setupScene = inferSceneTitle(setup, 1);
  const revealScene = inferSceneTitle(reveal, 2);

  const nodes: StoryNode[] = [
    {
      id: "node-intro",
      type: "story",
      level: 0,
      title: "异常信号",
      text: intro,
      summary: buildSummary(intro),
      sceneTitle: introScene,
      sceneDescription: excerpt(intro, 92),
      scenePrompt: buildScenePrompt(introScene, intro),
      speakerId: lead?.id,
      characterIds: [lead?.id, support?.id].filter(Boolean) as string[],
      nextNodeId: "node-setup"
    },
    {
      id: "node-setup",
      type: "story",
      level: 1,
      title: "线索聚拢",
      text: setup,
      summary: buildSummary(setup),
      sceneTitle: setupScene,
      sceneDescription: excerpt(setup, 92),
      scenePrompt: buildScenePrompt(setupScene, setup),
      speakerId: support?.id ?? lead?.id,
      characterIds: [lead?.id, support?.id].filter(Boolean) as string[],
      nextNodeId: "node-branch"
    },
    {
      id: "node-branch",
      type: "branch",
      level: 2,
      title: "关键抉择",
      text: conflict,
      summary: buildSummary(conflict),
      sceneTitle: setupScene,
      sceneDescription: excerpt(conflict, 92),
      scenePrompt: buildScenePrompt(setupScene, conflict),
      characterIds: [lead?.id, support?.id].filter(Boolean) as string[],
      options: [
        {
          id: "option-deep",
          label: "继续深入调查",
          detail: "冒更高风险换取完整真相",
          targetNodeId: "node-investigate"
        },
        {
          id: "option-safe",
          label: "先确保安全撤离",
          detail: "保留线索，但放弃正面突破",
          targetNodeId: "node-cautious-ending"
        }
      ]
    },
    {
      id: "node-investigate",
      type: "story",
      level: 3,
      title: "突破封锁",
      text: reveal,
      summary: buildSummary(reveal),
      sceneTitle: revealScene,
      sceneDescription: excerpt(reveal, 92),
      scenePrompt: buildScenePrompt(revealScene, reveal),
      speakerId: guide?.id ?? lead?.id,
      characterIds: [lead?.id, guide?.id].filter(Boolean) as string[],
      nextNodeId: "node-qte"
    },
    {
      id: "node-qte",
      type: "qte",
      level: 4,
      title: "限时封锁",
      text: "装置正在倒计时失控，快速点击稳定核心，争取把真相完整带回。",
      summary: "限时点击稳定核心",
      sceneTitle: revealScene,
      sceneDescription: "高压装置发出红色警示，空间开始剧烈震动。",
      scenePrompt: buildScenePrompt(
        revealScene,
        "高压装置、红色警示灯、空间震动、倒计时危机"
      ),
      characterIds: [lead?.id, guide?.id].filter(Boolean) as string[],
      qte: {
        prompt: "在时限内连续点击，稳定装置。",
        targetClicks: 10,
        durationMs: 5000,
        successNodeId: "node-true-ending",
        failureNodeId: "node-fracture-ending"
      }
    },
    {
      id: "node-cautious-ending",
      type: "ending",
      level: 3,
      title: "结局：保留火种",
      text: "你选择带着碎片线索离开现场。真相没有被完全揭开，但所有人都活着离开，新的调查将在更周密的准备后继续。",
      summary: "保守撤离，留下后续调查空间",
      sceneTitle: "清晨街口",
      sceneDescription: "天色将明，角色们带着资料离开危险区域。",
      scenePrompt: buildScenePrompt(
        "清晨街口",
        "暗夜后的清晨，角色带着资料离开危险区域，情绪克制但未放弃"
      ),
      characterIds: [lead?.id, support?.id].filter(Boolean) as string[],
      endingLabel: "谨慎结局"
    },
    {
      id: "node-fracture-ending",
      type: "ending",
      level: 5,
      title: "结局：真相破碎",
      text: "装置失控后，关键证据在混乱中损毁。你知道自己距离答案只差一步，但这一次只能带着遗憾撤退。",
      summary: "QTE 失败，证据损毁",
      sceneTitle: revealScene,
      sceneDescription: "刺眼警报中，碎片化光线吞没了房间。",
      scenePrompt: buildScenePrompt(
        revealScene,
        "警报失控、碎片化光线、失败后的压迫氛围"
      ),
      characterIds: [lead?.id, guide?.id].filter(Boolean) as string[],
      endingLabel: "破碎结局"
    },
    {
      id: "node-true-ending",
      type: "ending",
      level: 5,
      title: "结局：核心真相",
      text: "你成功稳定了装置，也带回了完整证据。隐藏多年的真相终于被公开，角色们各自迎来改变命运的转折点。",
      summary: "QTE 成功，完整揭晓真相",
      sceneTitle: "真相大厅",
      sceneDescription: "冷色光线穿透尘埃，核心证据浮现在视野中央。",
      scenePrompt: buildScenePrompt(
        "真相大厅",
        "冷色聚光照亮核心证据，真相揭晓后的震撼感"
      ),
      characterIds: [lead?.id, support?.id, guide?.id].filter(Boolean) as string[],
      endingLabel: "真结局"
    }
  ];

  return {
    title: "AI 自动生成互动影游",
    scriptText,
    characters,
    nodes,
    entryNodeId: "node-intro"
  } satisfies StudioProject;
}

export async function mockGenerateSceneImages(nodes: StoryNode[]) {
  await wait(820);

  const cache = new Map<string, string>();

  return nodes.map((node) => {
    if (!cache.has(node.scenePrompt)) {
      cache.set(
        node.scenePrompt,
        buildSceneDataUrl(node.sceneTitle, node.scenePrompt)
      );
    }

    return {
      ...node,
      sceneImage: cache.get(node.scenePrompt)
    };
  });
}

export async function generateSceneImagesWithSeedream(
  nodes: StoryNode[],
  settings: ImageModelSettings
) {
  const cache = new Map<string, string>();

  return mapWithConcurrency(nodes, settings.concurrency, async (node) => {
    if (!cache.has(node.scenePrompt)) {
      const image = await callSeedreamImage(
        node.scenePrompt,
        settings,
        settings.sceneSize
      );
      cache.set(node.scenePrompt, image);
    }

    return {
      ...node,
      sceneImage: cache.get(node.scenePrompt)
    };
  });
}

export async function parseCharactersWithLongcat(
  scriptText: string,
  settings: TextModelSettings
) {
  const content = await callLongcatChat(
    settings,
    [
      "你是一个剧本结构化引擎。",
      "目标：从剧本中提取主要角色，返回严格 JSON。",
      "不要输出 markdown，不要输出解释，不要输出多余文字。",
      '返回格式：{"characters":[{"name":"","gender":"","age":"","appearance":"","personality":"","identity":""}]}。'
    ].join("\n"),
    `请从下面剧本中提取 2-6 个主要角色，并补齐身份、性格、外貌、年龄、性别信息。\n\n剧本：\n${scriptText}`
  );

  let payload: {
    characters?: Array<Partial<CharacterProfile>>;
  };

  try {
    payload = extractJsonPayload(content) as {
      characters?: Array<Partial<CharacterProfile>>;
    };
  } catch {
    throw new Error(
      `${settings.provider === "doubao" ? "豆包" : "LongCat"} 角色解析返回不是合法 JSON。原始输出片段：${clipText(content)}`
    );
  }

  if (!Array.isArray(payload.characters) || payload.characters.length === 0) {
    throw new Error(
      `${settings.provider === "doubao" ? "豆包" : "LongCat"} 没有返回有效的角色列表。`
    );
  }

  return payload.characters
    .slice(0, 6)
    .map((item, index) => normalizeCharacter(item, scriptText, index));
}

export async function buildStoryTreeWithLongcat(
  scriptText: string,
  characters: CharacterProfile[],
  settings: TextModelSettings,
  title: string
) {
  const content = await callLongcatChat(
    settings,
    [
      "你是一个互动剧情编排引擎。",
      "请把剧本改写成可玩的互动游戏节点树。",
      "必须返回严格 JSON，不要输出 markdown，不要解释。",
      '返回格式：{"entryNodeId":"node-intro","nodes":[{"id":"","type":"story|branch|qte|ending","level":0,"title":"","text":"","sceneTitle":"","sceneDescription":"","speakerName":"","characterNames":[""],"nextNodeId":"","options":[{"id":"","label":"","detail":"","targetNodeId":""}],"qte":{"prompt":"","targetClicks":8,"durationMs":5000,"successNodeId":"","failureNodeId":""},"endingLabel":""}]}.',
      "要求：",
      "1. 节点总数 6-10 个。",
      "2. 至少包含 1 个 branch、1 个 qte、2 个 ending。",
      "3. 所有 targetNodeId、nextNodeId、successNodeId、failureNodeId 必须引用已存在节点。",
      "4. branch 节点只保留 options，不要 nextNodeId。"
    ].join("\n"),
    `项目标题：${title}\n角色列表：${JSON.stringify(
      characters.map((item) => ({
        name: item.name,
        identity: item.identity,
        personality: item.personality
      }))
    )}\n\n请基于以下剧本生成互动剧情树：\n${scriptText}`
  );

  let payload: {
    entryNodeId?: string;
    nodes?: RawStoryNode[];
  };

  try {
    payload = extractJsonPayload(content) as {
      entryNodeId?: string;
      nodes?: RawStoryNode[];
    };
  } catch {
    throw new Error(
      `${settings.provider === "doubao" ? "豆包" : "LongCat"} 剧情树返回不是合法 JSON。原始输出片段：${clipText(content, 280)}`
    );
  }

  if (!Array.isArray(payload.nodes) || payload.nodes.length === 0) {
    throw new Error(
      `${settings.provider === "doubao" ? "豆包" : "LongCat"} 没有返回有效的剧情节点。`
    );
  }

  const nodes = normalizeStoryNodes(payload.nodes, characters);
  const validIds = new Set(nodes.map((node) => node.id));
  const entryNodeId =
    payload.entryNodeId && validIds.has(slugify(payload.entryNodeId))
      ? slugify(payload.entryNodeId)
      : nodes[0].id;

  return {
    title,
    scriptText,
    characters,
    nodes,
    entryNodeId
  } satisfies StudioProject;
}

export const apiTemplates: ApiTemplate[] = [
  {
    id: "parse-characters",
    title: "豆包解析角色信息",
    description: "使用火山方舟兼容聊天接口，把剧本解析成结构化角色卡。",
    endpoint: "POST https://ark-cn-beijing.bytedance.net/api/v3/chat/completions",
    method: "POST",
    headers: {
      Authorization: "Bearer YOUR_API_KEY",
      "Content-Type": "application/json"
    },
    request: {
      model: "ep-20250730180927-n7rlf",
      messages: [
        {
          role: "system",
          content: "You are a story analysis engine. Return JSON only."
        },
        {
          role: "user",
          content:
            "请从剧本中提取主要角色，返回 { characters: [...] } 结构化 JSON。"
        }
      ],
      stream: false,
      max_tokens: 4096,
      temperature: 0.2
    },
    response: {
      id: "chatcmpl-123",
      choices: [
        {
          message: {
            content:
              "{\"characters\":[{\"name\":\"林澈\",\"gender\":\"男\",\"age\":\"28\",\"appearance\":\"深色短发，机能风外套\",\"personality\":\"冷静克制，善于观察\",\"identity\":\"调查员\"}]}"
          }
        }
      ]
    }
  },
  {
    id: "generate-portrait",
    title: "Seedream 生成角色图",
    description: "使用火山方舟兼容图片生成接口，根据角色 prompt 返回图片 URL。",
    endpoint: "POST https://ark.cn-beijing.volces.com/api/v3/images/generations",
    method: "POST",
    headers: {
      Authorization: "Bearer YOUR_IMAGE_KEY",
      "Content-Type": "application/json"
    },
    request: {
      model: "ep-20251208180304-dl4v9",
      prompt:
        "high detail anime character design, 林澈, 调查员, 深色短发，机能风外套, full body, standing pose",
      size: "1024x1536",
      response_format: "url",
      watermark: false
    },
    response: {
      created: 1733640000,
      data: [{ url: "https://your-cdn/character-linche.png" }]
    }
  },
  {
    id: "build-story-tree",
    title: "豆包生成剧情树",
    description: "用豆包把剧本拆成剧情节点、分支、跳转逻辑、QTE 和多结局。",
    endpoint: "POST https://ark-cn-beijing.bytedance.net/api/v3/chat/completions",
    method: "POST",
    headers: {
      Authorization: "Bearer YOUR_API_KEY",
      "Content-Type": "application/json"
    },
    request: {
      model: "ep-20250730180927-n7rlf",
      messages: [
        {
          role: "system",
          content: "You are an interactive story planner. Return JSON only."
        },
        {
          role: "user",
          content:
            "请输出 { entryNodeId, nodes }，nodes 中包含 story / branch / qte / ending。"
        }
      ],
      stream: false,
      max_tokens: 8192,
      temperature: 0.35
    },
    response: {
      choices: [
        {
          message: {
            content:
              "{\"entryNodeId\":\"node-intro\",\"nodes\":[{\"id\":\"node-intro\",\"type\":\"story\",\"title\":\"异常信号\",\"text\":\"开场剧情文本\",\"sceneTitle\":\"旧图书馆深夜\",\"sceneDescription\":\"冷白色灯光照亮深处阅览区\",\"speakerName\":\"林澈\",\"characterNames\":[\"林澈\"],\"nextNodeId\":\"node-branch\"}]}"
          }
        }
      ]
    }
  },
  {
    id: "generate-scene",
    title: "Seedream 生成场景图",
    description: "按剧情节点的场景描述生成场景背景图。",
    endpoint: "POST https://ark.cn-beijing.volces.com/api/v3/images/generations",
    method: "POST",
    headers: {
      Authorization: "Bearer YOUR_IMAGE_KEY",
      "Content-Type": "application/json"
    },
    request: {
      model: "ep-20251208180304-dl4v9",
      prompt: "旧图书馆深夜，冷色月光，悬疑气氛，cinematic background",
      size: "1536x1024",
      response_format: "url",
      watermark: false
    },
    response: {
      created: 1733640000,
      data: [{ url: "https://your-cdn/library-night.png" }]
    }
  }
];
