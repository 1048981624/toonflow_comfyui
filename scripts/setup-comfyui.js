const Database = require("better-sqlite3");
const path = require("path");

const dbPath = "C:/Users/Administrator/AppData/Roaming/toonflow-app/db.sqlite";
const db = new Database(dbPath);

try {
  console.log("📁 Database:", dbPath);

  // 1. 插入 ComfyUI 配置到 t_config
  const insertStmt = db.prepare(`
    INSERT INTO t_config (type, manufacturer, model, apiKey, baseUrl, createTime, userId)
    VALUES ('image', 'comfyui', 'comfyui-default', '', 'http://127.0.0.1:8188', ?, 1)
  `);
  const result = insertStmt.run(Date.now());
  const configId = result.lastInsertRowid;
  console.log("✅ ComfyUI config inserted, id:", configId);

  // 2. 更新 t_aiModelMap
  const updates = [
    { key: "assetsImage", name: "资产图" },
    { key: "roleImage", name: "角色图" },
    { key: "sceneImage", name: "场景图" },
    { key: "storyboardImage", name: "分镜图" },
  ];

  const updateStmt = db.prepare("UPDATE t_aiModelMap SET configId = ? WHERE key = ?");
  for (const item of updates) {
    updateStmt.run(configId, item.key);
    console.log(`✅ Updated ${item.name} (${item.key}) → configId: ${configId}`);
  }

  // 3. 验证配置
  const verifyStmt = db.prepare(`
    SELECT t_aiModelMap.key, t_aiModelMap.name, t_config.manufacturer, t_config.baseUrl
    FROM t_aiModelMap
    LEFT JOIN t_config ON t_config.id = t_aiModelMap.configId
  `);
  const rows = verifyStmt.all();

  console.log("\n📊 当前配置：");
  console.table(rows);

  console.log("\n✅ ComfyUI 配置完成！");

} catch (error) {
  console.error("❌ Error:", error.message);
} finally {
  db.close();
}
