# 🚀 Toonflow Qwen-Image 2.0 模型配置指南

## ✅ 配置完成！

**配置时间**: 2026 年 3 月 27 日 21:25  
**状态**: ✅ 数据库配置成功 ✅ API 测试成功

**模型信息**:
| 配置项 | 值 |
|--------|-----|
| **模型名称** | qwen-image-2.0 |
| **制造商** | qwen (阿里云百炼) |
| **BaseURL** | https://dashscope.aliyuncs.com/api/v1 |
| **API Key** | sk-f42b99c2a038462daddd90d3efe1abf3 |
| **模型类型** | ti2i (文生图) |
| **Grid** | 1 (单图生成) |

**API 测试结果**:
- ✅ 端点连接成功
- ✅ 图像生成成功
- ✅ 返回图片 URL 有效

**测试生成**:
- 提示词：一只可爱的卡通猫咪
- 生成尺寸：1024x1024
- 返回图片：https://dashscope-7c2c.oss-accelerate.aliyuncs.com/...

---

## 📋 使用方法

1. 打开 Toonflow 应用
2. 进入图片生成页面
3. 选择模型：qwen-image-2.0
4. 输入提示词
5. 点击生成

---

## 🔧 API 端点

- **生成端点**: https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation
- **请求格式**: input.messages 数组
- **支持参数**: n, size, watermark, negative_prompt

---

*最后更新：2026 年 3 月 27 日 21:25*
