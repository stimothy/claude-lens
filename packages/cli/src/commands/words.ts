import { FoundServer } from "../running-server";
import { ServerFile } from "@claude-lens/server";

/** Writes a time as the clock of the user shows it, such as `2026-12-24 13:20`. */
export function localTime(time: string): string {
  const date = new Date(time);
  const [year, month, day, hours, minutes]: string[] = [
    date.getFullYear(),
    date.getMonth() + 1,
    date.getDate(),
    date.getHours(),
    date.getMinutes(),
  ].map((part: number): string => String(part).padStart(2, "0"));

  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

/** Writes the address at which a browser on this computer finds a server. */
export function addressOf({ port }: ServerFile): string {
  return `http://127.0.0.1:${port}`;
}

/** Tells which build a server runs, and what to do when it is not the one that a start would run now. */
export function buildOf({ health }: FoundServer, buildIdOnDisk: string | null): string {
  const build: string = health.build ?? "none";

  return health.build === buildIdOnDisk
    ? `${build}, the one on this disk`
    : `${build}, but the one on this disk is ${buildIdOnDisk ?? "none"}. Stop claude-lens and start it again to run it.`;
}

/** Tells whoever wants to start a server that it is there already. */
export function alreadyRuns({ file }: FoundServer): string {
  return `claude-lens already runs on ${addressOf(file)} (process ${file.processId}, since ${localTime(file.startedAt)}).`;
}

/** Warns of a server that runs another build than the one that a start would run now. Gives nothing when it is the same. */
export function warningsOfBuild(found: FoundServer, buildIdOnDisk: string | null): string[] {
  return found.health.build === buildIdOnDisk ? [] : [`It runs the build ${buildOf(found, buildIdOnDisk)}`];
}

/** Tells of a server whose process is there but that gives no answer. */
export function silenceOf({ processId, startedAt }: ServerFile): string {
  return (
    `A claude-lens server was started on ${localTime(startedAt)} as process ${processId}, but it does not answer. ` +
    "It may still be starting or stopping, so try again in a moment. " +
    "If it stays silent, look at that process before you end it yourself."
  );
}
