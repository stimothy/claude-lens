import styles from "./choice-field.module.css";

/** What a field with a list needs from the part of the page that it stands in. */
export interface ChoiceFieldProps<Value extends string> {
  /** Says what is chosen. */
  label: string;
  /** What can be chosen, in the order of the list. */
  options: readonly Value[];
  /** How the list names each option. */
  optionLabels: Record<Value, string>;
  /** The option that is chosen now. */
  value: Value;
  /** Takes another choice. The field shows it only once it comes back as the value. */
  onChoose: (value: Value) => void;
}

/** A label above a list, from which the user chooses one option. */
export function ChoiceField<Value extends string>(props: ChoiceFieldProps<Value>): React.ReactElement {
  const { label, options, optionLabels, value, onChoose }: ChoiceFieldProps<Value> = props;

  function chooseSelected(event: React.ChangeEvent<HTMLSelectElement>): void {
    const chosen: Value | undefined = options[event.target.selectedIndex];
    if (chosen !== undefined) {
      onChoose(chosen);
    }
  }

  return (
    <label className={styles.field}>
      {label}
      <select className={styles.list} value={value} onChange={chooseSelected}>
        {options.map((option: Value): React.ReactElement => (
          <option key={option} value={option}>
            {optionLabels[option]}
          </option>
        ))}
      </select>
    </label>
  );
}
