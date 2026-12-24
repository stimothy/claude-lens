import { FileContent, readBuiltFiles } from "../build/built-files";
import { WebAppMissingError } from "./web-app-missing-error";

/** The path of the one page that the web app consists of. */
export const PAGE_PATH = "/index.html";

const POLICY = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/;
// The build writes a quote in the policy as an escape. Whatever else a header cannot hold as it stands is refused.
const ESCAPED_QUOTE = /&#39;/g;
const READABLE_POLICY = /^[^&]+$/;
const NAMED_FILE = /\s(?:src|href)="([^"?#]*)[^"]*"/g;

/** The built web app, held in memory so that no request reaches the disk. */
export interface WebApp {
  /** Every file of the build, by the path under which it is asked for, such as `/assets/index.css`. */
  files: Map<string, FileContent>;
  /** The content security policy that the page carries, which says what it may load. */
  policy: string;
}

/**
 * Reads the build of the web app. A link in its folder is left out.
 *
 * @throws {@link WebAppMissingError} if the folder, the page, the policy in it or a file that the page names is missing,
 * as while a build is being written.
 */
export function readWebApp(folder: string): WebApp {
  const files: Map<string, FileContent> = filesIn(folder);
  const page: FileContent | undefined = files.get(PAGE_PATH);
  if (page === undefined) {
    throw new WebAppMissingError(`The build of the web app in ${folder} has no index.html.`);
  }
  const html: string = new TextDecoder().decode(page);
  for (const [, path = ""] of html.matchAll(NAMED_FILE)) {
    if (!files.has(path)) {
      throw new WebAppMissingError(`The build of the web app in ${folder} lacks ${path}, which its page names.`);
    }
  }
  const policy: string = POLICY.exec(html)?.[1]?.replace(ESCAPED_QUOTE, "'") ?? "";
  if (!READABLE_POLICY.test(policy)) {
    throw new WebAppMissingError(`The page of the web app in ${folder} has no content security policy.`);
  }

  return { files, policy };
}

function filesIn(folder: string): Map<string, FileContent> {
  try {
    return readBuiltFiles(folder);
  } catch (error: unknown) {
    throw new WebAppMissingError(`The build of the web app in ${folder} cannot be read.`, { cause: error });
  }
}
