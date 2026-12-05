/**
 * Decodes a PoB2 build code (URL-safe base64 around zlib-deflated XML) into the
 * structured build data a guide can present.
 *
 * Framework-free: no React, no DOM. The XML is small and predictable, so it is
 * extracted with targeted scans instead of a full parser. Decompression is
 * injected so the same function runs in the browser (DecompressionStream) and
 * in node tests (zlib.inflateSync).
 *
 * Missing or invalid evidence fails closed: `tryDecodePoe2BuildCode` never
 * fabricates skills, equipment or levels from a bad code.
 */

export interface Poe2DecodedGem {
  name: string;
  level: number;
  quality: number;
  enabled: boolean;
  role: 'main' | 'support';
  /** 1-based `<Skill>` group index inside the active skill set. */
  group: number;
  /** PoB2 metadata path, used only to look up verified gem colour metadata. */
  gemId?: string;
}

export interface Poe2DecodedItem {
  id: string;
  rarity: string;
  name: string;
  itemLevel?: number;
  requirements?: string;
  modifiers: readonly string[];
}

export interface Poe2DecodedSlot {
  name: string;
  itemId: string;
}

export interface Poe2DecodedBuild {
  className: string;
  level: number;
  ascendClassName: string;
  skills: readonly Poe2DecodedGem[];
  items: readonly Poe2DecodedItem[];
  slots: readonly Poe2DecodedSlot[];
  treeVersion?: string;
  classId?: string;
}

export class Poe2BuildCodeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'Poe2BuildCodeError';
  }
}

export type Inflate = (bytes: Uint8Array) => Uint8Array | Promise<Uint8Array>;

function concatChunks(chunks: readonly Uint8Array[]): Uint8Array {
  let length = 0;
  for (const chunk of chunks) length += chunk.byteLength;
  const out = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/** Browser default: zlib-deflate via DecompressionStream. */
async function defaultInflate(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Poe2BuildCodeError('This browser cannot decompress PoB2 build codes');
  }
  const stream = new Blob([bytes as unknown as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) chunks.push(value);
  }
  return concatChunks(chunks);
}

function base64UrlToBytes(value: string): Uint8Array {
  if (!/^[A-Za-z0-9_-]+={0,2}$/.test(value) || value.length % 4 === 1 ||
      (value.includes('=') && value.length % 4 !== 0)) {
    throw new Poe2BuildCodeError('PoB2 build code has invalid base64url encoding');
  }
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const paddedLength = Math.ceil(padded.length / 4) * 4;
  const binary = atob(padded.padEnd(paddedLength, '='));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

/** First opening tag match for `tag`, including attributes up to `>` or `/>`. */
function openTag(xml: string, tag: string): string | undefined {
  const regex = new RegExp(`<${tag}\\b[^>]*>`, 'i');
  const match = xml.match(regex);
  return match ? match[0] : undefined;
}

/** All opening-tag matches for `tag`. */
function openTags(xml: string, tag: string): string[] {
  const regex = new RegExp(`<${tag}\\b[^>]*>`, 'gi');
  const matches: string[] = [];
  let match: RegExpExecArray | null;
  // eslint-disable-next-line no-cond-assign
  while ((match = regex.exec(xml))) matches.push(match[0]);
  return matches;
}

/** All complete paired elements and self-closing elements, with empty bodies. */
function elements(xml: string, tag: string): Array<{ id: string | undefined; body: string; tag: string }> {
  const regex = new RegExp(
    `<${tag}\\b[^>]*?(?:\\/\\s*>|>([\\s\\S]*?)<\\/${tag}\\s*>)`,
    'gi',
  );
  const out: Array<{ id: string | undefined; body: string; tag: string }> = [];
  let match: RegExpExecArray | null;
  // eslint-disable-next-line no-cond-assign
  while ((match = regex.exec(xml))) {
    const openingTag = match[0].slice(0, match[0].indexOf('>') + 1);
    const idMatch = openingTag.match(/\bid="([^"]*)"/i);
    out.push({
      id: idMatch ? idMatch[1] : undefined,
      body: /\/\s*>$/.test(openingTag) ? '' : match[1] ?? '',
      tag: openingTag,
    });
  }
  return out;
}

