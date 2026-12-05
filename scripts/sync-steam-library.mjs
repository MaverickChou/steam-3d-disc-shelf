#!/usr/bin/env node
/**
 * Steam 3D 实体光盘收藏室 · 本地真实 Steam 库同步脚本
 *
 * 功能：
 * 1. 自动扫描 Windows Steam 安装目录与所有 SteamLibrary 文件夹
 * 2. 自动定位最近活跃账号（userdata/<uid>/）
 * 3. 解析 cloud-storage-namespace-1.json 提取真实自定义分类（Collections）
 * 4. 解析 localconfig.vdf 提取每个 AppID 的游玩时长（Playtime）与最后运行时间（LastPlayed）
 * 5. 解析本地 appinfo.vdf (v29) + appmanifest_*.acf 离线秒级获取全部游戏中文名/英文名/开发商/发行商/年份
 * 6. 优先映射本地 appcache/librarycache 封面与 Logo 资产（通过 Vite /__steam_cache__ 中间件零复制直出），缺失回退 Steam CDN
 * 7. 输出清洗后的完整 JSON 至 src/data/mySteamLibrary.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'src', 'data', 'mySteamLibrary.json');
const CACHE_PATH = path.join(__dirname, '.steam-meta-cache.json');

const STEAM_CDN_BASE =
  'https://shared.akamai.steamstatic.com/store_item_assets/steam/apps';

// 经典大作实体印刷书脊主题色（与前端保持一致）
const CURATED_COLORS = {
  1245620: ['#181512', '#c7a44a'], // 艾尔登法环
  2358720: ['#1b1613', '#d97b38'], // 黑神话：悟空
  1091500: ['#fcee0a', '#d4be00'], // 赛博朋克 2077
  2246340: ['#2c221b', '#c98a5b'], // 怪物猎人：荒野
  1086940: ['#16263b', '#3b6ea5'], // 博德之门 3
  814380: ['#262322', '#5c4b45'],  // 只狼
  1687950: ['#b91c1c', '#7f1d1d'], // 女神异闻录 5 皇家版
  2679460: ['#1f2342', '#6fa8ff'], // 暗喻幻想
  1174180: ['#7f1d1d', '#dc2626'], // 荒野大镖客 2
  292030: ['#211c24', '#d9483b'],  // 巫师 3
  374320: ['#241e19', '#c98a4a'],  // 黑暗之魂 3
  582010: ['#1b2d26', '#69b87e'],  // 怪物猎人：世界
  553850: ['#1e1c14', '#f5d033'],  // 绝地潜兵 2
  1462040: ['#0e2d32', '#3dd6c6'], // FF7 Remake
  2161700: ['#0c2745', '#29b6f6'], // P3R
  601150: ['#1b2338', '#4c9aff'],  // 鬼泣 5
  367520: ['#171f2e', '#8ba4d0'],  // 空洞骑士
  1145360: ['#3d161b', '#ff5252'], // 黑帝斯
  730: ['#1b2638', '#de9b35'],     // CS2
  271590: ['#18291f', '#4ade80'],  // GTA V
};

// 高级蓝光书脊铜版纸印刷色板（确定性分配给其他游戏）
const SPINE_PALETTE = [
  ['#182230', '#3a7bd5'],
  ['#231b2e', '#8b5cf6'],
  ['#2a1919', '#d94646'],
  ['#172926', '#2dd4bf'],
  ['#292216', '#d99b38'],
  ['#1a2438', '#38bdf8'],
  ['#281a24', '#ec4899'],
  ['#1e261b', '#65a30d'],
  ['#221f29', '#a78bfa'],
  ['#2b1e16', '#ea580c'],
  ['#162632', '#0ea5e9'],
  ['#26191e', '#e11d48'],
];

function pickSpineColors(appid) {
  if (CURATED_COLORS[appid]) return CURATED_COLORS[appid];
  return SPINE_PALETTE[appid % SPINE_PALETTE.length];
}

/**
 * 1. 自动查找 Windows Steam 安装目录
 */
