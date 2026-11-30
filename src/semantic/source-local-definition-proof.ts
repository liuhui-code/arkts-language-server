import ts from "typescript"
import { sameResolvedPath } from "../project/path-identity.js"
import { lexicalReferenceProof } from "../core/types/lexical-reference-proof.js"

/** Definition qualification is separate from reference coverage. A parameter's
 * lexical declaration cannot be extended by another file, but a call through it
 * can contribute an external signature; the caller first checks value syntax. */
export function sourceLocalDefinitionProof(program: ts.Program, source: ts.SourceFile,
  token: ts.Identifier, definitions: readonly ts.DefinitionInfo[], checkpoint: () => void): boolean {
  const file = source.fileName
  if (lexicalReferenceProof(program, file, token.getStart(source), source.text, true, definitions, checkpoint)) return true
  checkpoint()
  const checker = program.getTypeChecker(), symbol = checker.getSymbolAtLocation(token)
  const declarations = symbol?.declarations
  if (declarations?.length !== 1) return false
  const declaration = declarations[0]
  if (declaration.getSourceFile() !== source) return false
  const parameter = ts.isParameter(declaration) && !declaration.modifiers?.length
    && ts.isFunctionLike(declaration.parent) && "body" in declaration.parent && !!declaration.parent.body
  const moduleVariable = ts.isVariableDeclaration(declaration) && ts.isIdentifier(declaration.name)
    && ts.isVariableDeclarationList(declaration.parent) && !!(declaration.parent.flags & ts.NodeFlags.BlockScoped)
    && ts.isVariableStatement(declaration.parent.parent) && !declaration.parent.parent.modifiers?.length
    && declaration.parent.parent.parent === source && ts.isExternalModule(source)
    && !source.statements.some(statement => ts.isExportAssignment(statement))
    && !exported(checker, source, symbol!, checkpoint)
  if ((!parameter && !moduleVariable) || !declaration.name || !ts.isIdentifier(declaration.name)) return false
  return definitions.length === 1 && sameResolvedPath(definitions[0].fileName, file)
    && definitions[0].textSpan.start === declaration.name.getStart(source)
    && definitions[0].textSpan.length === declaration.name.end - declaration.name.getStart(source)
}

/** Named module augmentation can merge even an exported const's type/value
 * symbol. Check aliases as well as declaration modifiers; globals stay outside
 * this profile. Default/export= expressions conservatively use the full route. */
function exported(checker: ts.TypeChecker, source: ts.SourceFile, symbol: ts.Symbol, checkpoint: () => void): boolean {
  const module = checker.getSymbolAtLocation(source)
  if (!module) return true
  return checker.getExportsOfModule(module).some(candidate => {
    checkpoint()
    return candidate === symbol || !!(candidate.flags & ts.SymbolFlags.Alias) && checker.getAliasedSymbol(candidate) === symbol
  })
}