/** Attribute value from an attribute string, case-insensitive on the name. */
function attribute(tag: string, name: string): string | undefined {
  const regex = new RegExp(`\\b${name}="([^"]*)"`, 'i');
  const match = tag.match(regex);
  return match ? match[1] : undefined;
}

/**
 * Returns the base type (type line) of a PoB2 item. For magic/normal items the
 * single line after `Rarity:` is the base type; for rare items the second line
 * is the type line (the first is the generated name). Stops collecting before
 * `Item Level:` and modifier lines.
 */
function itemName(body: string): string {
  const lines = body.split('\n').map((line) => line.trim()).filter(Boolean);
  const typeLines: string[] = [];
  for (const line of lines) {
    if (/^Rarity:/i.test(line)) continue;
    if (/^Item Level:/i.test(line)) break;
    if (/^\+/.test(line)) break;
    if (/^[\d%]/.test(line)) break;
    typeLines.push(line);
  }
  return typeLines[typeLines.length - 1] ?? typeLines[0] ?? '';
}

function itemModifiers(body: string, name: string): string[] {
  const lines = body.split('\n').map((line) => line.trim()).filter(Boolean);
  const typeIndex = lines.lastIndexOf(name);
  if (typeIndex < 0) return [];
  return lines.slice(typeIndex + 1).filter((line) =>
    !/^Item Level:/i.test(line) &&
    !/^(?:Quality|Sockets|Requirements|Implicits|Prefixes|Suffixes):/i.test(line) &&
    !/^(?:Unidentified|Corrupted|Mirrored|Split|Fractured|Synthesised|Shaper|Elder|Crusader|Redeemer|Hunter|Warlord) Item$/i.test(line) &&
    !/^[-=]{3,}$/.test(line),
  );
}

function itemRequirements(body: string): string | undefined {
  const line = body.split('\n').map((entry) => entry.trim())
    .find((entry) => /^Requirements:/i.test(entry));
  const requirements = line?.replace(/^Requirements:\s*/i, '').trim();
  return requirements || undefined;
}

function validateXmlStructure(xml: string): string {
  const tokens = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<!DOCTYPE[^>]*>|<\/?[A-Za-z_][\w:.-]*\b[^>]*>/gi;
  const stack: string[] = [];
  let rootName = '';
  let rootBodyStart = -1;
  let rootBodyEnd = -1;
  let cursor = 0;
  let match: RegExpExecArray | null;
  // eslint-disable-next-line no-cond-assign
  while ((match = tokens.exec(xml))) {
    if (xml.slice(cursor, match.index).includes('<')) {
      throw new Poe2BuildCodeError('PoB2 XML contains malformed markup');
    }
    const token = match[0];
    cursor = tokens.lastIndex;
    if (token.startsWith('<!--') || token.startsWith('<?') ||
        token.startsWith('<![CDATA[') || /^<!DOCTYPE/i.test(token)) continue;
    const closing = /^<\/([A-Za-z_][\w:.-]*)\s*>$/i.exec(token);
    if (closing) {
      const name = closing[1];
      if (stack.pop() !== name) throw new Poe2BuildCodeError('PoB2 XML elements are improperly nested');
      if (stack.length === 0) rootBodyEnd = match.index;
      continue;
    }
    const opening = /^<([A-Za-z_][\w:.-]*)\b[^>]*>$/i.exec(token);
    if (!opening) throw new Poe2BuildCodeError('PoB2 XML contains malformed markup');
    const name = opening[1];
    if (stack.length === 0) {
      if (rootName) throw new Poe2BuildCodeError('PoB2 XML contains multiple root elements');
      rootName = name;
      rootBodyStart = tokens.lastIndex;
    }
    if (!/\/\s*>$/.test(token)) stack.push(name);
    else if (stack.length === 0) rootBodyEnd = match.index;
  }
  if (xml.slice(cursor).includes('<') || stack.length !== 0 || !rootName ||
      rootName.toLowerCase() !== 'pathofbuilding2' || rootBodyStart < 0 ||
      rootBodyEnd < rootBodyStart || xml.slice(cursor).trim()) {
    throw new Poe2BuildCodeError('PoB2 XML root is missing, malformed, or incomplete');
  }
  return xml.slice(rootBodyStart, rootBodyEnd);
}