function findSteamRoot() {
  const candidates = [
    process.env.STEAM_PATH,
    'C:\\Program Files (x86)\\Steam',
    'C:\\Program Files\\Steam',
    'D:\\Steam',
    'E:\\Steam',
    'F:\\Steam',
    'G:\\Steam',
  ].filter(Boolean);

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'userdata'))) {
      return dir;
    }
  }
  throw new Error('未找到本地 Steam 安装目录（请设置环境变量 STEAM_PATH）');
}

/**
 * 2. 定位最近活跃的 Steam 账号 UID（按 localconfig.vdf 最后修改时间降序）
 */
function findActiveUserDir(steamRoot) {
  const userdataDir = path.join(steamRoot, 'userdata');
  const dirs = fs
    .readdirSync(userdataDir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== '0' && /^\d+$/.test(d.name));

  let best = null;
  for (const d of dirs) {
    const uidDir = path.join(userdataDir, d.name);
    const lcPath = path.join(uidDir, 'config', 'localconfig.vdf');
    if (!fs.existsSync(lcPath)) continue;
    const stat = fs.statSync(lcPath);
    if (!best || stat.mtimeMs > best.mtimeMs) {
      best = { uid: d.name, uidDir, mtimeMs: stat.mtimeMs };
    }
  }

  if (!best) {
    throw new Error(`在 ${userdataDir} 下未找到包含 localconfig.vdf 的账号目录`);
  }
  return best;
}

/**
 * 3. 轻量稳健的 Valve 文本 VDF 解析器（支持嵌套对象与转义字符）
 */
function parseTextVdf(text) {
  let i = 0;
  const len = text.length;

  function skipWsAndComments() {
    while (i < len) {
      const ch = text[i];
      if (ch === ' ' || ch === '\t' || ch === '\r' || ch === '\n') {
        i++;
      } else if (ch === '/' && text[i + 1] === '/') {
        while (i < len && text[i] !== '\n') i++;
      } else {
        break;
      }
    }
  }

  function readString() {
    skipWsAndComments();
    if (i >= len) return null;
    if (text[i] === '"') {
      i++;
      let out = '';
      while (i < len) {
        const ch = text[i];
        if (ch === '\\' && i + 1 < len) {
          out += text[i + 1];
          i += 2;
        } else if (ch === '"') {
          i++;
          break;
        } else {
          out += ch;
          i++;
        }
      }
      return out;
    }
    let out = '';
    while (i < len && !/[\s{}]/.test(text[i])) {
      out += text[i++];
    }
    return out;
  }

  function readObject() {
    const obj = {};
    while (i < len) {
      skipWsAndComments();
      if (i >= len || text[i] === '}') {
        i++;
        break;
      }
      const key = readString();
      if (key === null) break;
      skipWsAndComments();
      if (text[i] === '{') {
        i++;
        const child = readObject();
        // 大小写不敏感合并，保留原键
        obj[key] = child;
      } else {
        const val = readString();
        obj[key] = val;
      }
    }
    return obj;
  }

  return readObject();
}

function getCaseInsensitive(obj, key) {
  if (!obj || typeof obj !== 'object') return undefined;
  const lower = key.toLowerCase();
  for (const k of Object.keys(obj)) {
    if (k.toLowerCase() === lower) return obj[k];
  }
  return undefined;
}

/**
 * 4. 解析 cloud-storage-namespace-1.json 获取真实自定义分类（Collections）
 */
function parseCollections(uidDir) {
  const csPath = path.join(
    uidDir,
    'config',
    'cloudstorage',
    'cloud-storage-namespace-1.json',
  );
  if (!fs.existsSync(csPath)) {
    console.warn('[sync] 未找到 cloud-storage-namespace-1.json，跳过自定义分类');
    return { collections: [], hiddenAppIds: new Set() };
  }

  const raw = JSON.parse(fs.readFileSync(csPath, 'utf8'));
  const collections = [];
  const hiddenAppIds = new Set();

  for (const entry of raw) {
    if (!Array.isArray(entry) || typeof entry[0] !== 'string') continue;
    if (!entry[0].startsWith('user-collections')) continue;
    const meta = entry[1];
    if (!meta || meta.is_deleted || !meta.value) continue;

    let parsed;
    try {
      parsed = JSON.parse(meta.value);
    } catch {
      continue;
    }

    const name = String(parsed.name || '').trim();
    const id = String(parsed.id || entry[0]);
    const added = Array.isArray(parsed.added)
      ? parsed.added.map((n) => Number(n)).filter((n) => Number.isFinite(n) && n > 0)
      : [];

    if (id === 'hidden' || name === '已隐藏') {
      for (const appid of added) hiddenAppIds.add(appid);
      continue;
    }

    if (!name || added.length === 0) continue;

    collections.push({
      id,
      name,
      appids: Array.from(new Set(added)),
      isFavorite: id === 'favorite' || name === '收藏夹',
    });
  }

  // 收藏夹排最前，其余保持用户创建顺序或按数量微调
  collections.sort((a, b) => {
    if (a.isFavorite && !b.isFavorite) return -1;
    if (!a.isFavorite && b.isFavorite) return 1;
    return 0;
  });

  return { collections, hiddenAppIds };
}

