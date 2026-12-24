// The one place that says what the web app may load: its own files and nothing else, no code or style written into the
// page, and no form that sends anything away. docs/design/0010-web-app.md explains it.

/** The content security policy of the web app, which its build writes into the page. */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join("; ");
