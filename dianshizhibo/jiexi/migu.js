/**
 * 咪咕直播 · ku9.js（酷9 / nTv 脚本接口）
 * ------------------------------------------------------------------
 * 用法（酷9 App）：
 *   1) 频道行写：  CCTV-5体育,http://你的域名/k-web/ku9/js/migu.js?id=5
 *      路径里必须含  /ku9/js/  （或 /k-web/ku9/js/），App 才会按 ku9 脚本执行
 *   2) 也可以整包导入频道表 txt（见本仓库 migu.txt），每行就是上面的格式
 *   3) id 用下面 CH 表里的键；不传 id 默认 CCTV-1
 *
 * 说明：
 *   - 复刻 PHP 版「新咪咕视频.php」的 develop202 算法：
 *     playurl 签名 → urlInfo.url → ddCalcu(puData) → 跟 302 到 CDN 终链
 *   - 不带 appCode 头（带了会被 BLACK_APP_OR_TERMINAL 拦截）
 *   - 返回 { url, userAgent }，兼容旧客户端只读 url
 *   - 脚本内做了 15 分钟内存缓存，避免频繁切台打死咪咕接口
 * ------------------------------------------------------------------
 */

// ===== 频道表：id -> 咪咕 contId(pid) =====
var CH = {
  '1': ['CCTV-1综合', '608807420'], '2': ['CCTV-2财经', '631780532'],
  '3': ['CCTV-3综艺', '624878271'], '4': ['CCTV-4中文国际', '631780421'],
  '5': ['CCTV-5体育', '641886683'], '6': ['CCTV-5+体育赛事', '641886773'],
  '7': ['CCTV-6电影', '624878396'], '8': ['CCTV-7国防军事', '673168121'],
  '9': ['CCTV-8电视剧', '624878356'], '10': ['CCTV-9纪录', '673168140'],
  '11': ['CCTV-10科教', '624878405'], '12': ['CCTV-11戏曲', '667987558'],
  '13': ['CCTV-12社会与法', '673168185'], '14': ['CCTV-13新闻', '608807423'],
  '15': ['CCTV-14少儿', '624878440'], '16': ['CCTV-15音乐', '673168223'],
  '17': ['CCTV-17农业农村', '673168256'], '18': ['CCTV发现之旅', '624878970'],
  '19': ['CCTV老故事', '884121956'], '20': ['CCTV中学生', '708869532'],
  '21': ['CGTN纪录', '609006487'], '22': ['CCTV西班牙语', '609006450'],
  '23': ['CCTV法语', '609006476'], '24': ['CCTV阿拉伯语', '609154345'],
  '25': ['CCTV俄语', '609006446'], '26': ['CHC影迷电影', '952383261'],
  '27': ['东方卫视', '651632648'], '28': ['江苏卫视', '623899368'],
  '29': ['广东卫视', '608831231'], '30': ['北京卫视', '630287636'],
  '31': ['辽宁卫视', '630291707'], '32': ['河北卫视', '962042070'],
  '33': ['江西卫视', '783847495'], '34': ['河南卫视', '790187291'],
  '35': ['陕西卫视', '738910838'], '36': ['大湾区卫视', '608917627'],
  '37': ['湖北卫视', '947472496'], '38': ['吉林卫视', '947472500'],
  '39': ['青海卫视', '947472506'], '40': ['东南卫视', '849116810'],
  '41': ['海南卫视', '947472502'], '42': ['海峡卫视', '849119120'],
  '43': ['中国农林卫视', '956904896'], '44': ['兵团卫视', '956923145'],
  '45': ['宁夏卫视', '738910535'], '46': ['三沙卫视', '961023778'],
  '47': ['黑龙江卫视', '738906901'], '48': ['上海新闻综合', '651632657'],
  '49': ['上海第一财经', '608780988'], '50': ['南京新闻综合', '838109047'],
  '51': ['南京教科', '838153729'], '52': ['南京十八频道', '838151753'],
  '53': ['江苏城市频道', '626064714'], '54': ['江苏国际', '626064674'],
  '55': ['江苏教育', '628008321'], '56': ['江苏影视', '626064697'],
  '57': ['江苏综艺', '626065193'], '58': ['公共新闻频道', '626064693'],
  '59': ['优漫卡通', '626064703'], '60': ['盐城新闻综合', '639731825'],
  '61': ['淮安新闻综合', '639731826'], '62': ['泰州新闻综合', '639731818'],
  '63': ['连云港新闻综合', '639731715'], '64': ['宿迁新闻综合', '639731832'],
  '65': ['徐州新闻综合', '639731747'], '66': ['南通新闻综合', '955227985'],
  '67': ['宜兴新闻综合', '955227996'], '68': ['溧水新闻综合', '639737327'],
  '69': ['镇江新闻综合', '639731783'], '70': ['陕西银龄', '956909362'],
  '71': ['陕西都市青春', '956909358'], '72': ['陕西体育休闲', '956909356'],
  '73': ['陕西秦腔', '956909303'], '74': ['陕西新闻资讯', '956909289'],
  '75': ['财富天下', '956923159'], '76': ['广东珠江', '639731952'],
  '77': ['广东影视', '614961829'], '78': ['嘉佳卡通', '614952364'],
  '79': ['红色轮播台', '713600957'], '80': ['新片放映厅', '619495952'],
  '81': ['经典香港电影', '625703337'], '82': ['军事迷必看大片', '617432318'],
  '83': ['咪咕24小时体育台', '654102378'], '84': ['新动力量创一流', '713589837']
};