/**
 * 5. 解析 localconfig.vdf 提取 Software\Valve\Steam\Apps 的 Playtime 与 LastPlayed
 */
function parseLocalConfigApps(uidDir) {
  const lcPath = path.join(uidDir, 'config', 'localconfig.vdf');
  const text = fs.readFileSync(lcPath, 'utf8');
  const root = parseTextVdf(text);

  const store = getCaseInsensitive(root, 'UserLocalConfigStore');
  const software = getCaseInsensitive(store, 'Software');
  const valve = getCaseInsensitive(software, 'Valve');
  const steam = getCaseInsensitive(valve, 'Steam');
  const apps = getCaseInsensitive(steam, 'apps');

  const appStats = new Map();
  if (!apps || typeof apps !== 'object') return appStats;

  for (const [key, val] of Object.entries(apps)) {
    if (!/^\d+$/.test(key) || !val || typeof val !== 'object') continue;
    const appid = Number(key);
    const playtimeMin = Number(getCaseInsensitive(val, 'Playtime') || 0);
    const lastPlayedTs = Number(getCaseInsensitive(val, 'LastPlayed') || 0);
    appStats.set(appid, {
      playtimeMinutes: Number.isFinite(playtimeMin) ? playtimeMin : 0,
      lastPlayedTs: Number.isFinite(lastPlayedTs) ? lastPlayedTs : 0,
    });
  }

  return appStats;
}

/**
 * 6. 扫描所有 SteamLibrary 文件夹中的 appmanifest_*.acf 获取已安装游戏名称
 */
function parseInstalledManifests(steamRoot) {
  const libraryDirs = new Set([steamRoot]);
  const lfPath = path.join(steamRoot, 'steamapps', 'libraryfolders.vdf');
  if (fs.existsSync(lfPath)) {
    const lf = parseTextVdf(fs.readFileSync(lfPath, 'utf8'));
    const folders = getCaseInsensitive(lf, 'libraryfolders') || lf;
    for (const val of Object.values(folders)) {
      if (val && typeof val === 'object') {
        const p = getCaseInsensitive(val, 'path');
        if (typeof p === 'string' && fs.existsSync(p)) {
          libraryDirs.add(p);
        }
      }
    }
  }

  // 同时扫描常见磁盘根目录下的 SteamLibrary
  for (const drive of ['C', 'D', 'E', 'F', 'G', 'H', 'I']) {
    const candidate = `${drive}:\\SteamLibrary`;
    if (fs.existsSync(path.join(candidate, 'steamapps'))) {
      libraryDirs.add(candidate);
    }
  }

  const manifests = new Map();
  for (const dir of libraryDirs) {
    const steamappsDir = path.join(dir, 'steamapps');
    if (!fs.existsSync(steamappsDir)) continue;
    const files = fs
      .readdirSync(steamappsDir)
      .filter((f) => f.startsWith('appmanifest_') && f.endsWith('.acf'));
    for (const f of files) {
      try {
        const parsed = parseTextVdf(
          fs.readFileSync(path.join(steamappsDir, f), 'utf8'),
        );
        const state = getCaseInsensitive(parsed, 'AppState');
        if (!state) continue;
        const appid = Number(getCaseInsensitive(state, 'appid'));
        const name = getCaseInsensitive(state, 'name');
        if (appid && name) {
          manifests.set(appid, { name: String(name), installed: true });
        }
      } catch {
        // ignore malformed acf
      }
    }
  }

  return manifests;
}

