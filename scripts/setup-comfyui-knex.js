const knex = require("knex");
const path = require("path");

// 使用 Toonflow 运行时环境（better-sqlite3 through knex）
const dbPath = path.join(process.env.APPDATA || require("os").homedir() + "/AppData/Roaming", "toonflow-app", "db.sqlite");

console.log("Database:", dbPath);

// 使用 better-sqlite3 through knex configuration
const db = knex({
  client: "better-sqlite3",
  connection: {
    filename: dbPath,
  },
  useNullAsDefault: true,
});

(async () => {
  try {
    // 1. 插入 ComfyUI 配置
    const [configId] = await db("t_config").insert({
      type: "image",
      manufacturer: "comfyui",
      model: "comfyui-default",
      apiKey: "",
      baseUrl: "http://127.0.0.1:8188",
      createTime: Date.now(),
      userId: 1,
    });

    console.log("✅ ComfyUI config inserted, id:", configId);

    // 2. 更新映射
    await db("t_aiModelMap").whereIn("key", ["assetsImage", "roleImage", "sceneImage", "storyboardImage"]).update({ configId });
    console.log("✅ t_aiModelMap updated");

    // 3. 验证
    const rows = await db("t_aiModelMap")
      .leftJoin("t_config", "t_config.id", "t_aiModelMap.configId")
      .select("t_aiModelMap.key", "t_aiModelMap.name", "t_config.manufacturer", "t_config.baseUrl");

    console.log("\n📊 Current config:");
    console.table(rows);

  } catch (error) {
    console.error("❌ Error:", error.message);
  } finally {
    await db.destroy();
  }
})();