var UA = 'MiguVideo/6.2.30';
var CACHE = {};          // pid -> {u, t}
var CACHE_TTL = 900000;  // 15 分钟（毫秒）

// ===== 工具：md5 =====
// 优先用宿主 ku9.md5；没有就用内置纯 JS 实现
function md5(str) {
  if (typeof ku9 !== 'undefined' && ku9.md5) { return ku9.md5(str); }
  return md5js(str);
}
function md5js(str) {
  var bytes = [];
  var u = unescape(encodeURIComponent(str));
  for (var i = 0; i < u.length; i++) bytes.push(u.charCodeAt(i) & 0xff);
  var n = bytes.length;
  var w = [];
  for (var i = 0; i < n; i++) w[i >> 2] = (w[i >> 2] | 0) | (bytes[i] << ((i & 3) * 8));
  var N = n * 8;
  w[N >> 5] = (w[N >> 5] | 0) | (0x80 << (N % 32));
  w[(((N + 64) >>> 9) << 4) + 14] = N;

  function add(x, y) { return (x + y) | 0; }
  function rol(x, c) { return (x << c) | (x >>> (32 - c)); }
  var S = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22,
    5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20,
    4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23,
    6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  var K = [];
  for (var i = 1; i <= 64; i++) K.push(Math.floor(Math.abs(Math.sin(i)) * 4294967296) | 0);

  var A = 1732584193, B = -271733879, C = -1732584194, D = 271733878;
  for (var k = 0; k < w.length; k += 16) {
    var a = A, b = B, c = C, d = D;
    for (var j = 0; j < 64; j++) {
      var F, G;
      if (j < 16) { F = (b & c) | (~b & d); G = j; }
      else if (j < 32) { F = (b & d) | (c & ~d); G = (5 * j + 1) % 16; }
      else if (j < 48) { F = b ^ c ^ d; G = (3 * j + 5) % 16; }
      else { F = c ^ (b | ~d); G = (7 * j) % 16; }
      var t = d;
      d = c; c = b;
      b = add(b, rol(add(add(a, F), add(w[k + G] | 0, K[j])), S[j]));
      a = t;
    }
    A = add(A, a); B = add(B, b); C = add(C, c); D = add(D, d);
  }
  function hex(x) { var s = '', h = 0; for (; h < 4; h++) s += ('0' + ((x >>> (h * 8)) & 0xff).toString(16)).slice(-2); return s; }
  return hex(A) + hex(B) + hex(C) + hex(D);
}

function ddCalcu(puData, pid) {
  var keys = 'cdabyzwxkl';
  var dd = '';
  var n = puData.length;
  var ymd = ymdNow();
  var half = Math.floor(n / 2);
  for (var i = 0; i < half; i++) {
    dd += puData[n - i - 1] + puData[i];
    if (i == 1) dd += 'v';
    if (i == 2) dd += keys.charAt(parseInt(ymd.charAt(2), 10));
    if (i == 3) dd += keys.charAt(parseInt(pid.charAt(6), 10));
    if (i == 4) dd += 'a';
  }
  return dd;
}
function pad2(x) { return x < 10 ? '0' + x : '' + x; }
function ymdNow() {
  var d = new Date();
  return '' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate());
}
function pad6(x) { x = '' + x; while (x.length < 6) x = '0' + x; return x; }

