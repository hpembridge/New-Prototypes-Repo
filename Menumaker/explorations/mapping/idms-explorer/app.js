/* ==========================================================
   IDMS Style Region Explorer — behavior
   ----------------------------------------------------------
   Reads an .idms JSON (InDesign snippet XML converted to JSON:
   attributes are "@Name", children are keys, repeated children
   are arrays) and maps:

     Page → TextFrame → Story → ParagraphStyleRange → CharacterStyleRange

   All visible structure lives in index.html (<template> blocks).
   This file only parses data, clones templates and sets values.
   ========================================================== */

const JSON_FOLDER = '../json examples/';
const SERIES_SLOTS = 8;
const NOISE_TOLERANCE = 0.05; // pt / tracking units treated as rounding noise

const NO_PSTYLE = 'ParagraphStyle/$ID/[No paragraph style]';
const NO_CSTYLE = 'CharacterStyle/$ID/[No character style]';

const WHITESPACE_NAMES = {
  ' ': 'en space',
  ' ': 'em space',
  ' ': '⅓ em',
  ' ': '¼ em',
  ' ': '⅙ em',
  ' ': 'figure space',
  ' ': 'punct space',
  ' ': 'thin space',
  ' ': 'hair space',
  '\t': 'tab',
};

const TOKEN_RE = /##item:(\d+)#field:(\d+)##/g;

/* ---------- Element lookups ---------- */
const el = {
  docSelect: document.getElementById('doc-select'),
  versionToggle: document.getElementById('version-toggle'),
  fileInput: document.getElementById('file-input'),
  status: document.getElementById('load-status'),
  legend: document.getElementById('style-legend'),
  pageList: document.getElementById('page-list'),
  detailEmpty: document.getElementById('detail-empty'),
  detailBody: document.getElementById('detail-body'),
  detailParagraphs: document.getElementById('detail-paragraphs'),
  pstyleRows: document.getElementById('pstyle-rows'),
  cstyleRows: document.getElementById('cstyle-rows'),
  overrideRows: document.getElementById('override-rows'),
  tokenRows: document.getElementById('token-rows'),
};

const state = {
  model: null,
  selectedFrameId: null,
  highlightStyle: null,
};

/* ==========================================================
   Parsing
   ========================================================== */

const asList = (v) => (v == null ? [] : Array.isArray(v) ? v : [v]);

function attrsOf(node) {
  const out = {};
  for (const [k, v] of Object.entries(node || {})) {
    if (k.startsWith('@')) out[k.slice(1)] = v;
  }
  // Some style attributes live under <Properties> (AppliedFont, Leading, BasedOn)
  for (const [k, v] of Object.entries(node?.Properties || {})) {
    if (k === 'PathGeometry') continue;
    out[k] = v && typeof v === 'object' ? v['#text'] ?? '' : v;
  }
  return out;
}

function collectStyles(group, tag) {
  let out = asList(group?.[tag]);
  for (const sub of asList(group?.[tag + 'Group'])) out = out.concat(collectStyles(sub, tag));
  return out;
}

