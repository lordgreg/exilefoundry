export interface Poe2ClipboardItem {
  className?: string;
  rarity?: string;
  baseType?: string;
  waystoneTier?: number;
  itemLevel?: number;
  areaLevel?: number;
  stackSize?: number;
  baseArmour?: number;
  baseEvasion?: number;
  baseEnergyShield?: number;
}

export interface Poe2ClipboardDiagnostic {
  line: number;
  message: string;
  value: string;
}

export interface Poe2ClipboardResult {
  item: Poe2ClipboardItem;
  /** False means the item header could not safely identify a match candidate. */
  usable: boolean;
  diagnostics: Poe2ClipboardDiagnostic[];
}

interface ClipboardLine {
  value: string;
  line: number;
  section: number;
}

const SUPPORTED_CLASS_RARITIES = new Map<string, Set<string>>([
  ['Waystones', new Set(['Normal', 'Rare'])],
  ['Stackable Currency', new Set(['Currency'])],
  ['Uncut Spirit Gems', new Set(['Currency'])],
  ['Uncut Support Gems', new Set(['Currency'])],
  ['Uncut Skill Gems', new Set(['Currency'])],
  ['Augment', new Set(['Currency'])],
  ['Body Armours', new Set(['Rare'])],
  ['Helmets', new Set(['Rare'])],
  ['Gloves', new Set(['Rare'])],
  ['Boots', new Set(['Rare'])],
  ['Crossbows', new Set(['Magic', 'Rare'])],
  ['Spears', new Set(['Magic', 'Rare'])],
  ['Bucklers', new Set(['Magic'])],
  ['Sceptres', new Set(['Rare'])],
]);

const NEW_ITEM_CLASSES_WITHOUT_BASE = new Set<string>([
  'Augment',
  'Crossbows',
  'Spears',
  'Bucklers',
]);

/** Rare armour classes whose clipboard header carries the item name and base. */
const NAMED_ARMOUR_CLASSES = new Set<string>([
  'Body Armours',
  'Gloves',
  'Helmets',
  'Boots',
]);

function diag(line: ClipboardLine, message: string): Poe2ClipboardDiagnostic {
  return { line: line.line, value: line.value, message };
}

const FIELD_PREFIX_RE = new Map<string, RegExp>();

function isField(line: ClipboardLine, name: string): boolean {
  let re = FIELD_PREFIX_RE.get(name);
  if (!re) {
    re = new RegExp(`^${name}:`);
    FIELD_PREFIX_RE.set(name, re);
  }
  return re.test(line.value);
}

