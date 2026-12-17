# 脑雾灵感库 · BrainFog Inspiration

设计灵感集 + 成套图标库 + 产品 / AI 文档模板。纯静态网站，GitHub Pages 托管。

在线访问：https://liliyang0801yy.github.io/brainfog-inspiration/

## 目录
- index.html / styles.css / app.js：网站本体（无依赖、无构建）
- data/inspiration.json：灵感条目（taxonomy + items）
- data/icons.json：成套图标库
- data/docs.json：产品经理 / AI 协作模板（Markdown）
- assets/inspiration/：灵感缩略图（960px 宽 JPEG）
- assets/icons/fluent/：Fluent Emoji 3D 样例
- scripts/add_item.py：新增一条灵感（下载图片、压缩、写入 JSON）

## 每周更新（每周五）
python3 scripts/add_item.py --image-url <图片地址> --id <唯一id> --title "标题" --subtitle "副标题" --category B --subcats "教育,通用后台" --platform Web --styles "极简黑白" --notes "借鉴点1|借鉴点2" --source "Awwwards" --source-url <原文链接> [--full-set --screens 3] [--tags "标签1,标签2"]

然后 git add -A && git commit -m "weekly: YYYY-MM-DD" && git push。

## 版权说明
图片版权归原作者所有，仅作个人学习参考，每条都附原文链接。
