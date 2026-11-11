const ui = storage.ui;
if (!ui) throw new Error('Load scripts/helpers.js first');

ui.ASSET_PREFIX = 'asset/';
ui.ASSET_CATEGORIES = {
  icon: 'icon đơn: coin, gem, key, heart, star, energy, settings',
  reward: 'vật phẩm thưởng hoặc minh hoạ lớn: chest, gift, pack',
  char: 'nhân vật, thú, mascot',
  bg: 'nền màn hoặc nền popup',
  frame: 'khung popup, panel, content frame',
  ribbon: 'ribbon tiêu đề, banner',
  btn: 'nút vẽ sẵn, variant là màu: green, blue, red',
  tab: 'icon tab điều hướng, variant normal hoặc active',
  bar: 'thanh header, navbar, progress',
  badge: 'chấm thông báo, nhãn, pill',
  deco: 'trang trí: sao, confetti, tia sáng',
  fx: 'sprite hiệu ứng: glow, particle',
  avatar: 'khung hoặc ảnh avatar'
};
ui.OWN_BOARD = /^(Screen|Wireframe) - |^UI Kit/;
ui.ASSET_PAGE = /ui assets/i;

const SEG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const slug = str => str.toLowerCase().replace(/\.[a-z0-9]+$/, '').replace(/[^a-z0-9]+/g, '-').replace(/-?\d+$/, '').replace(/^-+|-+$/g, '');

ui.parseAsset = name => {
  if (!name || !name.startsWith(ui.ASSET_PREFIX)) return null;
  const [category, nm, variant, ...rest] = name.slice(ui.ASSET_PREFIX.length).split('/');
  if (rest.length || !ui.ASSET_CATEGORIES[category] || !SEG.test(nm || '') || (variant !== undefined && !SEG.test(variant))) return null;
  return { category, name: nm, variant: variant || null, key: [category, nm, variant].filter(Boolean).join('/') };
};
ui.hasImage = s => !!s.fills?.some(f => f.fillImage);
ui.imageOf = s => s.fills.find(f => f.fillImage).fillImage;
ui.imageId = s => { const f = ui.imageOf(s); return f.id ?? `${f.width}x${f.height}`; };
ui.inOwn = s => { for (let p = s.parent; p; p = p.parent) if (ui.OWN_BOARD.test(p.name || '')) return true; return false; };
ui.isAssetPage = p => ui.ASSET_PAGE.test(p.name);
ui.pagesOf = preferred => penpot.currentFile.pages.filter(p => ui.isAssetPage(p) === preferred);
ui.imageShapes = pages => pages.flatMap(p => penpotUtils.findShapes(s => s.type !== 'text' && ui.hasImage(s), p.root));

ui.assets = () => {
  const out = new Map();
  for (const pages of [ui.pagesOf(false), ui.pagesOf(true)])
    for (const s of ui.imageShapes(pages)) {
      const a = ui.parseAsset(s.name);
      if (a && !ui.inOwn(s)) out.set(a.key, { ...a, id: s.id, w: Math.round(s.width), h: Math.round(s.height), shape: s });
    }
  return out;
};

const HINTS = [
  ['reward', /chest|reward|gift|loot|prize|crate/],
  ['char', /char|hero|mascot|monster|enemy|knight|wizard/],
  ['bg', /(^|-)bg(-|$)|background|backdrop|wallpaper/],
  ['ribbon', /ribbon|banner|title/],
  ['frame', /frame|panel|popup|window|board/],
  ['btn', /btn|button/],
  ['tab', /tab|nav/],
  ['bar', /(^|-)bar(-|$)|header|footer/],
  ['badge', /badge|notify|pill/],
  ['avatar', /avatar|portrait/],
  ['fx', /glow|ray|spark|particle|shine/],
  ['deco', /confetti|deco|ornament|star/],
  ['icon', /icon|coin|gem|key|heart|energy|gold|cash|diamond|gear|settings|lock/]
];
const GENERIC = /^(rectangle|image|img|untitled|frame|group|ellipse|path|layer|shape)?-?$/;

ui.suggestAsset = s => {
  const raw = /^Card - /.test(s.parent?.name || '') ? s.parent.name.replace(/^Card - /, '') : s.name;
  const base = slug(raw);
  if (GENERIC.test(base)) return { key: null, confidence: 'unknown' };
  const hint = HINTS.find(([, re]) => re.test(base));
  if (!hint) return { key: null, confidence: 'unknown', base };
  const stripped = base.replace(new RegExp(`(^|-)(${hint[0]})(-|$)`), '-').replace(/^-+|-+$/g, '') || base;
  return { key: `${hint[0]}/${stripped}`, confidence: 'guess' };
};

ui.packOf = s => { for (let p = s; p; p = p.parent) if (/^UI Pack/i.test(p.name || '')) return p.name; return null; };
ui.unnamedAssets = () => {
  const preferred = ui.pagesOf(true);
  return ui.imageShapes(preferred.length ? preferred : ui.pagesOf(false))
    .filter(s => !ui.inOwn(s) && !ui.parseAsset(s.name))
    .map(s => ({ id: s.id, layer: s.name, pack: ui.packOf(s), w: Math.round(s.width), h: Math.round(s.height), suggest: ui.suggestAsset(s) }));
};

