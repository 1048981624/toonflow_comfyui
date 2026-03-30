import axios from "axios";
import u from "@/utils";
import fs from "fs/promises";

interface WorkflowConfig {
  id: number;
  projectId: number;
  name: string;
  assetType: string;
  workflowPath: string;
  defaultPrompt: string | null;
  defaultNegativePrompt: string | null;
  defaultWidth16_9: number;
  defaultHeight16_9: number;
  defaultWidth9_16: number;
  defaultHeight9_16: number;
  defaultSteps: number;
  defaultCfg: number;
  isEnabled: number;
}

// 工作流文件缓存
const workflowCache = new Map<string, { workflow: any; mtime: number }>();

/**
 * 从工作流 JSON 中加载 links，建立映射
 */
function loadLinks(workflowData: any): {
  linksById: Record<number, [string, number]>;  // linkId -> [fromNode, fromOutput]
  linksByNodeInput: Record<string, number>;  // "nodeId:inputName" -> linkId
} {
  const links = workflowData.links || [];
  const linksById: Record<number, [string, number]> = {};
  const linksByNodeInput: Record<string, number> = {};

  for (const link of links) {
    if (link.length >= 5) {
      const linkId = link[0];
      const fromNode = String(link[1]);
      const fromOutput = link[2];
      const toNode = String(link[3]);
      const toInput = link[4];
      
      linksById[linkId] = [fromNode, fromOutput];
      linksByNodeInput[`${toNode}:${toInput}`] = linkId;
    }
  }

  return { linksById, linksByNodeInput };
}

/**
 * 标准 ComfyUI 节点的 widget 输入顺序
 * 这是关键！widgets_values 的顺序是按照这个顺序排列的
 */
const WIDGET_ORDERS: Record<string, string[]> = {
  KSampler: ['seed', 'randomize', 'steps', 'cfg', 'sampler_name', 'scheduler', 'denoise'],
  CLIPLoader: ['clip_name', 'type', 'device'],
  VAELoader: ['vae_name'],
  UNETLoader: ['unet_name', 'weight_dtype'],
  LoraLoaderModelOnly: ['model', 'lora_name', 'strength_model'],
  ModelSamplingAuraFlow: ['model', 'shift'],
  EmptySD3LatentImage: ['width', 'height', 'batch_size'],
  CLIPTextEncode: ['clip', 'text'],
  ConditioningZeroOut: ['conditioning'],
  VAEDecode: ['samples', 'vae'],
  SaveImage: ['images', 'filename_prefix'],
};

/**
 * 将 ComfyUI workflow JSON 格式转换为 API prompt 格式
 * 
 * 工作流 JSON 格式:
 * {
 *   "nodes": [
 *     {"id": 39, "type": "CLIPLoader", "inputs": [...], "widgets_values": [...]},
 *   ],
 *   "links": [[linkId, fromNode, fromOutput, toNode, toInput, type], ...]
 * }
 * 
 * API 格式:
 * {
 *   "39": {"class_type": "CLIPLoader", "inputs": {"clip_name": "value"}},
 * }
 */
function convertWorkflowToApiFormat(workflowData: any): Record<string, any> {
  const nodes = workflowData.nodes || [];
  const { linksById, linksByNodeInput } = loadLinks(workflowData);
  const apiPrompt: Record<string, any> = {};

  for (const node of nodes) {
    const nodeId = String(node.id || '');
    const nodeType = node.type || node.class_type || '';
    const inputsList = node.inputs || [];
    const widgetsValues = node.widgets_values || [];

    if (!nodeId || !nodeType) continue;

    const apiInputs: Record<string, any> = {};
    const processedWidgets = new Set<string>();

    // 1. 首先处理所有链接输入
    for (const inp of inputsList) {
      const name = inp.name;
      const linkId = inp.link;

      if (linkId != null && linksById[linkId]) {
        const [fromNode, fromOutput] = linksById[linkId];
        apiInputs[name] = [fromNode, fromOutput];
        processedWidgets.add(name);
      }
    }

    // 2. 然后处理 widget 输入 - 按照标准顺序
    const widgetOrder = WIDGET_ORDERS[nodeType];
    if (widgetOrder) {
      let widgetsIdx = 0;
      for (const name of widgetOrder) {
        if (!processedWidgets.has(name)) {
          if (widgetsIdx < widgetsValues.length) {
            apiInputs[name] = widgetsValues[widgetsIdx];
          }
          widgetsIdx++;
        }
      }
    } else {
      // 备选方案：按照 inputs 中的 widget 顺序
      for (const inp of inputsList) {
        const name = inp.name;
        if (!processedWidgets.has(name) && inp.widget) {
          if (widgetsIdx < widgetsValues.length) {
            apiInputs[name] = widgetsValues[widgetsIdx];
            widgetsIdx++;
          }
        }
      }
    }

    apiPrompt[nodeId] = {
      class_type: nodeType,
      inputs: apiInputs,
    };
  }

  return apiPrompt;
}

