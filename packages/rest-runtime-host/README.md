# @host/rest-runtime-host

Framework-light REST runtime host for HOST.

This package composes an injected `ApiHost` with `@host/transport-rest` and exposes a reusable handler function.
It is a runtime boundary, not a server.

## Responsibilities

- expose `handleRestRequest(request)` style runtime handling
- compose `@host/transport-rest` with an injected `ApiHost`
- return REST-style responses suitable for future HTTP environments
- remain stateless, product-neutral, and provider-neutral

## Non-Responsibilities

- no listener or port binding
- no framework runtime
- no service or provider construction
- no business logic
- no authentication or authorization implementation

## Dependency Direction

`@host/rest-runtime-host` -> `@host/transport-rest` -> `@host/transport-adapter` -> `@host/api-host`

`@host/rest-runtime-host` also depends on `@host/api-host` for injected host composition only.
