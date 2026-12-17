import React from 'react';

const POLISH_ORPHAN_REGEX = /(?<=^|[\s(„"«'\[—–-])([aiouwzAIOUWZ])[ \t]+(?=\S)/g;
const TRAILING_POLISH_ORPHAN_REGEX = /(?<=^|[\s(„"«'\[—–-])([aiouwzAIOUWZ])[ \t]+$/;

const SKIP_ELEMENT_TYPES = new Set([
  'input',
  'textarea',
  'select',
  'option',
  'script',
  'style',
  'svg',
  'code',
  'pre',
  'br',
  'hr',
  'img',
]);

const BLOCK_BOUNDARY_TAGS = new Set([
  'br',
  'hr',
  'div',
  'p',
  'ul',
  'ol',
  'li',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'td',
  'th',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'section',
  'article',
  'header',
  'footer',
]);

/**
 * Replaces ordinary horizontal spaces after standalone Polish single-letter
 * conjunctions and prepositions (`a, i, o, u, w, z`, case-insensitive) with
 * non-breaking space (`\u00A0`) so they never remain stranded at line ends.
 */
export function bindPolishOrphans(text: string): string {
  if (!text) return text;
  return text.replace(POLISH_ORPHAN_REGEX, '$1\u00A0');
}

function isInlineFollowableSibling(node: React.ReactNode): boolean {
  if (node === null || node === undefined || typeof node === 'boolean') {
    return false;
  }
  if (typeof node === 'string') {
    return node.trim().length > 0;
  }
  if (typeof node === 'number') {
    return true;
  }
  if (Array.isArray(node)) {
    return node.some((item) => isInlineFollowableSibling(item));
  }
  if (React.isValidElement(node)) {
    if (typeof node.type === 'string' && BLOCK_BOUNDARY_TAGS.has(node.type)) {
      return false;
    }
    return true;
  }
  return false;
}

/**
 * Recursively transforms text nodes inside a React subtree so every standalone
 * single-letter conjunction (`a, i, o, u, w, z`) is bound with `\u00A0` to the
 * following word or inline sibling element.
 */
export function formatPolishReactNode(node: React.ReactNode): React.ReactNode {
  if (node === null || node === undefined || typeof node === 'boolean' || typeof node === 'number') {
    return node;
  }

  if (typeof node === 'string') {
    return bindPolishOrphans(node);
  }

  if (Array.isArray(node)) {
    let changed = false;
    const mapped = node.map((child, idx) => {
      let nextChild = formatPolishReactNode(child);
      if (typeof nextChild === 'string' && TRAILING_POLISH_ORPHAN_REGEX.test(nextChild)) {
        for (let j = idx + 1; j < node.length; j += 1) {
          const sibling = node[j];
          if (sibling === null || sibling === undefined || typeof sibling === 'boolean') {
            continue;
          }
          if (typeof sibling === 'string' && sibling.length === 0) {
            continue;
          }
          if (isInlineFollowableSibling(sibling)) {
            nextChild = nextChild.replace(TRAILING_POLISH_ORPHAN_REGEX, '$1\u00A0');
          }
          break;
        }
      }
      if (nextChild !== child) {
        changed = true;
      }
      return nextChild;
    });
    return changed ? mapped : node;
  }

  if (React.isValidElement<{ children?: React.ReactNode }>(node)) {
    if (typeof node.type === 'string' && SKIP_ELEMENT_TYPES.has(node.type)) {
      return node;
    }
    const { children } = node.props;
    if (children === undefined || children === null) {
      return node;
    }
    const nextChildren = formatPolishReactNode(children);
    if (nextChildren === children) {
      return node;
    }
    if (Array.isArray(nextChildren)) {
      return React.cloneElement(node, undefined, ...nextChildren);
    }
    return React.cloneElement(node, undefined, nextChildren);
  }

  return node;
}
