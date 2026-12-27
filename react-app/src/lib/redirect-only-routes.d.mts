/** Routes whose only element is a client-side <Navigate>; locale-free `path` and `to`. */
export declare const REDIRECT_ONLY_ROUTES: ReadonlyArray<{ path: string; to: string }>
/** True when `pathname` (optionally prefixed by one of `localePrefixes`, trailing slash ignored) is redirect-only. */
export declare function isRedirectOnlyPath(pathname: string, localePrefixes: readonly string[]): boolean