/**
 * 7. 解析本地二进制 appcache/appinfo.vdf (v29 / 0x07564429)
 * 离线秒级提取全库游戏的中文名、英文名、类型、开发商、发行商、发行年份
 */
function parseBinaryAppInfo(steamRoot, targetAppIds) {
  const appinfoPath = path.join(steamRoot, 'appcache', 'appinfo.vdf');
  const result = new Map();
  if (!fs.existsSync(appinfoPath)) return result;

  const buf = fs.readFileSync(appinfoPath);
  if (buf.length < 16) return result;
  const magic = buf.readUInt32LE(0);
  if (magic !== 0x07564429) {
    console.warn(`[sync] appinfo.vdf 版本 0x${magic.toString(16)} 暂未直接解析，将使用备用数据源`);
    return result;
  }

  // 读取尾部字符串表
  const stringTableOffset = Number(buf.readBigInt64LE(8));
  const stringCount = buf.readUInt32LE(stringTableOffset);
  const strings = new Array(stringCount);
  let sp = stringTableOffset + 4;
  for (let i = 0; i < stringCount; i++) {
    const end = buf.indexOf(0, sp);
    if (end === -1) break;
    strings[i] = buf.toString('utf8', sp, end);
    sp = end + 1;
  }

  function readNullStr(offsetObj) {
    const end = buf.indexOf(0, offsetObj.pos);
    if (end === -1) {
      offsetObj.pos = buf.length;
      return '';
    }
    const s = buf.toString('utf8', offsetObj.pos, end);
    offsetObj.pos = end + 1;
    return s;
  }

  function readBinaryVdfObject(offsetObj, limit) {
    const obj = {};
    while (offsetObj.pos < limit) {
      const type = buf[offsetObj.pos++];
      if (type === 0x08) break;
      const keyIdx = buf.readUInt32LE(offsetObj.pos);
      offsetObj.pos += 4;
      const key = strings[keyIdx] ?? `_${keyIdx}`;

      if (type === 0x00) {
        obj[key] = readBinaryVdfObject(offsetObj, limit);
      } else if (type === 0x01) {
        obj[key] = readNullStr(offsetObj);
      } else if (type === 0x02) {
        obj[key] = buf.readInt32LE(offsetObj.pos);
        offsetObj.pos += 4;
      } else if (type === 0x03) {
        obj[key] = buf.readFloatLE(offsetObj.pos);
        offsetObj.pos += 4;
      } else if (type === 0x04 || type === 0x06) {
        obj[key] = buf.readUInt32LE(offsetObj.pos);
        offsetObj.pos += 4;
      } else if (type === 0x07) {
        obj[key] = Number(buf.readBigUInt64LE(offsetObj.pos));
        offsetObj.pos += 8;
      } else if (type === 0x05) {
        // UTF-16LE null-terminated
        let end = offsetObj.pos;
        while (end + 1 < limit && (buf[end] !== 0 || buf[end + 1] !== 0)) {
          end += 2;
        }
        obj[key] = buf.toString('utf16le', offsetObj.pos, end);
        offsetObj.pos = end + 2;
      } else {
        // 未知类型，安全跳出当前块
        offsetObj.pos = limit;
        break;
      }
    }
    return obj;
  }

  let pos = 16;
  while (pos + 8 <= stringTableOffset) {
    const appid = buf.readUInt32LE(pos);
    pos += 4;
    if (appid === 0) break;
    const size = buf.readUInt32LE(pos);
    pos += 4;
    const entryEnd = pos + size;

    if (targetAppIds.has(appid)) {
      // 跳过 header: infoState(4) + lastUpdated(4) + token(8) + sha1(20) + changeNum(4) + binSha1(20) = 60 bytes
      const vdfStart = pos + 60;
      if (vdfStart < entryEnd) {
        try {
          const cursor = { pos: vdfStart };
          const root = readBinaryVdfObject(cursor, entryEnd);
          const appinfo = root.appinfo || root;
          const common = appinfo.common || {};
          const localized = common.name_localized || {};

          const englishName = typeof common.name === 'string' ? common.name : '';
          const zhName =
            localized.schinese || localized.tchinese || englishName;
          const releaseTs = Number(
            common.steam_release_date || common.original_release_date || 0,
          );
          const releaseYear =
            releaseTs > 0
              ? new Date(releaseTs * 1000).getUTCFullYear()
              : 2020;

          // 提取开发商/发行商（优先 associations，其次 developer/publisher 字段）
          let developer = typeof common.developer === 'string' ? common.developer : '';
          let publisher = typeof common.publisher === 'string' ? common.publisher : '';
          if ((!developer || !publisher) && common.associations) {
            for (const assoc of Object.values(common.associations)) {
              if (!assoc || typeof assoc !== 'object') continue;
              if (!developer && assoc.type === 'developer' && assoc.name) {
                developer = String(assoc.name);
              }
              if (!publisher && assoc.type === 'publisher' && assoc.name) {
                publisher = String(assoc.name);
              }
            }
          }

          result.set(appid, {
            title: zhName || englishName,
            englishTitle: englishName || zhName,
            type: typeof common.type === 'string' ? common.type : 'Game',
            developer: developer || 'Steam Developer',
            publisher: publisher || developer || 'Steam Publisher',
            releaseYear,
          });
        } catch {
          // 单个条目异常不影响整体
        }
      }
    }

    pos = entryEnd;
  }

  return result;
}

