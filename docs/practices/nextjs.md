# Next.js

| Practice                                                                                                                                                                       | Where                                                       | Upstream                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Page, layout and route props use the generated globals (`PageProps<"/route">`, `LayoutProps<"/route">`, `RouteContext<"/route">`) from `next typegen`.                         | `apps/web/src/app/**`                                       | [next CLI: typegen](https://nextjs.org/docs/app/api-reference/cli/next)                            |
| Baseline security headers go on every path from `headers()`.                                                                                                                   | `apps/web/next.config.ts`                                   | [next.config.js: headers](https://nextjs.org/docs/app/api-reference/config/next-config-js/headers) |
| The CSP is `frame-ancestors 'none'` only. A nonce-based policy is incompatible with partial prerendering, which `cacheComponents` uses.                                        | `apps/web/next.config.ts`                                   | [Content Security Policy](https://nextjs.org/docs/app/guides/content-security-policy)              |
| Markdown is negotiated from `Accept` by quality value; an `Accept` that names markdown and rules out both representations gets `406`; negotiated answers carry `Vary: Accept`. | `apps/web/src/proxy.ts`, `apps/web/src/lib/agent/accept.ts` | [RFC 9110 §12.5.1](https://www.rfc-editor.org/rfc/rfc9110.html#section-12.5.1)                     |

## Known gap

Next 16.4 sets `Vary` itself on app-page responses, replacing what the proxy or config set, so HTML pages do not carry `Vary: Accept`. Markdown and `406` answers do. On Vercel this is harmless; behind another shared cache, an HTML response could be served to a markdown request.
