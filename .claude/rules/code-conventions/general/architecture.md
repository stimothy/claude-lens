# Architecture

How the parts of a system are put together.

## Focus on plug-and-play ports

Focus on a plug-and-play architecture: use ports where it makes sense, so that what is plugged into them can be replaced if needed.

A port makes sense at the edges: use one for anything outside your own code that could be replaced, such as a database, a payment provider, an outside API or file storage. Code inside the project calls other code in the project directly by default. An interface there is fine where [SOLID](design-principles.md#focus-on-solid) calls for one, but it is not a port.

- **Port:** an interface that your code owns and depends on, and that says what your code needs from something outside it.
- **Adapter:** a replaceable implementation that plugs into a port, such as one for a particular service.

This is commonly called ports and adapters, or hexagonal architecture. It applies the dependency inversion principle from [Focus on SOLID](design-principles.md#focus-on-solid): the port is the abstraction, and an adapter is a detail behind it.

When something plugged into a port has to be replaced, another adapter takes its place and the code that uses the port stays as it is. Your own code can be changed directly, so a port there would mostly be one more interface to read and maintain.

In the good version, one line chooses the adapter. Replacing `DiskFileStorage` with `CloudFileStorage` there leaves `ReportArchive` unchanged. In the bad version, moving to other storage means changing `ReportArchive` itself.

Good:

```text
interface FileStorage
    save(name, content)

class DiskFileStorage implements FileStorage
    save(name, content)
        // write the file to the local disk

class CloudFileStorage implements FileStorage
    save(name, content)
        // upload the file to the cloud provider

class ReportArchive
    constructor(storage: FileStorage)
        this.storage = storage

    add(report)
        this.storage.save(report.name, report.content)

function create_archive()
    return new ReportArchive(new DiskFileStorage())
```

Bad:

```text
class ReportArchive
    add(report)
        write_to_disk("/reports/" + report.name, report.content)

function create_archive()
    return new ReportArchive()
```

## Respect import boundaries

Draw clear import boundaries between the parts of a project, and have every module and import respect them. A boundary hides something, offers one deliberate way in, and lets imports go at most one way.

Boundaries apply to topics, such as `billing` and `shipping`, to the layers inside a topic, and to the frontend and the backend. [Directories](directories.md#organize-directories-by-major-topic) says how to organize by topic. The two rules between topics, a public way in and no circles, hold between the topics at the first level that is organized by topic, and not between the subtopics of one topic. The layer rules hold at every level. A topic that [a framework](frameworks.md#let-a-frameworks-structure-win) spreads over its folders by kind, such as `app/Models/Billing/` and `app/Http/Controllers/Billing/`, is one topic. The sections below give the rules for each.

What is hidden behind a boundary can change without changing the code outside it. An import that crosses the boundary ties the two together. A topic is split into subtopics only because it grew too big, so the split draws no new boundary inside it.

## Reach each layer through the one above it

Access the data layer only through the repository layer, and the repository layer only through the service layer. Controllers and actions never import the data layer directly. Lower layers never import higher ones, so a repository never imports a service.

The layers sit inside each topic, not in top-level folders by kind, because [Directories](directories.md#organize-directories-by-major-topic) organizes by topic.

From the highest layer to the lowest:

- **Controllers and actions:** the code that receives a request, passes the work on and answers.
- **Service layer:** the code that carries out what the software does, such as placing an order, and applies the business rules.
- **Repository layer:** the code that finds and saves domain objects, and hides how they are stored.
- **Data layer:** the code that gives direct access to stored data, such as a database connection or the client of an ORM.

[Domain objects and DTOs](data-objects.md#use-typed-objects-not-associative-arrays) belong to none of these layers, and each layer may import them. The rules between topics still hold for another topic's domain objects and DTOs. An ORM entity that is a typed object, as Data objects asks, is a domain object. Only the repository layer calls the ORM's client, which is the data layer: its context or session, a query that has not run, and in an active-record ORM the entity's own query and persistence methods.

Start-up code that creates the parts and connects them is exempt from these layer rules, and so are tests.

A change to how data is stored then stays behind the repositories, and no code can go around the business rules in a service. A lower layer that imports no higher one can be used and changed without it. Start-up code has to know every part to connect them, and a test has to reach the layer it tests.

A database is outside your own code, so the repository interface is a [port](#focus-on-plug-and-play-ports), and the implementation that uses the database is its adapter, in the repository layer. The port of any other outside service, such as a payment provider, sits in the layer that calls it, and any layer may own one. That service's adapter belongs to no layer: it imports its port, domain objects and DTOs and nothing else from the layers, and only start-up code and tests import the adapter itself. Code that uses the service then depends only on the port, and the program chooses the adapter in one place, its start-up code.

In the good version, `InvoiceRepository` is the database's port, an interface in the repository layer, and `database-invoice-repository.ts` holds its adapter. In the bad version, the controller goes around both the service and the repository.

Good, in TypeScript:

```typescript
// invoice-controller.ts
import { InvoiceService } from "./invoice-service";

// invoice-service.ts
import { InvoiceRepository } from "./invoice-repository";

// database-invoice-repository.ts
import { Database } from "./database";
import { InvoiceRepository } from "./invoice-repository";
```

Bad:

```typescript
// invoice-controller.ts
import { Database } from "./database";
```

## Import a topic only through its public way in

Import another topic only through what it deliberately exposes, never its internal files. Where the language can hide a file or a symbol from another topic of the same project, or has a customary mark for internal ones, as Python's leading underscore is, use it. Where it has neither and one file can re-export what others declare, as in TypeScript and JavaScript, expose the topic's way in through one entry file at its root, and import only that file from other topics. This asks for no interface or port per topic.

The internal files can then be changed, moved or removed without breaking other topics.

In the example, `billing` needs the cost of a delivery. The `shipping` topic exposes `delivery_cost`, and the leading underscore of `_zone_rates` is how Python marks a module as internal.

Good, in Python:

```python
from shipping.delivery_cost import delivery_cost_in_cents
```

Bad:

```python
from shipping._zone_rates import RATE_PER_ZONE_IN_CENTS
```

## Never import topics in a circle

Never let topics import each other in a circle. If `billing` imports `shipping`, `shipping` never imports `billing`. A longer circle counts too, such as `billing` to `shipping` to `customers` and back to `billing`.

Code that several topics need can be a topic of its own, named after what it is about. It does not go in a [grab bag](directories.md#organize-directories-by-major-topic) such as `common/`.

Topics in a circle cannot be understood, tested or changed apart, because each one needs all the others.

## Reach the backend from the frontend through its API

When the frontend and the backend are in the same project, the frontend never calls or imports backend code. That holds for every layer of the backend, and even for an import of just a type. Screen code is frontend wherever it runs, on the server too. Screen code that calls the backend itself, to fetch data or to send it, does so through its API.

A template, or other screen code, that a controller or action renders on the server uses only the data that its controller or action hands it. It holds no query and no business rule. The controller or action that hands the data over is backend, and the [layer rules](#reach-each-layer-through-the-one-above-it) hold for it.

Plain data types made for sharing are the only thing the two share, whether the data passes through the API or from a controller or action to its template. A shared type belongs to neither side, and never uses the database's own types, such as ORM entities. It is a [DTO](data-objects.md#use-typed-objects-not-associative-arrays): it has typed, named properties for the data that passes between them. An enum that a shared DTO uses is shared with it: define it with the shared types, not in backend code, and never use the database's own enum. Constants are not shared: a value that both sides need reaches the frontend through the API.

The API and the shared types are then all the frontend sees of the backend, so the code behind them can change without breaking the frontend. Changing a table does not break a screen either, because the backend fills the shared type from whatever the table looks like. A template that takes only shared types and holds no query cannot load more data behind its controller's back, as an ORM entity can when a property is first read, and cannot go around the business rules in a service.

In the good version, `api` is the frontend's own code for calling the API, and `InvoiceSummary` is the only thing it shares with the backend. The answer of the API is outside data, so `loadInvoices` [checks it](data-objects.md#use-typed-objects-not-associative-arrays) as it turns it into `InvoiceSummary` objects, rather than giving it the type with `api.get<InvoiceSummary[]>`.

Good, in TypeScript, with the shared type in `invoice-summary.ts`:

```typescript
/** What a customer sees of an invoice in the list of their invoices. */
export interface InvoiceSummary {
  /** The number printed on the invoice. */
  invoiceNumber: string;
  /** What is left to pay after all payments so far. */
  amountDueInCents: number;
}
```

The frontend then calls the API:

```typescript
import { InvoiceSummary } from "../invoice-summary";
import { api } from "./api";

/**
 * Loads the list of invoices for the signed-in customer.
 *
 * @throws {@link ApiError} if the API cannot be reached or refuses the request.
 * @throws {@link TypeError} if the API answers with something other than a list of invoice summaries.
 */
export async function loadInvoices(): Promise<InvoiceSummary[]> {
  const response: unknown = await api.get("/invoices");
  if (!Array.isArray(response)) {
    throw new TypeError("The API did not answer with a list of invoices.");
  }

  return response.map(toInvoiceSummary);
}

function toInvoiceSummary(item: unknown): InvoiceSummary {
  if (
    typeof item !== "object" ||
    item === null ||
    !("invoiceNumber" in item) ||
    typeof item.invoiceNumber !== "string" ||
    !("amountDueInCents" in item) ||
    typeof item.amountDueInCents !== "number"
  ) {
    throw new TypeError("The API answered with an invoice summary that lacks a property or has one of the wrong type.");
  }

  return { invoiceNumber: item.invoiceNumber, amountDueInCents: item.amountDueInCents };
}
```

Bad, in a file of the frontend:

```typescript
import { InvoiceService } from "../billing/invoice-service";
```

In the next pair of examples, an ASP.NET Core MVC controller renders a Razor view, whose `@model` line names the type of the data that the view takes. In the good version, the service fills the shared type `InvoiceSummary`, and the controller hands the view a list of them. In the bad version, the view takes the ORM entity `Invoice`.

Good, in C#, with the shared type in `InvoiceSummary.cs`:

```csharp
/// <summary>What a customer sees of an invoice in the list of their invoices.</summary>
/// <param name="InvoiceNumber">The number printed on the invoice.</param>
/// <param name="AmountDueInCents">What is left to pay after all payments so far.</param>
public record InvoiceSummary(string InvoiceNumber, int AmountDueInCents);
```

The controller, in `InvoicesController.cs`:

```csharp
using Microsoft.AspNetCore.Mvc;

/// <summary>Shows customers the invoices they still have to pay.</summary>
/// <param name="invoiceService">Finds the unpaid invoices and fills their summaries.</param>
public class InvoicesController(InvoiceService invoiceService) : Controller
{
    /// <summary>Shows the list of unpaid invoices.</summary>
    public IActionResult Index()
    {
        IReadOnlyList<InvoiceSummary> invoices = invoiceService.UnpaidSummaries();
        return View(invoices);
    }
}
```

Its view, in `Views/Invoices/Index.cshtml`:

```cshtml
@model IReadOnlyList<InvoiceSummary>

<ul>
    @foreach (InvoiceSummary invoice in Model)
    {
        <li>@invoice.InvoiceNumber: @invoice.AmountDueInCents cents due</li>
    }
</ul>
```

Bad, in the view, where `Invoice` is the ORM entity:

```cshtml
@model IReadOnlyList<Invoice>

<ul>
    @foreach (Invoice invoice in Model)
    {
        <li>@invoice.InvoiceNumber: @invoice.AmountDueInCents cents due</li>
    }
</ul>
```

## Check import boundaries automatically

Check import boundaries automatically where the language or a tool makes it practical.

A bad import is easy to miss in review and easy for a tool to catch. Some languages already refuse some of these imports themselves. Elsewhere it can take an added tool, which is a new dependency.
