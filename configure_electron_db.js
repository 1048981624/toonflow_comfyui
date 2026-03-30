const knex = require('knex');
const path = require('path');
const os = require('os');

const electronDbPath = path.join(os.homedir(), 'AppData', 'Roaming', 'Electron', 'db.sqlite');
console.log('Electron 数据库路径:', electronDbPath);

const db = knex({
  client: 'sqlite3',
  connection: { filename: electronDbPath },
  useNullAsDefault: true,
});

(async () => {
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('   Toonflow 桌面版 - 模型配置');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
  
  console.log('步骤 1: 清理旧配置...');
  await db('t_config').where('type', 'image').del();
  await db('t_imageModel').whereIn('model', ['doubao-seedream-4-0-250828', 'qwen-image-2.0']).del();
  console.log('   ✅ 已清理');
  console.log('');
  
  console.log('步骤 2: 配置阿里云 Qwen-Image 2.0...');
  await db('t_imageModel').insert({ manufacturer: 'qwen', model: 'qwen-image-2.0', grid: 1, type: 'ti2i' });
  const maxId1 = await db('t_config').max('id as maxId').first();
  await db('t_config').insert({ 
    id: (maxId1.maxId || 0) + 1, 
    type: 'image', 
    model: 'qwen-image-2.0', 
    modelType: 'image', 
    apiKey: 'sk-f42b99c2a038462daddd90d3efe1abf3', 
    baseUrl: 'https://dashscope.aliyuncs.com/api/v1', 
    manufacturer: 'qwen', 
    createTime: Math.floor(Date.now()/1000), 
    userId: 1 
  });
  console.log('   ✅ Qwen-Image 2.0 完成');
  console.log('');
  
  console.log('步骤 3: 配置火山引擎 Doubao Seedream 4.0...');
  await db('t_imageModel').insert({ manufacturer: 'volcengine', model: 'doubao-seedream-4-0-250828', grid: 1, type: 'ti2i' });
  const maxId2 = await db('t_config').max('id as maxId').first();
  await db('t_config').insert({ 
    id: (maxId2.maxId || 0) + 1, 
    type: 'image', 
    model: 'doubao-seedream-4-0-250828', 
    modelType: 'image', 
    apiKey: '0971fc34-2506-46f6-aae6-a6611914f02b', 
    baseUrl: 'https://operator.las.cn-beijing.volces.com/api/v1', 
    manufacturer: 'volcengine', 
    createTime: Math.floor(Date.now()/1000), 
    userId: 1 
  });
  console.log('   ✅ Doubao Seedream 4.0 完成');
  console.log('');
  
  console.log('步骤 4: 验证...');
  const configs = await db('t_config').where('type', 'image').select('id', 'manufacturer', 'model', 'apiKey', 'baseUrl');
  
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('   ✅ 配置完成！共 2 个模型');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
  console.log('📊 模型列表:');
  configs.forEach(c => console.log(`   ${c.id}. ${c.manufacturer} - ${c.model}`));
  console.log('');
  console.log('🔑 API 详情:');
  configs.forEach(c => {
    console.log(`   ${c.model}:`);
    console.log(`      URL: ${c.baseUrl}`);
    console.log(`      Key: ${c.apiKey.substring(0,8)}...${c.apiKey.substring(c.apiKey.length-8)}`);
  });
  console.log('');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log('');
  console.log('💡 提示：重启 Toonflow 桌面版即可使用');
  console.log('');
  
  await db.destroy();
})();
