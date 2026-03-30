# ToonFlow ComfyUI 集成 - 数据库迁移脚本 (PowerShell 版本)
# 执行方式：.\migrations\001_add_comfyui_workflows.ps1

# 数据库路径
$dbPath = Join-Path $env:APPDATA "toonflow-app\db.sqlite"
Write-Host "📌 数据库路径：$dbPath" -ForegroundColor Cyan

# 检查数据库文件是否存在
if (-not (Test-Path $dbPath)) {
    Write-Host "❌ 数据库文件不存在：$dbPath" -ForegroundColor Red
    exit 1
}

# 加载 System.Data.SQLite（如果可用）
try {
    Add-Type -AssemblyName "System.Data"
    Write-Host "✅ System.Data 加载成功" -ForegroundColor Green
} catch {
    Write-Host "❌ System.Data 加载失败：$_" -ForegroundColor Red
    exit 1
}

# 创建 SQLite 连接
$connectionString = "Data Source=$dbPath;Version=3;"
$connection = New-Object System.Data.SQLite.SQLiteConnection($connectionString)

try {
    $connection.Open()
    Write-Host "✅ 数据库连接成功" -ForegroundColor Green
} catch {
    Write-Host "❌ 数据库连接失败：$_" -ForegroundColor Red
    exit 1
}

# 迁移脚本
$migrations = @(
    # 1. 创建 t_comfyui_workflows 表
    @"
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
  defaultCfg REAL DEFAULT 1.0,
  isEnabled INTEGER DEFAULT 1,
  createdAt DATETIME DEFAULT CURRENT_TIMESTAMP,
  updatedAt DATETIME DEFAULT CURRENT_TIMESTAMP
);
"@,

    # 2. 扩展 t_config 表
    "ALTER TABLE t_config ADD COLUMN comfyuiServer TEXT DEFAULT '127.0.0.1:8188';",
    "ALTER TABLE t_config ADD COLUMN workflowId INTEGER REFERENCES t_comfyui_workflows(id);",

    # 3. 插入默认工作流配置
    @"
INSERT INTO t_comfyui_workflows (projectId, name, assetType, workflowPath, defaultWidth16_9, defaultHeight16_9, defaultWidth9_16, defaultHeight9_16, defaultSteps, defaultCfg) 
VALUES 
  (0, 'z_image_turbo 角色图', 'role', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0),
  (0, 'z_image_turbo 场景图', 'scene', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0),
  (0, 'z_image_turbo 道具图', 'props', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0),
  (0, 'z_image_turbo 分镜图', 'storyboard', 'storyboard', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0);
"@,

    # 4. 添加 ComfyUI 配置到 t_config
    @"
INSERT INTO t_config (model, apiKey, baseURL, manufacturer, comfyuiServer, modelType)
VALUES ('z_image_turbo', 'local', 'http://127.0.0.1:8188', 'comfyui', 'http://127.0.0.1:8188', 'image');
"@,

    # 5. 关联到 t_aiModelMap
    @"
INSERT INTO t_aiModelMap (configId, name, key)
VALUES (
  (SELECT id FROM t_config WHERE manufacturer='comfyui' LIMIT 1),
  '资产图片生成 (ComfyUI)',
  'assetsImage'
);
"@
)

# 执行迁移
for ($i = 0; $i -lt $migrations.Count; $i++) {
    $sql = $migrations[$i]
    Write-Host "`n📝 执行迁移 $($i + 1)/$($migrations.Count)..." -ForegroundColor Yellow
    
    try {
        $command = $connection.CreateCommand()
        $command.CommandText = $sql
        $result = $command.ExecuteNonQuery()
        Write-Host "✅ 迁移 $($i + 1) 完成，影响行数：$result" -ForegroundColor Green
    } catch {
        $errMsg = $_.Exception.Message
        if ($errMsg -like "*already exists*" -or $errMsg -like "*duplicate column*") {
            Write-Host "⚠️  已存在，跳过" -ForegroundColor Yellow
        } else {
            Write-Host "❌ 迁移 $($i + 1) 失败：$errMsg" -ForegroundColor Red
            $connection.Close()
            exit 1
        }
    }
}

# 验证迁移结果
Write-Host "`n🔍 验证迁移结果..." -ForegroundColor Cyan

# 检查 t_comfyui_workflows 表
$command = $connection.CreateCommand()
$command.CommandText = "SELECT COUNT(*) as count FROM t_comfyui_workflows"
$adapter = New-Object System.Data.SQLite.SQLiteDataAdapter($command)
$dataset = New-Object System.Data.DataSet
$adapter.Fill($dataset)
$count = $dataset.Tables[0].Rows[0].count
Write-Host "✅ t_comfyui_workflows 表创建成功，记录数：$count" -ForegroundColor Green

# 检查工作流配置
$command.CommandText = "SELECT id, name, assetType FROM t_comfyui_workflows"
$adapter = New-Object System.Data.SQLite.SQLiteDataAdapter($command)
$dataset = New-Object System.Data.DataSet
$adapter.Fill($dataset)
Write-Host "`n📋 工作流配置:" -ForegroundColor Cyan
foreach ($row in $dataset.Tables[0].Rows) {
    Write-Host "   - $($row.name) ($($row.assetType))" -ForegroundColor White
}

# 检查 ComfyUI 配置
$command.CommandText = "SELECT * FROM t_config WHERE manufacturer='comfyui'"
$adapter = New-Object System.Data.SQLite.SQLiteDataAdapter($command)
$dataset = New-Object System.Data.DataSet
$adapter.Fill($dataset)
if ($dataset.Tables[0].Rows.Count -gt 0) {
    $row = $dataset.Tables[0].Rows[0]
    Write-Host "`n✅ ComfyUI 配置:" -ForegroundColor Green
    Write-Host "   - model: $($row.model)" -ForegroundColor White
    Write-Host "   - baseURL: $($row.baseURL)" -ForegroundColor White
    Write-Host "   - manufacturer: $($row.manufacturer)" -ForegroundColor White
}

# 检查 t_aiModelMap 关联
$command.CommandText = "SELECT * FROM t_aiModelMap WHERE key='assetsImage'"
$adapter = New-Object System.Data.SQLite.SQLiteDataAdapter($command)
$dataset = New-Object System.Data.DataSet
$adapter.Fill($dataset)
if ($dataset.Tables[0].Rows.Count -gt 0) {
    $row = $dataset.Tables[0].Rows[0]
    Write-Host "`n✅ t_aiModelMap 关联:" -ForegroundColor Green
    Write-Host "   - name: $($row.name)" -ForegroundColor White
    Write-Host "   - key: $($row.key)" -ForegroundColor White
    Write-Host "   - configId: $($row.configId)" -ForegroundColor White
}

Write-Host "`n🎉 数据库迁移完成！" -ForegroundColor Green

$connection.Close()