function shortName(styleId) {
  return (styleId || '').replace(/^(Paragraph|Character|Object)Style\//, '').replace('$ID/', '');
}

function normalizeStyleRef(ref, prefix) {
  if (!ref) return null;
  return ref.startsWith(prefix) ? ref : prefix + ref;
}

function parseStyles(groupNode, tag, prefix) {
  const map = new Map();
  for (const node of collectStyles(groupNode, tag)) {
    const a = attrsOf(node);
    map.set(node['@Self'], {
      id: node['@Self'],
      name: shortName(node['@Self']),
      attrs: a,
      basedOn: normalizeStyleRef(a.BasedOn, prefix),
      isDefault: node['@Self'].includes('$ID/'),
    });
  }
  return map;
}

/** Walk BasedOn chain until a style defines `key`. */
function resolveStyleValue(map, styleId, key) {
  const seen = new Set();
  let id = styleId;
  while (id && map.has(id) && !seen.has(id)) {
    seen.add(id);
    const s = map.get(id);
    if (s.attrs[key] !== undefined && s.attrs[key] !== '') return s.attrs[key];
    id = s.basedOn;
  }
  return undefined;
}

function contentOf(range) {
  const parts = asList(range.Content).map(String);
  return parts.join('');
}

function parseStory(node) {
  const paragraphs = asList(node.ParagraphStyleRange).map((p) => {
    const pAttrs = attrsOf(p);
    const style = pAttrs.AppliedParagraphStyle || NO_PSTYLE;
    delete pAttrs.AppliedParagraphStyle;
    const ranges = asList(p.CharacterStyleRange).map((c) => {
      const cAttrs = attrsOf(c);
      const cStyle = cAttrs.AppliedCharacterStyle || NO_CSTYLE;
      delete cAttrs.AppliedCharacterStyle;
      return { charStyle: cStyle, overrides: cAttrs, text: contentOf(c), hasBreak: 'Br' in c };
    });
    return { style, overrides: pAttrs, ranges };
  });
  return { id: node['@Self'], paragraphs };
}

/* 2D affine helpers: [a b c d tx ty] */
const IDENTITY = [1, 0, 0, 1, 0, 0];
function parseMatrix(str) {
  const m = (str || '').split(/\s+/).map(Number);
  return m.length === 6 && m.every(Number.isFinite) ? m : IDENTITY;
}
function multiply(m, parent) {
  return [
    m[0] * parent[0] + m[1] * parent[2],
    m[0] * parent[1] + m[1] * parent[3],
    m[2] * parent[0] + m[3] * parent[2],
    m[2] * parent[1] + m[3] * parent[3],
    m[4] * parent[0] + m[5] * parent[2] + parent[4],
    m[4] * parent[1] + m[5] * parent[3] + parent[5],
  ];
}
function boundsOf(node, matrix) {
  const pts = asList(node?.Properties?.PathGeometry?.GeometryPathType?.PathPointArray?.PathPointType);
  if (!pts.length) return null;
  const xs = [];
  const ys = [];
  for (const p of pts) {
    const [x, y] = String(p['@Anchor']).split(/\s+/).map(Number);
    xs.push(x * matrix[0] + y * matrix[2] + matrix[4]);
    ys.push(x * matrix[1] + y * matrix[3] + matrix[5]);
  }
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) };
}

const CONTAINER_KINDS = ['Group', 'TextFrame', 'Rectangle', 'Oval', 'Polygon', 'GraphicLine'];
const GRAPHIC_KINDS = ['PDF', 'Image', 'EPS', 'ImportedPage'];

function collectPageItems(node, parentMatrix, out) {
  for (const kind of CONTAINER_KINDS) {
    for (const child of asList(node[kind])) {
      const m = multiply(parseMatrix(child['@ItemTransform']), parentMatrix);
      if (kind === 'TextFrame') {
        out.frames.push({ id: child['@Self'], storyId: child['@ParentStory'], bounds: boundsOf(child, m) });
      } else if (kind !== 'Group') {
        const graphicKind = GRAPHIC_KINDS.find((g) => child[g]);
        if (graphicKind) {
          const link = asList(child[graphicKind])[0]?.Link?.['@LinkResourceURI'] || '';
          out.art.push({ id: child['@Self'], kind: graphicKind, bounds: boundsOf(child, m), link });
        }
      }
      collectPageItems(child, m, out);
    }
  }
}

