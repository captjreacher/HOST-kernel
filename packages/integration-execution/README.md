# @host/integration-execution

Canonical execution runtime foundation for the HOST Integration Layer.

This package provides:

- immutable execution instances and status transitions
- execution registry and duplicate protection
- deterministic execution coordinator contracts
- event dispatch coordination records
- execution context propagation and observability metadata
- cancellation and failure modeling

It does not implement workers, durability, schedulers, queues, brokers, webhooks, or product-specific execution logic.
