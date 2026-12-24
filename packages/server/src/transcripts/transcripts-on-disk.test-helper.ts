import { NodeTranscriptFiles } from "./following/files/node-transcript-files";
import { TranscriptFiles } from "./following/files/transcript-files";

/**
 * Reaches the transcripts below a folder on the disk as on a platform that is not watched, so that a test does not depend
 * on when the system tells of a change.
 */
export function transcriptsOnDisk(root: string): TranscriptFiles {
  return new NodeTranscriptFiles(root, "linux");
}