function parseDocument(json, label) {
  const doc = json.Document;
  if (!doc) throw new Error('No "Document" key — is this an .idms JSON?');

  const pStyles = parseStyles(doc.RootParagraphStyleGroup, 'ParagraphStyle', 'ParagraphStyle/');
  const cStyles = parseStyles(doc.RootCharacterStyleGroup, 'CharacterStyle', 'CharacterStyle/');
  const stories = new Map(asList(doc.Story).map((s) => [s['@Self'], parseStory(s)]));

  const pages = [];
  asList(doc.Spread).forEach((spread, spreadIndex) => {
    const items = { frames: [], art: [] };
    collectPageItems(spread, IDENTITY, items);

    asList(spread.Page).forEach((page, pageIndex) => {
      // Converter writes Bounds as "top,left,bottom,right" in points.
      const [t, l, b, r] = String(page['@Bounds'] || '0,0,792,612').split(',').map(Number);
      const width = r - l;
      const height = b - t;
      // Assumption: single-page spread with the page centered on the spread origin
      // (InDesign default). Spread coordinates are shifted into page coordinates.
      const dx = width / 2;
      const dy = height / 2;
      const owned = new Set(asList(page.PageItems));
      const belongs = (item) => owned.size === 0 || owned.has(item.id) || asList(spread.Page).length === 1;
      const shift = (bd) => bd && { left: bd.left + dx, top: bd.top + dy, right: bd.right + dx, bottom: bd.bottom + dy };

      const frames = items.frames.filter(belongs).map((f) => {
        const bd = shift(f.bounds);
        const tol = 2;
        const offPage = !bd || bd.left < -tol || bd.top < -tol || bd.right > width + tol || bd.bottom > height + tol;
        return { ...f, bounds: bd, offPage };
      });
      const art = items.art.filter(belongs).map((a) => ({ ...a, bounds: shift(a.bounds) }));

      pages.push({ id: page['@Self'], label: `Spread ${spreadIndex + 1} · page ${pageIndex + 1}`, width, height, frames, art });
    });
  });

  // Fixed color slot per user-defined paragraph style, in definition order.
  const styleSlots = new Map();
  [...pStyles.values()].filter((s) => !s.isDefault).forEach((s, i) => {
    styleSlots.set(s.id, i < SERIES_SLOTS ? `var(--series-${i + 1})` : 'var(--series-other)');
  });

  return { label, pStyles, cStyles, stories, pages, styleSlots };
}

/* ==========================================================
   Analysis
   ========================================================== */

function styleValueFor(model, paragraphStyle, charStyle, key) {
  if (charStyle && charStyle !== NO_CSTYLE) {
    const v = resolveStyleValue(model.cStyles, charStyle, key);
    if (v !== undefined) return v;
  }
  return resolveStyleValue(model.pStyles, paragraphStyle, key);
}

function classifyOverride(value, styleValue) {
  if (styleValue === undefined) return { label: 'Not set by style', noise: false };
  if (String(value) === String(styleValue)) return { label: 'Same as style', noise: true };
  const a = Number(value);
  const b = Number(styleValue);
  if (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= NOISE_TOLERANCE) {
    return { label: 'Rounding noise', noise: true };
  }
  return { label: 'Real override', noise: false };
}

function analyze(model) {
  const pCounts = new Map();
  const cCounts = new Map();
  const overrides = new Map();
  const tokens = new Map();
  const totals = { paragraphs: 0, ranges: 0, overrides: 0, tokens: 0 };

  const addOverride = (attr, value, styleName, styleValue) => {
    const key = [attr, value, styleName].join('|');
    const entry = overrides.get(key) || { attr, value, styleName, styleValue, count: 0 };
    entry.count += 1;
    overrides.set(key, entry);
    totals.overrides += 1;
  };

  for (const story of model.stories.values()) {
    for (const p of story.paragraphs) {
      totals.paragraphs += 1;
      pCounts.set(p.style, (pCounts.get(p.style) || 0) + 1);

      for (const [attr, value] of Object.entries(p.overrides)) {
        addOverride(attr, value, shortName(p.style), resolveStyleValue(model.pStyles, p.style, attr));
      }

      for (const r of p.ranges) {
        totals.ranges += 1;
        cCounts.set(r.charStyle, (cCounts.get(r.charStyle) || 0) + 1);

        const styleName = r.charStyle === NO_CSTYLE
          ? shortName(p.style)
          : `${shortName(p.style)} + ${shortName(r.charStyle)}`;
        for (const [attr, value] of Object.entries(r.overrides)) {
          addOverride(attr, value, styleName, styleValueFor(model, p.style, r.charStyle, attr));
        }

        for (const match of r.text.matchAll(TOKEN_RE)) {
          totals.tokens += 1;
          const entry = tokens.get(match[0]) || { token: match[0], item: +match[1], field: +match[2], styles: new Set(), overrides: new Set(), count: 0 };
          entry.count += 1;
          entry.styles.add(shortName(p.style));
          const ov = Object.entries(r.overrides).map(([k, v]) => `${k} ${v}`).join(', ');
          if (ov) entry.overrides.add(ov);
          tokens.set(match[0], entry);
        }
      }
    }
  }

  return { pCounts, cCounts, overrides, tokens, totals };
}

