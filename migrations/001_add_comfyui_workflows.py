#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
ToonFlow ComfyUI Integration - Database Migration Script
Usage: python migrations/001_add_comfyui_workflows.py
"""

import sqlite3
import os
import sys

# Set UTF-8 encoding for stdout
import io
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

# Database path
appdata = os.environ.get('APPDATA', os.path.expanduser('~/.config'))
db_path = os.path.join(appdata, 'toonflow-app', 'db.sqlite')

print(f"[INFO] Database path: {db_path}")

# Check if database file exists
if not os.path.exists(db_path):
    print(f"[ERROR] Database file not found: {db_path}")
    sys.exit(1)

# Connect to database
try:
    conn = sqlite3.connect(db_path)
    print("[OK] Database connected")
except Exception as e:
    print(f"[ERROR] Database connection failed: {e}")
    sys.exit(1)

cursor = conn.cursor()

# Migration scripts
migrations = [
    # 1. Create t_comfyui_workflows table
    """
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
    """,

    # 2. Extend t_config table
    "ALTER TABLE t_config ADD COLUMN comfyuiServer TEXT DEFAULT '127.0.0.1:8188';",
    "ALTER TABLE t_config ADD COLUMN workflowId INTEGER REFERENCES t_comfyui_workflows(id);",

    # 3. Insert default workflow configurations
    """
    INSERT INTO t_comfyui_workflows (projectId, name, assetType, workflowPath, defaultWidth16_9, defaultHeight16_9, defaultWidth9_16, defaultHeight9_16, defaultSteps, defaultCfg) 
    VALUES 
      (0, 'z_image_turbo_role', 'role', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0),
      (0, 'z_image_turbo_scene', 'scene', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0),
      (0, 'z_image_turbo_props', 'props', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0),
      (0, 'z_image_turbo_storyboard', 'storyboard', 'D:/Comfui2/ComfyUI-aki-v1.4/user/default/workflows/image_z_image_turbo.json', 1024, 576, 576, 1024, 9, 1.0);
    """,

    # 4. Add ComfyUI configuration to t_config
    """
    INSERT INTO t_config (model, apiKey, baseURL, manufacturer, comfyuiServer, modelType)
    VALUES ('z_image_turbo', 'local', 'http://127.0.0.1:8188', 'comfyui', 'http://127.0.0.1:8188', 'image');
    """,

    # 5. Associate with t_aiModelMap
    """
    INSERT INTO t_aiModelMap (configId, name, key)
    VALUES (
      (SELECT id FROM t_config WHERE manufacturer='comfyui' LIMIT 1),
      'Asset Image Generation (ComfyUI)',
      'assetsImage'
    );
    """
]

# Execute migrations
for i, sql in enumerate(migrations, 1):
    print(f"\n[INFO] Executing migration {i}/{len(migrations)}...")
    
    try:
        cursor.execute(sql)
        conn.commit()
        print(f"[OK] Migration {i} completed, rows affected: {cursor.rowcount}")
    except sqlite3.Error as e:
        err_msg = str(e)
        if 'already exists' in err_msg or 'duplicate column' in err_msg:
            print("[WARN] Already exists, skipped")
        else:
            print(f"[ERROR] Migration {i} failed: {err_msg}")
            conn.close()
            sys.exit(1)

# Verify migrations
print("\n[INFO] Verifying migrations...")

# Check t_comfyui_workflows table
cursor.execute("SELECT COUNT(*) as count FROM t_comfyui_workflows")
count = cursor.fetchone()[0]
print(f"[OK] t_comfyui_workflows table created, records: {count}")

# Check workflow configurations
cursor.execute("SELECT id, name, assetType FROM t_comfyui_workflows")
rows = cursor.fetchall()
print("\n[INFO] Workflow configurations:")
for row in rows:
    print(f"   - {row[1]} ({row[2]})")

# Check ComfyUI configuration
cursor.execute("SELECT * FROM t_config WHERE manufacturer='comfyui'")
row = cursor.fetchone()
if row:
    print("\n[OK] ComfyUI configuration:")
    print(f"   - model: {row[1]}")
    print(f"   - baseURL: {row[3]}")
    print(f"   - manufacturer: {row[4]}")

# Check t_aiModelMap association
cursor.execute("SELECT * FROM t_aiModelMap WHERE key='assetsImage'")
row = cursor.fetchone()
if row:
    print("\n[OK] t_aiModelMap association:")
    print(f"   - name: {row[1]}")
    print(f"   - key: {row[2]}")
    print(f"   - configId: {row[3]}")

print("\n[SUCCESS] Database migration completed!")

conn.close()
