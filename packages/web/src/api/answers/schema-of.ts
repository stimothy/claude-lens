import { z } from "./zod";

// Whether two types are the same and not only assignable. The compiler takes the two conditions for the same only when
// what they compare with is the same too.
type AreSame<First, Second> =
  (<Any>(value: Any) => Any extends First ? 1 : 2) extends <Any>(value: Any) => Any extends Second ? 1 : 2
    ? true
    : false;

type OnlyFor<Answer, Schema extends z.ZodType> = Schema &
  (AreSame<z.output<Schema>, Answer> extends true ? unknown : never);

/**
 * Ties a schema to the type of the contract that it checks. The schema compiles only when it gives exactly that type, so a
 * field, a name or a `null` that only one of the two has is found before the page refuses a good answer because of it.
 *
 * @returns A function that takes the schema and gives it back with the type of the contract.
 */
export function schemaOf<Answer>(): <Schema extends z.ZodType<Answer>>(
  schema: OnlyFor<Answer, Schema>,
) => z.ZodType<Answer> {
  return <Schema extends z.ZodType<Answer>>(schema: OnlyFor<Answer, Schema>): z.ZodType<Answer> => schema;
}
