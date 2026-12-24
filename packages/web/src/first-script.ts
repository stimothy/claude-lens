// The build puts this file into the head of the page as a script of its own, which runs before anything is painted. If
// the browser refuses its storage, the script fails alone: the page starts in the theme of the system.
import { LocalStorageThemeChoices } from "./theme/local-storage-theme-choices";
import { showSavedChoice } from "./theme/theme-choice";

showSavedChoice(document.documentElement, new LocalStorageThemeChoices());