/**
 * 8. 映射本地 appcache/librarycache 封面与 Logo（零裂图加载，缺失回退 Steam CDN）
 */
function resolveLocalAssets(steamRoot, appid) {
  const cacheRoot = path.join(steamRoot, 'appcache', 'librarycache');
  const appDir = path.join(cacheRoot, String(appid));

  const cdnCover = `${STEAM_CDN_BASE}/${appid}/library_600x900.jpg`;
  const cdnLogo = `${STEAM_CDN_BASE}/${appid}/logo.png`;
  const cdnHeader = `${STEAM_CDN_BASE}/${appid}/header.jpg`;
  const cdnHero = `${STEAM_CDN_BASE}/${appid}/library_hero.jpg`;

  let coverUrl = cdnCover;
  let logoUrl = cdnLogo;
  let developerLogoUrl;
  let headerUrl = cdnHeader;
  let heroUrl = cdnHero;

  // 现代嵌套目录结构：appcache/librarycache/<appid>/...
  if (fs.existsSync(appDir) && fs.statSync(appDir).isDirectory()) {
    const files = fs.readdirSync(appDir);
    const findFile = (candidates) => {
      for (const name of candidates) {
        if (files.includes(name)) {
          return `/__steam_cache__/${appid}/${name}`;
        }
      }
      return null;
    };

    const localCover = findFile([
      'library_capsule.jpg',
      'library_600x900_schinese.jpg',
      'library_600x900.jpg',
      'library_capsule_schinese.jpg',
    ]);
    const hashedDirs = files.filter((name) => /^[a-f0-9]{40}$/i.test(name));
    const findLogo = (logoFiles) => {
      const direct = findFile(logoFiles);
      if (direct) return direct;
      for (const filename of logoFiles) {
        const dir = hashedDirs.find((name) =>
          fs.existsSync(path.join(appDir, name, filename)),
        );
        if (dir) {
          return `/__steam_cache__/${appid}/${dir}/${filename}`;
        }
      }
      return undefined;
    };
    const localLogo = findLogo(['logo_schinese.png', 'logo.png']);
    developerLogoUrl = findLogo(['developer_logo.png', 'developer_logo.webp']);
    const localHeader = findFile(['header_schinese.jpg', 'header.jpg']);
    const localHero = findFile(['library_hero_schinese.jpg', 'library_hero.jpg']);

    if (localCover) coverUrl = localCover;
    if (localLogo) logoUrl = localLogo;
    if (localHeader) headerUrl = localHeader;
    if (localHero) heroUrl = localHero;
  } else {
    // 兼容旧版平铺结构：appcache/librarycache/<appid>_library_600x900.jpg
    const flatCheck = (suffix) => {
      const f = `${appid}_${suffix}`;
      if (fs.existsSync(path.join(cacheRoot, f))) {
        return `/__steam_cache__/${f}`;
      }
      return null;
    };
    coverUrl = flatCheck('library_600x900.jpg') || coverUrl;
    logoUrl = flatCheck('logo.png') || logoUrl;
    developerLogoUrl = flatCheck('developer_logo.png') || flatCheck('developer_logo.webp') || undefined;
    headerUrl = flatCheck('header.jpg') || headerUrl;
    heroUrl = flatCheck('library_hero.jpg') || heroUrl;
  }

  return {
    coverUrl,
    logoUrl,
    developerLogoUrl,
    headerUrl,
    screenshots: [headerUrl, heroUrl],
  };
}

