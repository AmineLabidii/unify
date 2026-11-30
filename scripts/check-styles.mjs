#!/usr/bin/env node
/**
 * Fails when a JSX element has a className and a style written as an array.
 *
 * Why: on web, NativeWind (react-native-css-interop 0.2) turns className into a style entry and
 * pushes it into the element's style array in place. The React Compiler (app.json
 * "reactCompiler": true) keeps that array between renders while its inputs stay the same, so
 * every render adds the classes again and the ones from earlier renders never leave. A selected
 * day keeps its ring after another is picked, a label keeps its old colour, an input's style
 * array grows with every keystroke. A single style object is safe: css-interop wraps it in a new
 * array instead. Write one object, or StyleSheet.flatten([...]).
 *
 * Usage: npm run check:styles
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';

const root = new URL('..', import.meta.url).pathname;
const src = join(root, 'src');

function* files(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* files(path);
    else if (name.endsWith('.tsx')) yield path;
  }
}

/** The expression inside style={…}, unwrapped from parentheses and `as` casts. */
function unwrap(expression) {
  let node = expression;
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node))) {
    node = node.expression;
  }
  return node;
}

const problems = [];
for (const path of files(src)) {
  const text = readFileSync(path, 'utf8');
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const visit = (node) => {
    if (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) {
      const attributes = node.attributes.properties.filter(ts.isJsxAttribute);
      const named = (name) => attributes.find((attribute) => attribute.name.getText(source) === name);
      const className = named('className');
      const style = named('style');
      const value = style?.initializer && ts.isJsxExpression(style.initializer) ? unwrap(style.initializer.expression) : null;
      if (className && value && ts.isArrayLiteralExpression(value)) {
        const { line } = source.getLineAndCharacterOfPosition(style.getStart(source));
        problems.push(`${relative(root, path)}:${line + 1}  <${node.tagName.getText(source)}> has a className and a style array`);
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(
    `\n${problems.length} element(s) mix className with a style array. On web the classes pile up in the ` +
      'memoised array (see the comment at the top of scripts/check-styles.mjs). Pass one object, or StyleSheet.flatten([...]).',
  );
  process.exit(1);
}
console.log('check:styles: no element mixes className with a style array.');
