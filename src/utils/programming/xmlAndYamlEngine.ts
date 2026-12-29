import { checkInputSize, resolveIndentUnit, type CodeSyntaxError, type IndentOption } from './codeFormatterAndMinifier';

// =============================================================================
// PURE-TS XML PARSER, VALIDATOR, FORMATTER & XML <-> JSON
// =============================================================================

export interface XmlNode {
  type: 'element' | 'text' | 'cdata' | 'comment' | 'pi';
  name?: string;
  attributes?: Record<string, string>;
  children?: XmlNode[];
  value?: string;
}

export interface XmlParseResult {
  ok: boolean;
  declaration?: string;
  root?: XmlNode;
  topNodes: XmlNode[];
  error?: CodeSyntaxError;
}

const XML_ENTITY_MAP: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
};

function decodeXmlEntities(text: string): { ok: true; text: string } | { ok: false; entity: string } {
  let invalidEntity: string | null = null;
  const decoded = text.replace(/&([^;\s<]+);?/g, (full, name: string) => {
    if (!full.endsWith(';')) {
      invalidEntity = full;
      return full;
    }
    if (name.startsWith('#x') || name.startsWith('#X')) {
      const cp = Number.parseInt(name.slice(2), 16);
      if (!Number.isInteger(cp) || cp <= 0 || cp > 0x10ffff) {
        invalidEntity = full;
        return full;
      }
      return String.fromCodePoint(cp);
    }
    if (name.startsWith('#')) {
      const cp = Number.parseInt(name.slice(1), 10);
      if (!Number.isInteger(cp) || cp <= 0 || cp > 0x10ffff) {
        invalidEntity = full;
        return full;
      }
      return String.fromCodePoint(cp);
    }
    if (XML_ENTITY_MAP[name]) return XML_ENTITY_MAP[name];
    invalidEntity = full;
    return full;
  });
  return invalidEntity ? { ok: false, entity: invalidEntity } : { ok: true, text: decoded };
}

