-- ============================================
-- Toonflow GPT-5.2 模型配置 SQL 脚本
-- ============================================
-- 使用方法：
-- 1. 打开 DB Browser for SQLite
-- 2. 加载数据库：db.sqlite
-- 3. 执行「执行 SQL」标签页
-- 4. 粘贴并执行以下 SQL
-- 5. 将 YOUR_GITHUB_COPILOT_TOKEN 替换为实际 Token
-- ============================================

-- 步骤 1: 检查 t_textModel 表中是否有 gpt-5.2
-- （通常 initDB.ts 已预置，无需执行）
SELECT * FROM t_textModel WHERE manufacturer = 'openai' AND model = 'gpt-5.2';

-- 如果没有，执行以下插入：
-- INSERT INTO t_textModel (manufacturer, model, responseFormat, image, think, tool)
-- VALUES ('openai', 'gpt-5.2', 'schema', 1, 0, 1);

-- ============================================

-- 步骤 2: 检查是否有现有 OpenAI 配置
SELECT id, manufacturer, model, baseUrl, apiKey 
FROM t_config 
WHERE manufacturer = 'openai' AND type = 'text';

-- ============================================

-- 步骤 3A: 如果没有配置，插入新配置（替换 YOUR_GITHUB_COPILOT_TOKEN）
INSERT INTO t_config (
  id, type, model, modelType, apiKey, baseUrl, manufacturer, createTime, index, userId
) VALUES (
  (SELECT COALESCE(MAX(id), 0) + 1 FROM t_config),
  'text',
  'gpt-5.2',
  'text',
  'YOUR_GITHUB_COPILOT_TOKEN',  -- ⚠️ 替换为你的 GitHub Copilot Token
  'https://api.githubcopilot.com',
  'openai',
  strftime('%s', 'now'),
  0,
  1
);

-- ============================================

-- 步骤 3B: 如果有配置但想更新为 GPT-5.2（替换 YOUR_GITHUB_COPILOT_TOKEN）
-- 取消下面注释并执行：
/*
UPDATE t_config SET 
  model = 'gpt-5.2',
  apiKey = 'YOUR_GITHUB_COPILOT_TOKEN',  -- ⚠️ 替换为你的 Token
  baseUrl = 'https://api.githubcopilot.com'
WHERE manufacturer = 'openai' AND type = 'text';
*/

-- ============================================

-- 步骤 4: 验证配置结果
SELECT 
  c.id as 配置 ID,
  c.manufacturer as 制造商，
  c.model as 模型，
  c.baseUrl as 基础 URL,
  c.apiKey as API 密钥，
  m.image as 支持图像，
  m.think as 支持思考，
  m.tool as 支持工具
FROM t_config c
LEFT JOIN t_textModel m ON c.manufacturer = m.manufacturer AND c.model = m.model
WHERE c.type = 'text' AND c.model = 'gpt-5.2';

-- ============================================
-- 配置完成！重启 Toonflow 应用生效。
-- ============================================
