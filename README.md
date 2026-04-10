# AI 游戏自动化生产平台

一个纯前端实现的 AI 游戏自动化生产平台，不需要后端，不需要数据库。

当前版本包含：

- txt / Markdown / docx 剧本上传与编辑
- mock / 豆包角色解析
- mock / Seedream 角色立绘生成
- mock / 豆包剧情树生成
- mock / Seedream 场景图生成
- 前端试玩器
- 导出独立 HTML 游戏文件

## 本地运行

```bash
npm install
npm run dev
```

如果你希望本地默认带上豆包 / Seedream 配置，可以先复制环境变量模板：

```bash
cp .env.example .env.local
```

然后把 `.env.local` 里的 key 填上。

如果你本机是 Node 25，脚本已经自动加了 `--no-experimental-webstorage`，
用来规避 Next.js 开发模式和 Node 实验性 `localStorage` 的兼容问题。

## 项目结构

```text
.
├── app/
│   ├── globals.css                 # 全局样式与工作台视觉系统
│   ├── layout.tsx                  # 全局布局
│   └── page.tsx                    # 平台首页入口
├── components/
│   ├── game-player.tsx             # 前端试玩器
│   ├── studio-platform.tsx         # 主工作台页面
│   └── preview-runtime.tsx         # 旧示例预览组件
├── docs/
│   ├── 自动化游戏平台方案.md
│   └── 纯生图MVP方案.md
├── examples/
│   └── game.image-only.json        # 旧示例数据
├── lib/
│   ├── export-game-html.ts         # 导出独立 HTML 的模板生成器
│   ├── game.ts                     # 旧示例数据读取
│   └── mock-ai.ts                  # mock LLM / mock 绘图 API / API 模板
├── public/
│   └── assets/                     # 占位素材
├── types/
│   ├── game.ts                     # 旧示例类型
│   └── studio.ts                   # 新平台类型定义
├── package.json
└── README.md
```

## 核心流程

1. 上传 txt / Markdown / docx 剧本
2. 解析角色信息
3. 生成角色图
4. 生成剧情树
5. 生成场景图
6. 导出独立 HTML 游戏文件

## 环境变量

平台默认会从这些前端环境变量读取配置：

- `NEXT_PUBLIC_DOUBAO_API_KEY`
- `NEXT_PUBLIC_DOUBAO_MODEL`
- `NEXT_PUBLIC_DOUBAO_ENDPOINT`
- `NEXT_PUBLIC_SEEDREAM_API_KEY`
- `NEXT_PUBLIC_SEEDREAM_MODEL`
- `NEXT_PUBLIC_SEEDREAM_ENDPOINT`
- `NEXT_PUBLIC_SEEDREAM_PORTRAIT_SIZE`
- `NEXT_PUBLIC_SEEDREAM_SCENE_SIZE`

注意：

- 这些变量用于纯前端直连接口，因此会进入浏览器端 bundle
- 它们适合内部演示、灰度测试，不适合公开发布给不受控用户
- 如果要公网正式上线，推荐把第三方 AI 调用改成 Vercel API Route 代理

## Vercel 部署

这个项目可以直接部署到 Vercel，因为它本身就是标准 `Next.js` 应用。

### 1. 推到 GitHub

```bash
git init
git add .
git commit -m "feat: prepare vercel deployment"
```

然后推到你的 GitHub 仓库。

### 2. 在 Vercel 导入项目

在 Vercel 控制台选择：

1. `Add New Project`
2. 导入你的 GitHub 仓库
3. Framework 让它自动识别为 `Next.js`
4. Build Command 保持默认或填 `npm run build`
5. 点击 Deploy

### 3. 配置环境变量

在 Vercel 项目设置里打开：

`Project Settings -> Environment Variables`

把 `.env.example` 里的变量加进去，至少需要：

- `NEXT_PUBLIC_DOUBAO_API_KEY`
- `NEXT_PUBLIC_SEEDREAM_API_KEY`

推荐同时设置：

- `NEXT_PUBLIC_DOUBAO_MODEL`
- `NEXT_PUBLIC_DOUBAO_ENDPOINT`
- `NEXT_PUBLIC_SEEDREAM_MODEL`
- `NEXT_PUBLIC_SEEDREAM_ENDPOINT`
- `NEXT_PUBLIC_SEEDREAM_PORTRAIT_SIZE`
- `NEXT_PUBLIC_SEEDREAM_SCENE_SIZE`

改完环境变量后重新部署一次。

### 4. 上线后验证

至少验证这些页面：

