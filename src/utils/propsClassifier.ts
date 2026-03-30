export type PropCategory = "daily" | "accessory" | "container" | "mark" | "weapon";

export interface PropClassifierInput {
  name?: string;
  prompt?: string;
  describe?: string;
}

export interface PropClassifierResult {
  category: PropCategory | "unknown";
  source: "rule" | "fallback";
  matchedKeyword?: string;
}

const CATEGORY_RULES: Array<{ category: PropCategory; keywords: string[] }> = [
  {
    category: "weapon",
    keywords: ["剑", "刀", "枪", "矛", "斧", "弓", "弩", "盾", "杖", "武器", "佩剑"],
  },
  {
    category: "mark",
    keywords: ["痣", "胎记", "疤", "疤痕", "印记", "纹路", "纹身", "徽记", "标记"],
  },
  {
    category: "accessory",
    keywords: ["戒指", "项链", "耳环", "耳坠", "手链", "发夹", "发簪", "胸针", "护符", "吊坠"],
  },
  {
    category: "container",
    keywords: ["相框", "照片", "卷轴", "书", "册", "瓶", "罐", "盒", "箱", "药盒", "奶瓶", "文件"],
  },
  {
    category: "daily",
    keywords: ["杯", "枕", "座椅", "椅", "保温杯", "哺乳枕", "抱枕", "安全座椅", "靠垫", "水壶", "勺", "碗"],
  },
];

function normalizeText(input: PropClassifierInput): string {
  return [input.name, input.prompt, input.describe].filter(Boolean).join(" ").toLowerCase();
}

export function classifyPropCategory(input: PropClassifierInput): PropClassifierResult {
  const text = normalizeText(input);

  for (const rule of CATEGORY_RULES) {
    for (const keyword of rule.keywords) {
      if (text.includes(keyword.toLowerCase())) {
        return {
          category: rule.category,
          source: "rule",
          matchedKeyword: keyword,
        };
      }
    }
  }

  return {
    category: "unknown",
    source: "fallback",
  };
}
