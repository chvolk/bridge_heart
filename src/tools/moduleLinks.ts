import path from "node:path";
import type { SourceFile } from "typescript";

// Summarize direct declarations only, without invoking the project's compiler,
// reading dependencies, or exposing literal values and implementation bodies.
export async function publicSurface(file: string, body: string) {
  if (!scriptFile(file) || body.length > 96000) return [];
  const ts = await import("typescript");
  const source = ts.createSourceFile(file, body, ts.ScriptTarget.Latest, false);
  const summaries: string[] = [];
  for (const node of source.statements) {
    if (
      !ts.isFunctionDeclaration(node) ||
      !node.body ||
      !node.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    )
      continue;
    const name = node.modifiers.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword)
      ? "default"
      : node.name?.text;
    if (!name) continue;
    const params = node.parameters.map((p) => (ts.isIdentifier(p.name) ? p.name.text : "…"));
    const arrays = new Set<string>();
    const shapes = new Set<string>();
    for (const statement of node.body.statements) {
      if (ts.isVariableStatement(statement) && statement.declarationList.flags & ts.NodeFlags.Const) {
        for (const d of statement.declarationList.declarations)
          if (ts.isIdentifier(d.name) && d.initializer && ts.isArrayLiteralExpression(d.initializer))
            arrays.add(d.name.text);
      }
    }
    const visit = (child: import("typescript").Node): void => {
      if (ts.isFunctionLike(child)) return;
      if (!ts.isReturnStatement(child)) return ts.forEachChild(child, visit);
      const value = child.expression;
      if (value && (ts.isArrayLiteralExpression(value) || (ts.isIdentifier(value) && arrays.has(value.text))))
        shapes.add("array");
      else if (
        value &&
        ts.isObjectLiteralExpression(value) &&
        value.properties.every((p) => p.name && ts.isIdentifier(p.name))
      )
        shapes.add("object {" + value.properties.map((p) => p.name!.getText(source)).join(", ") + "}");
      else shapes.add("unknown");
    };
    visit(node.body);
    const shape = shapes.size === 1 && !shapes.has("unknown") ? [...shapes][0] : "";
    const asyncFn = node.modifiers.some((m) => m.kind === ts.SyntaxKind.AsyncKeyword);
    summaries.push(
      ((asyncFn ? "await " : "") + name + "(" + params.join(", ") + ")" + (shape ? " → " + shape : "")).slice(
        0,
        150,
      ),
    );
    if (summaries.length >= 10) break;
  }
  return summaries;
}

// Only compare direct ESM imports to modules in the supplied snapshot. Never
// load project config, plugins or code. A partial scan is advisory.
export const scriptFile = (s: string) => /\.(?:[cm]?[jt]sx?)$/i.test(s) && !/\.d\.ts$/.test(s);
export async function moduleLinks(files: ReadonlyMap<string, string>, root: string) {
  const findings: string[] = [];
  if (files.size < 2) return findings;
  const ts = await import("typescript");
  const parsed = new Map<string, { source: SourceFile; names: Set<string>; opaque: boolean }>();
  let bytes = 0;
  for (const [file, body] of files) {
    if (!scriptFile(file) || body.length > 96000 || bytes + body.length > 600000 || parsed.size >= 40)
      continue;
    bytes += body.length;
    try {
      const source = ts.createSourceFile(file, body, ts.ScriptTarget.Latest, false);
      const names = new Set<string>();
      let opaque = false;
      for (const node of source.statements) {
        if (ts.isExportDeclaration(node)) {
          if (!node.exportClause || !ts.isNamedExports(node.exportClause)) {
            opaque = true;
            continue;
          }
          if (!node.isTypeOnly)
            for (const e of node.exportClause.elements) if (!e.isTypeOnly) names.add(e.name.text);
        } else if (ts.isExportAssignment(node)) {
          if (node.isExportEquals) opaque = true;
          else names.add("default");
        } else if (
          ts.canHaveModifiers(node) &&
          ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
        ) {
          if (ts.getModifiers(node)?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword))
            names.add("default");
          else if (ts.isVariableStatement(node)) {
            for (const d of node.declarationList.declarations) {
              if (ts.isIdentifier(d.name)) names.add(d.name.text);
              else opaque = true;
            }
          } else if (
            (ts.isFunctionDeclaration(node) || ts.isClassDeclaration(node) || ts.isEnumDeclaration(node)) &&
            node.name
          )
            names.add(node.name.text);
          else opaque = true;
        }
      }
      parsed.set(file, { source, names, opaque });
    } catch {
      /* Leave unsupported syntax to the project's own checker. */
    }
  }
  for (const [file, { source }] of parsed)
    for (const node of source.statements) {
      if (!ts.isImportDeclaration(node) || !ts.isStringLiteral(node.moduleSpecifier)) continue;
      const clause = node.importClause,
        ref = node.moduleSpecifier.text;
      if (!clause || clause.isTypeOnly || !/^\.{1,2}\//.test(ref)) continue;
      const base = path.resolve(path.dirname(file), ref);
      const candidates = parsed.has(base)
        ? [base]
        : [...parsed.keys()].filter((f) => {
            const stem = f.replace(/\.[^.]+$/, "");
            return (
              stem === base ||
              stem === path.join(base, "index") ||
              (/\.js$/.test(base) && base.slice(0, -3) === stem)
            );
          });
      if (candidates.length !== 1) continue;
      const target = parsed.get(candidates[0])!;
      if (target.opaque || !target.names.size) continue;
      const required = clause.name ? ["default"] : [];
      if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const binding of clause.namedBindings.elements)
          if (!binding.isTypeOnly) required.push((binding.propertyName ?? binding.name).text);
      }
      for (const name of required)
        if (!target.names.has(name)) {
          const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
          findings.push(
            path.relative(root, file) +
              ":" +
              line +
              " imports " +
              JSON.stringify(name.slice(0, 70)) +
              " from " +
              path.relative(root, candidates[0]) +
              " but observed exports are " +
              JSON.stringify([...target.names].slice(0, 12)).slice(0, 200),
          );
          if (findings.length >= 6) return findings;
        }
    }
  return findings;
}