/**
 * 8B. 离线解析本地 appcache/stats/UserGameStats_<uid>_<appid>.bin 与 UserGameStatsSchema_<appid>.bin
 * 获取真实已解锁成就数与成就总数（秒级完成，零网络依赖）
 */
function readSimpleBinaryVdf(buf) {
  let pos = 0;
  const len = buf.length;
  function readNull() {
    const end = buf.indexOf(0, pos);
    if (end === -1) {
      pos = len;
      return '';
    }
    const s = buf.toString('utf8', pos, end);
    pos = end + 1;
    return s;
  }
  function readObj() {
    const obj = {};
    while (pos < len) {
      const t = buf[pos++];
      if (t === 8) break;
      const k = readNull();
      if (t === 0) obj[k] = readObj();
      else if (t === 1) obj[k] = readNull();
      else if (t === 2) {
        if (pos + 4 > len) break;
        obj[k] = buf.readInt32LE(pos);
        pos += 4;
      } else if (t === 3) {
        if (pos + 4 > len) break;
        obj[k] = buf.readFloatLE(pos);
        pos += 4;
      } else if (t === 4 || t === 6) {
        pos = Math.min(len, pos + 4);
      } else if (t === 7) {
        if (pos + 8 > len) break;
        obj[k] = Number(buf.readBigUInt64LE(pos));
        pos += 8;
      } else {
        break;
      }
    }
    return obj;
  }
  return readObj();
}

function parseLocalAchievements(steamRoot, uid, appid) {
  const statsDir = path.join(steamRoot, 'appcache', 'stats');
  const schemaPath = path.join(statsDir, `UserGameStatsSchema_${appid}.bin`);
  const userPath = path.join(statsDir, `UserGameStats_${uid}_${appid}.bin`);

  let total = 0;
  let unlocked = 0;

  if (fs.existsSync(schemaPath)) {
    try {
      const schemaObj = readSimpleBinaryVdf(fs.readFileSync(schemaPath));
      const root = Object.values(schemaObj)[0];
      const statsDef = root?.stats;
      if (statsDef && typeof statsDef === 'object') {
        for (const st of Object.values(statsDef)) {
          if (st && typeof st === 'object' && st.bits && typeof st.bits === 'object') {
            total += Object.keys(st.bits).length;
          }
        }
      }
    } catch {
      // ignore malformed schema
    }
  }

  if (fs.existsSync(userPath)) {
    try {
      const userObj = readSimpleBinaryVdf(fs.readFileSync(userPath));
      const root = Object.values(userObj)[0];
      if (root && typeof root === 'object') {
        for (const v of Object.values(root)) {
          if (v && typeof v === 'object' && v.AchievementTimes && typeof v.AchievementTimes === 'object') {
            unlocked += Object.keys(v.AchievementTimes).length;
          }
        }
      }
    } catch {
      // ignore malformed user stats
    }
  }

  if (total > 0 && unlocked > total) {
    unlocked = total;
  }
  return { unlocked, total };
}

/**
 * 9. 可选：为少量缺少中文名/简介的热门近期游戏通过 Steam Store API 补全并写入本地缓存
 */
