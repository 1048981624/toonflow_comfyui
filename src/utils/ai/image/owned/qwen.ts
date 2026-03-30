import "../type";
import axios from "axios";
import u from "@/utils";

export default async (input: ImageConfig, config: AIConfig): Promise<string> => {
  if (!config.model) throw new Error("缺少Model名称");
  if (!config.apiKey) throw new Error("缺少API Key");

  const apiKey = config.apiKey.replace(/Bearer\s+/g, "").trim();
  const baseURL = config.baseURL || "https://dashscope.aliyuncs.com/api/v1";
  const url = `${baseURL}/services/aigc/multimodal-generation/generation`;

  const fullPrompt = input.systemPrompt ? `${input.systemPrompt}\n\n${input.prompt}` : input.prompt;

  console.log("[Qwen Adapter] systemPrompt:", input.systemPrompt?.substring(0, 200));
  console.log("[Qwen Adapter] userPrompt:", input.prompt?.substring(0, 200));
  console.log("[Qwen Adapter] fullPrompt length:", fullPrompt.length);

  const body: Record<string, any> = {
    model: config.model,
    input: {
      messages: [
        {
          role: "user",
          content: input.imageBase64 && input.imageBase64.length
            ? [
                ...input.imageBase64.map((image) => ({ image })),
                { text: fullPrompt },
              ]
            : [{ text: fullPrompt }],
        },
      ],
    },
    parameters: {
      n: 1,
      size: input.aspectRatio === "16:9" ? "1664*928" : input.aspectRatio === "9:16" ? "928*1664" : "1024*1024",
      watermark: false,
      negative_prompt: "",
    },
  };

  try {
    const { data } = await axios.post(url, body, {
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      timeout: 60000,
    });

    const imageUrl = data?.output?.choices?.[0]?.message?.content?.find((item: any) => item.image)?.image;
    if (!imageUrl) {
      throw new Error(`Qwen 图片生成失败: ${JSON.stringify(data, null, 2)}`);
    }
    return imageUrl;
  } catch (error: any) {
    const msg = u.error(error).message || "Qwen 图片生成失败";
    throw new Error(msg);
  }
};
