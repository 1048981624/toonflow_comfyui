const knex = require('knex');

const dbPaths = [
  'C:/Users/Administrator/AppData/Roaming/toonflow-app/db.sqlite',
  'C:/Users/Administrator/AppData/Roaming/Toonflow-app/db.sqlite',
];

async function ensureImageModel(db, manufacturer, model, grid, type) {
  const exists = await db('t_imageModel').where({ manufacturer, model }).first();
  if (!exists) {
    const max = await db('t_imageModel').max('id as maxId').first();
    const id = (max?.maxId || 0) + 1;
    await db('t_imageModel').insert({ id, manufacturer, model, grid, type });
    return { inserted: true, id };
  }
  return { inserted: false, id: exists.id };
}

async function ensureConfig(db, manufacturer, model, type, modelType, apiKey, baseUrl) {
  const exists = await db('t_config').where({ manufacturer, model, type }).first();
  if (!exists) {
    const max = await db('t_config').max('id as maxId').first();
    const id = (max?.maxId || 0) + 1;
    await db('t_config').insert({
      id,
      manufacturer,
      model,
      type,
      modelType,
      apiKey,
      baseUrl,
      createTime: Math.floor(Date.now() / 1000),
      userId: 1,
    });
    return { inserted: true, id };
  }
  return { inserted: false, id: exists.id };
}

(async () => {
  for (const dbPath of dbPaths) {
    const db = knex({
      client: 'sqlite3',
      connection: { filename: dbPath },
      useNullAsDefault: true,
    });

    console.log(`\n=== PATCH DB: ${dbPath} ===`);

    const r1 = await ensureImageModel(db, 'qwen', 'qwen-image-2.0', 1, 'ti2i');
    const r2 = await ensureConfig(
      db,
      'qwen',
      'qwen-image-2.0',
      'image',
      'image',
      'sk-f42b99c2a038462daddd90d3efe1abf3',
      'https://dashscope.aliyuncs.com/api/v1'
    );

    const r3 = await ensureImageModel(db, 'volcengine', 'doubao-seedream-4-0-250828', 1, 'ti2i');
    const r4 = await ensureConfig(
      db,
      'volcengine',
      'doubao-seedream-4-0-250828',
      'image',
      'image',
      '0971fc34-2506-46f6-aae6-a6611914f02b',
      'https://operator.las.cn-beijing.volces.com/api/v1'
    );

    console.log('qwen-image-2.0 imageModel:', r1);
    console.log('qwen-image-2.0 config:', r2);
    console.log('doubao-seedream-4-0-250828 imageModel:', r3);
    console.log('doubao-seedream-4-0-250828 config:', r4);

    const finalImages = await db('t_imageModel')
      .whereIn('model', ['qwen-image-2.0', 'doubao-seedream-4-0-250828'])
      .select('id', 'manufacturer', 'model', 'grid', 'type');
    const finalConfigs = await db('t_config')
      .whereIn('model', ['qwen-image-2.0', 'doubao-seedream-4-0-250828', 'qwen3.5-plus'])
      .select('id', 'manufacturer', 'model', 'type', 'baseUrl');

    console.log('\nimage models:');
    console.table(finalImages);
    console.log('configs:');
    console.table(finalConfigs);

    await db.destroy();
  }
})().catch(err => {
  console.error(err);
  process.exit(1);
});
