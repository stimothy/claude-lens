import { Link } from "react-router";

import { WORDING } from "./wording";

/** The address of the page that says what the two main figures mean. */
export const ADDRESS_OF_MEANING = "/figures";

/** Leads to what BITE and Cost mean, for whoever sees these figures and does not know them. */
export function MeaningLink(): React.ReactElement {
  return <Link to={ADDRESS_OF_MEANING}>{WORDING.title}</Link>;
}

/** Leads to the same page, for whoever sees fewer calls than expected. It names the part that says which calls count. */
export function CountedCallsLink(): React.ReactElement {
  return <Link to={ADDRESS_OF_MEANING}>{WORDING.calls}</Link>;
}
