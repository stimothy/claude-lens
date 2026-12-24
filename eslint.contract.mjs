// Keeps the package that the server and the web app share to types, as docs/design/0004-workspace-and-checks.md describes.

const ONLY_TYPES =
  "The contract package holds only types, such as an interface or a union of texts: a value that both sides need reaches the web app through the API.";

const TYPE_DECLARATION = "/^TS(Interface|TypeAlias)Declaration$/";

// Everything that a file may hold at its top. An import without a name is left out, because it runs the other file, and
// so is an export that does not say type, because it stays in the JavaScript.
const HOLDS_NO_VALUE = [
  `[type=${TYPE_DECLARATION}]`,
  `ExportNamedDeclaration[declaration.type=${TYPE_DECLARATION}]`,
  "ExportNamedDeclaration[declaration=null][exportKind=type]",
  "ExportAllDeclaration[exportKind=type]",
  "ImportDeclaration[specifiers.length>0]",
].join(", ");

/** Selectors for no-restricted-syntax, for the files of the package contract. */
export const onlyTypes = [{ selector: `Program > :not(${HOLDS_NO_VALUE})`, message: ONLY_TYPES }];
