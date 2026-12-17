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

## 合作与赞助 / 联系方式 / 访问统计（data/site-config.json）
顶栏「合作」按钮和页脚「设计合作 · 工具赞助」会打开「合作与赞助」弹窗。弹窗里的联系方式和访问统计都从 data/site-config.json 读取，默认全部为空：

| 字段 | 说明 |
|---|---|
| wechat | 公开微信号，填写后弹窗显示「点击复制」按钮 |
| email | 公开邮箱，填写后显示「点击复制」按钮 |
| qrImage | 微信/公众号二维码图片路径（如 assets/contact-qr.png）或 https 图片地址 |
| githubUrl | 联系方式为空时显示的 GitHub 入口 |
| analyticsProvider | 留空自动选择；也可填 "cloudflare" 或 "goatcounter" |
| cloudflareToken | Cloudflare Web Analytics 的 token |
| goatcounterCode | GoatCounter 站点代码（如 mycode，对应 mycode.goatcounter.com） |

三项联系方式都为空时，弹窗显示「公开联系方式待补充 · 欢迎通过 GitHub 留言联系」，页面不会出现空白或报错。本地 localhost 访问不会计入统计。

### 1 分钟开启免费访问统计（二选一，无 Cookie、无广告）
- Cloudflare Web Analytics：注册/登录 Cloudflare → Analytics & Logs → Web Analytics → Add a site，填 liliyang0801yy.github.io → 复制 JS 片段里 "token": "..." 的值 → 粘贴到 cloudflareToken。
- GoatCounter：在 goatcounter.com 免费注册并设定站点代码 → 把代码填到 goatcounterCode。

填好后 git commit && git push，约半分钟后生效。