- `/`
- `/parse`
- `/characters`
- `/story-tree`
- `/builder`
- `/play`

再实际走一遍：

1. 上传剧本
2. 解析角色
3. 生成剧情树
4. 生成角色图 / 场景图
5. 导出 HTML

## 豆包接入说明

平台首页已经内置豆包设置面板：

- 文本生成来源可切换为 `豆包`
- 如果设置了环境变量，会自动带出默认值
- 用户也可以在页面里手动改

当前接入范围：

- 角色解析：支持豆包
- 剧情树生成：支持豆包
- 角色图：支持 Mock / Seedream
- 场景图：支持 Mock / Seedream

当前默认文本模型：

- model: `ep-20250730180927-n7rlf`
- endpoint: `https://ark-cn-beijing.bytedance.net/api/v3/chat/completions`

## Seedream 接入说明

平台首页已经内置 Seedream 设置面板：

- 图像生成来源可切换为 `Mock / Seedream 4.0`
- 如果设置了环境变量，会自动带出默认值
- 模型 ID、endpoint、尺寸、并发数、response_format 都可改
- 用户也可以在页面里手动改

当前默认配置：

- model: `ep-20251208180304-dl4v9`
- endpoint: `https://ark.cn-beijing.volces.com/api/v3/images/generations`

角色图和场景图都共用这套图片接口配置。

## 支持的剧本上传格式

- `.txt`
- `.md`
- `.markdown`
- `.docx`

说明：

- `.docx` 使用前端 `mammoth` 直接提取文本内容
- 老式 `.doc` 纯前端兼容性较差，这一版不支持，建议先转换成 `.docx`

## 真实 API 替换位置

主要替换文件：

- `lib/mock-ai.ts`

你后续只需要把这些 mock 函数替换成真实 `fetch(...)`：

- `mockParseCharacters()`
- `mockGenerateCharacterPortraits()`
- `mockBuildStoryTree()`
- `mockGenerateSceneImages()`

## API 调用格式

### 1. 解析角色信息

```http
POST /v1/llm/parse-characters
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json
```

```json
{
  "model": "your-llm-model",
  "input": {
    "task": "parse_characters",
    "scriptText": "完整剧本内容"
  }
}
```

返回示例：

```json
{
  "characters": [
    {
      "name": "林澈",
      "gender": "男",
      "age": "28",
      "appearance": "深色短发，机能风外套",
      "personality": "冷静克制，善于观察",
      "identity": "调查员"
    }
  ]
}
```

### 2. 生成角色图

```http
POST /v1/image/generate-character
Authorization: Bearer YOUR_IMAGE_KEY
Content-Type: application/json
```

```json
{
  "model": "jimeng-image-model",
  "prompt": "high detail anime character design, 林澈, 调查员, 深色短发，机能风外套, full body, standing pose",
  "size": "1024x1536"
}
```

返回示例：

```json
{
  "imageUrl": "https://your-cdn/character-linche.png"
}
```

### 3. 生成剧情树

```http
POST /v1/llm/build-story-tree
Authorization: Bearer YOUR_API_KEY
Content-Type: application/json
```

```json
{
  "model": "your-llm-model",
  "input": {
    "task": "build_story_tree",
    "scriptText": "完整剧本内容",
    "characters": [
      {
        "name": "林澈",
        "identity": "调查员"
      }
    ]
  }
}
```

返回示例：

```json
{
  "entryNodeId": "node-intro",
  "nodes": [
    {
      "id": "node-intro",
      "type": "story",
      "title": "异常信号",
      "text": "开场剧情文本",
      "nextNodeId": "node-branch"
    },
    {
      "id": "node-branch",
      "type": "branch",
      "options": [
        {
          "label": "继续调查",
          "targetNodeId": "node-a"
        },
        {
          "label": "先撤离",
          "targetNodeId": "node-b"
        }
      ]
    }
  ]
}
```

### 4. 生成场景图

```http
POST /v1/image/generate-scene
Authorization: Bearer YOUR_IMAGE_KEY
Content-Type: application/json
```

```json
{
  "model": "jimeng-image-model",
  "prompt": "旧图书馆深夜，冷色月光，悬疑气氛，cinematic background",
  "size": "1600x900"
}
```

返回示例：

```json
{
  "imageUrl": "https://your-cdn/library-night.png"
}
```

## 导出 HTML 的内容

导出的独立 HTML 文件内置：

- 场景图
- 角色图
- 剧情文字
- 选项按钮跳转
- QTE 交互
- 多结局

也就是说，用户不需要平台环境，拿到单个 HTML 文件就可以直接打开试玩。
