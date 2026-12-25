/** Names every path to a value inside another one, such as "sessions.0.usage.bite". */
export function pathsIn(value: unknown): string[] {
  if (typeof value !== "object" || value === null) {
    return [];
  }

  return Object.entries(value).flatMap(([key, inner]: [string, unknown]): string[] => [
    ...(Array.isArray(value) ? [] : [key]),
    ...pathsIn(inner).map((path: string): string => `${key}.${path}`),
  ]);
}

/** Copies an answer with another value at a path, so that no test breaks the answer of another one. */
export function withValueAt(answer: object, path: string, value: unknown): unknown {
  const copy: unknown = structuredClone(answer);
  const keys: string[] = path.split(".");
  const last: string | undefined = keys.pop();
  const holder: unknown = keys.reduce((inner: unknown, key: string): unknown => Reflect.get(Object(inner), key), copy);
  Reflect.set(Object(holder), last ?? "", value);

  return copy;
}
