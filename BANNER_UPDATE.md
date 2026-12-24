# 乐曲和封面更新指南

**先同步曲表，再检查本机图库，只给缺图或换图的歌曲找原图。** 新曲优先查 [KONAMI 官方 MUSIC LIST](https://p.eagate.573.jp/game/popn/popn29/music/list.html)。每行把横幅、曲风、歌名、艺人和四档等级放在一起，适合核对同名曲和 UPPER。网站和生成的点灯表共用同一套本地图片，无需给长图再配一次。

## 平时更新

在仓库根目录打开 PowerShell，使用 Node.js 和 Python 3。构建和测试只用标准库。换电脑时先看文末的备份说明。

1. [每周同步任务](.github/workflows/update-catalog.yml)计划在北京时间周一 05:10 从 [popn.wiki](https://popn.wiki/) 同步常规 Lv.46–50 和 Wiki 页面索引。它不会下载封面，也不改 S-RANDOM。任务已经更新曲表时，先用 `git pull --ff-only` 取回改动。需要手动同步时，先用 `python -B scripts/update_catalog.py --check` 预览，确认后再执行 `python -B scripts/update_catalog.py`。
2. 运行 `node scripts/build-banners.cjs --check`。它离线校验本机原图并按十张曲表重新匹配，只打印结果。显示 `0 unresolved` 时，可以直接去下面的「生成和发布」。即使没有缺图，新增谱面也需要生成新索引。
3. 有未匹配项时，先打开 `lamp-covers-local/index.html` 搜歌名、曲风、艺人或编号。按下表处理后重跑检查。如需保存问题清单，执行不带 `--check` 的构建命令。它会写入 `lamp-covers-local/missing.json`，有缺项时退出并保留网站原索引。

| 检查结果 | 处理办法 |
| --- | --- |
| `no-match` | 查普通版 / UPPER、谱面类型、等级和曲名写法。已有歌曲先修正对应字段，确实是新歌再入库。 |
| `ambiguous` | 对照艺人、版本和等级排除重名。仍有多个候选时要明确区分，不能取第一张。 |
| `no-image` | 已找到歌曲编号，给这个编号补 PNG 和来源即可。 |
| `Unreferenced after rebuild` | 旧文件可能因换图或移除谱面而失去引用。仅在所有缺项解决、构建成功后核实并移除网站中对应的旧文件。保留本机图库。 |

## 给新歌或已有歌曲换图

1. 在[官网曲目列表](https://p.eagate.573.jp/game/popn/popn29/music/list.html)用「キーワード検索」搜曲名，也可按版本和等级筛选。核对「ジャンル名 / 曲名 / アーティスト名」、UPPER 和谱面等级。换代后从 [pop'n music 官网](https://p.eagate.573.jp/game/popn/)进入当期 MUSIC LIST。
2. 在目标行的「曲カード」上打开原图或复制图片地址。地址可能以 `img_binary.html?img=…` 结尾，保留完整参数。把原始 PNG 保存到本机，避免截图、放大、裁切或在网站直接引用外站 URL。官网缺失的旧曲可查 [popn.gg](https://popn.gg/charts) 或 [RemyWiki](https://remywiki.com/)，核对版本后记录实际来源。公开使用前留意图片使用许可。
3. 在 `lamp-covers-local/manifest.json` 的 `songs` 中查找对应版本。已有记录沿用 `songId`。新歌优先沿用 [popn.gg 曲目数据](https://api.popn.gg/api/v1/charts?size=100&page=1) 的 `data.items[].songId`，可按 `page` 翻页，核对 `isUpper` 和 `charts`。确实没有编号才分配未使用的 900000 以上本地编号，普通版与 UPPER 各用一个编号。
4. 将图片存为 `lamp-covers-local/images/<编号>.png`，编号不足四位时左补零。按相邻记录填写 `songId`、`title`、`genre`、`artist`、`upper`、`version` 和 `levels`。官网 LIGHT、NORMAL、HYPER、EX 分别对应 `EASY`、`N`、`H`、`EX`，不存在的谱面写 `null`。`songHash` 来自曲目数据，缺失可填 `null`，它和 PNG 的 `sha256` 用途不同。
5. 填写 `source`（例如 `KONAMI`）、`sourcePage`（曲目页）和 `imageUrl`（原图地址）。用下面的命令得到另外四个字段，复制到同一条记录里。把第一行改成实际文件名即可。保存 JSON 时使用 UTF-8。

```powershell
$png = 'images/0297.png'
node -e "const f=process.argv[1], b=require('node:fs').readFileSync('lamp-covers-local/'+f); if(b.toString('hex',0,8)!=='89504e470d0a1a0a' || b.toString('ascii',b.length-8,b.length-4)!=='IEND') throw Error('Invalid PNG'); console.log(JSON.stringify({file:f,width:b.readUInt32BE(16),height:b.readUInt32BE(20),sha256:require('node:crypto').createHash('sha256').update(b).digest('hex')},null,2))" $png
```

以「雪上断火」为例，`songId` 为 `297`，原图为 `images/0297.png`。构建程序把它发布为 `icon/banners/297-727f656c4eda0b8c.png`。后半段取 PNG 的 SHA-256 前 16 位，换图后地址随内容改变。不要覆盖网站内旧哈希对应的文件。

## 名字、等级和版本怎么匹配

- **特殊符号与异名**　常规谱面沿用 [record-identity.js](record-identity.js) 的稳定 ID，S-RANDOM 沿用 [srandom-data.js](srandom-data.js) 的 ID。构建时会统一部分全半角、空白和标点。`F/S`、`uən` 等原名保留，文件名只用编号和哈希。确认同曲异名且没有直接候选时，可在 [构建脚本](scripts/build-banners.cjs) 的 `aliases` 增加「曲表写法 → songId」。不要为匹配图片而改玩家记录键。
- **升降级**　核对后更新 `levels` 对应难度，再重建所有索引。S-RANDOM 仍标旧等级的个别条目，经核实才记入 `previous`。常规曲表的改名或跨级可能影响成绩继承，需先通过曲库迁移检查。别名只解决配图。
- **UPPER**　优先找专用横幅。当前 `base-covers.json` 中有 4 张 S-RANDOM 的 UPPER 谱面暂用同曲原版图，界面标注「原曲封面」。找到专用图后给 UPPER 自己的编号补图并移除 `baseCoverId`，保留普通版原图。新例外需人工核实同曲、同艺人并同步检查测试中的 `allowedBases`。
- **追溯**　`lamp-covers-local/bindings.json` 可从 `chartId` 查到 `songId`、匹配方式和文件。网站的 `icon/banners/46.json` 至 `50.json`、`Sran1.json` 至 `Sran5.json` 都由程序生成。缺图时页面和导出仍会保留文字。

## 对照点灯顺序

常规曲表新增、改名或升降级后，按官网曲名顺和ジャンル顺核对 [diff/compare.json](diff/compare.json)。每行依次为解码后的稳定谱面 ID、艺人、曲名首字读音、该等级内的曲风顺位和曲风首字读音。行按等级内的曲名顺排列，两种排序均为五十音、数字、英字、其他符号。曲风顺位可用不重复的小数插入。

新谱面暂缺索引时会排在对应分组末尾，无法识别读音的归到 `#`，补全前不能按艺人搜索。更新索引后同步更换 [compare.js](compare.js) 中的索引版本号和 [sheet.html](sheet.html) 中的脚本版本号。

## 生成和发布

```powershell
node scripts/build-banners.cjs
node --test tests/banners.test.js tests/lamps.test.js tests/compare.test.js
git status --short -- diff icon/banners scripts/build-banners.cjs tests/banners.test.js
```

构建完成后确认 `missing.json` 是 `[]`。如有旧 PNG，先确认十份 JSON 已经没有引用，再用 `git rm -- icon/banners/具体旧文件名.png` 移除并重新测试。测试会检查谱面 ID、普通版和 UPPER、PNG 格式、尺寸比例、哈希和多余文件。

如果手动更新过常规曲表，在提交前额外执行以下检查。出现旧谱面丢失时，先核对成绩迁移逻辑。

```powershell
$OutputEncoding = [Console]::OutputEncoding = [Text.UTF8Encoding]::new()
python -B tests/test_catalog.py
foreach ($level in 46..50) {
    python -B tests/catalog-migration-check.py $level
    if ($LASTEXITCODE) { throw "Lv.$level 旧谱面核对失败" }
    git show "HEAD:diff/$level.txt" | node tests/record-migration.test.js $level
    if ($LASTEXITCODE) { throw "Lv.$level 成绩迁移失败" }
}
```

本机用 `python -m http.server 4199 --bind 127.0.0.1` 预览，打开 [常规表](http://127.0.0.1:4199/sheet.html?level=46) 和 [S-RANDOM](http://127.0.0.1:4199/srandom.html?table=1)，切换到本次更新的等级。检查新歌、同名曲、UPPER、手机布局，再生成一次点灯表核对图片顺序。

通过后只暂存本次改动。通常用 `git add -- icon/banners`，手动改动的曲表、Wiki 索引、别名和测试按需单独加入。用 `git diff --cached --stat` 核对后提交，推送到 `main` 会触发站点发布。等缓存更新，再打开[线上点灯表](https://popn.deviancer.top/sheet.html?level=46)复查新曲、图片和导出。

## 备份和换电脑

`lamp-covers-local/` 是不进 Git 的本机原图库，更新后连同 `manifest.json`、`images/` 和所有本地辅助文件一起备份。首次备份在 `backups/popn-banners-20261221.zip`，对应校验文件为 `.zip.sha256`。换电脑时先克隆仓库，再把最新备份解压到仓库根目录，确认 `lamp-covers-local/manifest.json` 存在，执行 `node scripts/build-banners.cjs --check`。仅有 Git 仓库时仍可运行网站和封面测试，完整重建需要恢复本机图库。
