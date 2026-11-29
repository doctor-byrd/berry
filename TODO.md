Priority
    Phase 2 — Finance Domain (@project/domain-finance + DomainFinanceModule)

    Moving into Phase 2: Finance now will immediately turn your BLNK and FIREFLY placeholders inside ProvisioningProcessor into real provisioned ledger accounts and on-chain deposit addresses whenever a user signs in.
    Here is the clean 3-step build plan for Finance:
    1. Step 2.1 — @project/domain-finance (libs/domain/finance/src/): Define FinanceContract, Zod DTOs (WalletSummary, Transaction, PaymentIntent, ResolvedIntent, Transfer, Withdrawal, DepositStatus—using integer minor-unit strings/numbers for exact precision), and FinanceClient.
    2. Step 2.2 — Finance TypeORM Entities & @Idempotent() Guard (shared-database.ts & common/bff/): Create FinanceWallet, FinanceLedgerRef, FinancePaymentIntent, FinanceTransfer, FinanceChainAccount, FinanceDeposit, FinanceWithdrawal, and FinanceReconciliationRun, plus a reusable Valkey-backed @Idempotent() interceptor.
    3. Step 2.3 — DomainFinanceModule (server/src/domain/finance/): Implement BlnkClient (@blnkfinance/blnk-typescript), FireflyClient (@hyperledger/firefly-sdk), FinanceController implements FinanceContract (/v1/finance/*), and real Blnk + FireFly user provisioning.
    
Non-Priority
    - We have the `@pydantic/monty` library, should implement a scripting engine module in NestJS application
        - We will need to update the entity to store user python scripts, 
        - We should also define a generic interface that allows developer to define what tools will be exposed to scripting engine bridge at runtime, this allows different engines with different bridge functions exposed. Should do this in a general purpose way
    - We also have the `needle-rs` library, we can use this to create an AI module which will pull a `Needle 2` model, this model can receive user input and execute various application functions as tool calls.
    - We also have the `falkordb` library, our infrastruture uses the `FalkorDB` docker image for Redis, this allows us graph capabilities (we also have our existing pgvector database if needed, but not necessary for now). We likely should build a graph module to interact with our FalcorDB instance.