# Formatting and linting

Which tools every project uses to check how its code is written, and how they are set up to fit the conventions. [Testing](testing.md) covers what to do when one of them fails.

## Use a formatter and a linter

Use a formatter and a linter in every project. The project picks the tools.

A formatter lays out all the code the same way, so nobody has to decide on the layout and a diff shows only what really changed. A linter finds likely mistakes and code that breaks the project's rules before a review or a test has to. Which tools fit depends on the languages and frameworks of the project, so the project picks them.

When the project sets up its linter, it may configure the linter to fit the conventions, such as by turning off a rule that flags what they ask for. That is not weakening a check. A common rule set can flag the written type of a parameter that has a default value, as in `(limit: number = 10)`, because the compiler could infer it, though [Types](types.md#be-explicit-about-types) always asks for the type of a parameter. A linter configured to fit checks the rules the project follows. Setting up the formatter to sort and group imports as [File layout](file-layout.md#order-imports-alphabetically) asks is not weakening a check either. Turning a rule off to get past a failure is weakening a check, which [Testing](testing.md#never-weaken-a-check-to-get-past-a-failure) rules out without the Commander's permission.
