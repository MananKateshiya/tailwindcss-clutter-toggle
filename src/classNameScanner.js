'use strict';

/**
 * @typedef {Object} ClassNameMatch
 * @property {string} attributeName - Matched JSX attribute name (e.g. "className").
 * @property {number} attrStart - Inclusive start offset of the full attribute (`className=...`).
 * @property {number} attrEnd - Exclusive end offset of the full attribute.
 * @property {number} valueStart - Inclusive start offset of the inner value (inside quotes or braces).
 * @property {number} valueEnd - Exclusive end offset of the inner value.
 * @property {'double' | 'single' | 'expression'} kind - Attribute value syntax kind.
 * @property {string} rawAttribute - Exact source text of the full attribute.
 * @property {string} rawValue - Exact source text of the inner value.
 * @property {number | null} classCount - Number of whitespace-separated utility classes for static strings, or null for dynamic expressions.
 */

/**
 * @typedef {Object} ScanOptions
 * @property {string[]} [attributes=['className']] - JSX attribute names to locate.
 * @property {number} [minLength=0] - Minimum inner value length required to include a match.
 */

/**
 * @param {string} ch
 * @returns {boolean}
 */
function isWhitespace(ch) {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
}

/**
 * @param {string} ch
 * @returns {boolean}
 */
function isIdentStart(ch) {
  if (!ch) {
    return false;
  }
  const code = ch.charCodeAt(0);
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    code === 95 || // _
    code === 36    // $
  );
}

/**
 * @param {string} ch
 * @returns {boolean}
 */
function isAttrIdentPart(ch) {
  if (!ch) {
    return false;
  }
  const code = ch.charCodeAt(0);
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    code === 95 || // _
    code === 36 || // $
    code === 45 || // -
    code === 58    // :
  );
}

/**
 * @param {string} ch
 * @returns {boolean}
 */
function isTagNamePart(ch) {
  if (!ch) {
    return false;
  }
  const code = ch.charCodeAt(0);
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    code === 95 || // _
    code === 36 || // $
    code === 45 || // -
    code === 46 || // .
    code === 58    // :
  );
}

/**
 * @param {string} ch
 * @returns {boolean}
 */
function isGenericPrecedingChar(ch) {
  if (!ch) {
    return false;
  }
  const code = ch.charCodeAt(0);
  return (
    (code >= 65 && code <= 90) ||
    (code >= 97 && code <= 122) ||
    (code >= 48 && code <= 57) ||
    code === 95 || // _
    code === 36 || // $
    code === 41 || // )
    code === 93    // ]
  );
}

/**
 * Skips a line comment starting at `//`.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @returns {number}
 */
function skipLineComment(text, start, end) {
  let i = start + 2;
  while (i < end && text[i] !== '\n') {
    i++;
  }
  return i;
}

/**
 * Skips a block comment starting at `/*`.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @returns {number}
 */
function skipBlockComment(text, start, end) {
  let i = start + 2;
  while (i + 1 < end) {
    if (text[i] === '*' && text[i + 1] === '/') {
      return i + 2;
    }
    i++;
  }
  return end;
}

/**
 * Skips a quoted string literal (`"..."` or `'...'`).
 * Returns index right after closing quote, or -1 if unterminated.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @param {string} quote
 * @returns {number}
 */
function skipQuotedString(text, start, end, quote) {
  let i = start + 1;
  while (i < end) {
    const ch = text[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === quote) {
      return i + 1;
    }
    i++;
  }
  return -1;
}

/**
 * Skips a template literal `` `...` `` including nested `${ ... }` expressions.
 * Returns index right after closing backtick, or -1 if unterminated.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @returns {number}
 */
function skipTemplateLiteral(text, start, end) {
  let i = start + 1;
  while (i < end) {
    const ch = text[i];
    if (ch === '\\') {
      i += 2;
      continue;
    }
    if (ch === '`') {
      return i + 1;
    }
    if (ch === '$' && i + 1 < end && text[i + 1] === '{') {
      const next = skipBalancedBraces(text, i + 1, end);
      if (next === -1) {
        return -1;
      }
      i = next;
      continue;
    }
    i++;
  }
  return -1;
}

