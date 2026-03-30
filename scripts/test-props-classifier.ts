import assert from "node:assert/strict";
import { classifyPropCategory } from "../src/utils/propsClassifier";

type Case = {
  name: string;
  prompt: string;
  expected: string;
};

const cases: Case[] = [
  {
    name: "保温杯",
    prompt: "一个家用不锈钢保温杯，圆柱形，带杯盖，浅蓝色，简洁现代风格",
    expected: "daily",
  },
  {
    name: "哺乳枕",
    prompt: "U型哺乳枕，棉质面料，柔软填充，浅蓝色",
    expected: "daily",
  },
  {
    name: "孕妇照",
    prompt: "长方形木质相框中的照片，玻璃表面，暖色调印刷画面",
    expected: "container",
  },
  {
    name: "福气痣",
    prompt: "右耳后的一颗深褐色小痣，圆形，边界清晰",
    expected: "mark",
  },
  {
    name: "佩剑",
    prompt: "一把古风长剑，金属剑身，木质剑鞘，剑柄缠线",
    expected: "weapon",
  },
];

for (const item of cases) {
  const got = classifyPropCategory({ name: item.name, prompt: item.prompt });
  assert.equal(
    got.category,
    item.expected,
    `${item.name} expected ${item.expected}, got ${got.category} (source=${got.source})`,
  );
}

console.log("props classifier tests passed");
