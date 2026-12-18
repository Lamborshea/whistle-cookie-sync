'use strict';

/**
 * whistle.cookie-sync
 *
 * 跨请求同步 Cookie 的通用插件：从一类请求的 Cookie 头里采集 Cookie 值并缓存，
 * 再把缓存的值注入到另一类请求的 Cookie 头里。
 *
 * 规则用法（协议统一写 whistle.cookie-sync://，不要省略 whistle. 前缀）：
 *
 *   # 采集：从匹配请求的 Cookie 中记录 session_id（可写多个，逗号分隔；省略或写 * 表示全部）
 *   **.example.com whistle.cookie-sync://save(session_id)
 *
 *   # 注入：把已采集的 session_id 写到匹配请求的 Cookie 上（省略或写 * 表示已采集的全部）
 *   api.example.com/v1/profile whistle.cookie-sync://apply(session_id)
 *
 * 采集到的值保存在插件自己的存储里（重启 Whistle 后仍然有效），只保存最后一次出现的值。
 */

var STORAGE_FILE = 'cookie-sync.json';
var MAX_VALUE_LENGTH = 16 * 1024;
// Whistle 传给插件的 ruleValue 已经去掉协议头（如 save(session_id)），这里兼容带协议头的写法
var RULE_VALUE_RE = /^(?:(?:whistle\.)?cookie-sync:\/\/)?([a-zA-Z]+)(?:\((.*)\))?$/i;

function parseRuleValue(ruleValue) {
  if (typeof ruleValue !== 'string') {
    return null;
  }
  var m = RULE_VALUE_RE.exec(ruleValue.trim());
  if (!m) {
    return null;
  }
  var action = m[1].toLowerCase();
  if (action !== 'save' && action !== 'apply') {
    return null;
  }
  var args = (m[2] || '').split(',').map(function (name) {
    return name.trim();
  }).filter(Boolean);
  var all = !args.length || args.indexOf('*') !== -1;
  return {
    action: action,
    all: all,
    names: args.filter(function (name) {
      return name !== '*';
    })
  };
}

function parseCookieHeader(header) {
  var cookies = {};
  if (!header || typeof header !== 'string') {
    return cookies;
  }
  header.split(';').forEach(function (part) {
    var index = part.indexOf('=');
    if (index === -1) {
      return;
    }
    var name = part.slice(0, index).trim();
    if (!name) {
      return;
    }
    var value = part.slice(index + 1).trim();
    if (value.length > 1 && value[0] === '"' && value[value.length - 1] === '"') {
      value = value.slice(1, -1);
    }
    cookies[name] = value;
  });
  return cookies;
}

function createStore(storage) {
  var cookies = {};
  try {
    var text = storage && storage.readFile(STORAGE_FILE);
    var data = text && JSON.parse(text);
    if (data && typeof data === 'object') {
      cookies = data;
    }
  } catch (e) {}

  function flush() {
    if (storage) {
      try {
        storage.writeFile(STORAGE_FILE, JSON.stringify(cookies, null, 2));
      } catch (e) {}
    }
  }

  return {
    get: function (name) {
      var item = cookies[name];
      return item && typeof item.value === 'string' ? item : null;
    },
    set: function (name, value, source) {
      var old = cookies[name];
      if (old && old.value === value) {
        old.updatedAt = Date.now();
        old.source = source;
        return false;
      }
      cookies[name] = {
        value: value,
        updatedAt: Date.now(),
        source: source || ''
      };
      return true;
    },
    all: function () {
      return cookies;
    },
    flush: flush
  };
}

function getRequestInfo(req) {
  var originalReq = req.originalReq || {};
  var headers = req.headers || {};
  return {
    ruleValue: originalReq.ruleValue,
    url: originalReq.url || req.url || '',
    host: String(headers.host || '').split(':')[0].toLowerCase(),
    cookieHeader: headers.cookie || ''
  };
}

function handleRequest(req, store) {
  var info = getRequestInfo(req);
  var rule = parseRuleValue(info.ruleValue);
  if (!rule) {
    return '';
  }
  if (rule.action === 'save') {
    var cookies = parseCookieHeader(info.cookieHeader);
    var changed = false;
    Object.keys(cookies).forEach(function (name) {
      if (!rule.all && rule.names.indexOf(name) === -1) {
        return;
      }
      var value = cookies[name];
      if (!value || value.length > MAX_VALUE_LENGTH || /[\r\n]/.test(value)) {
        return;
      }
      if (store.set(name, value, info.url) !== false) {
        changed = true;
      }
    });
    if (changed) {
      store.flush();
    }
    return '';
  }
  if (rule.action === 'apply') {
    var wanted = {};
    var stored = store.all();
    Object.keys(stored).forEach(function (name) {
      if (!rule.all && rule.names.indexOf(name) === -1) {
        return;
      }
      wanted[name] = stored[name].value;
    });
    if (Object.keys(wanted).length) {
      return '* reqCookies://' + JSON.stringify(wanted);
    }
  }
  return '';
}

exports.rulesServer = function (server, options) {
  var store = createStore(options && options.storage);
  server.on('request', function (req, res) {
    var rules = '';
    try {
      rules = handleRequest(req, store);
    } catch (e) {}
    res.statusCode = 200;
    res.setHeader('content-type', 'text/plain; charset=utf-8');
    res.end(rules);
  });
};