async function enrichTopGamesWithStoreApi(games) {
  let cache = {};
  if (fs.existsSync(CACHE_PATH)) {
    try {
      cache = JSON.parse(fs.readFileSync(CACHE_PATH, 'utf8'));
    } catch {
      cache = {};
    }
  }

  // 仅对最近游玩前 20 款（且尚未缓存简介的）尝试补充中文简介与成就总数，避免触发限流
  const candidates = games
    .slice()
    .sort((a, b) => (b.lastPlayedTs || 0) - (a.lastPlayedTs || 0))
    .slice(0, 20)
    .filter((g) => !cache[g.appid]);

  let fetched = 0;
  for (const game of candidates) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const res = await fetch(
        `https://store.steampowered.com/api/appdetails?appids=${game.appid}&l=schinese`,
        { signal: controller.signal },
      );
      clearTimeout(timeout);
      if (!res.ok) continue;
      const data = await res.json();
      const entry = data?.[String(game.appid)];
      if (entry?.success && entry.data) {
        cache[game.appid] = {
          name: entry.data.name || '',
          description: entry.data.short_description || '',
          achievementsTotal: entry.data.achievements?.total || 0,
        };
        fetched++;
      }
    } catch {
      // 网络受限或超时时静默跳过，使用本地数据即可
      break;
    }
  }

  if (fetched > 0) {
    fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2), 'utf8');
  }

  // 应用缓存中的中文名/简介/成就总数
  for (const game of games) {
    const c = cache[game.appid];
    if (!c) continue;
    if (c.name && !/[\u4e00-\u9fff]/.test(game.title)) {
      game.title = c.name;
    }
    if (c.description) {
      game.description = c.description;
    }
    if (c.achievementsTotal > 0 && game.achievementsTotal === 0) {
      game.achievementsTotal = c.achievementsTotal;
    }
  }
}

