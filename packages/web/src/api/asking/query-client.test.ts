import { DefaultOptions } from "@tanstack/react-query";
import { expect, test } from "vitest";

import { createQueryClient } from "./query-client";

test("the library asks only when something is shown, and leaves every other reason to the gate", (): void => {
  const { queries, mutations }: DefaultOptions = createQueryClient().getDefaultOptions();

  expect(queries).toEqual({
    networkMode: "always",
    refetchOnMount: "always",
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: Infinity,
  });
  expect(mutations).toEqual({ networkMode: "always", retry: false });
});
