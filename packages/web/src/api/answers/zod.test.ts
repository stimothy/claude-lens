import { afterEach, expect, Mock, test, vi } from "vitest";

afterEach((): void => {
  vi.unstubAllGlobals();
});

// The content security policy of the page refuses code that is made while it runs and reports each attempt. Zod makes an
// attempt with its first schema, so the setting has to come before every one of them.
test("no answer is checked with code that is made while the page runs", async (): Promise<void> => {
  const made: Mock<() => void> = vi.fn<() => void>();
  const counting: ProxyHandler<FunctionConstructor> = {
    apply: (target: FunctionConstructor, _: unknown, args: string[]): unknown => {
      made();

      return Reflect.apply(target, undefined, args);
    },
    construct: (target: FunctionConstructor, args: string[]): object => {
      made();

      return Reflect.construct(target, args);
    },
  };
  vi.stubGlobal("Function", new Proxy(Function, counting));

  const answers: typeof import("./session-list-schema") = await import("./session-list-schema");
  const { success }: { success: boolean } = answers.SESSION_LIST.safeParse({ sessions: [], next: null });

  expect(success).toBe(true);
  expect(made).not.toHaveBeenCalled();
});