/**
 * 修改工作流参数
 * - 设置提示词
 * - 设置分辨率
 * - 设置采样参数
 */
function modifyWorkflowParams(
  apiPrompt: Record<string, any>,
  params: {
    prompt: string;
    negativePrompt?: string;
    width: number;
    height: number;
    steps: number;
    cfg: number;
    seed: number;
    filenamePrefix?: string;
  }
): Record<string, any> {
  const modified = JSON.parse(JSON.stringify(apiPrompt));  // 深拷贝

  // 遍历所有节点，修改参数
  for (const [nodeId, nodeData] of Object.entries(modified)) {
    const node = nodeData as any;
    const classType = node.class_type;
    const inputs = node.inputs || {};

    switch (classType) {
      case 'CLIPTextEncode':
        // 设置提示词
        if (inputs.text !== undefined) {
          inputs.text = params.prompt;
        }
        break;

      case 'ConditioningZeroOut':
        // 设置负面提示词（如果有）
        if (params.negativePrompt && inputs.conditioning !== undefined) {
          // ConditioningZeroOut 不需要修改，它本身就是负面 Conditioning
        }
        break;

      case 'EmptySD3LatentImage':
      case 'EmptyLatentImage':
        // 设置分辨率
        if (inputs.width !== undefined) inputs.width = params.width;
        if (inputs.height !== undefined) inputs.height = params.height;
        if (inputs.batch_size !== undefined) inputs.batch_size = 1;
        break;

      case 'KSampler':
        // 设置采样参数
        if (inputs.seed !== undefined) inputs.seed = params.seed;
        if (inputs.steps !== undefined) inputs.steps = params.steps;
        if (inputs.cfg !== undefined) inputs.cfg = params.cfg;
        if (inputs.denoise !== undefined) inputs.denoise = 1.0;
        break;

      case 'SaveImage':
        // 设置输出文件名
        if (inputs.filename_prefix !== undefined) {
          inputs.filename_prefix = params.filenamePrefix || 'toonflow';
        }
        break;
    }
  }

  return modified;
}

/**
 * 提交任务到 ComfyUI
 */
async function submitPrompt(baseURL: string, workflow: any): Promise<string> {
  const queueResp = await axios.post(`${baseURL}/prompt`, {
    prompt: workflow,
    client_id: "toonflow-" + Date.now(),
  });
  return queueResp.data.prompt_id;
}

/**
 * 等待生成完成并下载图片
 */
async function waitForCompletionAndDownload(
  baseURL: string,
  promptId: string,
  timeoutMs = 300000
): Promise<Buffer> {
  const startTime = Date.now();
  console.log(`[ComfyUI] Waiting for completion (timeout: ${timeoutMs / 1000}s)`);

  while (Date.now() - startTime < timeoutMs) {
    await new Promise((resolve) => setTimeout(resolve, 1000));

    const historyResp = await axios.get(`${baseURL}/history/${promptId}`);
    const history = historyResp.data;

    if (history && history[promptId]) {
      const outputs = history[promptId].outputs;
      for (const nodeId in outputs) {
        const output = outputs[nodeId];
        if (output.images && output.images.length > 0) {
          const image = output.images[0];
          const imageUrl = `${baseURL}/view?filename=${image.filename}&subfolder=${image.subfolder || ""}&type=${image.type || "output"}`;
          console.log(`[ComfyUI] Downloading image: ${imageUrl}`);
          const imgResp = await axios.get(imageUrl, { responseType: "arraybuffer" });
          return Buffer.from(imgResp.data);
        }
      }
    }
  }

  throw new Error("ComfyUI 生成超时（5 分钟）");
}

/**
 * ComfyUI 适配器主函数
 * 
 * 流程：
 * 1. 获取工作流配置
 * 2. 读取工作流 JSON 文件
 * 3. 转换为 API 格式
 * 4. 修改参数（提示词、分辨率等）
 * 5. 提交到 ComfyUI
 * 6. 等待完成并下载图片
 */