// ===== HTTP：优先 ku9.request，退化为宿主 fetch/XHR =====
function httpGet(url, headers) {
  if (typeof ku9 !== 'undefined' && ku9.request) {
    var r0 = ku9.request(url, 'GET', headers || {});
    if (r0 && typeof r0.then === 'function') return r0.then(function(r){ return normResp(r); });
    return normResp(r0);
    return ku9.request(url, 'GET', headers || {});
  }
  if (typeof fetch === 'function') {
    var r = fetch(url, { headers: headers || {} });
    if (r && typeof r.then === 'function') { return r; }
  }
  return null;
}
// 只取响应头 Location（不自动跟随）
// 兼容 ku9.request 返回字符串 / {body} / {content} / Response
function normResp(r) {
  if (!r || typeof r === 'string') return r;
  if (r.body !== undefined && typeof r.body !== 'object') return r.body;
  if (r.content !== undefined) return r.content;
  return r;
}
function httpHead_location(url, headers) {
  if (typeof ku9 !== 'undefined' && ku9.request) {
    return Promise.resolve(ku9.request(url, 'HEAD', headers || {})).then(function (r) {
      var h = (r && r.headers) ? r.headers : {};
      return h.location || h.Location || (r && r.url) || '';
    });
  }
  if (typeof fetch === 'function') {
    return fetch(url, { method: 'HEAD', headers: headers || {}, redirect: 'manual' }).then(function (r) {
      return r.headers.get('location') || '';
    });
  }
  return Promise.resolve('');
}

// ===== 解析：pid -> m3u8 终链 =====
// 解析（支持 ku9.request 返回 Promise）
function resolve(pid) {
  var c = CACHE[pid];
  if (c && (Date.now() - c.t) < CACHE_TTL) { return Promise.resolve(c.u); }

  var t = '' + Date.now();
  var v = '2600034600';
  var cid = md5js('' + Date.now());
  var salt = pad6(Math.floor(Math.random() * 1000000)) + '25';
  var sign = md5js(md5js(t + pid + v.substring(0, 8)) + '2cac4f2c6c3346a5b34e085725ef7e33migu' + salt.substring(0, 4));
  var api = 'https://play.miguvideo.com/playurl/v1/play/playurl?sign=' + sign
    + '&rateType=3&contId=' + pid + '&timestamp=' + t + '&salt=' + salt
    + '&flvEnable=true&super4k=true&h265N=true&4kvivid=true&2Kvivid=true&vivid=2';

  return Promise.resolve(httpGet(api, {
    'AppVersion': v,
    'TerminalId': 'android',
    'X-UP-CLIENT-CHANNEL-ID': v + '-99000-201600010010028',
    'ClientId': cid
  })).then(function (res0) {
    var body = typeof res0 === 'string' ? res0 : (res0 ? (res0.body !== undefined && typeof res0.body !== 'object' ? res0.body : (res0.content || '')) : '');
    var j; try { j = JSON.parse(body || ''); } catch (e) { return null; }
    var url = j && j.body && j.body.urlInfo && j.body.urlInfo.url;
    if (!url) { return null; }
    var m = /[?&]puData=([^&]+)/.exec(url);
    if (!m) { return null; }
    url += '&ddCalcu=' + ddCalcu(m[1], pid) + '&sv=10004&ct=android';
    return follow(url, 0);
  }).then(function (url) {
    if (url) { CACHE[pid] = { u: url, t: Date.now() }; }
    return url || null;
  });
}

// 跟 302 到 CDN 终链
function follow(url, n) {
  if (n > 6) return Promise.resolve(url);
  return Promise.resolve(httpHead_location(url, { 'User-Agent': UA })).then(function (loc) {
    if (!loc || loc === url || loc.indexOf('http://bofang') === 0) return url;
    return follow(loc, n + 1);
  });
}

// ===== ku9 入口 =====
// 异步解析（ku9.request 返回 Promise 时走这里；同步返回时直接出结果）
function resolveAsync(pid) {
  var out = resolve(pid);
  if (out && typeof out.then === 'function') return out;
  return Promise.resolve(out);
}

// main 支持 Promise，酷9 可直接 await
function main(item) {
  var id = (item && (item.id || item.pid)) ? (item.id || item.pid) : '1';
  var row = CH[id] || CH['1'];
  if (!row) return { error: '频道不存在: ' + id };
  return resolveAsync(row[1]).then(function (url) {
    if (!url) return { error: '咪咕解析失败（接口拒绝或频道暂不可用）' };
    return { url: url, userAgent: UA, referer: 'https://www.miguvideo.com/' };
  });
}

// 直接 HTTP 调用时（?json=1）返回 JSON：{"url":"...","userAgent":"..."}
if (typeof ku9 === 'undefined' && typeof fetch === 'function' && typeof URLSearchParams !== 'undefined' && typeof Response !== 'undefined') {
  try {
    var _q = new URLSearchParams((typeof location !== 'undefined' && location.search) || '');
    if (_q.get('json') === '1') {
      main({ id: _q.get('id') || _q.get('pid') || '1' }).then(function (r) {
        return new Response(JSON.stringify(r), { status: r.url ? 200 : 502, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
      });
    }
  } catch (e) {}
}

// 酷9 脚本入口导出
if (typeof module !== 'undefined' && module.exports) module.exports = { main: main, resolve: resolveAsync, channels: CH };
