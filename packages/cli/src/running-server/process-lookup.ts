// There is no such process, or it belongs to another user.
const NOT_OURS: unknown[] = ["ESRCH", "EPERM"];

/**
 * Tells whether a process of this user has the ID. It sends the signal 0, which reaches no process and only asks the system.
 *
 * @throws An error of the system that says neither yes nor no.
 */
export function isAlive(processId: number): boolean {
  try {
    process.kill(processId, 0);

    return true;
  } catch (error: unknown) {
    if (error instanceof Error && "code" in error && NOT_OURS.includes(error.code)) {
      return false;
    }

    throw error;
  }
}
