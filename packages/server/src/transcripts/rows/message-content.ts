import { z } from "zod";

const CONTENT_BLOCK: z.ZodType<ContentBlock> = z.object({ type: z.string(), text: z.string().optional() });

/** Checks the content of a message or of a tool result, which is a text or a list of blocks. */
export const MESSAGE_CONTENT: z.ZodType<MessageContent> = z.union([z.string(), z.array(CONTENT_BLOCK)]);

/** What a message or the result of a tool holds. */
export type MessageContent = string | ContentBlock[];

/** One part of a message or of the result of a tool. */
export interface ContentBlock {
  /** What the block is, such as `text` or `image`. */
  type: string;
  /** The text of a block of the type `text`. */
  text?: string;
}

/** Collects every text of a content. A block of another type gives none, even if it has a field with that name. */
export function textParts(content: MessageContent): string[] {
  if (typeof content === "string") {
    return [content];
  }

  return content.filter(isText).map((block: ContentBlock): string => block.text ?? "");
}

/** Tells whether a block of the type `text` lacks its text, which {@link textParts} then gives as an empty one. */
export function isTextMissing(content: MessageContent): boolean {
  return (
    typeof content !== "string" &&
    content.some((block: ContentBlock): boolean => isText(block) && block.text === undefined)
  );
}

/** Collects the types of the blocks that are not of the type `text`, once for each block. */
export function otherTypes(content: MessageContent): string[] {
  return typeof content === "string"
    ? []
    : content.filter((block: ContentBlock): boolean => !isText(block)).map((block: ContentBlock): string => block.type);
}

function isText(block: ContentBlock): boolean {
  return block.type === "text";
}
