/** Every text about the connection to the server and the stop. This is the one place to change them. */
export const WORDING = {
  // The command stands inside each notice, and the page shows it as code.
  lost: {
    beforeCommand:
      "This page gets no updates at the moment, so what it shows can be out of date. If claude-lens was stopped, start it again with ",
    afterCommand: ". If its address stays the same, this page then goes on by itself.",
  },
  stopped: { beforeCommand: "claude-lens has stopped. Start it again with ", afterCommand: "." },
  startCommand: "claude-lens start",

  stop: "Stop claude-lens",
  question: "Stop claude-lens?",
  consequence: "Until it is started again, no page shows anything new, and sessions are not read.",
  confirm: "Stop",
  keepRunning: "Keep running",
  noAnswer: "claude-lens gave no answer. It may have stopped already.",
  notStopped: "claude-lens could not be stopped. Stop it where it was started.",
} as const;