export function escapeXmlText(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function escapeXmlAttr(val: string): string {
  return escapeXmlText(val)
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function parseXml(raw: string): XmlParseResult {
  const sizeErr = checkInputSize(raw);
  if (sizeErr) return { ok: false, topNodes: [], error: { message: sizeErr, line: 1, column: 1 } };
  if (!raw.trim()) return { ok: false, topNodes: [], error: { message: 'XML input is empty.', line: 1, column: 1 } };

  let i = 0;
  let line = 1;
  let col = 1;
  const topNodes: XmlNode[] = [];
  let declaration: string | undefined;
  const stack: Array<{ node: XmlNode; line: number; col: number }> = [];

  const adv = (n = 1) => {
    const s = raw.slice(i, i + n);
    for (const c of s) {
      if (c === '\n') { line++; col = 1; } else col++;
    }
    i += n;
    return s;
  };

  const fail = (message: string, errLine = line, errCol = col): XmlParseResult => ({
    ok: false,
    topNodes,
    error: { message, line: errLine, column: errCol },
  });

  const appendNode = (node: XmlNode) => {
    if (stack.length > 0) {
      stack[stack.length - 1].node.children!.push(node);
    } else {
      topNodes.push(node);
    }
  };

  while (i < raw.length) {
    const startLine = line;
    const startCol = col;

    if (raw.startsWith('<!--', i)) {
      const end = raw.indexOf('-->', i + 4);
      if (end === -1) return fail('Unclosed XML comment (missing "-->").', startLine, startCol);
      const commentBody = raw.slice(i + 4, end);
      if (commentBody.includes('--')) return fail('XML comments cannot contain "--".', startLine, startCol);
      adv(end + 3 - i);
      appendNode({ type: 'comment', value: commentBody });
      continue;
    }

    if (raw.startsWith('<![CDATA[', i)) {
      if (stack.length === 0) return fail('CDATA section is not allowed outside the root element.', startLine, startCol);
      const end = raw.indexOf(']]>', i + 9);
      if (end === -1) return fail('Unclosed CDATA section (missing "]]>").', startLine, startCol);
      const val = raw.slice(i + 9, end);
      adv(end + 3 - i);
      appendNode({ type: 'cdata', value: val });
      continue;
    }

    if (raw.startsWith('<?', i)) {
      const end = raw.indexOf('?>', i + 2);
      if (end === -1) return fail('Unclosed processing instruction (missing "?>").', startLine, startCol);
      const body = raw.slice(i + 2, end).trim();
      adv(end + 2 - i);
      if (/^xml(\s|$)/i.test(body)) {
        if (topNodes.length > 0 || stack.length > 0) {
          return fail('XML declaration <?xml ...?> must appear at the beginning of the document.', startLine, startCol);
        }
        declaration = `<?${body}?>`;
      } else {
        appendNode({ type: 'pi', value: body });
      }
      continue;
    }

    if (raw.startsWith('</', i)) {
      adv(2);
      let name = '';
      while (i < raw.length && /[a-zA-Z0-9_.:-]/.test(raw[i])) name += adv(1);
      while (i < raw.length && /\s/.test(raw[i])) adv(1);
      if (!name || raw[i] !== '>') {
        return fail('Malformed closing XML tag.', startLine, startCol);
      }
      adv(1);
      if (stack.length === 0) {
        return fail(`Unexpected closing tag </${name}> with no open element.`, startLine, startCol);
      }
      const top = stack.pop()!;
      if (top.node.name !== name) {
        return fail(
          `Mismatched closing tag </${name}>; expected </${top.node.name}> opened at Line ${top.line}.`,
          startLine,
          startCol
        );
      }
      continue;
    }

    if (raw[i] === '<') {
      adv(1);
      if (!/[a-zA-Z_:]/.test(raw[i] || '')) {
        return fail('Invalid XML element tag name.', startLine, startCol);
      }
      let name = '';
      while (i < raw.length && /[a-zA-Z0-9_.:-]/.test(raw[i])) name += adv(1);

      const attributes: Record<string, string> = {};
      let selfClosing = false;

      while (i < raw.length) {
        const hadWs = /\s/.test(raw[i] || '');
        while (i < raw.length && /\s/.test(raw[i])) adv(1);
        if (raw.startsWith('/>', i)) {
          adv(2);
          selfClosing = true;
          break;
        }
        if (raw[i] === '>') {
          adv(1);
          break;
        }
        if (!hadWs) {
          return fail(`Whitespace required before attribute in <${name}>.`, line, col);
        }
        if (!/[a-zA-Z_:]/.test(raw[i] || '')) {
          return fail(`Invalid attribute name in <${name}>.`, line, col);
        }
        let attrName = '';
        while (i < raw.length && /[a-zA-Z0-9_.:-]/.test(raw[i])) attrName += adv(1);
        if (Object.prototype.hasOwnProperty.call(attributes, attrName)) {
          return fail(`Duplicate attribute "${attrName}" on <${name}>.`, line, col);
        }
        while (i < raw.length && /\s/.test(raw[i])) adv(1);
        if (raw[i] !== '=') {
          return fail(`Expected "=" after attribute "${attrName}" on <${name}>.`, line, col);
        }
        adv(1);
        while (i < raw.length && /\s/.test(raw[i])) adv(1);
        const quote = raw[i];
        if (quote !== '"' && quote !== "'") {
          return fail(`Attribute "${attrName}" value must be enclosed in quotes.`, line, col);
        }
        adv(1);
        let attrVal = '';
        let closed = false;
        while (i < raw.length) {
          if (raw[i] === '<') {
            return fail(`Unescaped "<" is not allowed inside attribute "${attrName}".`, line, col);
          }
          if (raw[i] === quote) {
            adv(1);
            closed = true;
            break;
          }
          attrVal += adv(1);
        }
        if (!closed) {
          return fail(`Unclosed quote for attribute "${attrName}".`, startLine, startCol);
        }
        const decodedAttr = decodeXmlEntities(attrVal);
        if (!decodedAttr.ok) {
          return fail(`Invalid XML entity ${decodedAttr.entity} in attribute "${attrName}".`, line, col);
        }
        attributes[attrName] = decodedAttr.text;
      }

      if (i >= raw.length && !selfClosing && raw[i - 1] !== '>') {
        return fail(`Unclosed opening tag <${name}>.`, startLine, startCol);
      }

      const node: XmlNode = { type: 'element', name, attributes, children: [] };
      appendNode(node);
      if (!selfClosing) {
        stack.push({ node, line: startLine, col: startCol });
      }
      continue;
    }

    // Text node
    const nextLt = raw.indexOf('<', i);
    const textSlice = nextLt === -1 ? raw.slice(i) : raw.slice(i, nextLt);
    adv(textSlice.length);
    if (stack.length === 0) {
      if (textSlice.trim().length > 0) {
        return fail('Unexpected text content outside the root XML element.', startLine, startCol);
      }
      continue;
    }
    const decodedText = decodeXmlEntities(textSlice);
    if (!decodedText.ok) {
      return fail(`Invalid XML entity reference ${decodedText.entity}.`, startLine, startCol);
    }
    appendNode({ type: 'text', value: decodedText.text });
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    return fail(`Unclosed XML element <${unclosed.node.name}> opened at Line ${unclosed.line}.`, unclosed.line, unclosed.col);
  }

  const rootElements = topNodes.filter((n) => n.type === 'element');
  if (rootElements.length === 0) {
    return fail('XML document must contain a root element.', 1, 1);
  }
  if (rootElements.length > 1) {
    return fail('XML document contains multiple root elements; only one root element is allowed.', 1, 1);
  }

  return { ok: true, declaration, root: rootElements[0], topNodes };
}

export function formatXml(raw: string, indent: IndentOption = '2'): { ok: boolean; output: string; error?: CodeSyntaxError } {
  const parsed = parseXml(raw);
  if (!parsed.ok) return { ok: false, output: raw, error: parsed.error };

  const indentUnit = resolveIndentUnit(indent);
  const lines: string[] = [];
  if (parsed.declaration) lines.push(parsed.declaration);

  const renderNode = (node: XmlNode, depth: number) => {
    const pad = indentUnit.repeat(depth);
    if (node.type === 'comment') {
      lines.push(`${pad}<!--${node.value ?? ''}-->`);
      return;
    }
    if (node.type === 'pi') {
      lines.push(`${pad}<?${node.value ?? ''}?>`);
      return;
    }
    if (node.type === 'cdata') {
      lines.push(`${pad}<![CDATA[${node.value ?? ''}]]>`);
      return;
    }
    if (node.type === 'text') {
      const trimmed = (node.value || '').trim();
      if (trimmed) lines.push(`${pad}${escapeXmlText(trimmed)}`);
      return;
    }

    const attrEntries = Object.entries(node.attributes || {});
    const attrStr = attrEntries.map(([k, v]) => ` ${k}="${escapeXmlAttr(v)}"`).join('');
    const meaningfulChildren = (node.children || []).filter((c) => c.type !== 'text' || (c.value || '').trim().length > 0);

    if (meaningfulChildren.length === 0) {
      lines.push(`${pad}<${node.name}${attrStr} />`);
      return;
    }

    if (meaningfulChildren.length === 1 && meaningfulChildren[0].type === 'text') {
      const txt = escapeXmlText((meaningfulChildren[0].value || '').trim());
      lines.push(`${pad}<${node.name}${attrStr}>${txt}</${node.name}>`);
      return;
    }

    lines.push(`${pad}<${node.name}${attrStr}>`);
    for (const child of meaningfulChildren) {
      renderNode(child, depth + 1);
    }
    lines.push(`${pad}</${node.name}>`);
  };

  for (const node of parsed.topNodes) renderNode(node, 0);
  return { ok: true, output: lines.join('\n') };
}

export interface XmlToJsonOptions {
  includeAttributes?: boolean;
  stripNamespaces?: boolean;
  preserveSingleTextAsPrimitive?: boolean;
}

function xmlNodeToJsonValue(node: XmlNode, opts: XmlToJsonOptions): unknown {
  const includeAttrs = opts.includeAttributes ?? true;
  const stripNs = opts.stripNamespaces ?? false;
  const attrs = node.attributes || {};
  const hasAttrs = includeAttrs && Object.keys(attrs).length > 0;

  const meaningfulChildren = (node.children || []).filter(
    (c) => c.type === 'element' || c.type === 'cdata' || (c.type === 'text' && (c.value || '').trim().length > 0)
  );
  const childElements = meaningfulChildren.filter((c) => c.type === 'element');
  const textParts = meaningfulChildren
    .filter((c) => c.type === 'text' || c.type === 'cdata')
    .map((c) => (c.type === 'cdata' ? c.value || '' : (c.value || '').trim()))
    .filter(Boolean);

  if (childElements.length === 0 && !hasAttrs) {
    if (textParts.length === 0) return null;
    return textParts.join(' ');
  }

  const obj: Record<string, unknown> = {};
  if (hasAttrs) {
    const cleanAttrs: Record<string, string> = {};
    for (const [k, v] of Object.entries(attrs)) {
      const key = stripNs && k.includes(':') ? k.split(':').slice(1).join(':') : k;
      cleanAttrs[key] = v;
    }
    obj['@attributes'] = cleanAttrs;
  }

  for (const child of childElements) {
    const rawName = child.name || 'item';
    const key = stripNs && rawName.includes(':') ? rawName.split(':').slice(1).join(':') : rawName;
    const val = xmlNodeToJsonValue(child, opts);
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const cur = obj[key];
      if (Array.isArray(cur)) cur.push(val);
      else obj[key] = [cur, val];
    } else {
      obj[key] = val;
    }
  }

  if (textParts.length > 0) {
    obj['#text'] = textParts.join(' ');
  }

  return obj;
}

export function convertXmlToJson(
  raw: string,
  options: XmlToJsonOptions = {}
): { ok: boolean; output: string; data?: unknown; error?: CodeSyntaxError } {
  const parsed = parseXml(raw);
  if (!parsed.ok || !parsed.root) {
    return { ok: false, output: '', error: parsed.error };
  }
  const rawName = parsed.root.name || 'root';
  const rootKey = options.stripNamespaces && rawName.includes(':') ? rawName.split(':').slice(1).join(':') : rawName;
  const result = { [rootKey]: xmlNodeToJsonValue(parsed.root, options) };
  return { ok: true, output: JSON.stringify(result, null, 2), data: result };
}

// =============================================================================
// PURE-TS YAML PARSER, VALIDATOR, FORMATTER & YAML <-> JSON
// =============================================================================

interface YamlLine {
  lineNo: number;
  indent: number;
  raw: string;
  content: string;
}

function stripYamlComment(line: string): string {
  let q: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (q === '"' && c === '\\') { i++; continue; }
      if (c === q) q = null;
    } else {
      if (c === '"' || c === "'") q = c;
      else if (c === '#' && (i === 0 || /\s/.test(line[i - 1]))) {
        return line.slice(0, i).trimEnd();
      }
    }
  }
  return line.trimEnd();
}

