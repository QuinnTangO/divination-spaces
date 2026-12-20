# 旧 Space 记录导出

统一版是新的 Muse Space，不能直接读取三个旧 Space 的个人数据库。要保留旧记录，先在旧 Space 所在机器上找到它的 `app.db`，用只读脚本导出为统一备份 JSON，再在「设置 → 记录备份」导入。

```sh
# 塔罗
python3 legacy-export/export_legacy.py --space tarot --db "/path/to/ta-luo-chou-pai/app.db" --out 星象典藏-旧记录.json

# 六爻 / 星盘追加到同一份备份
python3 legacy-export/export_legacy.py --space liuyao --db "/path/to/liu-yao-yu-ce/app.db" --out 星象典藏-旧记录.json --append
python3 legacy-export/export_legacy.py --space qizheng --db "/path/to/xing-pan-fen-xi/app.db" --out 星象典藏-旧记录.json --append
```

脚本用 SQLite 只读模式打开 `app.db`（`mode=ro`），不会写入旧 Space。输出格式为 `divination-spaces-backup` v1，包含各领域记录、追问、自创牌阵、每日牌与历史版本。导入时按稳定内容键去重，重复执行不会产生重复记录。

如果旧 Space 的数据库不在本机，也可以在 Muse builder 中安装一个只读导出补丁：补丁只需新增一个读取当前 `ctx.db` 并返回同样 JSON 的动作，禁止写库。导出文件同样从「设置 → 记录备份」导入。