/* ==========================================================
   Rendering helpers
   ========================================================== */

function cloneTemplate(id) {
  return document.getElementById(id).content.firstElementChild.cloneNode(true);
}

function colorFor(model, styleId) {
  return model.styleSlots.get(styleId) || 'var(--series-other)';
}

/** Writes text into `target`, marking field tokens and special spaces. */
function writeRichText(target, text) {
  target.textContent = '';
  if (!text) {
    target.textContent = '(empty — break only)';
    return;
  }
  const pattern = /(##item:\d+#field:\d+##|[ - \t])/g;
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    if (m.index > last) target.append(text.slice(last, m.index));
    const mark = document.createElement(m[0].startsWith('##') ? 'code' : 'span');
    mark.className = m[0].startsWith('##') ? 'token' : 'whitespace-char';
    mark.textContent = m[0].startsWith('##') ? m[0] : WHITESPACE_NAMES[m[0]];
    target.append(mark);
    last = m.index + m[0].length;
  }
  if (last < text.length) target.append(text.slice(last));
}

function readableText(text) {
  return text.replace(/[ - ]/g, ' ').replace(/\t/g, ' ');
}

function setPosition(node, b, scale) {
  node.style.setProperty('--x', `${b.left * scale}px`);
  node.style.setProperty('--y', `${b.top * scale}px`);
  node.style.setProperty('--w', `${(b.right - b.left) * scale}px`);
  node.style.setProperty('--h', `${(b.bottom - b.top) * scale}px`);
}

function fmt(n) {
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : '–';
}

function addOverrideTags(target, overrides, styleLookup) {
  target.textContent = '';
  const entries = Object.entries(overrides);
  if (!entries.length) {
    target.textContent = '—';
    return;
  }
  for (const [attr, value] of entries) {
    const tag = cloneTemplate('tpl-override-tag');
    const styleValue = styleLookup(attr);
    const verdict = classifyOverride(value, styleValue);
    tag.textContent = `${attr} ${value}`;
    tag.title = `${verdict.label}. Style value: ${styleValue ?? 'not set'}`;
    tag.classList.toggle('override-tag--noise', verdict.noise);
    target.append(tag);
  }
}

/* ==========================================================
   Render: summary, legend, pages, detail, inventory
   ========================================================== */

function renderSummary(model, stats) {
  const frames = model.pages.reduce((n, p) => n + p.frames.length, 0);
  const values = {
    pages: model.pages.length,
    frames,
    stories: model.stories.size,
    paragraphs: stats.totals.paragraphs,
    ranges: stats.totals.ranges,
    overrides: stats.totals.overrides,
    tokens: stats.totals.tokens,
  };
  for (const [key, value] of Object.entries(values)) {
    document.querySelector(`[data-stat="${key}"]`).textContent = value;
  }
}

function renderLegend(model, stats) {
  el.legend.textContent = '';
  for (const s of model.pStyles.values()) {
    const count = stats.pCounts.get(s.id) || 0;
    if (s.isDefault && !count) continue;
    const item = cloneTemplate('tpl-legend-item');
    const chip = item.querySelector('.legend-chip');
    chip.dataset.style = s.id;
    chip.querySelector('.swatch').style.setProperty('--swatch-color', colorFor(model, s.id));
    chip.querySelector('.legend-chip__name').textContent = s.name;
    chip.querySelector('.legend-chip__count').textContent = count;
    chip.classList.toggle('legend-chip--unused', count === 0);
    chip.setAttribute('aria-pressed', String(state.highlightStyle === s.id));
    el.legend.append(item);
  }
}