export default async function comfyuiAdapter(input: ImageConfig, config: AIConfig): Promise<string> {
  const baseURL = config.baseURL || "http://127.0.0.1:8188";

  console.log("[ComfyUI Adapter] baseURL:", baseURL);
  console.log("[ComfyUI Adapter] prompt:", input.prompt?.substring(0, 100));

  try {
    // 1. 获取工作流配置
    const workflowConfig = await getWorkflowConfig(config.workflowId, input.taskClass);
    console.log(`[ComfyUI] Using workflow: ${workflowConfig.name} (${workflowConfig.assetType})`);
    console.log(`[ComfyUI] Workflow path: ${workflowConfig.workflowPath}`);

    // 2. 读取工作流 JSON 文件
    const workflowData = await readWorkflowFile(workflowConfig.workflowPath);
    console.log(`[ComfyUI] Loaded workflow with ${workflowData.nodes?.length || 0} nodes`);

    // 3. 转换为 API 格式
    const apiPrompt = convertWorkflowToApiFormat(workflowData);
    console.log(`[ComfyUI] Converted to API format with ${Object.keys(apiPrompt).length} nodes`);

    // 4. 获取项目视频比例
    const project = await u.db("t_project").where("id", input.projectId).select("videoRatio").first();
    const aspectRatio = project?.videoRatio || "16:9";
    console.log(`[ComfyUI] Project aspect ratio: ${aspectRatio}`);

    // 5. 计算分辨率
    const [width, height] = aspectRatio === "16:9"
      ? [workflowConfig.defaultWidth16_9 || 1024, workflowConfig.defaultHeight16_9 || 576]
      : [workflowConfig.defaultWidth9_16 || 576, workflowConfig.defaultHeight9_16 || 1024];

    // 6. 构建参数
    const params = {
      prompt: input.prompt || "",
      negativePrompt: workflowConfig.defaultNegativePrompt || undefined,
      width,
      height,
      steps: config.steps || workflowConfig.defaultSteps || 9,
      cfg: config.cfg || workflowConfig.defaultCfg || 1.0,
      seed: Math.floor(Math.random() * 2 ** 64),
      filenamePrefix: 'toonflow',
    };

    // 7. 修改工作流参数
    const modifiedWorkflow = modifyWorkflowParams(apiPrompt, params);
    console.log(`[ComfyUI] Resolution: ${width}x${height}, Steps: ${params.steps}, CFG: ${params.cfg}`);

    // 8. 提交到 ComfyUI
    const promptId = await submitPrompt(baseURL, modifiedWorkflow);
    console.log(`[ComfyUI] Queued, promptId: ${promptId}`);

    // 9. 等待完成并下载
    const imageBuffer = await waitForCompletionAndDownload(baseURL, promptId);

    // 10. 返回 base64
    return `data:image/jpeg;base64,${imageBuffer.toString("base64")}`;
  } catch (error: any) {
    const msg = u.error(error).message || "ComfyUI 图片生成失败";
    console.error("[ComfyUI Adapter] Error:", msg);
    throw new Error(msg);
  }
}

/**
 * 获取工作流配置
 */
async function getWorkflowConfig(workflowId: number | undefined, taskClass: string | undefined): Promise<WorkflowConfig> {
  let query = u.db("t_comfyui_workflows").where("isEnabled", 1);

  if (workflowId) {
    query = query.where("id", workflowId);
  } else if (taskClass) {
    const assetTypeMap: Record<string, string> = {
      "角色图生成": "role",
      "场景图生成": "scene",
      "道具图生成": "props",
      "分镜图生成": "storyboard",
    };
    for (const [key, assetType] of Object.entries(assetTypeMap)) {
      if (taskClass.includes(key)) {
        query = query.where("assetType", assetType);
        break;
      }
    }
  }

  const config = await query.first();
  if (!config) {
    throw new Error("未找到可用的 ComfyUI 工作流配置");
  }
  return config;
}

/**
 * 读取工作流文件（带缓存）
 */
async function readWorkflowFile(workflowPath: string): Promise<any> {
  const cached = workflowCache.get(workflowPath);
  if (cached) {
    try {
      const stat = await fs.stat(workflowPath);
      if (stat.mtimeMs <= cached.mtime) {
        console.log(`[ComfyUI] Using cached workflow: ${workflowPath}`);
        return cached.workflow;
      }
    } catch (e) {
      workflowCache.delete(workflowPath);
    }
  }

  console.log(`[ComfyUI] Reading workflow file: ${workflowPath}`);
  const content = await fs.readFile(workflowPath, "utf-8");
  const workflow = JSON.parse(content);

  const stat = await fs.stat(workflowPath);
  workflowCache.set(workflowPath, { workflow, mtime: stat.mtimeMs });

  return workflow;
}
