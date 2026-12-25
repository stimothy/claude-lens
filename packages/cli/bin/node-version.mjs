/** The versions of Node.js that can run claude-lens, which `engines` in the package.json of the project names too. */
export const NEEDED_NODE_IN_WORDS = "Node.js 24.15 or later, but not 25";

/**
 * Tells whether a version of Node.js is one of these.
 *
 * @param {string} version - The version, such as `24.15.0`.
 * @returns {boolean} Whether claude-lens can run with it.
 */
export function isSupported(version) {
  const [major, minor] = version.split(".").map(Number);

  return (major === 24 && minor >= 15) || major >= 26;
}
