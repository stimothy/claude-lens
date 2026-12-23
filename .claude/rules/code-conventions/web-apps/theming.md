---
paths:
  - "**/*.{css,scss,sass,less,styl,pcss}"
  - "**/*.{jsx,tsx,vue,svelte,astro}"
  - "**/*.component.{ts,html}"
  - "**/*theme*.*"
  - "**/theme*/**"
  - "**/tailwind.config.*"
  - "**/*.html"
  - "**/*.{blade.php,cshtml,razor,aspx,haml,slim,twig,njk,hbs,handlebars,ejs,pug,liquid,jsp,ftl,ftlh,gohtml,heex}"
  - "**/*.html.{erb,eex,j2,jinja,jinja2}"
---

# Theming

How a web app gets its colors. The shared theme holds in React, Angular and similar frameworks, and the light, dark and color-blind themes hold in every web app, including one whose pages are rendered on the server.

## Take colors from a shared theme

In React, Angular and similar frameworks, create a theme that defines the colors of the web app, and have the whole web app, its components included, take its colors from there.

Color schemes then match across the web app. When each part picks its own colors, they drift apart, and a change of color has to be made in every part.

The examples use CSS custom properties, because they work with any framework. They are one way to define a theme, not the required one.

Good:

```css
:root {
  --color-action: #0b5cad;
  --color-action-text: #ffffff;
}

.order-button {
  background-color: var(--color-action);
  color: var(--color-action-text);
}

.help-link {
  color: var(--color-action);
}
```

Bad:

```css
.order-button {
  background-color: #0b5cad;
  color: #ffffff;
}

.help-link {
  color: #1263b8;
}
```

## Support a light and a dark theme

Support both a light and a dark theme when building a web app. Follow the system setting, and let the user override it.

Some people find light text on a dark background easier to read, and others find dark text on a light one easier. It can also depend on how bright their surroundings are. The system setting already says what a user prefers, and the override is for a user who wants something else in this web app.

In the example, `light-dark()` takes its first color in the light theme and its second in the dark one. The system setting decides, unless the web app sets `data-theme` to what the user chose.

Good:

```css
:root {
  color-scheme: light dark;
  --color-page: light-dark(#ffffff, #16181d);
  --color-text: light-dark(#1b1d22, #eceef2);
}

:root[data-theme="light"] {
  color-scheme: light;
}

:root[data-theme="dark"] {
  color-scheme: dark;
}
```

## Support color blindness

Support color blindness when building a web app, with a theme that the user can choose for each of these three types:

- **Protan:** red and green are hard to tell apart, because the cones for red are missing or work differently.
- **Deutan:** red and green are hard to tell apart, because the cones for green are missing or work differently.
- **Tritan:** blue is hard to tell apart from green, and yellow from red or pink, because the cones for blue are missing or work differently.

Cones are the cells in the eye that sense color. A theme here is a set of colors that replaces the default ones, whether or not the web app takes its colors from a shared theme. Each of these themes has a light and a dark version, like the default colors.

People with color blindness cannot easily tell apart some colors that look different to others, and which colors those are depends on the type. A theme for each type can use colors that people with that type can tell apart.

The example shows the deutan theme. The protan and tritan themes work in the same way, each with its own colors.

Good:

```css
:root {
  --color-success: light-dark(#1a7f37, #3fb950);
  --color-error: light-dark(#cf222e, #f85149);
}

:root[data-color-vision="deutan"] {
  --color-success: light-dark(#0072b2, #56b4e9);
  --color-error: light-dark(#b35900, #e69f00);
}
```