function decodeXml(xml: string): Poe2DecodedBuild {
  const root = validateXmlStructure(xml);
  if (openTags(root, 'Build').length !== 1) {
    throw new Poe2BuildCodeError('PoB2 XML must contain exactly one <Build> element');
  }
  const buildTag = openTag(root, 'Build');
  if (!buildTag) throw new Poe2BuildCodeError('PoB2 XML has no <Build> element');
  const className = attribute(buildTag, 'className')?.trim() ?? '';
  if (!className) throw new Poe2BuildCodeError('PoB2 XML has no character class');
  const ascendClassName = attribute(buildTag, 'ascendClassName') ?? '';
  const level = Number(attribute(buildTag, 'level') ?? '0');
  if (!Number.isFinite(level) || level < 1) {
    throw new Poe2BuildCodeError('PoB2 XML has no valid character level');
  }

  const skillsElements = elements(root, 'Skills');
  if (skillsElements.length !== 1) {
    throw new Poe2BuildCodeError('PoB2 XML must contain exactly one complete <Skills> element');
  }
  const skillsTag = openTag(root, 'Skills');
  const activeSkillSetId = skillsTag ? attribute(skillsTag, 'activeSkillSet') : undefined;
  const skillSets = elements(skillsElements[0].body, 'SkillSet');
  const activeSkillSet = activeSkillSetId
    ? skillSets.find((skillSet) => skillSet.id === activeSkillSetId)
    : skillSets.length === 1 ? skillSets[0] : undefined;
  if (!activeSkillSet) throw new Poe2BuildCodeError('PoB2 XML active skill set is missing or ambiguous');

  const skills: Poe2DecodedGem[] = [];
  for (const [groupIndex, skillGroup] of elements(activeSkillSet.body, 'Skill').entries()) {
    const skillTag = skillGroup.tag;
    const groupEnabled = (skillTag ? attribute(skillTag, 'enabled') : undefined) !== 'false';
    const gemTags = openTags(skillGroup.body, 'Gem');
    if (gemTags.length === 0) continue;
    const mainActiveSkill = Number(attribute(skillTag ?? '', 'mainActiveSkill') ?? '1');
    if (!Number.isSafeInteger(mainActiveSkill) || mainActiveSkill < 1 || mainActiveSkill > gemTags.length) {
      throw new Poe2BuildCodeError('PoB2 XML skill group has an invalid main gem reference');
    }
    for (const [index, tag] of gemTags.entries()) {
      const name = attribute(tag, 'nameSpec')?.trim() ?? '';
      const gemLevel = Number(attribute(tag, 'level') ?? '0');
      if (!name || !Number.isSafeInteger(gemLevel) || gemLevel < 1) {
        throw new Poe2BuildCodeError('PoB2 XML contains a gem with invalid identity or level');
      }
      skills.push({
        name,
        level: gemLevel,
        quality: Number(attribute(tag, 'quality') ?? '0') || 0,
        enabled: groupEnabled && (attribute(tag, 'enabled') ?? 'true') === 'true',
        role: index + 1 === mainActiveSkill ? 'main' : 'support',
        group: groupIndex + 1,
        ...(attribute(tag, 'gemId') ? { gemId: attribute(tag, 'gemId') } : {}),
      });
    }
  }
  if (skills.length === 0) throw new Poe2BuildCodeError('PoB2 XML contains no gems');

  const itemsRoot = elements(root, 'Items')[0];
  if (!itemsRoot) throw new Poe2BuildCodeError('PoB2 XML has no complete <Items> element');
  const itemsTag = openTag(root, 'Items');
  const itemSetId = itemsTag ? attribute(itemsTag, 'activeItemSet') : undefined;
  const itemSets = itemsRoot ? elements(itemsRoot.body, 'ItemSet') : [];
  const activeItemSet = itemSetId
    ? itemSets.find((itemSet) => itemSet.id === itemSetId)
    : itemSets.length === 1 ? itemSets[0] : undefined;
  if (!activeItemSet) {
    throw new Poe2BuildCodeError('PoB2 XML active item set is missing or ambiguous');
  }

  const items: Poe2DecodedItem[] = [];
  for (const { id, body } of (itemsRoot ? elements(itemsRoot.body, 'Item') : [])) {
    const name = itemName(body);
    const rarityMatch = body.match(/^Rarity:\s*(\S+)/im);
    const requirements = itemRequirements(body);
    items.push({
      id: id ?? '',
      rarity: rarityMatch ? rarityMatch[1] : 'Unknown',
      name,
      itemLevel: body.match(/Item Level:\s*(\d+)/i)?.[1]
        ? Number(body.match(/Item Level:\s*(\d+)/i)![1])
        : undefined,
      ...(requirements ? { requirements } : {}),
      modifiers: itemModifiers(body, name),
    });
  }

  const slots: Poe2DecodedSlot[] = [];
  const slotSource = activeItemSet?.body ?? itemsRoot?.body ?? '';
  for (const tag of openTags(slotSource, 'Slot')) {
    const slotName = attribute(tag, 'name');
    const itemId = attribute(tag, 'itemId');
    if (slotName && itemId) slots.push({ name: slotName, itemId });
  }

  const specTag = openTag(root, 'Spec');
  return {
    className,
    level,
    ascendClassName,
    skills,
    items,
    slots,
    treeVersion: specTag ? attribute(specTag, 'treeVersion') : undefined,
    classId: specTag ? attribute(specTag, 'classId') : undefined,
  };
}

