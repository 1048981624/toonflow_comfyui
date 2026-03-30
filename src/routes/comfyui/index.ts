import express from "express";
import u from "@/utils";
import { z } from "zod";
import { success, error } from "@/lib/responseFormat";
import { validateFields } from "@/middleware/middleware";

const router = express.Router();

/**
 * 获取工作流列表
 * GET /api/comfyui/workflows
 */
router.get(
  "/workflows",
  async (req, res) => {
    try {
      const { projectId, assetType } = req.query;

      let query = u.db("t_comfyui_workflows").select("*");

      if (projectId) {
        query = query.where("projectId", Number(projectId));
      }

      if (assetType) {
        query = query.where("assetType", assetType as string);
      }

      const workflows = await query.orderBy("id", "desc");

      return res.status(200).send(success(workflows));
    } catch (e: any) {
      return res.status(500).send(error(e.message));
    }
  }
);

/**
 * 获取单个工作流
 * GET /api/comfyui/workflows/:id
 */
router.get(
  "/workflows/:id",
  async (req, res) => {
    try {
      const { id } = req.params;

      const workflow = await u
        .db("t_comfyui_workflows")
        .where("id", Number(id))
        .first();

      if (!workflow) {
        return res.status(404).send(error("工作流不存在"));
      }

      return res.status(200).send(success(workflow));
    } catch (e: any) {
      return res.status(500).send(error(e.message));
    }
  }
);

/**
 * 新增工作流
 * POST /api/comfyui/workflows
 */
router.post(
  "/workflows",
  validateFields({
    name: z.string().min(1).max(100),
    assetType: z.enum(["role", "scene", "props", "storyboard"]),
    workflowPath: z.string().min(1),
    defaultPrompt: z.string().optional(),
    defaultNegativePrompt: z.string().optional(),
    defaultWidth16_9: z.number().int().positive().default(1024),
    defaultHeight16_9: z.number().int().positive().default(576),
    defaultWidth9_16: z.number().int().positive().default(576),
    defaultHeight9_16: z.number().int().positive().default(1024),
    defaultSteps: z.number().int().positive().default(9),
    defaultCfg: z.number().positive().default(1.0),
    projectId: z.number().int().nonnegative().default(0),
    isEnabled: z.number().int().default(1),
  }),
  async (req, res) => {
    try {
      const {
        name,
        assetType,
        workflowPath,
        defaultPrompt,
        defaultNegativePrompt,
        defaultWidth16_9,
        defaultHeight16_9,
        defaultWidth9_16,
        defaultHeight9_16,
        defaultSteps,
        defaultCfg,
        projectId,
        isEnabled,
      } = req.body;

      const [id] = await u.db("t_comfyui_workflows").insert({
        name,
        assetType,
        workflowPath,
        defaultPrompt,
        defaultNegativePrompt,
        defaultWidth16_9,
        defaultHeight16_9,
        defaultWidth9_16,
        defaultHeight9_16,
        defaultSteps,
        defaultCfg,
        projectId,
        isEnabled,
      });

      return res.status(200).send(success({ id }));
    } catch (e: any) {
      return res.status(500).send(error(e.message));
    }
  }
);

/**
 * 更新工作流
 * PUT /api/comfyui/workflows/:id
 */
router.put(
  "/workflows/:id",
  validateFields({
    id: z.number().int().positive(),
    name: z.string().min(1).max(100).optional(),
    assetType: z.enum(["role", "scene", "props", "storyboard"]).optional(),
    workflowPath: z.string().min(1).optional(),
    defaultPrompt: z.string().optional(),
    defaultNegativePrompt: z.string().optional(),
    defaultWidth16_9: z.number().int().positive().optional(),
    defaultHeight16_9: z.number().int().positive().optional(),
    defaultWidth9_16: z.number().int().positive().optional(),
    defaultHeight9_16: z.number().int().positive().optional(),
    defaultSteps: z.number().int().positive().optional(),
    defaultCfg: z.number().positive().optional(),
    projectId: z.number().int().nonnegative().optional(),
    isEnabled: z.number().int().optional(),
  }),
  async (req, res) => {
    try {
      const { id, ...updateData } = req.body;

      const exists = await u
        .db("t_comfyui_workflows")
        .where("id", id)
        .first();

      if (!exists) {
        return res.status(404).send(error("工作流不存在"));
      }

      await u
        .db("t_comfyui_workflows")
        .where("id", id)
        .update({
          ...updateData,
          updatedAt: u.db.fn.now(),
        });

      return res.status(200).send(success({}));
    } catch (e: any) {
      return res.status(500).send(error(e.message));
    }
  }
);

/**
 * 删除工作流
 * DELETE /api/comfyui/workflows/:id
 */
router.delete(
  "/workflows/:id",
  async (req, res) => {
    try {
      const { id } = req.params;

      const exists = await u
        .db("t_comfyui_workflows")
        .where("id", Number(id))
        .first();

      if (!exists) {
        return res.status(404).send(error("工作流不存在"));
      }

      await u.db("t_comfyui_workflows").where("id", Number(id)).del();

      return res.status(200).send(success({}));
    } catch (e: any) {
      return res.status(500).send(error(e.message));
    }
  }
);

/**
 * 测试 ComfyUI 连接
 * GET /api/comfyui/test-connection
 */
router.get(
  "/test-connection",
  async (req, res) => {
    try {
      const config = await u
        .db("t_config")
        .where("manufacturer", "comfyui")
        .first();

      if (!config) {
        return res.status(404).send(error("ComfyUI 配置不存在"));
      }

      const axios = await import("axios");
      const baseURL = config.baseURL || "http://127.0.0.1:8188";

      // 测试 ComfyUI 服务器连接
      const resp = await axios.default.get(`${baseURL}/system_stats`);

      return res.status(200).send(
        success({
          status: "connected",
          baseURL,
          systemStats: resp.data,
        })
      );
    } catch (e: any) {
      return res.status(500).send(
        error(`ComfyUI 连接失败：${e.message}`)
      );
    }
  }
);

export default router;