function renderPages(model) {
  el.pageList.textContent = '';
  const maxHeightPx = 680;

  for (const page of model.pages) {
    const scale = Math.min(maxHeightPx / page.height, 520 / page.width);
    const card = cloneTemplate('tpl-page');
    const canvas = card.querySelector('.page-card__canvas');

    card.style.setProperty('--page-w', `${page.width * scale}px`);
    card.style.setProperty('--page-h', `${page.height * scale}px`);
    card.querySelector('.page-card__title').textContent =
      `${page.label} — ${fmt(page.width / 72)} × ${fmt(page.height / 72)} in`;

    for (const art of page.art) {
      if (!art.bounds) continue;
      const node = cloneTemplate('tpl-placed-art');
      setPosition(node, art.bounds, scale);
      canvas.append(node);
    }
    const artNames = page.art.map((a) => `${a.kind}: ${decodeURIComponent(a.link.split('/').pop() || '(embedded)')}`);
    card.querySelector('.page-card__art-note').textContent =
      artNames.length ? `Placed art (hatched): ${artNames.join(' · ')}` : '';

    const offList = card.querySelector('.page-card__offpage-list');
    for (const frame of page.frames) {
      if (frame.offPage) {
        const li = cloneTemplate('tpl-offpage-item');
        const btn = li.querySelector('.offpage-item__button');
        btn.dataset.frame = frame.id;
        btn.textContent = `${frame.id} → story ${frame.storyId}: “${storyPreview(model, frame.storyId)}”`;
        offList.append(li);
        continue;
      }
      canvas.append(buildFrame(model, frame, scale));
    }
    card.querySelector('.page-card__offpage').hidden = !offList.children.length;

    el.pageList.append(card);
  }
  applyHighlight();
}

function storyPreview(model, storyId) {
  const story = model.stories.get(storyId);
  const text = story ? story.paragraphs.map((p) => p.ranges.map((r) => r.text).join('')).join(' / ') : '';
  return readableText(text).slice(0, 60);
}

function buildFrame(model, frame, scale) {
  const node = cloneTemplate('tpl-frame');
  node.dataset.frame = frame.id;
  node.setAttribute('aria-label', `Text frame ${frame.id}, story ${frame.storyId}`);
  node.classList.toggle('text-frame--selected', frame.id === state.selectedFrameId);
  setPosition(node, frame.bounds, scale);

  const story = model.stories.get(frame.storyId);
  for (const p of story?.paragraphs || []) {
    const para = cloneTemplate('tpl-frame-paragraph');
    const size = Number(resolveStyleValue(model.pStyles, p.style, 'PointSize')) || 12;
    const align = resolveStyleValue(model.pStyles, p.style, 'Justification') || '';
    para.dataset.style = p.style;
    para.title = shortName(p.style);
    para.style.setProperty('--swatch-color', colorFor(model, p.style));
    para.style.setProperty('--pt-px', `${size * scale}px`);
    para.classList.toggle('frame-paragraph--right', align.startsWith('Right'));
    para.classList.toggle('frame-paragraph--center', align.startsWith('Center'));
    para.classList.toggle('frame-paragraph--caps', resolveStyleValue(model.pStyles, p.style, 'Capitalization') === 'AllCaps');
    para.textContent = readableText(p.ranges.map((r) => r.text).join('')) || '¶';
    node.append(para);
  }
  return node;
}

function renderDetail(model) {
  const frame = model.pages.flatMap((p) => p.frames).find((f) => f.id === state.selectedFrameId);
  el.detailEmpty.hidden = Boolean(frame);
  el.detailBody.hidden = !frame;
  if (!frame) return;

  const b = frame.bounds;
  const set = (key, value) => { el.detailBody.querySelector(`[data-detail="${key}"]`).textContent = value; };
  set('frame', frame.id);
  set('story', frame.storyId);
  set('bounds', b ? `x ${fmt(b.left)}, y ${fmt(b.top)} → ${fmt(b.right)}, ${fmt(b.bottom)}` : 'no geometry');
  set('size', b ? `${fmt((b.right - b.left) / 72)} × ${fmt((b.bottom - b.top) / 72)}` : '–');
  set('placement', frame.offPage ? 'Outside page bounds — check geometry' : 'On page');

  el.detailParagraphs.textContent = '';
  const story = model.stories.get(frame.storyId);
  for (const p of story?.paragraphs || []) {
    const item = cloneTemplate('tpl-detail-paragraph');
    item.style.setProperty('--swatch-color', colorFor(model, p.style));
    item.querySelector('.swatch').style.setProperty('--swatch-color', colorFor(model, p.style));
    item.querySelector('.detail-paragraph__style').textContent = shortName(p.style);
    const pOver = item.querySelector('.detail-paragraph__overrides');
    if (Object.keys(p.overrides).length) {
      addOverrideTags(pOver, p.overrides, (k) => resolveStyleValue(model.pStyles, p.style, k));
    }

    const body = item.querySelector('.range-table__body');
    for (const r of p.ranges) {
      const row = cloneTemplate('tpl-detail-range');
      writeRichText(row.querySelector('.range-row__text'), r.text);
      if (r.hasBreak) row.querySelector('.range-row__text').append(' ¶');
      row.querySelector('.range-row__cstyle').textContent = r.charStyle === NO_CSTYLE ? '(none)' : shortName(r.charStyle);
      addOverrideTags(row.querySelector('.range-row__overrides'), r.overrides,
        (k) => styleValueFor(model, p.style, r.charStyle, k));
      body.append(row);
    }
    el.detailParagraphs.append(item);
  }
}