function unquoteYamlString(s: string): { ok: true; value: string } | { ok: false; message: string } {
  if (s.startsWith('"')) {
    if (!s.endsWith('"') || s.length < 2) return { ok: false, message: 'Unterminated double-quoted YAML string.' };
    try {
      return { ok: true, value: JSON.parse(s) as string };
    } catch {
      return { ok: true, value: s.slice(1, -1).replace(/\\n/g, '\n').replace(/\\t/g, '\t').replace(/\\"/g, '"').replace(/\\\\/g, '\\') };
    }
  }
  if (s.startsWith("'")) {
    if (!s.endsWith("'") || s.length < 2) return { ok: false, message: 'Unterminated single-quoted YAML string.' };
    return { ok: true, value: s.slice(1, -1).replace(/''/g, "'") };
  }
  return { ok: true, value: s };
}

function splitFlowTopLevel(inner: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let q: string | null = null;
  let depth = 0;
  for (let i = 0; i < inner.length; i++) {
    const c = inner[i];
    if (q) {
      cur += c;
      if (q === '"' && c === '\\' && i + 1 < inner.length) { cur += inner[++i]; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") { q = c; cur += c; continue; }
    if (c === '[' || c === '{') depth++;
    else if ((c === ']' || c === '}') && depth > 0) depth--;
    else if (c === ',' && depth === 0) {
      if (cur.trim()) parts.push(cur.trim());
      cur = '';
      continue;
    }
    cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

function parseYamlScalarOrFlow(rawVal: string, lineNo: number): { ok: true; value: unknown } | { ok: false; error: CodeSyntaxError } {
  const trimmed = rawVal.trim();
  if (trimmed === '' || trimmed === 'null' || trimmed === '~') return { ok: true, value: null };
  if (trimmed === 'true') return { ok: true, value: true };
  if (trimmed === 'false') return { ok: true, value: false };
  if (/^-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    if (Number.isFinite(n)) return { ok: true, value: n };
  }
  if (trimmed.startsWith('"') || trimmed.startsWith("'")) {
    const uq = unquoteYamlString(trimmed);
    if (!uq.ok) return { ok: false, error: { message: uq.message, line: lineNo, column: 1 } };
    return { ok: true, value: uq.value };
  }
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return { ok: true, value: [] };
    const out: unknown[] = [];
    for (const part of splitFlowTopLevel(inner)) {
      const res = parseYamlScalarOrFlow(part, lineNo);
      if (!res.ok) return res;
      out.push(res.value);
    }
    return { ok: true, value: out };
  }
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return { ok: true, value: {} };
    const obj: Record<string, unknown> = {};
    for (const part of splitFlowTopLevel(inner)) {
      const colonIdx = findMappingColon(part);
      if (colonIdx === -1) {
        return { ok: false, error: { message: `Invalid flow mapping entry "${part}".`, line: lineNo, column: 1 } };
      }
      const keyRaw = part.slice(0, colonIdx).trim();
      const valRaw = part.slice(colonIdx + 1).trim();
      const keyRes = keyRaw.startsWith('"') || keyRaw.startsWith("'") ? unquoteYamlString(keyRaw) : { ok: true as const, value: keyRaw };
      if (!keyRes.ok) return { ok: false, error: { message: keyRes.message, line: lineNo, column: 1 } };
      const valRes = parseYamlScalarOrFlow(valRaw, lineNo);
      if (!valRes.ok) return valRes;
      obj[keyRes.value] = valRes.value;
    }
    return { ok: true, value: obj };
  }
  if ((trimmed.startsWith('[') && !trimmed.endsWith(']')) || (trimmed.startsWith('{') && !trimmed.endsWith('}'))) {
    return { ok: false, error: { message: 'Unclosed flow collection ("[" or "{").', line: lineNo, column: 1 } };
  }
  return { ok: true, value: trimmed };
}

function findMappingColon(content: string): number {
  let q: string | null = null;
  let flow = 0;
  for (let i = 0; i < content.length; i++) {
    const c = content[i];
    if (q) {
      if (q === '"' && c === '\\') { i++; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'") { q = c; continue; }
    if (c === '[' || c === '{') { flow++; continue; }
    if ((c === ']' || c === '}') && flow > 0) { flow--; continue; }
    if (c === ':' && flow === 0) {
      if (i + 1 === content.length || /\s/.test(content[i + 1])) return i;
    }
  }
  return -1;
}

export function parseYaml(raw: string): { ok: boolean; value?: unknown; error?: CodeSyntaxError } {
  const sizeErr = checkInputSize(raw);
  if (sizeErr) return { ok: false, error: { message: sizeErr, line: 1, column: 1 } };
  if (!raw.trim()) return { ok: false, error: { message: 'YAML input is empty.', line: 1, column: 1 } };

  const rawLines = raw.replace(/\r\n?/g, '\n').split('\n');
  const lines: YamlLine[] = [];

  for (let idx = 0; idx < rawLines.length; idx++) {
    const lineNo = idx + 1;
    const lineStr = rawLines[idx];
    const leadMatch = lineStr.match(/^([ \t]*)/);
    const leading = leadMatch ? leadMatch[1] : '';
    if (leading.includes('\t')) {
      return {
        ok: false,
        error: { message: 'Tab characters are not permitted for YAML indentation; use spaces.', line: lineNo, column: leading.indexOf('\t') + 1 },
      };
    }
    const noComment = stripYamlComment(lineStr);
    const content = noComment.trimStart();
    if (!content) continue;
    if (content === '---' || content === '...') continue;
    lines.push({ lineNo, indent: noComment.length - content.length, raw: lineStr, content });
  }

  if (lines.length === 0) return { ok: true, value: null };

  let pos = 0;

  const parseBlockScalar = (style: '|' | '>', parentIndent: number): string => {
    const collected: Array<{ indent: number; text: string }> = [];
    let baseIndent = -1;
    while (pos < lines.length && lines[pos].indent > parentIndent) {
      if (baseIndent === -1) baseIndent = lines[pos].indent;
      collected.push({ indent: lines[pos].indent, text: lines[pos].raw.slice(baseIndent) });
      pos++;
    }
    const textLines = collected.map((c) => c.text);
    return style === '|' ? textLines.join('\n') : textLines.join(' ');
  };

  const parseNode = (expectedMinIndent: number): { ok: true; value: unknown } | { ok: false; error: CodeSyntaxError } => {
    if (pos >= lines.length) return { ok: true, value: null };
    const first = lines[pos];

    // Sequence check
    if (first.content === '-' || first.content.startsWith('- ')) {
      const seqIndent = first.indent;
      const arr: unknown[] = [];

      while (pos < lines.length && lines[pos].indent === seqIndent && (lines[pos].content === '-' || lines[pos].content.startsWith('- '))) {
        const cur = lines[pos];
        const afterDash = cur.content.slice(1).trimStart();
        pos++;

        if (!afterDash) {
          if (pos < lines.length && lines[pos].indent > seqIndent) {
            const sub = parseNode(lines[pos].indent);
            if (!sub.ok) return sub;
            arr.push(sub.value);
          } else {
            arr.push(null);
          }
          continue;
        }

        if (afterDash === '|' || afterDash === '>') {
          arr.push(parseBlockScalar(afterDash, seqIndent));
          continue;
        }

        const colonIdx = findMappingColon(afterDash);
        if (colonIdx !== -1) {
          // Inline mapping inside sequence item: `- name: alpha\n  role: dev`
          const keyIndent = seqIndent + (cur.content.length - afterDash.length);
          const itemObj: Record<string, unknown> = {};
          const keyRaw = afterDash.slice(0, colonIdx).trim();
          const valRaw = afterDash.slice(colonIdx + 1).trim();
          const kRes = keyRaw.startsWith('"') || keyRaw.startsWith("'") ? unquoteYamlString(keyRaw) : { ok: true as const, value: keyRaw };
          if (!kRes.ok) return { ok: false, error: { message: kRes.message, line: cur.lineNo, column: 1 } };

          if (valRaw === '|' || valRaw === '>') {
            itemObj[kRes.value] = parseBlockScalar(valRaw, keyIndent);
          } else if (!valRaw) {
            if (pos < lines.length && lines[pos].indent > keyIndent) {
              const sub = parseNode(lines[pos].indent);
              if (!sub.ok) return sub;
              itemObj[kRes.value] = sub.value;
            } else {
              itemObj[kRes.value] = null;
            }
          } else {
            const vRes = parseYamlScalarOrFlow(valRaw, cur.lineNo);
            if (!vRes.ok) return vRes;
            itemObj[kRes.value] = vRes.value;
          }

          while (pos < lines.length && lines[pos].indent === keyIndent && !(lines[pos].content === '-' || lines[pos].content.startsWith('- '))) {
            const nextLine = lines[pos];
            const cIdx = findMappingColon(nextLine.content);
            if (cIdx === -1) {
              return { ok: false, error: { message: 'Expected mapping key: value pair.', line: nextLine.lineNo, column: nextLine.indent + 1 } };
            }
            const mk = nextLine.content.slice(0, cIdx).trim();
            const mv = nextLine.content.slice(cIdx + 1).trim();
            const mkRes = mk.startsWith('"') || mk.startsWith("'") ? unquoteYamlString(mk) : { ok: true as const, value: mk };
            if (!mkRes.ok) return { ok: false, error: { message: mkRes.message, line: nextLine.lineNo, column: 1 } };
            if (Object.prototype.hasOwnProperty.call(itemObj, mkRes.value)) {
              return { ok: false, error: { message: `Duplicate YAML key "${mkRes.value}".`, line: nextLine.lineNo, column: nextLine.indent + 1 } };
            }
            pos++;
            if (mv === '|' || mv === '>') {
              itemObj[mkRes.value] = parseBlockScalar(mv, keyIndent);
            } else if (!mv) {
              if (pos < lines.length && lines[pos].indent > keyIndent) {
                const sub = parseNode(lines[pos].indent);
                if (!sub.ok) return sub;
                itemObj[mkRes.value] = sub.value;
              } else {
                itemObj[mkRes.value] = null;
              }
            } else {
              const vRes = parseYamlScalarOrFlow(mv, nextLine.lineNo);
              if (!vRes.ok) return vRes;
              itemObj[mkRes.value] = vRes.value;
            }
          }
          arr.push(itemObj);
          continue;
        }

        const scalarRes = parseYamlScalarOrFlow(afterDash, cur.lineNo);
        if (!scalarRes.ok) return scalarRes;
        arr.push(scalarRes.value);
      }

      if (pos < lines.length && lines[pos].indent > seqIndent) {
        return {
          ok: false,
          error: { message: 'Unexpected indentation inside YAML list.', line: lines[pos].lineNo, column: lines[pos].indent + 1 },
        };
      }
      return { ok: true, value: arr };
    }

    // Mapping check
    const firstColon = findMappingColon(first.content);
    if (firstColon !== -1) {
      const mapIndent = first.indent;
      const obj: Record<string, unknown> = {};

      while (pos < lines.length && lines[pos].indent >= mapIndent) {
        const cur = lines[pos];
        if (cur.indent > mapIndent) {
          return {
            ok: false,
            error: { message: `Unexpected indentation (expected column ${mapIndent + 1}).`, line: cur.lineNo, column: cur.indent + 1 },
          };
        }
        if (cur.content === '-' || cur.content.startsWith('- ')) break;

        const cIdx = findMappingColon(cur.content);
        if (cIdx === -1) {
          return {
            ok: false,
            error: { message: 'Invalid YAML mapping line; missing ":" separator.', line: cur.lineNo, column: cur.indent + 1 },
          };
        }

        const keyRaw = cur.content.slice(0, cIdx).trim();
        const valRaw = cur.content.slice(cIdx + 1).trim();
        const keyRes = keyRaw.startsWith('"') || keyRaw.startsWith("'") ? unquoteYamlString(keyRaw) : { ok: true as const, value: keyRaw };
        if (!keyRes.ok) return { ok: false, error: { message: keyRes.message, line: cur.lineNo, column: cur.indent + 1 } };
        if (Object.prototype.hasOwnProperty.call(obj, keyRes.value)) {
          return { ok: false, error: { message: `Duplicate YAML key "${keyRes.value}".`, line: cur.lineNo, column: cur.indent + 1 } };
        }
        pos++;

        if (valRaw === '|' || valRaw === '>') {
          obj[keyRes.value] = parseBlockScalar(valRaw, mapIndent);
        } else if (!valRaw) {
          if (
            pos < lines.length &&
            (lines[pos].indent > mapIndent ||
              (lines[pos].indent === mapIndent && (lines[pos].content === '-' || lines[pos].content.startsWith('- '))))
          ) {
            const sub = parseNode(lines[pos].indent);
            if (!sub.ok) return sub;
            obj[keyRes.value] = sub.value;
          } else {
            obj[keyRes.value] = null;
          }
        } else {
          const valRes = parseYamlScalarOrFlow(valRaw, cur.lineNo);
          if (!valRes.ok) return valRes;
          obj[keyRes.value] = valRes.value;
        }
      }

      if (mapIndent < expectedMinIndent) {
        return { ok: false, error: { message: 'Inconsistent YAML indentation.', line: first.lineNo, column: first.indent + 1 } };
      }
      return { ok: true, value: obj };
    }

    // Single scalar document
    pos++;
    return parseYamlScalarOrFlow(first.content, first.lineNo);
  };

  const res = parseNode(0);
  if (!res.ok) return res;
  if (pos < lines.length) {
    return {
      ok: false,
      error: { message: 'Unexpected trailing YAML line or mismatched indentation.', line: lines[pos].lineNo, column: lines[pos].indent + 1 },
    };
  }
  return { ok: true, value: res.value };
}

function serializeYamlScalar(val: unknown): string {
  if (val === null || val === undefined) return 'null';
  if (typeof val === 'boolean' || typeof val === 'number') return String(val);
  const str = String(val);
  if (str === '') return '""';
  if (
    /^(true|false|null|~|-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?)$/i.test(str) ||
    /^[\s#&*!|>'"%@`{}\[\],]/.test(str) ||
    /[:#]\s/.test(str) ||
    str.endsWith(':') ||
    /\s$/.test(str)
  ) {
    return JSON.stringify(str);
  }
  return str;
}

function serializeYamlKey(key: string): string {
  if (/^[a-zA-Z0-9_.-]+$/.test(key)) return key;
  return JSON.stringify(key);
}

export function stringifyYaml(value: unknown, indentSpaces = 2, depth = 0): string {
  const pad = ' '.repeat(depth * indentSpaces);
  if (value === null || typeof value !== 'object') {
    return serializeYamlScalar(value);
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return '[]';
    return value
      .map((item) => {
        if (item !== null && typeof item === 'object') {
          if (Array.isArray(item)) {
            if (item.length === 0) return `${pad}- []`;
            return `${pad}-\n${stringifyYaml(item, indentSpaces, depth + 1)}`;
          }
          const entries = Object.entries(item as Record<string, unknown>);
          if (entries.length === 0) return `${pad}- {}`;
          const [firstK, firstV] = entries[0];
          const firstStr =
            firstV !== null && typeof firstV === 'object' && (!Array.isArray(firstV) ? Object.keys(firstV).length > 0 : firstV.length > 0)
              ? `${pad}- ${serializeYamlKey(firstK)}:\n${stringifyYaml(firstV, indentSpaces, depth + 2)}`
              : typeof firstV === 'string' && firstV.includes('\n')
              ? `${pad}- ${serializeYamlKey(firstK)}: |\n${firstV.split('\n').map((l) => ' '.repeat((depth + 2) * indentSpaces) + l).join('\n')}`
              : `${pad}- ${serializeYamlKey(firstK)}: ${stringifyYaml(firstV, indentSpaces, depth + 2)}`;
          const restLines = entries.slice(1).map(([k, v]) => {
            const subPad = ' '.repeat((depth + 1) * indentSpaces);
            if (v !== null && typeof v === 'object' && (!Array.isArray(v) ? Object.keys(v).length > 0 : v.length > 0)) {
              return `${subPad}${serializeYamlKey(k)}:\n${stringifyYaml(v, indentSpaces, depth + 2)}`;
            }
            if (typeof v === 'string' && v.includes('\n')) {
              return `${subPad}${serializeYamlKey(k)}: |\n${v.split('\n').map((l) => ' '.repeat((depth + 2) * indentSpaces) + l).join('\n')}`;
            }
            return `${subPad}${serializeYamlKey(k)}: ${stringifyYaml(v, indentSpaces, depth + 2)}`;
          });
          return [firstStr, ...restLines].join('\n');
        }
        if (typeof item === 'string' && item.includes('\n')) {
          return `${pad}- |\n${item.split('\n').map((l) => ' '.repeat((depth + 1) * indentSpaces) + l).join('\n')}`;
        }
        return `${pad}- ${serializeYamlScalar(item)}`;
      })
      .join('\n');
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) return '{}';
  return entries
    .map(([k, v]) => {
      if (v !== null && typeof v === 'object' && (!Array.isArray(v) ? Object.keys(v).length > 0 : v.length > 0)) {
        return `${pad}${serializeYamlKey(k)}:\n${stringifyYaml(v, indentSpaces, depth + 1)}`;
      }
      if (typeof v === 'string' && v.includes('\n')) {
        return `${pad}${serializeYamlKey(k)}: |\n${v.split('\n').map((l) => ' '.repeat((depth + 1) * indentSpaces) + l).join('\n')}`;
      }
      return `${pad}${serializeYamlKey(k)}: ${stringifyYaml(v, indentSpaces, depth + 1)}`;
    })
    .join('\n');
}

export function formatYaml(raw: string, indentSpaces = 2): { ok: boolean; output: string; error?: CodeSyntaxError } {
  const parsed = parseYaml(raw);
  if (!parsed.ok) return { ok: false, output: raw, error: parsed.error };
  return { ok: true, output: stringifyYaml(parsed.value, indentSpaces) };
}

export function convertYamlToJson(raw: string, indent = 2): { ok: boolean; output: string; error?: CodeSyntaxError } {
  const parsed = parseYaml(raw);
  if (!parsed.ok) return { ok: false, output: '', error: parsed.error };
  return { ok: true, output: JSON.stringify(parsed.value, null, indent) };
}

export function convertJsonToYaml(jsonRaw: string, indentSpaces = 2): { ok: boolean; output: string; error?: CodeSyntaxError } {
  try {
    const val = JSON.parse(jsonRaw);
    return { ok: true, output: stringifyYaml(val, indentSpaces) };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Invalid JSON';
    return { ok: false, output: '', error: { message: msg, line: 1, column: 1 } };
  }
}