/**
 * Skips a balanced `{ ... }` JavaScript/TSX expression block.
 * Returns index right after matching `}`, or -1 if unterminated.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @returns {number}
 */
function skipBalancedBraces(text, start, end) {
  let depth = 0;
  let i = start;
  while (i < end) {
    const ch = text[i];
    if (ch === '/' && i + 1 < end) {
      if (text[i + 1] === '/' && (i === start || text[i - 1] !== ':')) {
        i = skipLineComment(text, i, end);
        continue;
      }
      if (text[i + 1] === '*') {
        i = skipBlockComment(text, i, end);
        continue;
      }
    }
    if (ch === '"' || ch === "'") {
      const next = skipQuotedString(text, i, end, ch);
      if (next === -1) {
        return -1;
      }
      i = next;
      continue;
    }
    if (ch === '`') {
      const next = skipTemplateLiteral(text, i, end);
      if (next === -1) {
        return -1;
      }
      i = next;
      continue;
    }
    if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return i + 1;
      }
    }
    i++;
  }
  return -1;
}

/**
 * Counts whitespace-separated static utility classes.
 * @param {string} value
 * @returns {number}
 */
function countStaticClasses(value) {
  const trimmed = value.trim();
  if (!trimmed) {
    return 0;
  }
  return trimmed.split(/\s+/).length;
}

/**
 * Scans a slice of JSX/TSX source code and appends all matching attribute ranges to `results`.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @param {Set<string>} targetAttributes
 * @param {number} minLength
 * @param {ClassNameMatch[]} results
 */
function scanRange(text, start, end, targetAttributes, minLength, results) {
  let i = start;
  /** @type {string[]} */
  const jsxStack = [];

  while (i < end) {
    const inJsxChildren = jsxStack.length > 0;
    const ch = text[i];

    // Comments (always skip block comments; skip line comments in JS mode)
    if (ch === '/' && i + 1 < end) {
      if (text[i + 1] === '*') {
        i = skipBlockComment(text, i, end);
        continue;
      }
      if (!inJsxChildren && text[i + 1] === '/' && (i === start || text[i - 1] !== ':')) {
        i = skipLineComment(text, i, end);
        continue;
      }
    }

    // In JS mode, skip string and template literals so fake JSX inside strings is ignored
    if (!inJsxChildren) {
      if (ch === '"' || ch === "'") {
        const next = skipQuotedString(text, i, end, ch);
        i = next === -1 ? i + 1 : next;
        continue;
      }
      if (ch === '`') {
        const next = skipTemplateLiteral(text, i, end);
        i = next === -1 ? i + 1 : next;
        continue;
      }
    } else {
      // In JSX children mode, `{ ... }` opens a nested JS expression (e.g. items.map(...))
      if (ch === '{') {
        const exprEnd = skipBalancedBraces(text, i, end);
        if (exprEnd !== -1) {
          scanRange(text, i + 1, exprEnd - 1, targetAttributes, minLength, results);
          i = exprEnd;
          continue;
        }
      }
    }

    // Potential JSX tag or fragment
    if (ch === '<') {
      // Fragment opening `<>`
      if (i + 1 < end && text[i + 1] === '>') {
        jsxStack.push('');
        i += 2;
        continue;
      }

      // Closing tag `</TagName>` or fragment closing `</>`
      if (i + 1 < end && text[i + 1] === '/') {
        let j = i + 2;
        while (j < end && isWhitespace(text[j])) {
          j++;
        }
        const nameStart = j;
        while (j < end && isTagNamePart(text[j])) {
          j++;
        }
        const closeName = text.slice(nameStart, j);
        while (j < end && isWhitespace(text[j])) {
          j++;
        }
        if (j < end && text[j] === '>') {
          if (jsxStack.length > 0) {
            const idx = jsxStack.lastIndexOf(closeName);
            if (idx !== -1) {
              jsxStack.length = idx;
            } else {
              jsxStack.pop();
            }
          }
          i = j + 1;
          continue;
        }
      }

      // Potential JSX opening tag `<TagName ...>`
      const prevChar = i > start ? text[i - 1] : '';
      if (i + 1 < end && isIdentStart(text[i + 1]) && !isGenericPrecedingChar(prevChar)) {
        let j = i + 1;
        while (j < end && isTagNamePart(text[j])) {
          j++;
        }
        const tagName = text.slice(i + 1, j);

        // Must be followed by whitespace, `>`, or `/` to be a JSX opening tag
        if (j < end && (isWhitespace(text[j]) || text[j] === '>' || text[j] === '/')) {
          const tagResult = scanOpeningTag(text, j, end, targetAttributes, minLength, results);
          if (tagResult.valid) {
            if (!tagResult.selfClosing) {
              // Heuristic: if immediately followed by `(`, it's likely a TS generic arrow `<T>(...)`
              let after = tagResult.nextIndex;
              while (after < end && isWhitespace(text[after])) {
                after++;
              }
              if (after >= end || text[after] !== '(') {
                jsxStack.push(tagName);
              }
            }
            i = tagResult.nextIndex;
            continue;
          }
        }
      }
    }

    i++;
  }
}

