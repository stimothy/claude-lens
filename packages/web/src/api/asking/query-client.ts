import { QueryClient } from "@tanstack/react-query";

/**
 * Makes the client of TanStack Query that holds the answers of the server. The library asks when something begins to be
 * shown, and every other request goes through the `RequestGate`. No answer grows old by itself, and nothing is asked again
 * because a window has the focus or the computer is online again: the server runs on this computer, online or not.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        networkMode: "always",
        refetchOnMount: "always",
        refetchOnReconnect: false,
        refetchOnWindowFocus: false,
        retry: false,
        staleTime: Infinity,
      },
      mutations: { networkMode: "always", retry: false },
    },
  });
}
