# ComfyUI 配置脚本 - PowerShell 版
# 用法：.\scripts\setup-comfyui.ps1

$dbPath = "C:\Users\Administrator\AppData\Roaming\toonflow-app\db.sqlite"

# 检查 SQLite 是否可用
try {
  $sqlite = Get-Command sqlite -ErrorAction Stop
  Write-Host "✅ SQLite found: $($sqlite.Source)"
} catch {
  Write-Host "❌ SQLite not found. Please install SQLite or use alternative method."
  Write-Host "💡 Alternative: Run this SQL manually in DB Browser for SQLite:"
  Write-Host ""
  Write-Host "INSERT INTO t_config (type, manufacturer, model, apiKey, baseUrl, createTime, userId)"
  Write-Host "VALUES ('image', 'comfyui', 'comfyui-default', '', 'http://127.0.0.1:8188', $(Get-Date -UFormat %s)000, 1);"
  Write-Host ""
  Write-Host "UPDATE t_aiModelMap SET configId = <above_id> WHERE key IN ('assetsImage', 'roleImage', 'sceneImage', 'storyboardImage');"
  exit 1
}

# 插入配置
$createTime = [int64](Get-Date -UFormat %s) * 1000
sqlite $dbPath "INSERT INTO t_config (type, manufacturer, model, apiKey, baseUrl, createTime, userId) VALUES ('image', 'comfyui', 'comfyui-default', '', 'http://127.0.0.1:8188', $createTime, 1);"
$configId = sqlite $dbPath "SELECT last_insert_rowid();"
Write-Host "✅ ComfyUI config inserted, id: $configId"

# 更新映射
sqlite $dbPath "UPDATE t_aiModelMap SET configId = $configId WHERE key IN ('assetsImage', 'roleImage', 'sceneImage', 'storyboardImage');"
Write-Host "✅ t_aiModelMap updated"

# 验证
Write-Host "`n📊 Current config:"
sqlite -header -column $dbPath "SELECT t_aiModelMap.key, t_aiModelMap.name, t_config.manufacturer, t_config.baseUrl FROM t_aiModelMap LEFT JOIN t_config ON t_config.id = t_aiModelMap.configId;"

Write-Host "`n✅ ComfyUI setup complete!"
