import assert from "node:assert/strict";
import { getAllPropPromptCodes, getPropPromptCodes } from "../src/utils/propPromptConfig";

const daily = getPropPromptCodes("daily");
assert.equal(daily.generate, "tool-generateImage-daily");
assert.equal(daily.polish, "tool-polish-daily");

const unknown = getPropPromptCodes("unknown");
assert.equal(unknown.generate, "tool-generateImage-daily");

const allCodes = getAllPropPromptCodes();
assert.ok(allCodes.includes("tool-generateImage-weapon"));
assert.ok(allCodes.includes("tool-polish-mark"));
assert.ok(allCodes.includes("tool-generateImage"));
assert.ok(allCodes.includes("tool-polish"));

console.log("prop prompt config tests passed");