function formatDate(ts) {
  if (!ts || ts <= 0) return null;
  const d = new Date(ts * 1000);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

async function main() {
  console.log('=== Steam 3D 实体光盘收藏室 · 本地 Steam 数据同步 ===');

  const steamRoot = findSteamRoot();
  const activeUser = findActiveUserDir(steamRoot);
  console.log(`[1/6] Steam 目录: ${steamRoot}`);
  console.log(`[2/6] 当前活跃账号 UID: ${activeUser.uid}`);

  const { collections, hiddenAppIds } = parseCollections(activeUser.uidDir);
  console.log(
    `[3/6] 已解析自定义分类: ${collections.length} 个（已隐藏游戏 ${hiddenAppIds.size} 款）`,
  );

  const localStats = parseLocalConfigApps(activeUser.uidDir);
  const installedManifests = parseInstalledManifests(steamRoot);
  console.log(
    `[4/6] localconfig.vdf 游戏记录: ${localStats.size} 款 | 已安装清单: ${installedManifests.size} 款`,
  );

  // 汇总所有真实 AppID（来自自定义分类 + localconfig + 已安装清单，排除隐藏项与 Steam 公共运行库）
  const IGNORED_TOOLS = new Set([
    228980, // Steamworks Common Redistributables
    250820, // SteamVR
    1070560, // Steam Linux Runtime
    1391110,
    1628350,
    1493710,
    1826330,
  ]);

  const appCollectionsMap = new Map();
  const allAppIds = new Set();

  for (const col of collections) {
    for (const appid of col.appids) {
      if (hiddenAppIds.has(appid) || IGNORED_TOOLS.has(appid)) continue;
      allAppIds.add(appid);
      if (!appCollectionsMap.has(appid)) appCollectionsMap.set(appid, []);
      appCollectionsMap.get(appid).push(col.name);
    }
  }

  for (const appid of localStats.keys()) {
    if (hiddenAppIds.has(appid) || IGNORED_TOOLS.has(appid)) continue;
    allAppIds.add(appid);
  }

  for (const appid of installedManifests.keys()) {
    if (hiddenAppIds.has(appid) || IGNORED_TOOLS.has(appid)) continue;
    allAppIds.add(appid);
  }

  // 解析本地 appinfo.vdf 秒级获取真实游戏名称/厂商/发行年份
  const appInfoMap = parseBinaryAppInfo(steamRoot, allAppIds);
  console.log(
    `[5/6] 本地 appinfo.vdf 命中元数据: ${appInfoMap.size} / ${allAppIds.size} 款`,
  );

  const games = [];
  for (const appid of allAppIds) {
    const info = appInfoMap.get(appid);
    const manifest = installedManifests.get(appid);
    const stat = localStats.get(appid) || { playtimeMinutes: 0, lastPlayedTs: 0 };
    const cols = appCollectionsMap.get(appid) || [];

    // 过滤明显的非游戏工具/服务端/原声带（除非用户手动放进了自己的分类）
    if (
      info &&
      info.type &&
      !['game', 'application', 'demo'].includes(info.type.toLowerCase()) &&
      cols.length === 0
    ) {
      continue;
    }

    const title =
      info?.title || manifest?.name || `Steam App #${appid}`;
    const englishTitle =
      info?.englishTitle || manifest?.name || title;
    const playtimeHours = Number((stat.playtimeMinutes / 60).toFixed(1));
    const lastPlayed = formatDate(stat.lastPlayedTs);
    const [dominantColor, accentColor] = pickSpineColors(appid);
    const assets = resolveLocalAssets(steamRoot, appid);
    const ach = parseLocalAchievements(steamRoot, activeUser.uid, appid);

    games.push({
      id: `steam-${appid}`,
      appid,
      title,
      englishTitle,
      publisher: info?.publisher || 'Steam Publisher',
      developer: info?.developer || 'Steam Developer',
      releaseYear: info?.releaseYear || 2020,
      description:
        cols.length > 0
          ? `收录于我的 Steam 收藏夹：${cols.join(' / ')}。累计游玩 ${playtimeHours} 小时。`
          : `来自我的本地 Steam 游戏库（AppID: ${appid}）。累计游玩 ${playtimeHours} 小时。`,
      collections: cols,
      playtimeHours,
      achievementsUnlocked: ach.unlocked,
      achievementsTotal: ach.total,
      lastPlayed,
      lastPlayedTs: stat.lastPlayedTs,
      isPinnedRecent: false,
      dominantColor,
      accentColor,
      assets,
      isMockClone: false,
    });
  }

  // 按最后游玩时间降序，选出前 8 款真实最近游玩游戏放入顶层 10 槽位桌面底座（留 2 个真实空槽位）
  const recentSorted = games
    .filter((g) => g.lastPlayedTs > 0)
    .sort((a, b) => b.lastPlayedTs - a.lastPlayedTs);

  const pinnedTop = recentSorted.slice(0, 8);
  const pinnedIds = new Set(pinnedTop.map((g) => g.appid));
  for (const g of games) {
    if (pinnedIds.has(g.appid)) {
      g.isPinnedRecent = true;
    }
  }

  // 尝试为最近游玩的 Top 20 补全 Store API 中文简介（带本地缓存，超时不阻塞）
  await enrichTopGamesWithStoreApi(games);

  // 全局按最近游玩 + 游玩时长排序，保证每个分类内最常玩的大作排在前面
  games.sort((a, b) => {
    if ((b.lastPlayedTs || 0) !== (a.lastPlayedTs || 0)) {
      return (b.lastPlayedTs || 0) - (a.lastPlayedTs || 0);
    }
    return b.playtimeHours - a.playtimeHours;
  });

  // 清理仅用于排序的内部临时字段
  const cleanGames = games.map(({ lastPlayedTs: _ts, ...rest }) => rest);

  // 过滤掉最终无匹配游戏的空分类，保留真实分类顺序
  const validAppSet = new Set(cleanGames.map((g) => g.appid));
  const cleanCollections = collections
    .map((c) => ({
      id: c.id,
      name: c.name,
      isFavorite: c.isFavorite,
      appids: c.appids.filter((id) => validAppSet.has(id)),
    }))
    .filter((c) => c.appids.length > 0);

  const payload = {
    syncedAt: new Date().toISOString(),
    steamRoot,
    accountUid: activeUser.uid,
    totalGames: cleanGames.length,
    totalCollections: cleanCollections.length,
    collections: cleanCollections,
    games: cleanGames,
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(payload, null, 2), 'utf8');

  console.log(
    `[6/6] 同步完成！共导出 ${cleanGames.length} 款真实游戏、${cleanCollections.length} 个自定义分类 -> ${OUTPUT_PATH}`,
  );
  console.log(
    '顶层桌面底座最近游玩（Top 8）:',
    pinnedTop.map((g) => `${g.title} (${g.playtimeHours}H)`).join(' | '),
  );
}

main().catch((err) => {
  console.error('[sync] 同步失败:', err);
  process.exit(1);
});
