# @host/integration-workflow

Canonical workflow runtime foundation for the HOST Integration Layer.

This package provides:

- immutable workflow definitions and step metadata
- workflow registration and discovery
- workflow execution context and state contracts
- deterministic workflow lifecycle transitions
- retry, idempotency, and compensation metadata handling

It does not implement brokers, queues, schedulers, timers, background workers, durable execution, or product-specific workflows.
