const knex = require("knex");
const db = knex({
  client: "sqlite3",
  connection: { filename: "C:/Users/Administrator/AppData/Roaming/toonflow-app/db.sqlite" },
  useNullAsDefault: true,
});
const custom = `你是一名角色设定图生成助手。请根据用户提供的人物描述，生成一张干净、专业的角色设定参考图。
要求：
1. 2D 动漫风格。
2. 纯白背景。
3. 展示同一角色的四个视角：头像特写、正面站姿、侧面站姿、背面站姿。
4. 角色形象保持一致，服装一致，五官一致。
5. 不要文字、标签、水印、边框说明、场景元素。
6. 不要武器、道具、特效、多人。
7. 画面干净简洁，适合作为角色设计参考。
直接生成图片，不要输出任何说明文字。`;
(async()=>{
  await db("t_prompts").where({ code: "role-generateImage" }).update({ customValue: custom });
  const row = await db("t_prompts").where({ code: "role-generateImage" }).select("id","code","customValue").first();
  console.log(JSON.stringify(row, null, 2));
  await db.destroy();
})().catch(async (e)=>{ console.error(e); try{ await db.destroy(); }catch{} process.exit(1); });