function parseItem(entries: ClipboardLine[]): Poe2ClipboardResult {
  const item: Poe2ClipboardItem = {};
  const diagnostics: Poe2ClipboardDiagnostic[] = [];
  let usable = true;
  const classFields = entries.filter((entry) => isField(entry, 'Item Class'));
  const rarityFields = entries.filter((entry) => isField(entry, 'Rarity'));
  const classLine = classFields[0];
  const rarityLine = rarityFields[0];
  const first = entries[0]!;
  const headerSection = classLine?.section;

  if (classFields.length !== 1) {
    diagnostics.push(diag(classFields[1] ?? classLine ?? first, 'Expected exactly one Item Class field.'));
    usable = false;
  }
  if (rarityFields.length !== 1) {
    diagnostics.push(diag(rarityFields[1] ?? rarityLine ?? first, 'Expected exactly one Rarity field.'));
    usable = false;
  }
  // Item Class must be the first entry in its section, and Rarity must immediately follow.
  const classIsFirstInSection =
    classLine && entries.find((e) => e.section === classLine.section) === classLine;
  if (
    !classLine ||
    !rarityLine ||
    classLine.section !== rarityLine.section ||
    !classIsFirstInSection ||
    classLine.line + 1 !== rarityLine.line
  ) {
    diagnostics.push(diag(classLine ?? first, 'Unusable header: Item Class and Rarity must be adjacent in the first section.'));
    usable = false;
  }

  const className = classLine?.value.slice('Item Class:'.length).trim();
  const rarity = rarityLine?.value.slice('Rarity:'.length).trim();
  if (!className || !rarity) {
    diagnostics.push(diag(!className ? classLine ?? first : rarityLine ?? first, 'Unusable header: class and rarity values must be non-empty.'));
    usable = false;
  }
  if (!usable) return { item, usable, diagnostics };

  item.className = className;
  item.rarity = rarity;
  const headerLines = entries.filter((entry) =>
    entry.section === headerSection &&
    entry.line > rarityLine!.line &&
    !entry.value.includes(':'),
  );
  const supportedRarities = className ? SUPPORTED_CLASS_RARITIES.get(className) : undefined;
  if (!supportedRarities?.has(rarity!)) {
    diagnostics.push(diag(classLine!, 'Unsupported item class or rarity; class was not accepted.'));
    usable = false;
  } else if (
    (className === 'Stackable Currency' || className.startsWith('Uncut ')) &&
    headerLines.length === 1
  ) {
    const name = headerLines[0]!.value;
    const uncutClass = className === 'Uncut Spirit Gems'
      ? 'Spirit'
      : className === 'Uncut Support Gems'
        ? 'Support'
        : className === 'Uncut Skill Gems'
          ? 'Skill'
          : undefined;
    if (
      !uncutClass ||
      new RegExp(`^Uncut ${uncutClass} Gem \\(Level \\d+\\)$`).test(name)
    ) item.baseType = name;
    else {
      diagnostics.push(diag(headerLines[0]!, 'Unsupported uncut gem name; base type omitted.'));
    }
  } else if (NEW_ITEM_CLASSES_WITHOUT_BASE.has(className)) {
    // The pinned examples establish the class header, but title/base semantics
    // vary by rarity and item family; don't infer them in this parser.
    for (const entry of headerLines) {
      diagnostics.push(diag(entry, 'Item name/base not interpreted for this class.'));
    }
  } else if (className === 'Waystones') {
    const expectedLines = rarity === 'Rare' ? 2 : 1;
    const baseLine = headerLines.at(-1);
    if (
      headerLines.length !== expectedLines ||
      !baseLine ||
      !/^Waystone \(Tier \d+\)$/.test(baseLine.value)
    ) {
      diagnostics.push(diag(baseLine ?? rarityLine!, 'Unsupported Waystone base line; header is unusable.'));
      usable = false;
    } else {
      item.baseType = baseLine.value;
    }
  } else if (
    ((className !== undefined && NAMED_ARMOUR_CLASSES.has(className)) ||
      className === 'Sceptres') &&
    (headerLines.length === 1 || headerLines.length === 2)
  ) {
    item.baseType = headerLines[headerLines.length - 1]!.value;
  } else {
    diagnostics.push(diag(rarityLine!, 'Unsupported class/rarity/name layout; header is unusable.'));
    usable = false;
  }

  const tierFields = entries.filter((entry) => isField(entry, 'Waystone Tier'));
  const itemLevelFields = entries.filter((entry) => isField(entry, 'Item Level'));
  if (itemLevelFields.length === 1) {
    const raw = itemLevelFields[0]!.value.slice('Item Level:'.length).trim();
    if (/^\d+$/.test(raw) && Number.isSafeInteger(Number(raw))) {
      item.itemLevel = Number(raw);
    } else {
      diagnostics.push(diag(itemLevelFields[0]!, 'Invalid Item Level; level omitted.'));
    }
  } else if (itemLevelFields.length > 1) {
    diagnostics.push(diag(itemLevelFields[1]!, 'Repeated Item Level field; level omitted.'));
  }
  const defenceField = (
    name: string,
    aliases: readonly string[] = [],
  ): number | undefined => {
    const labels = [name, ...aliases];
    const fields = entries.filter((entry) =>
      labels.some((label) => isField(entry, label)),
    );
    if (fields.length === 0) return undefined;
    if (fields.length > 1) {
      diagnostics.push(diag(fields[1]!, `Repeated ${name} field; value omitted.`));
      return undefined;
    }
    const field = fields[0]!;
    const label = labels.find((candidate) => isField(field, candidate)) ?? name;
    const raw = field.value.slice(label.length + 1).trim();
    const match = /^(\d+)/.exec(raw);
    if (!match || !Number.isSafeInteger(Number(match[1]))) {
      diagnostics.push(diag(field, `Invalid ${name}; value omitted.`));
      return undefined;
    }
    return Number(match[1]);
  };
  item.baseArmour = defenceField('Armour');
  item.baseEvasion = defenceField('Evasion', ['Evasion Rating']);
  item.baseEnergyShield = defenceField('Energy Shield');
  if (
    (className !== undefined && NAMED_ARMOUR_CLASSES.has(className)) ||
    className === 'Bucklers'
  ) {
    item.baseArmour ??= 0;
    item.baseEvasion ??= 0;
    item.baseEnergyShield ??= 0;
  }
  const stackFields = entries.filter((entry) => isField(entry, 'Stack Size'));
  if (stackFields.length === 1) {
    const raw = stackFields[0]!.value.slice('Stack Size:'.length).trim();
    const match = /^(\d+)(?:\/\d+)?$/.exec(raw);
    if (match && Number.isSafeInteger(Number(match[1]))) item.stackSize = Number(match[1]);
    else diagnostics.push(diag(stackFields[0]!, 'Invalid Stack Size; size omitted.'));
  } else if (stackFields.length > 1) {
    diagnostics.push(diag(stackFields[1]!, 'Repeated Stack Size field; size omitted.'));
  }
  if (!usable && tierFields.length) {
    for (const tierLine of tierFields) {
      diagnostics.push(diag(tierLine, 'Unusable header; Waystone Tier was not parsed.'));
    }
  } else if (tierFields.length > 1) {
    diagnostics.push(diag(tierFields[1]!, 'Repeated Waystone Tier field; tier omitted.'));
  } else if (tierFields.length === 1) {
    const tierLine = tierFields[0]!;
    const raw = tierLine.value.slice('Waystone Tier:'.length).trim();
    const parsed = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (
      className !== 'Waystones' ||
      !Number.isSafeInteger(parsed) ||
      parsed < 1
    ) {
      diagnostics.push(diag(tierLine, 'Invalid or unsupported Waystone Tier; tier omitted.'));
    } else {
      item.waystoneTier = parsed;
    }
  } else if (className === 'Waystones' && item.baseType) {
    const namedTier = /^Waystone \(Tier (\d+)\)$/.exec(item.baseType);
    if (namedTier) {
      item.waystoneTier = Number(namedTier[1]);
    } else {
      diagnostics.push(diag(rarityLine!, 'Waystone Tier field is missing; tier was not inferred.'));
    }
  }

  const knownLines = new Set([
    classLine!,
    rarityLine!,
    ...headerLines,
    ...tierFields,
    ...itemLevelFields,
    ...stackFields,
  ]);
  for (const entry of entries) {
    if (knownLines.has(entry)) continue;
    if (isField(entry, 'Item Class') || isField(entry, 'Rarity')) continue;
    if (isField(entry, 'Item Level') || isField(entry, 'Stack Size')) continue;
    diagnostics.push(diag(entry, 'Unsupported clipboard data; ignored.'));
  }
  return { item: usable ? item : {}, usable, diagnostics };
}

/**
 * Parses only item headers evidenced by the pinned Sidekick PoE 2 tests.
 * Separator sections are retained so later properties can never become names.
 */
export function parsePoe2ClipboardText(text: string): Poe2ClipboardResult[] {
  const lines: ClipboardLine[] = [];
  let section = 0;
  for (const [index, raw] of text.replace(/\r\n?/g, '\n').split('\n').entries()) {
    const value = raw.trim();
    if (!value) {
      section++;
      continue;
    }
    if (/^-{3,}$/.test(value)) {
      section++;
      continue;
    }
    lines.push({ value, line: index + 1, section });
  }

  const starts: number[] = [];
  lines.forEach((line, index) => {
    if (
      isField(line, 'Item Class') &&
      (index === 0 || lines[index - 1]!.section !== line.section)
    ) starts.push(index);
  });
  if (!starts.length) return [];

  return starts.map((start, index) =>
    parseItem(lines.slice(start, starts[index + 1] ?? lines.length)),
  );
}