/**
 * Scans attributes inside a JSX opening tag after `<TagName`.
 * @param {string} text
 * @param {number} start
 * @param {number} end
 * @param {Set<string>} targetAttributes
 * @param {number} minLength
 * @param {ClassNameMatch[]} results
 * @returns {{ valid: boolean, selfClosing: boolean, nextIndex: number }}
 */
function scanOpeningTag(text, start, end, targetAttributes, minLength, results) {
  let i = start;
  /** @type {ClassNameMatch[]} */
  const localMatches = [];
  /** @type {Array<{ start: number, end: number }>} */
  const nestedExpressions = [];

  while (i < end) {
    while (i < end && isWhitespace(text[i])) {
      i++;
    }
    if (i >= end) {
      return { valid: false, selfClosing: false, nextIndex: start };
    }

    const ch = text[i];

    // Comments inside opening tag
    if (ch === '/' && i + 1 < end) {
      if (text[i + 1] === '/') {
        i = skipLineComment(text, i, end);
        continue;
      }
      if (text[i + 1] === '*') {
        i = skipBlockComment(text, i, end);
        continue;
      }
    }

    // Self-closing tag `/>`
    if (ch === '/' && i + 1 < end && text[i + 1] === '>') {
      flushTagMatches(text, localMatches, nestedExpressions, targetAttributes, minLength, results);
      return { valid: true, selfClosing: true, nextIndex: i + 2 };
    }

    // End of opening tag `>`
    if (ch === '>') {
      flushTagMatches(text, localMatches, nestedExpressions, targetAttributes, minLength, results);
      return { valid: true, selfClosing: false, nextIndex: i + 1 };
    }

    // Spread attribute `{...props}`
    if (ch === '{') {
      const exprEnd = skipBalancedBraces(text, i, end);
      if (exprEnd === -1) {
        return { valid: false, selfClosing: false, nextIndex: start };
      }
      nestedExpressions.push({ start: i + 1, end: exprEnd - 1 });
      i = exprEnd;
      continue;
    }

    // Attribute identifier
    if (isIdentStart(ch)) {
      const attrStart = i;
      i++;
      while (i < end && isAttrIdentPart(text[i])) {
        i++;
      }
      const attrName = text.slice(attrStart, i);

      // TypeScript generic keyword bailout (`<T extends Foo>`)
      if (attrName === 'extends') {
        return { valid: false, selfClosing: false, nextIndex: start };
      }

      let afterName = i;
      while (afterName < end && isWhitespace(text[afterName])) {
        afterName++;
      }

      // Attribute with value `attr = ...`
      if (afterName < end && text[afterName] === '=' && text[afterName + 1] !== '=') {
        let valPos = afterName + 1;
        while (valPos < end && isWhitespace(text[valPos])) {
          valPos++;
        }
        if (valPos >= end) {
          return { valid: false, selfClosing: false, nextIndex: start };
        }

        const valChar = text[valPos];
        if (valChar === '"' || valChar === "'") {
          const valEnd = skipQuotedString(text, valPos, end, valChar);
          if (valEnd === -1) {
            return { valid: false, selfClosing: false, nextIndex: start };
          }
          if (targetAttributes.has(attrName)) {
            const innerStart = valPos + 1;
            const innerEnd = valEnd - 1;
            const rawValue = text.slice(innerStart, innerEnd);
            if (rawValue.length >= minLength) {
              localMatches.push({
                attributeName: attrName,
                attrStart,
                attrEnd: valEnd,
                valueStart: innerStart,
                valueEnd: innerEnd,
                kind: valChar === '"' ? 'double' : 'single',
                rawAttribute: text.slice(attrStart, valEnd),
                rawValue,
                classCount: countStaticClasses(rawValue)
              });
            }
          }
          i = valEnd;
          continue;
        }

        if (valChar === '{') {
          const exprEnd = skipBalancedBraces(text, valPos, end);
          if (exprEnd === -1) {
            return { valid: false, selfClosing: false, nextIndex: start };
          }
          if (targetAttributes.has(attrName)) {
            const innerStart = valPos + 1;
            const innerEnd = exprEnd - 1;
            const rawValue = text.slice(innerStart, innerEnd);
            if (rawValue.length >= minLength) {
              localMatches.push({
                attributeName: attrName,
                attrStart,
                attrEnd: exprEnd,
                valueStart: innerStart,
                valueEnd: innerEnd,
                kind: 'expression',
                rawAttribute: text.slice(attrStart, exprEnd),
                rawValue,
                classCount: null
              });
            }
          } else {
            // Non-className prop expression may contain nested JSX (e.g. icon={<Icon className="w-4" />})
            nestedExpressions.push({ start: valPos + 1, end: exprEnd - 1 });
          }
          i = exprEnd;
          continue;
        }

        // Unexpected token after `=` (likely TS generic or comparison, not JSX)
        return { valid: false, selfClosing: false, nextIndex: start };
      }

      // Boolean shorthand attribute (e.g. `disabled`)
      i = afterName;
      continue;
    }

    // Characters like `,`, `|`, `&`, `<`, `;` indicate this was not a JSX opening tag
    return { valid: false, selfClosing: false, nextIndex: start };
  }

  return { valid: false, selfClosing: false, nextIndex: start };
}

