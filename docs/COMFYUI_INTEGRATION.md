# ToonFlow ComfyUI 集成方案

## 📋 现状分析

### 当前架构

```
ToonFlow 生图流程：
┌─────────────────┐
│ generateAssets  │  ← 用户请求 (type: role/scene/props/storyboard)
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ getPromptAi()   │  ← 从 t_aiModelMap + t_config 获取配置
│ manufacturer    │  ← volcengine/qwen/kling/gemini/comfyui...
│ apiKey          │  ← API Key
│ baseURL         │  ← API 地址
│ model           │  ← 模型名称
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ u.ai.image()    │  ← 调用厂商适配器
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ comfyui.ts      │  ← ComfyUI 适配器（已存在但简陋）
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│ ComfyUI Server  │  ← http://127.0.0.1:8188
└────────┬────────┘
```

### 现有 ComfyUI 适配器问题

**文件位置**: `src/utils/ai/image/comfyui.ts`

**当前问题**：
1. ❌ 使用硬编码的简单工作流（SD1.5 Checkpoint）
2. ❌ 不支持 ToonFlow 的工作流文件
3. ❌ 不支持 z_image_turbo 等高级模型
4. ❌ 分辨率映射不完整
5. ❌ 没有工作流配置管理

---

## 🎯 集成目标

### 方案 A：增强现有 comfyui.ts（推荐）

**核心思路**：
- 保留现有 API 接口不变
- 增强 comfyui.ts 支持工作流文件
- 在数据库中添加工作流配置

**优点**：
- ✅ 代码改动最小
- ✅ 兼容现有 UI
- ✅ 可逐步迁移

### 方案 B：新建 ComfyUI 工作流引擎

**核心思路**：
- 创建独立的工作流管理系统
- 支持动态加载工作流 JSON
- 提供工作流编辑器 UI

**优点**：
- ✅ 功能更完整
- ✅ 可扩展性强

**缺点**：
- ❌ 开发工作量大
- ❌ 需要 UI 改造

---

## 🔧 方案 A 实现细节（推荐）

### 1. 数据库扩展

#### 新增表：t_comfyui_workflows

```sql
CREATE TABLE t_comfyui_workflows (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,              -- 工作流名称（如：z_image_turbo 角色图）
  assetType TEXT NOT NULL,         -- 资产类型：role/scene/props/storyboard
  workflowPath TEXT NOT NULL,      -- 工作流 JSON 文件路径
  defaultPrompt TEXT,              -- 默认提示词模板
  defaultNegativePrompt TEXT,      -- 默认负面提示词
  defaultWidth INTEGER DEFAULT 1024,
  defaultHeight INTEGER DEFAULT 1024,
  defaultSteps INTEGER DEFAULT 9,
  defaultCfg FLOAT DEFAULT 1.0,
  isEnabled INTEGER DEFAULT 1,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

#### 扩展 t_config 表

```sql
ALTER TABLE t_config ADD COLUMN comfyuiServer TEXT DEFAULT '127.0.0.1:8188';
ALTER TABLE t_config ADD COLUMN workflowId INTEGER REFERENCES t_comfyui_workflows(id);
```

### 2. 修改 comfyui.ts

**文件**: `src/utils/ai/image/comfyui.ts`

```typescript
import axios from "axios";
import u from "@/utils";
import fs from "fs/promises";
import path from "path";

interface ComfyUIWorkflow {
  workflow: Record<string, any>;
  prompt?: string;
  negative_prompt?: string;
  seed?: number;
  steps?: number;
  cfg?: number;
  width?: number;
  height?: number;
}

