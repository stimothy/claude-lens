import { SessionRepository } from "./session-repository";
import { SessionService } from "./session-service";

/** Makes the service that saves, for a test in which nobody asks for figures. */
export function savingService(history: SessionRepository): SessionService {
  return new SessionService(history, { noteChanges: (): void => undefined });
}
