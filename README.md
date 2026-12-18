English | [简体中文](./README.zh-CN.md)

# whistle.cookie-sync

A [Whistle](https://github.com/avwo/whistle) plugin that syncs cookies across requests: it captures specified cookies from one kind of request, caches them, and injects the cached values into another kind of request.

> The rule protocol is always `whistle.cookie-sync://`. Write the full protocol prefix in rule lines (do not omit the `whistle.` prefix), otherwise the plugin won't be triggered on lines that also rewrite the URL.

## Install

```bash
npm install -g whistle.cookie-sync
# or install from the Whistle UI (Plugins page), or use w2:
w2 i whistle.cookie-sync
```

## Rule syntax

```txt
# Capture: record the `session_id` cookie from matching requests
# (multiple names can be comma-separated; omit or use `*` to capture all cookies)
**.source.example.com whistle.cookie-sync://save(session_id)

# Inject: add the captured `session_id` cookie to matching requests
# (omit or use `*` to inject all captured cookies)
api.example.com/v1/profile whistle.cookie-sync://apply(session_id)
```

- `save(name1,name2,...)`: only capture the listed cookies; `save` / `save(*)` captures every cookie in the request.
- `apply(name1,name2,...)`: only inject the listed cookies; `apply` / `apply(*)` injects all captured cookies.
- `apply` writes via Whistle's `reqCookies://{...}`, merging with existing cookies instead of replacing them.
- Captured values are stored in the plugin's own storage (`.whistle/.plugins/` under the plugin's `files/cookie-sync.json`), so they survive Whistle restarts. Only the latest value of each cookie is kept.
- Cookie values longer than 16KB or containing newlines are ignored.

## Example: sync a login token

```txt
# 1. Capture `session_id` from any *.source.example.com request
**.source.example.com whistle.cookie-sync://save(session_id)

# 2. Inject `session_id` into the API that needs it (can coexist with other rewrite/reqHeaders lines)
api.example.com/v1/profile whistle.cookie-sync://apply(session_id)
```

### Tip: avoid overlapping `save` and `apply` on the same request

Whistle passes only one rule value per plugin for a single request. If a request matches both a `save` rule and an `apply` rule for this plugin, only one of them will run. Exclude the target path from the `save` rule, for example:

```txt
**.example.com excludeFilter:///v1/profile whistle.cookie-sync://save(session_id)
api.example.com/v1/profile whistle.cookie-sync://apply(session_id)
```

## License

MIT
