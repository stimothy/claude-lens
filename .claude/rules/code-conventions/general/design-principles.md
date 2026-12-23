# Design principles

The principles to focus on when designing and writing code.

## Focus on DRY

Focus on DRY, "Don't Repeat Yourself", when coding. It means that each piece of knowledge, such as a business rule, a value or a calculation, has one authoritative place in the system, and everything else uses it from there.

Remove duplication when the copies would always change together. Leave code that only happens to look similar.

Knowledge kept in several places has to be changed in all of them, and a missed one becomes a bug. Code that only looks similar changes for different reasons, so merging it ties together parts that should change apart.

Good:

```text
function add_tax(price)
    return price * 1.20

function quote_total(quote)
    return add_tax(quote.price)

function invoice_total(invoice)
    return add_tax(invoice.price)
```

Bad:

```text
function quote_total(quote)
    return quote.price * 1.20

function invoice_total(invoice)
    return invoice.price * 1.20
```

## Focus on SOLID

Focus on the five SOLID principles when coding:

- **Single responsibility:** a module or class has only one reason to change.
- **Open/closed:** a module or class is open for extension but closed for modification, so new behavior can be added without changing its existing code.
- **Liskov substitution:** an object of a subtype can stand in wherever its base type is expected, and the program stays correct.
- **Interface segregation:** no code is forced to depend on methods it does not use, so several small interfaces are better than one large one.
- **Dependency inversion:** high-level code and low-level details both depend on abstractions, and the abstractions do not depend on the details. Inside the project, code still calls other code directly by default, as [Architecture](architecture.md#focus-on-plug-and-play-ports) says.

Code that follows these principles is easier to understand, test and change, because a change in one part is less likely to break another.

The example shows dependency inversion. In the good version, the order service works with any notifier. In the bad version, it is tied to email.

Good:

```text
interface Notifier
    send(message)

class EmailNotifier implements Notifier
    send(message)
        // send the message by email

class OrderService
    constructor(notifier: Notifier)
        this.notifier = notifier

    place_order(order)
        // save the order
        this.notifier.send("Order placed")
```

Bad:

```text
class EmailSender
    send_email(message)
        // send the message by email

class OrderService
    constructor()
        this.sender = new EmailSender()

    place_order(order)
        // save the order
        this.sender.send_email("Order placed")
```
