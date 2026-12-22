---
paths:
  - "**/*.{ts,tsx,mts,cts,js,jsx,mjs,cjs,vue,svelte,astro,php,py,rb,go,rs,java,kt,kts,groovy,scala,cs,fs,fsx,vb,swift,dart,c,h,cc,cpp,cxx,hh,hpp,hxx,m,mm,zig,hs,clj,ex,exs,erl,ml,lua,pl,r,jl,gd,sh,bash,zsh,ps1,sql}"
---

# Docblocks

Documentation comments on everything public or exported, in any language.

## Document everything public with a docblock

Add a docblock comment to everything public or exported: functions, methods, variables, constants, classes, types, interfaces and so on. Write it in the documentation format that is the convention of the language.

A docblock tells the people who use your code what each part is for and how to use it, without reading the code behind it. Editors and documentation tools can show it when it follows the language's own format.

The table gives examples of these formats. For any other language, use that language's own standard.

| Language | Documentation format |
| --- | --- |
| Go | [Go doc comments](https://go.dev/doc/comment) |
| Java | [Javadoc](https://docs.oracle.com/en/java/javase/25/docs/specs/javadoc/doc-comment-spec.html) |
| JavaScript | [JSDoc](https://jsdoc.app/) |
| PHP | [PHPDoc](https://docs.phpdoc.org/) |
| Python | [Docstrings (PEP 257)](https://peps.python.org/pep-0257/) |
| Rust | [rustdoc](https://doc.rust-lang.org/rustdoc/how-to-write-documentation.html) |
| TypeScript | [TSDoc](https://tsdoc.org/) |

Good, in TypeScript:

```typescript
/** How many cents make one euro, for turning prices kept in cents into euros. */
export const CENTS_PER_EURO = 100;
```

Bad:

```typescript
export const CENTS_PER_EURO = 100;
```

## Say what the signature cannot

Say in the docblock what the signature cannot: the purpose, the errors the code can raise and any side effects. Do not merely repeat names and types. In plain JavaScript, whose signatures have no types, the JSDoc states the types of parameters, properties and return values, as [Types](types.md#be-explicit-about-types) says. Leave out errors and side effects where there are none.

The reader already sees the names and types, so a docblock that only repeats them adds nothing. An error or a side effect that is not mentioned surprises whoever uses the code.

Good, in TypeScript:

```typescript
/**
 * Loads the signed-in user for a request and keeps their session alive.
 *
 * Restarts the session's idle timeout.
 *
 * @param sessionId - The value of the session cookie.
 * @returns The user who owns the session.
 * @throws {@link SessionExpiredError} if the session has timed out.
 */
export async function getUser(sessionId: string): Promise<User> {
  // ...
}
```

Good, in plain JavaScript, where the JSDoc states the types:

```javascript
/**
 * Loads the signed-in user for a request and keeps their session alive.
 *
 * Restarts the session's idle timeout.
 *
 * @param {string} sessionId - The value of the session cookie.
 * @returns {Promise<User>} The user who owns the session.
 * @throws {SessionExpiredError} If the session has timed out.
 */
export async function getUser(sessionId) {
  // ...
}
```

Good, in Python, where the docblock is a string inside the function and PEP 257 defines no tags such as `@param`:

```python
def get_user(session_id: str) -> User:
    """Load the signed-in user for a request and keep their session alive.

    The session ID is the value of the session cookie. Restarts the
    session's idle timeout. Returns the user who owns the session, and
    raises SessionExpiredError if the session has timed out.
    """
    ...
```

Bad, in TypeScript:

```typescript
/** Gets the user. */
export async function getUser(sessionId: string): Promise<User> {
  // ...
}
```
