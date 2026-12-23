# Naming

How names and well-scoped functions make code explain itself, and the style that names and file names follow.

## Let code carry its own meaning

Write code that carries its own meaning: choose good names, and give each function a clear scope and a good name. Do not lean on a comment where an appropriate name could do the job.

A name is read everywhere it is used, but a comment is read only where it stands. A comment can also fall out of date when the code changes, and then it misleads. A function with a clear scope is easy to name, because the name can say all that it does.

This does not replace the docblocks that [Docblocks](docblocks.md) asks for on everything public or exported.

Good:

```text
function is_overdue(invoice)
    return invoice.due_date < today() and not invoice.is_paid

if is_overdue(invoice)
    send_reminder(invoice)
```

Bad:

```text
// check whether the invoice is overdue
if data.date < today() and not data.flag
    process(data) // send a reminder
```

## Use the word, not an abbreviation

Avoid abbreviations in names and use the word instead. An abbreviation that is well known, such as `id` or `src`, is fine.

A reader has to guess what an uncommon abbreviation stands for, and can guess wrong. A well-known one needs no guessing.

Good:

```text
grassBlock
```

Bad:

```text
grassBlk
```

## Follow the naming style of the language

Name things in the style that is customary for the language, both in its case style and in its file names. Where a language has no settled custom for file names, name files in kebab-case.

A reader who knows the language expects its customary style, and names in that style fit in with its standard library and the other code a project uses. Where the custom is not settled, one fixed style keeps file names from mixing styles within a project and across projects.

Good:

```text
Python:     send_reminder    invoice_service.py
Java:       sendReminder     InvoiceService.java
TypeScript: sendReminder     invoice-service.ts
```

Bad:

```text
Python:     sendReminder     InvoiceService.py
Java:       send_reminder    invoice_service.java
TypeScript: send_reminder    InvoiceService.ts
```
