import { Formats } from "../../figures";
import { tableStyles } from "../../look";
import { WORDING } from "../wording";
import { linesOnWindow } from "./sentences";
import styles from "./table-of-windows.module.css";
import { ModelAutoCompact } from "@claude-lens/contract";

const HEADS: string[] = [WORDING.model, WORDING.contextWindow, WORDING.autoCompactWindow, WORDING.setBy];

/** What the table needs from the part of the page that it stands in. */
export interface TableOfWindowsProps {
  /** The models, one in each row. */
  models: ModelAutoCompact[];
  /** Writes the figures. */
  formats: Formats;
}

interface RowProps {
  model: ModelAutoCompact;
  formats: Formats;
}

/**
 * The windows of each model and what sets them. In a narrow place, the name of a model and what sets its window share a line,
 * with the two windows below it. The roles are written out, because a browser forgets them for a table laid out like this.
 */
export function TableOfWindows({ models, formats }: TableOfWindowsProps): React.ReactElement {
  return (
    <div className={styles.place}>
      <table role="table" className={`${tableStyles.table} ${styles.table}`}>
        <thead role="rowgroup">
          <tr role="row">
            {HEADS.map((head: string): React.ReactElement => (
              <th key={head} scope="col" role="columnheader">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {models.map((model: ModelAutoCompact): React.ReactElement => (
            <Row key={`${model.id} ${model.hasSuffix}`} model={model} formats={formats} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Row({ model, formats }: RowProps): React.ReactElement {
  const { name, hasSuffix, contextWindowInTokens, source }: ModelAutoCompact = model;

  return (
    <tr role="row">
      <th scope="row" role="rowheader">
        {hasSuffix ? WORDING.withSuffix(name) : name}
      </th>
      <td role="cell">{formats.count(contextWindowInTokens)}</td>
      <td role="cell">{windowOf(model, formats)}</td>
      <td role="cell">
        {WORDING.sources[source]}
        {linesOnWindow(model, formats).map((line: string): React.ReactElement => (
          <div key={line} className={styles.line}>
            {line}
          </div>
        ))}
      </td>
    </tr>
  );
}

function windowOf({ windowInTokens, source }: ModelAutoCompact, formats: Formats): string {
  if (source === "off") {
    return WORDING.off;
  }

  return windowInTokens === null ? WORDING.notKnown : formats.count(windowInTokens);
}