export default async function comfyuiAdapter(input: ImageConfig, config: AIConfig): Promise<string> {
  const baseURL = config.baseURL || "http://127.0.0.1:8188";
  const workflowId = config.workflowId;

  console.log("[ComfyUI Adapter] baseURL:", baseURL);
  console.log("[ComfyUI Adapter] workflowId:", workflowId);
  console.log("[ComfyUI Adapter] prompt:", input.prompt?.substring(0, 100));

  // 1. 获取工作流配置
  let workflowConfig;
  if (workflowId) {
    workflowConfig = await u.db("t_comfyui_workflows")
      .where("id", workflowId)
      .first();
    
    if (!workflowConfig) {
      throw new Error(`工作流配置不存在：ID=${workflowId}`);
    }
  } else {
    // 根据资产类型自动选择工作流
    const assetTypeMap: Record<string, string> = {
      "role": "z_image_turbo 角色图",
      "scene": "z_image_turbo 场景图",
      "props": "z_image_turbo 道具图",
      "storyboard": "z_image_turbo 分镜图"
    };
    
    const typeKeyword = input.taskClass?.includes("角色") ? "role" :
                       input.taskClass?.includes("场景") ? "scene" :
                       input.taskClass?.includes("道具") ? "props" : "storyboard";
    
    workflowConfig = await u.db("t_comfyui_workflows")
      .where("name", "like", `%${assetTypeMap[typeKeyword] || "storyboard"}%`)
      .where("isEnabled", 1)
      .first();
  }

  if (!workflowConfig) {
    throw new Error("未找到可用的 ComfyUI 工作流配置，请先在后台配置");
  }

  // 2. 读取工作流 JSON 文件
  const workflowPath = workflowConfig.workflowPath;
  let workflowJson;
  try {
    const workflowContent = await fs.readFile(workflowPath, "utf-8");
    workflowJson = JSON.parse(workflowContent);
  } catch (error) {
    throw new Error(`读取工作流文件失败：${workflowPath}`);
  }

  // 3. 修改工作流参数
  const modifiedWorkflow = modifyWorkflow(
    workflowJson,
    {
      prompt: input.prompt || "",
      systemPrompt: input.systemPrompt || "",
      width: config.width || workflowConfig.defaultWidth || 1024,
      height: config.height || workflowConfig.defaultHeight || 1024,
      steps: config.steps || workflowConfig.defaultSteps || 9,
      cfg: config.cfg || workflowConfig.defaultCfg || 1.0,
      seed: Math.floor(Math.random() * 2**64)
    }
  );

  // 4. 提交到 ComfyUI
  try {
    const queueResp = await axios.post(`${baseURL}/prompt`, {
      prompt: modifiedWorkflow,
      client_id: "toonflow-" + Date.now()
    });

    const promptId = queueResp.data.prompt_id;
    console.log("[ComfyUI Adapter] queued, promptId:", promptId);

    // 5. 等待生成完成
    const imageBuffer = await waitForCompletionAndDownload(baseURL, promptId);

    // 6. 返回 base64（与现有 API 保持一致）
    return `data:image/jpeg;base64,${imageBuffer.toString("base64")}`;
  } catch (error: any) {
    const msg = u.error(error).message || "ComfyUI 图片生成失败";
    throw new Error(msg);
  }
}

function modifyWorkflow(workflow: any, params: any) {
  // 遍历节点，修改提示词和参数
  for (const node of workflow.nodes || []) {
    const nodeType = node.type || node.class_type;
    
    // 修改提示词节点
    if (nodeType?.includes("CLIPTextEncode") || nodeType?.includes("TextEncode")) {
      if (node.widgets_values?.length > 0) {
        // 合并 systemPrompt 和 prompt
        const fullPrompt = params.systemPrompt 
          ? `${params.systemPrompt}\n\n${params.prompt}`
          : params.prompt;
        node.widgets_values[0] = fullPrompt;
      }
      if (node.inputs?.text) {
        node.inputs.text = params.prompt;
      }
    }
    
    // 修改分辨率节点
    if (nodeType?.includes("Empty") && nodeType?.includes("Latent")) {
      if (node.widgets_values?.length >= 2) {
        node.widgets_values[0] = params.width;
        node.widgets_values[1] = params.height;
      }
      if (node.inputs?.width) node.inputs.width = params.width;
      if (node.inputs?.height) node.inputs.height = params.height;
    }
    
    // 修改采样器参数
    if (nodeType?.includes("KSampler")) {
      if (node.widgets_values?.length >= 7) {
        node.widgets_values[0] = params.seed;  // seed
        node.widgets_values[2] = params.steps; // steps
        node.widgets_values[4] = params.cfg;   // cfg
      }
    }
  }
  
  return workflow;
}

async function waitForCompletionAndDownload(
  baseURL: string, 
  promptId: string, 
  timeoutMs = 300000
): Promise<Buffer> {
  const startTime = Date.now();

  while (Date.now() - startTime < timeoutMs) {
    await new Promise(resolve => setTimeout(resolve, 1000));

    const historyResp = await axios.get(`${baseURL}/history/${promptId}`);
    const history = historyResp.data;

    if (history && history[promptId]) {
      const outputs = history[promptId].outputs;
      for (const nodeId in outputs) {
        const output = outputs[nodeId];
        if (output.images && output.images.length > 0) {
          const image = output.images[0];
          
          // 下载图片
          const imageUrl = `${baseURL}/view?filename=${image.filename}&subfolder=${image.subfolder || ""}&type=${image.type || "output"}`;
          const imgResp = await axios.get(imageUrl, { responseType: "arraybuffer" });
          
          return Buffer.from(imgResp.data);
        }
      }
    }
  }

  throw new Error("ComfyUI 生成超时（5 分钟）");
}
```

### 3. 后台管理 UI（新增页面）

**文件**: `src/pages/ComfyUIWorkflows.tsx`（新建）

```tsx
import React, { useState, useEffect } from 'react';
import { Table, Button, Form, Input, InputNumber, Switch, message } from 'antd';
import api from '@/api';

