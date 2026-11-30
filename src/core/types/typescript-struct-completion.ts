import ts from "typescript"

export function arktsStructThisCompletionEntries(
  service: ts.LanguageService,
  filePath: string,
  offset: number,
  entries: readonly ts.CompletionEntry[],
): readonly ts.CompletionEntry[] {
  const sourceFile = service.getProgram()?.getSourceFile(filePath)
  if (!sourceFile) return entries
  let owner: ts.StructDeclaration | undefined
  const visit = (node: ts.Node, enclosing: ts.StructDeclaration | undefined): void => {
    if (owner) return
    const current = ts.isStructDeclaration(node) ? node : enclosing
    if (
      ts.isPropertyAccessExpression(node)
      && node.expression.kind === ts.SyntaxKind.ThisKeyword
      && offset >= node.expression.end
      && offset <= node.end
    ) {
      owner = current
      return
    }
    ts.forEachChild(node, (child) => visit(child, current))
  }
  visit(sourceFile, undefined)
  if (!owner) return entries
  const existing = new Map(entries.map((entry) => [entry.name, entry]))
  const promoted = new Set<string>()
  const sortText = entries[0]?.sortText ?? "0"
  const additions: ts.CompletionEntry[] = []
  for (const member of owner.members) {
    const name = member.name && (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name))
      ? member.name.text
      : undefined
    if (!name || promoted.has(name)) continue
    let kind: ts.ScriptElementKind | undefined
    if (ts.isMethodDeclaration(member)) kind = ts.ScriptElementKind.memberFunctionElement
    else if (ts.isGetAccessorDeclaration(member)) kind = ts.ScriptElementKind.memberGetAccessorElement
    else if (ts.isSetAccessorDeclaration(member)) kind = ts.ScriptElementKind.memberSetAccessorElement
    else if (ts.isPropertyDeclaration(member)) kind = ts.ScriptElementKind.memberVariableElement
    if (!kind) continue
    additions.push(existing.get(name) ?? { name, kind, kindModifiers: "", sortText })
    promoted.add(name)
  }
  return additions.length > 0 ? additions : entries
}
