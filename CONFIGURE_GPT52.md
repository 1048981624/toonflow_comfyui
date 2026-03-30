# 📘 Toonflow GPT-5.2 模型配置指南

## 📋 配置说明

本指南帮助你在 Toonflow 应用中配置 GitHub Copilot GPT-5.2 模型。

---

## 🔧 方法一：通过应用设置界面（推荐）

1. **启动 Toonflow 应用**
   ```bash
   cd C:\Users\Administrator\.openclaw\workspace\Toonflow-app
   yarn dev
   ```

2. **打开设置页面**
   - 点击左侧菜单「设置」
   - 选择「模型配置」

3. **添加/编辑 OpenAI 配置**
   - 制造商：选择 `openai` 或 `other`
   - 模型名称：输入 `gpt-5.2`
   - BaseURL: `https://api.githubcopilot.com`
   - API Key: 输入你的 GitHub Copilot Token

4. **保存配置**
   - 点击「保存」按钮
   - 重启应用生效

---

## 🗄️ 方法二：直接编辑数据库

### 1. 安装 SQLite 编辑器

推荐使用 **DB Browser for SQLite**:
- 下载地址：https://sqlitebrowser.org/dl/

### 2. 打开数据库文件

数据库位置：`C:\Users\Administrator\.openclaw\workspace\Toonflow-app\db.sqlite`

### 3. 执行 SQL 更新

#### 步骤 1: 检查 t_textModel 表

```sql
-- 查看现有 OpenAI 模型
SELECT * FROM t_textModel WHERE manufacturer = 'openai';
```

应该能看到 `gpt-5.2` 记录（initDB.ts 中已预置）。

#### 步骤 2: 添加/更新 t_config 配置

```sql
-- 检查是否有 OpenAI 配置
SELECT * FROM t_config WHERE manufacturer = 'openai' AND type = 'text';

-- 如果没有，插入新配置
INSERT INTO t_config (
  id, type, model, modelType, apiKey, baseUrl, manufacturer, createTime, index, userId
) VALUES (
  (SELECT COALESCE(MAX(id), 0) + 1 FROM t_config),
  'text',
  'gpt-5.2',
  'text',
  'YOUR_GITHUB_COPILOT_TOKEN',  -- 替换为你的 Token
  'https://api.githubcopilot.com',
  'openai',
  strftime('%s', 'now'),
  0,
  1
);

-- 如果有，更新现有配置
UPDATE t_config SET 
  model = 'gpt-5.2',
  apiKey = 'YOUR_GITHUB_COPILOT_TOKEN',  -- 替换为你的 Token
  baseUrl = 'https://api.githubcopilot.com'
WHERE manufacturer = 'openai' AND type = 'text';
```

#### 步骤 3: 验证配置

```sql
-- 查看配置结果
SELECT id, manufacturer, model, baseUrl, apiKey FROM t_config WHERE type = 'text';
```

---

## 🔑 获取 GitHub Copilot Token

1. 访问 https://github.com/settings/tokens
2. 点击「Generate new token (classic)」
3. 勾选以下权限：
   - ✅ `repo` (Full control of private repositories)
   - ✅ `copilot` (Access to GitHub Copilot)
4. 生成 Token 并复制保存

---

## ✅ 验证配置

### 在 Toonflow 应用中测试

1. 启动应用后，进入「剧本生成」页面
2. 选择文本模型为 `gpt-5.2`
3. 尝试生成一个简短的剧本大纲
4. 检查是否正常响应

### 查看日志

```bash
# 开发模式下查看控制台输出
yarn dev

# 查看是否有 API 调用错误
```

---

## 📊 配置信息汇总

| 配置项 | 值 |
|--------|-----|
| **模型名称** | `gpt-5.2` |
| **制造商** | `openai` (或 `other`) |
| **BaseURL** | `https://api.githubcopilot.com` |
| **API Key** | 你的 GitHub Copilot Token |
| **上下文窗口** | 约 128K tokens |
| **支持功能** | 文本生成、图像理解、工具调用 |

---

## ⚠️ 常见问题

### Q1: 提示 "API Key 无效"
**解决**: 检查 Token 是否正确，确保有 `copilot` 权限

### Q2: 提示 "模型不存在"
**解决**: 确认 t_textModel 表中有 `gpt-5.2` 记录

### Q3: 响应超时
**解决**: 检查网络连接，GitHub API 可能需要代理

### Q4: 配置后不生效
**解决**: 重启 Toonflow 应用，清除缓存

---

## 📝 脚本配置（高级）

如果 sqlite3 已正确安装，可运行配置脚本：

```bash
cd C:\Users\Administrator\.openclaw\workspace\Toonflow-app
npx tsx configure-gpt52.ts
```

**注意**: 需要先安装 sqlite3 原生模块：
```bash
npm rebuild sqlite3
```

---

*最后更新：2026-03-27*
