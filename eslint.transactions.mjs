// The rule that keeps transactions in the topic database, as docs/design/0004-workspace-and-checks.md describes it.

// SQL is written in capitals, and so is this. A text such as "end" is also the name of an event.
const BEGINS_OR_ENDS_A_TRANSACTION = /(^|;)\s*(BEGIN|COMMIT|END|RELEASE|ROLLBACK|SAVEPOINT)\b/;

const noOwnTransaction = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      ownTransaction: "Write to the database with inWriteTransaction, because a plain BEGIN does not wait for a lock.",
    },
  },
  create(context) {
    const refuse = (node, text) => {
      if (BEGINS_OR_ENDS_A_TRANSACTION.test(text)) {
        context.report({ node, messageId: "ownTransaction" });
      }
    };

    return {
      Literal: (node) => refuse(node, String(node.value)),
      TemplateElement: (node) => refuse(node, node.value.cooked ?? ""),
    };
  },
};

/** Refuses SQL text that begins or ends a transaction, everywhere but in the topic `database`. */
export const transactionRules = {
  files: ["packages/*/src/**/*.{ts,tsx}"],
  ignores: ["packages/server/src/database/**"],
  plugins: { "claude-lens": { rules: { "no-own-transaction": noOwnTransaction } } },
  rules: { "claude-lens/no-own-transaction": "error" },
};
