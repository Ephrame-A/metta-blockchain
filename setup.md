# BASIX IP Marketplace Implementation — Technical Notes

## Architecture Overview

The BASIX IP Marketplace couples symbolic reasoning (MeTTa) with blockchain enforcement (Solidity). The current stack is:

1. **MeTTa / Hyperon** — Runs inside the FastAPI backend. It stores creators, assets, ownership, and funding knowledge as atoms and performs reasoning via the operations defined in `backend/basix_kb.metta`.
2. **FastAPI Backend** — Exposes REST endpoints, validates requests, invokes MeTTa queries, and forwards safe blockchain interactions using the ABI in `deploy/compiled_contract.json`.
3. **React + Vite Frontend** — Provides the user experience (creator registration, asset minting, funding, analytics) and bridges transactions to MetaMask.
4. **Solidity Contract (`BasixMarketplace`)** — Compiled with Hardhat. It handles immutable ownership, royalties, funding payouts, and emits integration events (creator registered, asset created, asset purchased).

The flow is: **React UI → FastAPI + MeTTa reasoning → Solidity contract execution**. Every action in the frontend triggers MeTTa logic (for ranking, pricing, etc.), and the backend mirrors the same decisions on-chain via the deployed contract.

## MeTTa-Driven Reasoning Layer

- Creator registration updates `&creators` and associated spaces, tracking reputation, wallet, and metadata.
- Asset creation adds atoms to `&assets`, `&ownership`, and logs the transaction in `&transactions`.
- Purchase, funding, and agent endpoints call Python-backed MeTTa operations like `purchaseAsset`, `createFundingCampaign`, `autoApproveContent`, and `dynamicPricingAgent`.
- Each operation is exposed as a REST endpoint in `backend/backend.py` and logged via `log_transaction` helper for observability.

You can extend MeTTa logic by adding new operations or spaces (e.g., introducing a new `&creators_profile` space). The backend already registers helper operations (`current-timestamp`, `generate-uuid`, `calculate-reputation`).

## Solidity Smart Contract Layer

The Solidity contract is located at `contracts/BasixMarketplace.sol`. It includes:

- Creator, asset, ownership, funding, and transaction structs.
- Events mirroring the MeTTa updates (e.g., `CreatorRegistered`, `AssetCreated`, `AssetPurchased`).
- Methods such as `registerCreator`, `createAsset`, `purchaseAsset`, `createFundingCampaign`, and helpers that enforce royalties.

You can compile and deploy the contract with Hardhat (`npx hardhat compile`, `npx hardhat run scripts/deploy.js`). The deployment script writes ABI+address into `deploy/compiled_contract.json`, which the backend serves via `/api/blockchain/contract-info`.

## Setup & Run Guide

1. **Install prerequisites**

   ```bash
   # Node + Hardhat stack
   npm install
   cd basix-marketplace-frontend
   npm install
   cd -

   # Python stack
   python -m venv .venv
   source .venv/Scripts/activate
   pip install -r requirements.txt
   ```

2. **Start Hardhat node (terminal 1)**

   ```bash
   npx hardhat node
   ```

   This spins up a local Ethereum JSON-RPC node under `http://127.0.0.1:8545` and prints 20 funded accounts.

3. **Compile & deploy the contract (terminal 2)**

   ```bash
   c
   ```

4. **Start the FastAPI backend (terminal 3)**

   ```bash
   source .venv/Scripts/activate
   uvicorn backend.backend:app --reload --host 0.0.0.0 --port 8000
   ```

   The backend pulls the ABI/address from `deploy/compiled_contract.json` and initializes the `web3` contract.

5. **Start the React frontend (terminal 4)**

   ```bash
   cd basix-marketplace-frontend
   npm run dev
   ```

   The frontend loads API data from `http://localhost:8000` (configurable via `.env` overrides in `basix-marketplace-frontend/.env`).

## Integration Notes

- The backend exposes contract metadata via `/api/blockchain/contract-info`; the frontend calls this endpoint (see `basix-marketplace-frontend/src/utils/api.js`).
- Contract function names use camelCase (`registerCreator`, `createAsset`, `purchaseAsset`). Ensure any script or tests call those methods accordingly.
- MeTTa keeps track of business logic in `backend/basix_kb.metta`. The contract enforces the on-chain portion of those decisions (payments, ownership).
- The deploy script writes to `deploy/compiled_contract.json` so that both backend and frontend always operate with the same ABI/address. Avoid editing this file manually.

## Extending the System

- To add a new fundraising mechanism, extend MeTTa spaces + operations and add corresponding Solidity functions/events.
- To integrate analytic dashboards, reuse the backend analytics endpoints and connect them to a BI charting component in React.
- To support multi-chain deployment, configure additional Hardhat networks in `hardhat.config.js` and update `.env` vars for the desired RPC URL and private key.

## Troubleshooting

| Problem | Remedy |
| --- | --- |
| Hardhat HHE22 error (non-local install) | Run `npm install` at repo root so Hardhat uses the local binary. |
| Backend can't read contract ABI | Make sure `scripts/deploy.js` has run and `deploy/compiled_contract.json` exists. |
| MeTTa fails to initialize | Check `backend/basix_kb.metta` and ensure Hyperon is installed (`pip install hyperon`). |
| MetaMask transaction fails | Verify MetaMask uses the Hardhat network (`127.0.0.1:8545`) and you imported a funded account. |

This file should guide any developer looking to understand the architectural rationale, setup steps, and extension points for the new Solidity-based implementation.
