# Frameworks

How the conventions meet the structure that a framework imposes on a project.

## Let a framework's structure win

Where a framework imposes a structure, follow it, and follow the conventions in what it leaves open.

A framework imposes a structure when it requires it, or when it is the framework's documented default layout. Layout means where files and folders go and how they are named. Another documented habit of a framework counts as imposed only where the framework requires it.

So in a project built on a framework with a default layout by kind, such as Laravel or Rails, keep the framework's folders by kind, with topics inside them. There the framework's layout wins over [Directories](directories.md#organize-directories-by-major-topic), and over the sentence in [Architecture](architecture.md#reach-each-layer-through-the-one-above-it) that layers sit inside each topic and not in top-level folders by kind. The layer rules of Architecture still hold inside the framework's folders. A habit such as a controller that queries a model directly is not imposed, because the framework does not require it, so a controller still reaches the data layer only through the service layer and then the repository layer.

A framework that requires a structure stops working without it, and its documented default layout is what its tools, its guides and the people who know it expect. Bending either to fit the conventions costs more than it gains. A habit that the framework does not require can be left without breaking anything, so it does not set a convention aside, and the conventions still hold wherever the framework leaves the choice open.

In the example, the Laravel project keeps `app/Http/Controllers/` and `app/Models/`, as Laravel's default layout has them, and puts the topics `Billing` and `Shipping` inside each of them. In the bad version, the framework's folders are moved inside folders by topic, against its default layout.

Good:

```text
app/
  Http/
    Controllers/
      Billing/
        InvoiceController.php
      Shipping/
        ParcelController.php
  Models/
    Billing/
      Invoice.php
    Shipping/
      Parcel.php
```

Bad:

```text
app/
  Billing/
    Http/
      Controllers/
        InvoiceController.php
    Models/
      Invoice.php
  Shipping/
    Http/
      Controllers/
        ParcelController.php
    Models/
      Parcel.php
```
