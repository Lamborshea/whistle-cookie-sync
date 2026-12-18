[English](./README.md) | 简体中文

# whistle.cookie-sync

一个 [Whistle](https://github.com/avwo/whistle) 插件：跨请求同步 Cookie。从一类请求的 Cookie 头里采集指定 Cookie 并缓存，再把缓存的值注入到另一类请求的 Cookie 头里。

> 协议名固定为 `whistle.cookie-sync://`，规则行请写完整协议头（不要省略 `whistle.` 前缀），否则在带 URL 重写的规则行上不会触发插件。

## 安装

```bash
npm install -g whistle.cookie-sync
# 或在 Whistle 界面的 Plugins 页安装，或使用 w2：
w2 i whistle.cookie-sync
```

## 规则用法

```txt
# 采集：从匹配请求的 Cookie 中记录 session_id
# （可写多个名称，逗号分隔；省略或写 * 表示采集全部 Cookie）
**.source.example.com whistle.cookie-sync://save(session_id)

# 注入：把已采集的 session_id 写到匹配请求的 Cookie 上
# （省略或写 * 表示注入已采集的全部 Cookie）
api.example.com/v1/profile whistle.cookie-sync://apply(session_id)
```

- `save(name1,name2,...)`：只采集列出的 Cookie；`save` / `save(*)` 采集请求里的全部 Cookie。
- `apply(name1,name2,...)`：只注入列出的 Cookie；`apply` / `apply(*)` 注入已采集的全部 Cookie。
- `apply` 通过 Whistle 的 `reqCookies://{...}` 合并写入，不会覆盖请求中已有的其它 Cookie。
- 采集到的值保存在插件自己的存储里（`.whistle/.plugins/` 下该插件目录的 `files/cookie-sync.json`），重启 Whistle 后仍然有效；同名 Cookie 只保留最后一次出现的值。
- 值长度超过 16KB 或包含换行的 Cookie 会被忽略。

## 示例：同步登录态

```txt
# 1. 从任意 *.source.example.com 请求中采集 session_id
**.source.example.com whistle.cookie-sync://save(session_id)

# 2. 在需要登录态的接口上注入 session_id（可与其它 rewrite/reqHeaders 行并存）
api.example.com/v1/profile whistle.cookie-sync://apply(session_id)
```

### 提示：避免同一请求同时命中 `save` 和 `apply`

Whistle 对一次请求只会给同一个插件传一个 ruleValue。如果某个请求同时匹配了本插件的 `save` 规则和 `apply` 规则，只会有一个生效。可以在 `save` 规则里排除目标路径，例如：

```txt
**.example.com excludeFilter:///v1/profile whistle.cookie-sync://save(session_id)
api.example.com/v1/profile whistle.cookie-sync://apply(session_id)
```

## License

MIT
