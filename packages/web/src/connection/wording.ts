/** Every text about the connection to the server and the stop. This is the one place to change them. */
export const WORDING = {
  // Each notice is one line below the bar at the top, so it is short. The command stands inside it, and the page shows it as
  // code.
  lost: {
    beforeCommand: "No updates, so this page can be out of date. If claude-lens was stopped, start it again with ",
    afterCommand: ". At the same address, this page then goes on by itself.",
  },
  stopped: { beforeCommand: "claude-lens has stopped. Start it again with ", afterCommand: "." },
  startCommand: "claude-lens start",

  stop: "Stop claude-lens",
  // Stands beside the icon of the button, where there is room for it.
  stopWord: "Stop",
  question: "Stop claude-lens?",
  consequence: "Until it is started again, no page shows anything new, and sessions are not read.",
  confirm: "Stop",
  keepRunning: "Keep running",
  noAnswer: "claude-lens gave no answer. It may have stopped already.",
  notStopped: "claude-lens could not be stopped. Stop it where it was started.",
} as const;