/**
 * Commits matches from a valid opening tag and scans any nested JSX prop expressions.
 * @param {string} text
 * @param {ClassNameMatch[]} localMatches
 * @param {Array<{ start: number, end: number }>} nestedExpressions
 * @param {Set<string>} targetAttributes
 * @param {number} minLength
 * @param {ClassNameMatch[]} results
 */
function flushTagMatches(text, localMatches, nestedExpressions, targetAttributes, minLength, results) {
  for (const match of localMatches) {
    results.push(match);
  }
  for (const expr of nestedExpressions) {
    scanRange(text, expr.start, expr.end, targetAttributes, minLength, results);
  }
}

/**
 * Scans JSX/TSX source code for all target className attributes without modifying any text.
 * @param {string} text
 * @param {ScanOptions} [options]
 * @returns {ClassNameMatch[]}
 */
function scanClassNames(text, options = {}) {
  const attributes = Array.isArray(options.attributes) && options.attributes.length > 0
    ? options.attributes
    : ['className'];
  const minLength = typeof options.minLength === 'number' && options.minLength > 0
    ? options.minLength
    : 0;

  const targetAttributes = new Set(attributes);
  /** @type {ClassNameMatch[]} */
  const results = [];

  scanRange(text, 0, text.length, targetAttributes, minLength, results);

  // Ensure deterministic source-order sorting (important when nested prop JSX precedes a later className)
  results.sort((a, b) => a.attrStart - b.attrStart);
  return results;
}

module.exports = {
  scanClassNames,
  countStaticClasses
};