function renderInventory(model, stats) {
  el.pstyleRows.textContent = '';
  for (const s of model.pStyles.values()) {
    const count = stats.pCounts.get(s.id) || 0;
    if (s.isDefault && !count) continue;
    const row = cloneTemplate('tpl-pstyle-row');
    const v = (k) => resolveStyleValue(model.pStyles, s.id, k);
    row.querySelector('.swatch').style.setProperty('--swatch-color', colorFor(model, s.id));
    row.querySelector('.style-row__label').textContent = s.name;
    const cells = {
      font: [v('AppliedFont'), v('FontStyle')].filter(Boolean).join(' · ') || '–',
      size: `${v('PointSize') ?? '12'} / ${v('Leading') ?? 'auto'}`,
      tracking: v('Tracking') ?? '0',
      color: shortName(v('FillColor') || '').replace('Color/', '') || '–',
      align: (v('Justification') || 'LeftAlign').replace('Align', ''),
      case: v('Capitalization') || '–',
      basedOn: shortName(s.basedOn) || '–',
      count,
    };
    for (const [col, value] of Object.entries(cells)) row.querySelector(`[data-col="${col}"]`).textContent = value;
    row.classList.toggle('style-row--unused', count === 0);
    el.pstyleRows.append(row);
  }

  el.cstyleRows.textContent = '';
  for (const s of model.cStyles.values()) {
    const count = stats.cCounts.get(s.id) || 0;
    const row = cloneTemplate('tpl-cstyle-row');
    const v = (k) => resolveStyleValue(model.cStyles, s.id, k);
    row.querySelector('.style-row__label').textContent = s.isDefault ? '(none — local formatting only)' : s.name;
    const cells = {
      font: [v('AppliedFont'), v('FontStyle')].filter(Boolean).join(' · ') || '–',
      size: v('PointSize') ?? '–',
      tracking: v('Tracking') ?? '–',
      color: (v('FillColor') || '–').replace('Color/', ''),
      count,
    };
    for (const [col, value] of Object.entries(cells)) row.querySelector(`[data-col="${col}"]`).textContent = value;
    row.classList.toggle('style-row--unused', count === 0);
    el.cstyleRows.append(row);
  }

  el.overrideRows.textContent = '';
  const overrides = [...stats.overrides.values()].sort((a, b) => a.attr.localeCompare(b.attr) || b.count - a.count);
  for (const o of overrides) {
    const row = cloneTemplate('tpl-override-row');
    const verdict = classifyOverride(o.value, o.styleValue);
    row.querySelector('[data-col="attr"]').textContent = o.attr;
    row.querySelector('[data-col="value"]').textContent = o.value;
    row.querySelector('[data-col="style"]').textContent = o.styleName;
    row.querySelector('[data-col="styleValue"]').textContent = o.styleValue ?? 'not set';
    const badge = row.querySelector('.verdict');
    badge.textContent = verdict.label;
    badge.classList.toggle('verdict--noise', verdict.noise);
    row.querySelector('[data-col="count"]').textContent = o.count;
    el.overrideRows.append(row);
  }

  el.tokenRows.textContent = '';
  const tokens = [...stats.tokens.values()].sort((a, b) => a.item - b.item || a.field - b.field);
  for (const t of tokens) {
    const row = cloneTemplate('tpl-token-row');
    row.querySelector('.token').textContent = t.token;
    row.querySelector('[data-col="style"]').textContent = [...t.styles].join(', ');
    row.querySelector('[data-col="overrides"]').textContent = [...t.overrides].join(' | ') || '—';
    row.querySelector('[data-col="count"]').textContent = t.count;
    el.tokenRows.append(row);
  }
  if (!tokens.length) {
    const row = cloneTemplate('tpl-token-row');
    row.querySelector('.token').textContent = 'none';
    row.querySelector('[data-col="style"]').textContent = 'No placeholder tokens in this version (rendered files have real content).';
    el.tokenRows.append(row);
  }
}

