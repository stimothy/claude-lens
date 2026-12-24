/** Makes the text of the small file that Claude Code keeps beside the transcript of an agent. */
export function agentFileContent(changes: Readonly<Record<string, unknown>> = {}): string {
  return JSON.stringify({
    agentType: "baker",
    description: "Count sacks",
    effort: "high",
    finished: true,
    isBuiltIn: false,
    launchedOnNamedModel: true,
    model: "claude-example-1",
    pickedEffortModel: "claude-example-1",
    requestNonInteractive: false,
    requestShape: "made-up-shape",
    spawnDepth: 1,
    toolUseId: "toolu_made_up_1",
    ...changes,
  });
}
