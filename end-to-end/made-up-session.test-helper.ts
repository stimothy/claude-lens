import { appendFileSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** A model with a price: a call of {@link MadeUpSession} costs 4 dollars with it. */
export const MODEL_WITH_A_PRICE = "claude-opus-5-6";

/** A model that claude-lens has no price for. */
export const MODEL_WITHOUT_A_PRICE = "claude-unknown-9";

const FOLDER = "/home/ada/bakery";

/** A row of a transcript, before it is written as a line. */
type Row = Record<string, unknown>;

/** A made-up session below a home folder, which leaves on the disk what Claude Code leaves there. */
export class MadeUpSession {
  /** Names the session, also in the address of its page. */
  readonly id: string;

  private readonly claudeFolder: string;
  private readonly transcript: string;
  private lastRow: string | null = null;
  private rows = 0;

  /** Begins the transcript of the session with its title. The number tells it from the other sessions of a test. */
  constructor(homeFolder: string, number: number, title: string) {
    this.id = `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;
    this.claudeFolder = join(homeFolder, ".claude");
    const project: string = join(this.claudeFolder, "projects", FOLDER.replaceAll("/", "-"));
    mkdirSync(project, { recursive: true });
    this.transcript = join(project, `${this.id}.jsonl`);
    this.write([{ type: "custom-title", sessionId: this.id, customTitle: title }]);
  }

  /**
   * Adds a prompt and its answered call for each model. They are written at once, so that the server never finds only a
   * part of them.
   */
  addCalls(...models: string[]): void {
    this.write(models.flatMap((model: string): Row[] => [this.prompt(), this.call(model, 0)]));
  }

  /** Does the same with calls that each searched the web once, whose charge claude-lens does not know. */
  addCallsWithWebSearches(...models: string[]): void {
    this.write(models.flatMap((model: string): Row[] => [this.prompt(), this.call(model, 1)]));
  }

  /** Removes the transcript, as Claude Code does with an old one. */
  removeTranscript(): void {
    rmSync(this.transcript);
  }

  /** Marks the session as one that runs, for as long as the process of the test lives. */
  begin(): void {
    mkdirSync(join(this.claudeFolder, "sessions"), { recursive: true });
    writeFileSync(this.mark, JSON.stringify({ sessionId: this.id }));
  }

  /** Takes the mark away again. */
  end(): void {
    rmSync(this.mark);
  }

  private get mark(): string {
    return join(this.claudeFolder, "sessions", `${process.pid}.json`);
  }

  private write(rows: Row[]): void {
    appendFileSync(this.transcript, rows.map((row: Row): string => `${JSON.stringify(row)}\n`).join(""));
  }

  private prompt(): Row {
    return {
      ...this.nextInConversation(),
      type: "user",
      message: { role: "user", content: "Bake a dozen rolls." },
    };
  }

  private call(model: string, webSearches: number): Row {
    const row: Row = this.nextInConversation();

    return {
      ...row,
      type: "assistant",
      requestId: `request of ${String(row.uuid)}`,
      message: {
        id: `message of ${String(row.uuid)}`,
        type: "message",
        role: "assistant",
        model,
        content: [{ type: "text", text: "The oven is warm." }],
        stop_reason: "end_turn",
        usage: {
          input_tokens: 1_000_000,
          output_tokens: 0,
          cache_read_input_tokens: 0,
          cache_creation_input_tokens: 0,
          cache_creation: { ephemeral_5m_input_tokens: 0, ephemeral_1h_input_tokens: 0 },
          server_tool_use: { web_search_requests: webSearches },
          service_tier: "standard",
          inference_geo: "global",
          speed: "standard",
        },
      },
    };
  }

  /** The fields of every row of the conversation. Each names the row before it, and comes a minute later. */
  private nextInConversation(): Row {
    this.rows += 1;
    const before: string | null = this.lastRow;
    this.lastRow = `${this.id} row ${this.rows}`;

    return {
      parentUuid: before,
      isSidechain: false,
      uuid: this.lastRow,
      timestamp: new Date(Date.UTC(2026, 0, 15, 10, this.rows)).toISOString(),
      cwd: FOLDER,
      sessionId: this.id,
      version: "2.1.358",
    };
  }
}