/** Attach each item to its slot by item id. Slots without an item keep an
 * undefined item; items without a slot still appear under `items`. */
export function joinSlotsAndItems(
  build: Poe2DecodedBuild,
): readonly { slot: Poe2DecodedSlot; item: Poe2DecodedItem | undefined }[] {
  return build.slots.map((slot) => ({
    slot,
    item: build.items.find((item) => item.id === slot.itemId),
  }));
}

/**
 * Decodes a PoB2 build code. Throws `Poe2BuildCodeError` on invalid input so
 * callers can fail closed instead of fabricating display values.
 */
export async function decodePoe2BuildCode(
  pobCode: string,
  inflate: Inflate = defaultInflate,
): Promise<Poe2DecodedBuild> {
  const trimmed = pobCode.trim();
  if (!trimmed) throw new Poe2BuildCodeError('PoB2 build code is empty');
  const bytes = base64UrlToBytes(trimmed);
  const xmlBytes = await inflate(bytes);
  const xml = new TextDecoder().decode(xmlBytes);
  return decodeXml(xml);
}

/**
 * Fail-closed variant of `decodePoe2BuildCode`. Returns the decoded build on
 * success, or `{ ok: false, reason }` on any decode failure.
 */
export async function tryDecodePoe2BuildCode(
  pobCode: string,
  inflate: Inflate = defaultInflate,
): Promise<{ ok: true; build: Poe2DecodedBuild } | { ok: false; reason: string }> {
  try {
    const build = await decodePoe2BuildCode(pobCode, inflate);
    return { ok: true, build };
  } catch (error) {
    const reason =
      error instanceof Poe2BuildCodeError
        ? error.message
        : error instanceof Error
          ? error.message
          : 'PoB2 build code could not be decoded.';
    return { ok: false, reason };
  }
}
