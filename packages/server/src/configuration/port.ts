/**
 * The ports at which a browser opens no page, because another service is known to use them. They are the "bad ports" of the
 * Fetch standard, https://fetch.spec.whatwg.org/#bad-port, without those below the lowest one that is allowed here.
 */
export const REFUSED_BY_BROWSERS: readonly number[] = [
  1719, 1720, 1723, 2049, 3659, 4045, 4190, 5060, 5061, 6000, 6566, 6665, 6666, 6667, 6668, 6669, 6679, 6697, 10080,
];

// Below lie the ports that only an administrator may use on some systems.
const LOWEST_PORT = 1024;
const HIGHEST_PORT = 65535;

/** A port that a person has chosen, or what is wrong with it, in words that go on after the name of the setting or option. */
export type CheckedPort = { port: number; problem: null } | { port: null; problem: string };

/** Checks a port that a person has chosen for the server, in the settings or for one start. */
export function checkPort(port: unknown): CheckedPort {
  if (typeof port !== "number" || !Number.isInteger(port) || port < LOWEST_PORT || port > HIGHEST_PORT) {
    return { port: null, problem: `has to be a whole number from ${LOWEST_PORT} to ${HIGHEST_PORT}` };
  }
  if (REFUSED_BY_BROWSERS.includes(port)) {
    return { port: null, problem: `cannot be ${port}, because browsers open no page at that port` };
  }

  return { port, problem: null };
}
