---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,php,py,rb,go,rs,java,kt,kts,groovy,scala,cs,fs,fsx,vb,swift,dart,c,h,cc,cpp,cxx,hh,hpp,hxx,m,mm,zig,hs,clj,ex,exs,erl,ml,lua,pl,r,jl,gd,sh,bash,zsh,ps1,sql}"
---

# Queries

How code queries a database, in any language.

## Focus on structured data access

Focus on querying a database through an ORM, an entity framework or another structured data access layer, rather than writing raw queries. The structured ways rank equally, because each binds its values: this convention sets no order among them, and a project that has more than one chooses.

- **ORM (object-relational mapper):** a library that maps database tables to classes and rows to objects, and writes the SQL for you, such as Hibernate for Java.
- **Entity framework:** an ORM built around entities, the classes that describe the data your software stores, such as Entity Framework for .NET.
- **Other structured data access layer:** a library that gives queries a fixed structure without mapping tables to classes, such as PDO for PHP. PDO still takes SQL text, so it counts as structured when it is used with prepared statements and bound values: the SQL holds placeholders, and the values are passed separately. SQL with bound values through such a layer is structured, not a raw query, even when the project writes all its SQL by hand.
- **Raw query:** SQL text that goes to the database without such a layer or past it, such as through the raw SQL method of an ORM.

This convention covers every database, whatever its query language. Its definitions, the tools it names and its examples are SQL, and its rules hold for any query language in the same way: go through a structured layer where there is one, bind values and never paste them into the query, and check a part that cannot be bound against allowed values.

A raw query is fine when the structured way cannot do it well, such as for a complex report. Always bind its values, and never paste them into the query. Where a query language takes values as typed arguments apart from its text, passing them that way is binding. A part that cannot be bound is [checked against allowed values](#check-what-cannot-be-bound-against-allowed-values).

A database is outside your own code, so the structured layer belongs in the adapter behind a [port](../general/architecture.md#focus-on-plug-and-play-ports). Rows are outside data, and [Data objects](../general/data-objects.md#use-typed-objects-not-associative-arrays) says how they are checked.

A structured layer handles the values in every query in the same way, so that each query does not have to get it right by itself. A value that is pasted into the query becomes part of it. When it comes from user input, that input can change what the query does, which is called injection, or SQL injection in SQL. Even a harmless value, such as a name with an apostrophe, can break the query.

The examples are in C# with Entity Framework Core, and `ShopContext` is the project's `DbContext`. In the good version, Entity Framework writes the SQL and passes `city` as a parameter. In the bad version, a raw query does what Entity Framework can do well, and `city` becomes part of the SQL text, so a user who types `' OR '1'='1` as the city gets every customer.

Good:

```csharp
using Microsoft.EntityFrameworkCore;

/// <summary>Looks up customers in the database of the shop.</summary>
/// <param name="shop">The connection to the database of the shop.</param>
public class DatabaseCustomerDirectory(ShopContext shop) : ICustomerDirectory
{
    /// <summary>Finds the customers to invite to an event in their city.</summary>
    /// <param name="city">The city as the user typed it in the search field.</param>
    public async Task<List<Customer>> FindByCityAsync(string city)
    {
        return await shop.Customers
            .Where(bool (Customer customer) => customer.City == city)
            .ToListAsync();
    }
}
```

Bad:

```csharp
using Microsoft.EntityFrameworkCore;

/// <summary>Looks up customers in the database of the shop.</summary>
/// <param name="shop">The connection to the database of the shop.</param>
public class DatabaseCustomerDirectory(ShopContext shop) : ICustomerDirectory
{
    /// <summary>Finds the customers to invite to an event in their city.</summary>
    /// <param name="city">The city as the user typed it in the search field.</param>
    public async Task<List<Customer>> FindByCityAsync(string city)
    {
        return await shop.Customers
            .FromSqlRaw("SELECT * FROM Customers WHERE City = '" + city + "'")
            .ToListAsync();
    }
}
```

## Check what cannot be bound against allowed values

Check a part of a query that cannot be bound, such as a sort column the user chose, against a fixed list of allowed values. This holds for every query, in any query language: a raw query, and a query through a structured layer, such as an ORM that orders by a column named in text.

A database takes only values as bound parameters. The name of a column or a sort direction is part of the query itself, so it cannot be bound. In a raw query, text the user chose then becomes part of the SQL, which opens it to SQL injection. The same holds in a layer that takes SQL text, such as PDO. In an ORM that orders by a column named in text, it can still name any column, even one the user is not meant to see, and a name that does not exist fails only when the query runs. A fixed list lets only the parts you chose into the query.

The examples continue the ones above. The user sorts the list of customers by clicking the header of a column. In the good version, only `City` and `Name` are allowed, and any other column is refused before the query runs. In the bad version, Entity Framework orders by whatever column the user named, so a user who sends `CreditLimit` learns from the order of the list which customers have the highest credit limit, though the list does not show it. The good version can order by a `string`, because both allowed columns hold text, while the bad version must take `object`, because the user may name a column of any type.

Good:

```csharp
using Microsoft.EntityFrameworkCore;

/// <summary>Looks up customers in the database of the shop.</summary>
/// <param name="shop">The connection to the database of the shop.</param>
public class DatabaseCustomerDirectory(ShopContext shop) : ICustomerDirectory
{
    private static readonly HashSet<string> SortColumns = ["City", "Name"];

    /// <summary>Lists the customers in the order the user chose.</summary>
    /// <param name="sortColumn">The column whose header the user clicked to sort the list.</param>
    /// <exception cref="ArgumentException">The list cannot be sorted by this column.</exception>
    public async Task<List<Customer>> ListSortedAsync(string sortColumn)
    {
        if (!SortColumns.Contains(sortColumn))
        {
            throw new ArgumentException($"Customers cannot be sorted by {sortColumn}.", nameof(sortColumn));
        }

        return await shop.Customers
            .OrderBy(string (Customer customer) => EF.Property<string>(customer, sortColumn))
            .ToListAsync();
    }
}
```

Bad:

```csharp
using Microsoft.EntityFrameworkCore;

/// <summary>Looks up customers in the database of the shop.</summary>
/// <param name="shop">The connection to the database of the shop.</param>
public class DatabaseCustomerDirectory(ShopContext shop) : ICustomerDirectory
{
    /// <summary>Lists the customers in the order the user chose.</summary>
    /// <param name="sortColumn">The column whose header the user clicked to sort the list.</param>
    public async Task<List<Customer>> ListSortedAsync(string sortColumn)
    {
        return await shop.Customers
            .OrderBy(object (Customer customer) => EF.Property<object>(customer, sortColumn))
            .ToListAsync();
    }
}
```
