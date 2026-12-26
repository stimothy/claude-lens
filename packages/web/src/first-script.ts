// The build puts this file into the head of the page as a script of its own, which runs before anything is painted. If
// the browser refuses its storage, the script fails alone: the page starts in the theme of the system. It also has the page
// follow a choice of another page from the start, because one that is made while the app loads would otherwise be missed.
import { LocalStorageThemeChoices } from "./theme/local-storage-theme-choices";
import { followSavedChoice } from "./theme/theme-choice";

followSavedChoice(document.documentElement, new LocalStorageThemeChoices());
