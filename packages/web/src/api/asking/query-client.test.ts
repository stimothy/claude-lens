import { DefaultOptions } from "@tanstack/react-query";
import { expect, test } from "vitest";

import { createQueryClient } from "./query-client";

test("the library holds every answer for good, and asks only when something begins to be shown", (): void => {
  const { queries, mutations }: DefaultOptions = createQueryClient().getDefaultOptions();

  expect(queries).toEqual({
    gcTime: Infinity,
    networkMode: "always",
    refetchOnMount: "always",
    refetchOnReconnect: false,
    refetchOnWindowFocus: false,
    retry: false,
    staleTime: Infinity,
  });
  expect(mutations).toEqual({ networkMode: "always", retry: false });
});
