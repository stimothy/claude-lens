/** What the server answers when it agrees to stop. It says so before the stop begins. */
export interface StopAnswer {
  /** Always the same, because a server that does not agree answers with an error. */
  stopping: true;
}
