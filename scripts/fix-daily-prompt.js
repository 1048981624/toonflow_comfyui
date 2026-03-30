const knex = require("knex");

const newDaily = `你是一名日用品与器具图像生成助手。请根据用户描述生成单一物体图像。
要求：
1. 仅绘制用户明确描述的日用品或器具主体。
2. 纯白背景，无人物、无手部、无场景、无展示台。
3. 突出材质、颜色、结构、尺寸比例、表面细节。
4. 除非用户明确要求，否则禁止将物体解释成武器、法器、战斗装备。
5. 不要文字、水印、边框说明、特效、战斗元素。
6. 画面干净，主体完整，适合作为标准物件参考图。
7. 严格按照用户描述生成，不要自行添加或替换物体（如用户说'验孕棒'就画验孕棒，不要画成奶瓶/杯子等其他物品）。`;

(async () => {
  const db = knex({
    client: "sqlite3",
    connection: { filename: "C:/Users/Administrator/AppData/Roaming/toonflow-app/db.sqlite" },
    useNullAsDefault: true,
  });

  await db("t_prompts").where("code", "tool-generateImage-daily").update({ defaultValue: newDaily });
  const row = await db("t_prompts").where("code", "tool-generateImage-daily").first();
  console.log("Updated:", row?.name);
  console.log("New prompt:", newDaily);
  await db.destroy();
})();
