/**
 * ToonFlow ComfyUI 集成 - 数据库迁移脚本
 * 迁移 001: 添加 ComfyUI 工作流配置表
 * 
 * 执行方式：node migrations/001_add_comfyui_workflows.js
 */

const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// 数据库路径
const dbPath = path.join(
  process.env.APPDATA || process.env.HOME,
  '../Roaming/toonflow-app/db.sqlite'
);

console.log('📌 数据库路径:', dbPath);

// 连接数据库
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('❌ 数据库连接失败:', err.message);
    process.exit(1);
  }
  console.log('✅ 数据库连接成功');
});

// 迁移脚本
const migrations = [
  // 1. 创建 t_comfyui_workflows 表（支持 projectId + 16:9/9:16 分辨率）
  `
  CREATE TABLE IF NOT EXISTS t_comfyui_workflows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    projectId INTEGER DEFAULT 0,
    name TEXT NOT NULL,
    assetType TEXT NOT NULL,
    workflowPath TEXT NOT NULL,
    defaultPrompt TEXT,
    defaultNegativePrompt TEXT,
    defaultWidth16_9 INTEGER DEFAULT 1024,
    defaultHeight16_9 INTEGER DEFAULT 576,
    defaultWidth9_16 INTEGER DEFAULT 576,
    defaultHeight9_16 INTEGER DEFAULT 1024,
    defaultSteps INTEGER DEFAULT 9,
    defaultCfg FLOAT DEFAULT 1.0,
    isEnabled INTEGER DEFAULT 1,
    createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  `,

  // 2. 扩展 t_config 表
  `
  ALTER TABLE t_config ADD COLUMN comfyuiServer TEXT DEFAULT '127.0.0.1:8188';
  `,

  `
  ALTER TABLE t_config ADD COLUMN workflowId INTEGER REFERENCES t_comfyui_workflows(id);
  `,

  // 3. 插入默认工作流配置（4 类资产）
  `
  INSERT INTO t_comfyui_workflows (projectId, name, assetType, workflowPath, defaultWidth16_9, defaultHeight16_9, defaultWidth9_16, defaultHeight9_16, defaultSteps, defaultCfg) 
  VALUES 
    (0, 'z_image_turbo 角色图', 'role', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0),
    (0, 'z_image_turbo 场景图', 'scene', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0),
    (0, 'z_image_turbo 道具图', 'props', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0),
    (0, 'z_image_turbo 分镜图', 'storyboard', 'storyboard', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0);
  `,

  // 4. 添加 ComfyUI 配置到 t_config
  `
  INSERT INTO t_config (model, apiKey, baseURL, manufacturer, comfyuiServer, modelType)
  VALUES ('z_image_turbo', 'local', 'http://127.0.0.1:8188', 'comfyui', 'http://127.0.0.1:8188', 'image');
  `,

  // 5. 关联到 t_aiModelMap
  `
  INSERT INTO t_aiModelMap (configId, name, key)
  VALUES (
    (SELECT id FROM t_config WHERE manufacturer='comfyui' LIMIT 1),
    '资产图片生成 (ComfyUI)',
    'assetsImage'
  );
  `,
];

// 执行迁移
async function runMigrations() {
  for (let i = 0; i < migrations.length; i++) {
    const sql = migrations[i];
    console.log(`\n📝 执行迁移 ${i + 1}/${migrations.length}...`);
    
    try {
      await new Promise((resolve, reject) => {
        db.run(sql, function(err) {
          if (err) {
            // 忽略 "column already exists" 错误（重复执行时）
            if (err.message.includes('already exists') || err.message.includes('duplicate column')) {
              console.log('⚠️  已存在，跳过');
              resolve();
            } else {
              reject(err);
            }
          } else {
            console.log(`✅ 迁移 ${i + 1} 完成，影响行数:`, this.changes);
            resolve();
          }
        });
      });
    } catch (err) {
      console.error(`❌ 迁移 ${i + 1} 失败:`, err.message);
      db.close();
      process.exit(1);
    }
  }
  
  // 验证迁移结果
  console.log('\n🔍 验证迁移结果...');
  
  // 检查表是否创建
  db.get("SELECT COUNT(*) as count FROM t_comfyui_workflows", (err, row) => {
    if (err) {
      console.error('❌ 验证失败:', err.message);
    } else {
      console.log(`✅ t_comfyui_workflows 表创建成功，记录数：${row.count}`);
    }
    
    // 检查工作流配置
    db.all("SELECT id, name, assetType FROM t_comfyui_workflows", (err, rows) => {
      if (err) {
        console.error('❌ 查询失败:', err.message);
      } else {
        console.log('\n📋 工作流配置:');
        rows.forEach(row => {
          console.log(`   - ${row.name} (${row.assetType})`);
        });
      }
      
      // 检查 ComfyUI 配置
      db.get("SELECT * FROM t_config WHERE manufacturer='comfyui'", (err, row) => {
        if (err) {
          console.error('❌ 查询失败:', err.message);
        } else if (row) {
          console.log('\n✅ ComfyUI 配置:');
          console.log(`   - model: ${row.model}`);
          console.log(`   - baseURL: ${row.baseURL}`);
          console.log(`   - manufacturer: ${row.manufacturer}`);
        }
        
        // 检查 t_aiModelMap 关联
        db.get("SELECT * FROM t_aiModelMap WHERE key='assetsImage'", (err, row) => {
          if (err) {
            console.error('❌ 查询失败:', err.message);
          } else if (row) {
            console.log('\n✅ t_aiModelMap 关联:');
            console.log(`   - name: ${row.name}`);
            console.log(`   - key: ${row.key}`);
            console.log(`   - configId: ${row.configId}`);
          }
          
          // 完成
          console.log('\n🎉 数据库迁移完成！');
          db.close();
        });
      });
    });
  });
}

// 运行迁移
runMigrations();
