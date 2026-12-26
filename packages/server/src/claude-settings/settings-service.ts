import { ModelCatalog } from "../pricing";
import { FieldsReading, NOTHING_SET, readAutoCompactFields } from "./auto-compact/auto-compact-fields";
import { modelWindows, modelWindowsWithoutSettings, switchesThatTurnOff } from "./auto-compact/model-windows";
import { HistoryFiles } from "./files/history-files";
import { SettingsFile, SettingsFileReading } from "./files/settings-file";
import { AutoCompactOverview, HistorySize, ModelAutoCompact, SettingsOverview } from "@claude-lens/contract";

/** What the service is connected to. */
export interface SettingsConnections {
  /** The settings file that Claude Code keeps for the user. */
  settingsFile: SettingsFile;
  /** Tells how large the history is. */
  historyFiles: HistoryFiles;
  /** The models, with what Claude Code does when nothing is set. */
  catalog: ModelCatalog;
}

/** Tells what the settings of Claude Code say of auto-compact, and how large the history is. It remembers and changes nothing. */
export class SettingsService {
  private readonly connections: SettingsConnections;

  /** Takes the files to look at. */
  constructor(connections: SettingsConnections) {
    this.connections = connections;
  }

  /** Looks at the files anew. One that cannot be read is told as such, and everything else is told all the same. */
  async overview(): Promise<SettingsOverview> {
    const [reading, history]: [SettingsFileReading, HistorySize] = await Promise.all([
      this.connections.settingsFile.read(),
      this.connections.historyFiles.size(),
    ]);

    return { autoCompact: this.autoCompactBy(reading), history };
  }

  private autoCompactBy(reading: SettingsFileReading): AutoCompactOverview {
    const { catalog }: SettingsConnections = this.connections;
    const { file, fields }: Pick<AutoCompactOverview, "file"> & Pick<FieldsReading, "fields"> =
      reading.state === "read"
        ? readAutoCompactFields(reading.text, catalog)
        : { file: reading.state, fields: NOTHING_SET };
    const models: ModelAutoCompact[] = modelWindows(catalog, fields);

    return {
      file,
      valuesNotUnderstood: fields.valuesNotUnderstood,
      unknownModels: fields.unknownModels,
      turnedOffBy: switchesThatTurnOff(fields),
      isExtendedContextOff: fields.variables.isExtendedContextDisabled === true,
      percentageOfWindow: fields.variables.percentage,
      assumedContextWindowInTokens: fields.variables.contextWindow,
      models: file === "unreadable" || file === "doubtful" ? modelWindowsWithoutSettings(models) : models,
    };
  }
}