export default function ComfyUIWorkflows() {
  const [workflows, setWorkflows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadWorkflows();
  }, []);

  const loadWorkflows = async () => {
    setLoading(true);
    const res = await api.get('/api/comfyui/workflows');
    setWorkflows(res.data);
    setLoading(false);
  };

  const columns = [
    { title: 'ID', dataIndex: 'id', width: 60 },
    { title: '名称', dataIndex: 'name', width: 200 },
    { title: '资产类型', dataIndex: 'assetType', width: 100 },
    { title: '工作流路径', dataIndex: 'workflowPath', ellipsis: true },
    { title: '默认分辨率', render: (_, r) => `${r.defaultWidth}x${r.defaultHeight}` },
    { title: '步数/CFG', render: (_, r) => `${r.defaultSteps}/${r.defaultCfg}` },
    { title: '启用', dataIndex: 'isEnabled', render: (v) => v ? '✅' : '❌' },
    {
      title: '操作',
      render: (_, r) => (
        <>
          <Button size="small" onClick={() => editWorkflow(r)}>编辑</Button>
          <Button size="small" danger onClick={() => deleteWorkflow(r.id)}>删除</Button>
        </>
      )
    }
  ];

  return (
    <div>
      <h1>ComfyUI 工作流管理</h1>
      <Button type="primary" onClick={() => showAddModal()}>新增工作流</Button>
      <Table 
        dataSource={workflows} 
        columns={columns} 
        loading={loading}
        rowKey="id"
      />
    </div>
  );
}
```

### 4. 后端 API（新增路由）

**文件**: `src/routes/comfyui/workflows.ts`（新建）

```typescript
import express from "express";
import u from "@/utils";
import { success, error } from "@/lib/responseFormat";

const router = express.Router();

// 获取工作流列表
router.get("/workflows", async (req, res) => {
  try {
    const workflows = await u.db("t_comfyui_workflows")
      .orderBy("id", "desc")
      .select("*");
    return res.status(200).send(success(workflows));
  } catch (e) {
    return res.status(500).send(error(e.message));
  }
});

// 新增工作流
router.post("/workflows", async (req, res) => {
  try {
    const { name, assetType, workflowPath, defaultPrompt, defaultWidth, defaultHeight, defaultSteps, defaultCfg } = req.body;
    
    const [id] = await u.db("t_comfyui_workflows").insert({
      name,
      assetType,
      workflowPath,
      defaultPrompt,
      defaultWidth,
      defaultHeight,
      defaultSteps,
      defaultCfg,
      isEnabled: 1
    });
    
    return res.status(200).send(success({ id }));
  } catch (e) {
    return res.status(500).send(error(e.message));
  }
});

// 更新工作流
router.put("/workflows/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await u.db("t_comfyui_workflows")
      .where("id", id)
      .update(req.body);
    return res.status(200).send(success({}));
  } catch (e) {
    return res.status(500).send(error(e.message));
  }
});

// 删除工作流
router.delete("/workflows/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await u.db("t_comfyui_workflows").where("id", id).del();
    return res.status(200).send(success({}));
  } catch (e) {
    return res.status(500).send(error(e.message));
  }
});

export default router;
```

### 5. 注册路由

**文件**: `src/router.ts`

```typescript
// 添加 ComfyUI 路由
import comfyuiRoutes from "@/routes/comfyui/workflows";
app.use("/api/comfyui", comfyuiRoutes);
```

---

## 📝 配置示例

### 插入默认工作流配置

```sql
-- z_image_turbo 角色图工作流
INSERT INTO t_comfyui_workflows (name, assetType, workflowPath, defaultPrompt, defaultWidth, defaultHeight, defaultSteps, defaultCfg)
VALUES (
  'z_image_turbo 角色图',
  'role',
  'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json',
  '请根据以下参数生成角色标准四视图：\n\n**基础参数：**\n- 画风风格：{artStyle}\n\n**角色设定：**\n- 名称：{name}\n- 提示词：{prompt}',
  1280,
  1280,
  9,
  1.0
);

-- z_image_turbo 场景图工作流
INSERT INTO t_comfyui_workflows (name, assetType, workflowPath, defaultPrompt, defaultWidth, defaultHeight, defaultSteps, defaultCfg)
VALUES (
  'z_image_turbo 场景图',
  'scene',
  'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json',
  '请根据以下参数生成标准场景图：\n\n**基础参数：**\n- 画风风格：{artStyle}\n\n**场景设定：**\n- 名称：{name}\n- 提示词：{prompt}',
  1280,
  1280,
  9,
  1.0
);