function applyHighlight() {
  el.pageList.classList.toggle('is-highlighting', Boolean(state.highlightStyle));
  for (const para of el.pageList.querySelectorAll('.frame-paragraph')) {
    para.classList.toggle('frame-paragraph--match', para.dataset.style === state.highlightStyle);
  }
  for (const chip of el.legend.querySelectorAll('.legend-chip')) {
    chip.setAttribute('aria-pressed', String(chip.dataset.style === state.highlightStyle));
  }
}

function renderAll() {
  const model = state.model;
  const stats = analyze(model);
  const frameIds = new Set(model.pages.flatMap((p) => p.frames.map((f) => f.id)));
  if (!frameIds.has(state.selectedFrameId)) state.selectedFrameId = null;
  if (state.highlightStyle && !model.pStyles.has(state.highlightStyle)) state.highlightStyle = null;

  renderSummary(model, stats);
  renderLegend(model, stats);
  renderPages(model);
  renderDetail(model);
  renderInventory(model, stats);
}

/* ==========================================================
   Loading
   ========================================================== */

function setStatus(message, isError = false) {
  el.status.textContent = message;
  el.status.classList.toggle('explorer-header__status--error', isError);
}

function currentVersion() {
  return el.versionToggle.querySelector('input:checked').value;
}

async function loadPreset() {
  const fileName = `${el.docSelect.value}.idms.${currentVersion()}.json`;
  setStatus(`Loading ${fileName}…`);
  try {
    const res = await fetch(JSON_FOLDER + encodeURIComponent(fileName));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    state.model = parseDocument(await res.json(), fileName);
    el.versionToggle.classList.remove('segmented--disabled');
    renderAll();
    setStatus(`Showing ${fileName}`);
  } catch (err) {
    setStatus(`Couldn't load ${fileName} (${err.message}). Open this page through Live Server, or use “Open another .idms.json”.`, true);
  }
}

async function loadFile(file) {
  try {
    state.model = parseDocument(JSON.parse(await file.text()), file.name);
    el.versionToggle.classList.add('segmented--disabled');
    renderAll();
    setStatus(`Showing ${file.name} (opened from disk — version toggle and document list don't apply)`);
  } catch (err) {
    setStatus(`Couldn't read ${file.name}: ${err.message}`, true);
  }
}

/* ==========================================================
   Events
   ========================================================== */

el.docSelect.addEventListener('change', () => {
  state.selectedFrameId = null;
  state.highlightStyle = null;
  loadPreset();
});

el.versionToggle.addEventListener('change', loadPreset);

el.fileInput.addEventListener('change', () => {
  const file = el.fileInput.files[0];
  if (file) loadFile(file);
});

el.legend.addEventListener('click', (event) => {
  const chip = event.target.closest('.legend-chip');
  if (!chip) return;
  state.highlightStyle = state.highlightStyle === chip.dataset.style ? null : chip.dataset.style;
  applyHighlight();
});

el.pageList.addEventListener('click', (event) => {
  const target = event.target.closest('[data-frame]');
  if (!target) return;
  state.selectedFrameId = target.dataset.frame;
  for (const node of el.pageList.querySelectorAll('.text-frame')) {
    node.classList.toggle('text-frame--selected', node.dataset.frame === state.selectedFrameId);
  }
  renderDetail(state.model);
});

loadPreset();
