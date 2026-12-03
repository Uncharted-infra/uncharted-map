import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { serverSecretNames } from "../src/lib/env/server.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const serverModule = resolve(root, "src/lib/env/server");
const secretPublicName = /SECRET|SERVICE_ROLE|TOKEN|PRIVATE|PASSWORD/i;
const serverSecretName = new RegExp(`\\b(?:${[...serverSecretNames, "STAGING_DB_URL", "PGPASSWORD"].join("|")})\\b`, "g");
const files = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
  cwd: root,
  encoding: "utf8",
}).split("\0").filter(Boolean);

function importsServerEnv(source) {
  function matches(node) {
    if (!node || !ts.isStringLiteralLike(node)) return false;
    const specifier = node.text.replace(/\.[cm]?[jt]sx?$/, "");
    if (specifier.startsWith("@/")) return resolve(root, "src", specifier.slice(2)) === serverModule;
    if (specifier.startsWith(".")) return resolve(dirname(source.fileName), specifier) === serverModule;
    return false;
  }

  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
      if (matches(node.moduleSpecifier)) return true;
    }
    if (ts.isExternalModuleReference(node) && matches(node.expression)) return true;
    if (ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
         (ts.isIdentifier(node.expression) && node.expression.text === "require")) &&
        matches(node.arguments[0])) return true;
    return ts.forEachChild(node, visit);
  }

  return Boolean(visit(source));
}

const errors = [];
for (const file of new Set(files)) {
  const path = resolve(root, file);
  if (!existsSync(path) || !lstatSync(path).isFile()) continue;
  const bytes = readFileSync(path);
  if (bytes.includes(0)) continue;
  const content = bytes.toString("utf8");

  const publicNames = new Set(content.match(/\bNEXT_PUBLIC_[A-Za-z0-9_]+\b/g));
  for (const name of publicNames) {
    if (secretPublicName.test(name)) errors.push(`${file}: ${name} looks like a browser-exposed secret.`);
  }

  if (!/\.[cm]?[jt]sx?$/.test(file)) continue;
  const source = ts.createSourceFile(path, content, ts.ScriptTarget.Latest, true);
  const isClient = source.statements.some((statement) =>
    ts.isExpressionStatement(statement) &&
    ts.isStringLiteral(statement.expression) &&
    statement.expression.text === "use client");
  if (!isClient) continue;

  if (importsServerEnv(source)) errors.push(`${file}: Client code imports the server environment module.`);
  for (const name of new Set(content.match(serverSecretName))) {
    errors.push(`${file}: Client code references ${name}.`);
  }
}

if (errors.length) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
} else {
  console.log("Environment boundaries OK.");
}