-- z_image_turbo 道具图工作流
INSERT INTO t_comfyui_workflows (name, assetType, workflowPath, defaultPrompt, defaultWidth, defaultHeight, defaultSteps, defaultCfg)
VALUES (
  'z_image_turbo 道具图',
  'props',
  'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json',
  '请根据以下参数生成标准道具图：\n\n**基础参数：**\n- 画风风格：{artStyle}\n- 道具分类：{propCategory}\n\n**道具设定：**\n- 名称：{name}\n- 提示词：{prompt}',
  1280,
  1280,
  9,
  1.0
);

-- z_image_turbo 分镜图工作流
INSERT INTO t_comfyui_workflows (name, assetType, workflowPath, defaultPrompt, defaultWidth, defaultHeight, defaultSteps, defaultCfg)
VALUES (
  'z_image_turbo 分镜图',
  'storyboard',
  'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json',
  '请根据以下参数生成标准分镜图：\n\n**基础参数：**\n- 画风风格：{artStyle}\n\n**分镜设定：**\n- 名称：{name}\n- 提示词：{prompt}',
  1280,
  1280,
  9,
  1.0
);
```

### 配置 t_aiModelMap

```sql
-- 添加 ComfyUI 配置
INSERT INTO t_config (model, apiKey, baseURL, manufacturer, comfyuiServer, modelType)
VALUES (
  'z_image_turbo',
  'local',  -- API Key 占位符
  'http://127.0.0.1:8188',
  'comfyui',
  'http://127.0.0.1:8188',
  'image'
);

-- 关联到资产图片生成
INSERT INTO t_aiModelMap (configId, name, key)
VALUES (
  (SELECT id FROM t_config WHERE manufacturer='comfyui' LIMIT 1),
  '资产图片生成 (ComfyUI)',
  'assetsImage'
);
```

---

## 🧪 测试流程

### 1. 单元测试

```typescript
// src/utils/ai/image/__tests__/comfyui.test.ts
import comfyuiAdapter from "../comfyui";
import u from "@/utils";

describe("ComfyUI Adapter", () => {
  it("should generate image with z_image_turbo workflow", async () => {
    const input: ImageConfig = {
      prompt: "透明塑料瓶装薰衣草味洗发水",
      systemPrompt: "生成标准道具图",
      taskClass: "道具图生成",
      name: "洗发水",
      describe: "薰衣草味",
      projectId: 1,
      aspectRatio: "1:1"
    };

    const config: AIConfig = {
      manufacturer: "comfyui",
      model: "z_image_turbo",
      apiKey: "local",
      baseURL: "http://127.0.0.1:8188"
    };

    const result = await comfyuiAdapter(input, config);
    expect(result).toMatch(/^data:image\/jpeg;base64,/);
  });
});
```

### 2. 手动测试

1. 启动 ComfyUI 服务器
2. 在 ToonFlow 后台配置 ComfyUI 工作流
3. 在资产生成页面选择"ComfyUI"作为图片生成方式
4. 输入提示词，点击生成
5. 验证图片是否正确生成

---

## 📊 迁移计划

### 阶段 1：基础集成（1-2 天）
- [ ] 创建数据库表 `t_comfyui_workflows`
- [ ] 修改 `comfyui.ts` 支持工作流文件
- [ ] 插入默认工作流配置

### 阶段 2：后台管理（2-3 天）
- [ ] 创建后台管理 UI 页面
- [ ] 实现工作流 CRUD API
- [ ] 测试工作流配置

### 阶段 3：联调测试（1-2 天）
- [ ] 单元测试
- [ ] 集成测试
- [ ] 性能优化

### 阶段 4：上线部署（1 天）
- [ ] 数据库迁移脚本
- [ ] 生产环境配置
- [ ] 监控告警

---

## 🔒 安全考虑

1. **工作流文件路径验证**
   - 限制工作流文件必须在 ComfyUI 目录内
   - 禁止访问 `..` 路径

2. **ComfyUI 服务器白名单**
   - 只允许配置内网地址
   - 禁止访问外网地址

3. **资源限制**
   - 设置生成超时时间（5 分钟）
   - 限制并发任务数量

---

## 📈 性能优化

1. **工作流缓存**
   - 缓存已加载的工作流 JSON
   - 避免重复读取文件

2. **连接池**
   - 复用 ComfyUI HTTP 连接
   - 减少连接开销

3. **批量生成**
   - 支持批量提交任务
   - 并行等待多个任务完成

---

*文档版本：1.0 | 创建时间：2026-03-29*
