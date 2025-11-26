# BASIX IP Marketplace — Developer Quickstart

This repo demonstrates a full-stack marketplace that couples symbolic AI (MeTTa) with blockchain enforcement. The current stack consists of:

- **React + Vite** (`basix-marketplace-frontend`) for the Web3 UI and MetaMask interactions.
- **FastAPI + Hyperon MeTTa** (`backend/backend.py` + `basix_kb.metta`) for reasoning, validation, and REST APIs.
- **Solidity contract** (`contracts/BasixMarketplace.sol`) deployed with **Hardhat**. `scripts/deploy.js` emits ABI/address to `deploy/compiled_contract.json` for the backend/front end.

This README covers the updated Solidity + Hardhat workflow; the previous Vyper contract and Python-based deploy scripts were removed.

> **Demo Walkthrough:** For a step-by-step guide on running the end-to-end demo, please see [demo.md](demo.md).

## Architecture at a glance

```
React UI (MetaMask + off-chain forms)
    ↕
FastAPI + Hyperon MeTTa (business logic, knowledge base)
    ↕
Solidity contract (Hardhat node, on-chain enforcement)
```

1. The frontend calls backend APIs for creators, assets, funding, and AI agents.
2. The backend records logic in MeTTa spaces and consults the Solidity contract via `web3`.
3. Transactions from the frontend run through MetaMask and interact with `BasixMarketplace`.

## Prerequisites

- Node.js (v16+)
- npm (or pnpm/yarn)
- Python 3.8+
- MetaMask (for frontend blockchain flows)
- (Optional) Hyperon CLI if you need to inspect KB execution outside Python.

## Setup steps

1. **Install repo dependencies**

   ```bash
   npm install
   cd basix-marketplace-frontend
   npm install
   cd -
   python -m venv .venv
   source .venv/Scripts/activate  # Windows Git Bash; adjust for other shells
   pip install -r requirements.txt
   ```

2. **Configure environment** (create `.env` in repo root):

   ```env
   ETHEREUM_RPC_URL=http://127.0.0.1:8545
   PRIVATE_KEY=0x...           # for deployments; do not commit secrets
   METTA_KB_PATH=./backend/basix_kb.metta
   ```

3. **Compile & deploy the contract** (requires a running Hardhat node)

   ```bash
   npx hardhat compile
   npx hardhat run scripts/deploy.js --network localhost
   ```

   This writes `deploy/compiled_contract.json`, which both backend and frontend read for contract interaction.

4. **Start the Hardhat node** (keep running in a separate terminal)

   ```bash
   npx hardhat node
   ```

## Running the stack locally

1. **Backend API**

   ```bash
   source .venv/Scripts/activate
   uvicorn backend.backend:app --reload --host 0.0.0.0 --port 8000
   ```

2. **Frontend client**

   ```bash
   cd basix-marketplace-frontend
   npm run dev
   ```

3. **MetaMask setup**

   - Add a network pointing to `http://127.0.0.1:8545` (Chain ID `31337`).
   - Import one of the accounts printed by `npx hardhat node` (private keys are public for local testing).
   - Approve transactions triggered by the UI (register creator, mint asset, purchase asset).

## Key endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/health` | FastAPI health + MeTTa readiness |
| POST | `/api/creators` | Register a creator (MeTTa + contract metadata) |
| POST | `/api/assets` | Create assets & register metadata |
| POST | `/api/transactions/purchase` | Process purchase and royalties |
| POST | `/api/funding/campaigns` | Create funding campaigns |
| POST | `/api/funding/contribute` | Submit a contribution |
| POST | `/api/agents/auto-approve/:assetId` | Run auto-approval agent |
| POST | `/api/agents/dynamic-pricing/:assetId` | Run dynamic-pricing agent |
| GET | `/api/analytics/marketplace` | Fetch marketplace stats |
| GET | `/api/blockchain/contract-info` | ABI + address for the deployed contract (reads `deploy/compiled_contract.json`)

## MeTTa knowledge base

- Located at `backend/basix_kb.metta`.
- Defines spaces such as `&creators`, `&assets`, `&ownership`, `&transactions`, and `&funding`.
- Backend registers Python operations (`current-timestamp`, `generate-uuid`, `calculate-reputation`) for complex logic.
- Every API call logs the MeTTa query/response for transparency.

## Notes on the Solidity migration

- All smart contract work now lives in `contracts/BasixMarketplace.sol` (Solidity) and `scripts/deploy.js`.
- Old Vyper file `contracts/basix_marketplace.vy` and Python deploy scripts were removed in favor of Hardhat.
- Frontend/backend code uses camelCase contract methods (`registerCreator`, `createAsset`, `purchaseAsset`).
- `deploy/compiled_contract.json` is the single source of truth for ABI/address — avoid manually editing it.

## Troubleshooting

- **`npx hardhat` complains about missing local install (HHE22)**: run `npm install` at the repo root before invoking Hardhat.
- **Backend can9t find the contract**: re-run `npx hardhat run scripts/deploy.js --network localhost` and restart the backend.
- **MetaMask transaction fails**: ensure you9re connected to `http://127.0.0.1:8545` and the account has ETH from `npx hardhat node`.
- **MeTTa not initialized**: verify `hyperon` is installed in `.venv` (`pip install hyperon`) and that `backend/basix_kb.metta` loads without syntax errors.

## Next steps (optional)

1. Write automated integration tests that call the backend APIs and confirm contract events via Hardhat.
2. Add CI workflows that install dependencies, run Hardhat tests, and start the backend.
3. Extend MeTTa KB with new agents or reasoning operations — the backend exposes `python_to_metta_args` to help you craft queries.