ui.nameAssets = items => {
  const taken = new Map([...ui.assets()].map(([k, a]) => [k, a.id]));
  const done = [], errors = [];
  for (const { id, key } of items) {
    const s = penpotUtils.findShapeById(id);
    const a = ui.parseAsset(ui.ASSET_PREFIX + key);
    if (!s) errors.push(`${id}: không thấy shape`);
    else if (!ui.hasImage(s)) errors.push(`${id}: shape không có ảnh (fillImage), hãy đặt tên shape chứa ảnh`);
    else if (!a) errors.push(`${key}: sai quy ước asset/<category>/<name>[/<variant>]`);
    else if (taken.has(a.key) && taken.get(a.key) !== s.id) errors.push(`${a.key}: đã có asset khác dùng tên này`);
    else { s.name = ui.ASSET_PREFIX + a.key; taken.set(a.key, s.id); done.push(a.key); }
  }
  return { done, errors };
};

ui.asset = key => {
  const all = ui.assets();
  let hit = all.get(key);
  if (!hit) {
    const m = [...all.keys()].filter(k => k.startsWith(key + '/'));
    if (m.length === 1) hit = all.get(m[0]);
  }
  if (!hit) {
    const alt = [...all.keys()].filter(k => k.startsWith(key.split('/')[0] + '/'));
    throw new Error(`Missing asset ${key}. Cùng nhóm: ${alt.join(', ') || '(không có)'}. Báo user, không tự vẽ thay.`);
  }
  const fi = ui.imageOf(hit.shape);
  return { fills: hit.shape.fills, iw: fi.width, ih: fi.height, key: hit.key, id: hit.id };
};
ui.hasAsset = key => { try { ui.asset(key); return true; } catch { return false; } };
ui.assetGaps = keys => keys.filter(k => !ui.hasAsset(k));

const LAYER_SUFFIX = { icon: ' Icon', tab: ' Icon', reward: ' Illustration', char: ' Illustration' };
ui.assetSprite = (parent, key, x, y, w, layer) => {
  const src = ui.asset(key);
  const [category, name] = src.key.split('/');
  const title = name.split('-').map(p => p[0].toUpperCase() + p.slice(1)).join(' ');
  return ui.sprite(parent, layer || title + (LAYER_SUFFIX[category] || ''), src, x, y, w);
};

ui.libraryComponents = () => [penpot.library.local, ...(penpot.library.connected || [])]
  .flatMap(l => (l.components || []).map(c => ({ name: c.name, path: c.path || '', lib: l.name, comp: c })));
ui.libComponent = name => ui.libraryComponents().find(c => c.name === name || `${c.path}/${c.name}` === name)?.comp || null;

ui.inventory = () => {
  const assets = ui.assets(), by = {};
  for (const a of assets.values()) (by[a.category] ||= []).push(`${a.name}${a.variant ? '/' + a.variant : ''} ${a.w}x${a.h}`);
  const unnamed = ui.unnamedAssets();
  return {
    assetPages: ui.pagesOf(true).map(p => p.name),
    namedAssets: assets.size,
    assets: by,
    unnamed: unnamed.length,
    unnamedList: unnamed.slice(0, 40),
    tokenSets: penpot.library.local.tokens.sets.map(s => ({ name: s.name, active: s.active, tokens: s.tokens.length })),
    components: ui.libraryComponents().map(c => `${c.lib}:${c.path ? c.path + '/' : ''}${c.name}`),
    ready: assets.size > 0 && unnamed.length === 0
  };
};

ui.auditAssets = (screen, all, issues) => {
  const assets = ui.assets();
  if (!assets.size) return;
  const ids = new Set([...assets.values()].map(a => ui.imageId(a.shape)));
  const used = all.filter(s => s.type !== 'text' && ui.hasImage(s) && ids.has(ui.imageId(s)));
  if (!used.length) issues.push(`Màn "${screen.name}" không dùng asset nào đã upload (${assets.size} asset có sẵn), phải dùng asset trước khi tự vẽ`);
  for (const s of all.filter(x => x.type !== 'text' && !ui.hasImage(x) && /(Icon|Illustration)$/.test(x.name))) {
    const base = slug(s.name.replace(/ (Icon|Illustration)$/, ''));
    const hit = [...assets.values()].find(a => a.name === base);
    if (hit) issues.push(`"${s.name}" tự vẽ trong khi đã có asset/${hit.key}`);
  }
};

const legacySpriteSrc = ui.spriteSrc;
ui.spriteSrc = name => name.startsWith(ui.ASSET_PREFIX) ? ui.asset(name.slice(ui.ASSET_PREFIX.length)) : legacySpriteSrc(name);

return ['assets', 'asset', 'assetSprite', 'inventory', 'unnamedAssets', 'nameAssets', 'libComponent', 'auditAssets'];
