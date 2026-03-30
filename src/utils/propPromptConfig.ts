import type { PropCategory } from "./propsClassifier";

export type ManagedPropCategory = PropCategory;

export interface PropPromptCodes {
  generate: string;
  polish: string;
  label: string;
}

export const PROP_PROMPT_CODE_MAP: Record<ManagedPropCategory, PropPromptCodes> = {
  daily: {
    generate: "tool-generateImage-daily",
    polish: "tool-polish-daily",
    label: "日用品/器具",
  },
  accessory: {
    generate: "tool-generateImage-accessory",
    polish: "tool-polish-accessory",
    label: "配饰/饰品",
  },
  container: {
    generate: "tool-generateImage-container",
    polish: "tool-polish-container",
    label: "容器/文档类",
  },
  mark: {
    generate: "tool-generateImage-mark",
    polish: "tool-polish-mark",
    label: "局部特征/非标准物体",
  },
  weapon: {
    generate: "tool-generateImage-weapon",
    polish: "tool-polish-weapon",
    label: "武器/战斗道具",
  },
};

export const LEGACY_PROP_PROMPT_CODES = {
  generate: "tool-generateImage",
  polish: "tool-polish",
};

export function getAllPropPromptCodes(): string[] {
  return [
    LEGACY_PROP_PROMPT_CODES.generate,
    LEGACY_PROP_PROMPT_CODES.polish,
    ...Object.values(PROP_PROMPT_CODE_MAP).flatMap((item) => [item.generate, item.polish]),
  ];
}

export function getPropPromptCodes(category: ManagedPropCategory | "unknown"): PropPromptCodes {
  if (category === "unknown") {
    return PROP_PROMPT_CODE_MAP.daily;
  }
  return PROP_PROMPT_CODE_MAP[category];
}
