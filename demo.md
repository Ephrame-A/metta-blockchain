# BASIX IP Marketplace — End-to-End Demo Guide

This document walks through the current developer demo flow for the BASIX IP Marketplace. The stack is now comprised of a React + Vite frontend, a FastAPI + MeTTa backend, and a Solidity smart contract managed with Hardhat.

## Architecture Flow

```
React + Vite (frontend)  <-- API -->  FastAPI + Hyperon MeTTa (backend)  <--->  Solidity contracts (Hardhat node)
```

- **Frontend:** `basix-marketplace-frontend` connects to MetaMask, displays marketplace data, and wires user actions to backend APIs and on-chain calls.
- **Backend:** `backend/backend.py` orchestrates MeTTa (via `backed/basix_kb.metta`), validates requests, and calls the deployed contract using the ABI found in `deploy/compiled_contract.json`.
- **Smart Contract:** The Solidity `BasixMarketplace` contract (in `contracts/BasixMarketplace.sol`) handles ownership, purchases, and royalty flows.

## Prerequisites & Setup

1. **Install core tooling**

   ```bash
   npm install
   cd basix-marketplace-frontend
   npm install
   cd -
   python -m venv .venv
   source .venv/Scripts/activate  # Windows Git Bash
   pip install -r requirements.txt
   ```

2. **Configure the environment**

   Create a `.env` file (backend root) with the values that apply to your network:

   ```env
   ETHEREUM_RPC_URL=http://127.0.0.1:8545
   PRIVATE_KEY=0x...           # optional for local development
   METTA_KB_PATH=./backend/basix_kb.metta
   ```

3. **Compile and deploy the contract**

   ```bash
   npx hardhat compile
   npx hardhat run scripts/deploy.js --network localhost
   ```

   The deploy script writes `deploy/compiled_contract.json`, which the backend serves via `/api/blockchain/contract-info` and the frontend loads to instantiate `web3` contracts.

## Local Demo Flow

1. **Start Hardhat node**:

   ```bash
   npx hardhat node
   ```

2. **Deploy contract** (only needs to be re-run when the contract or network changes):

   ```bash
   npx hardhat run scripts/deploy.js --network localhost
   ```

3. **Start the backend**:

   ```bash
   source .venv/Scripts/activate
   uvicorn backend.backend:app --reload --host 0.0.0.0 --port 8000
   ```

4. **Start the frontend**:

   ```bash
   cd basix-marketplace-frontend
   npm run dev
   ```

5. **Connect MetaMask**:

   - Add a network pointing to `http://127.0.0.1:8545` (Chain ID `31337`).
   - Import any Hardhat account using the private key printed by `npx hardhat node`.
   - Approve transactions for creator registration, asset creation, and purchases.

## Demo Phases

| Phase | Focus | Notes |
| --- | --- | --- |
| Health check | `GET /health` | Confirms FastAPI, MeTTa, and blockchain connectivity. |
| Creator registration | `POST /api/creators` | Verifies data is stored in MeTTa and returns a creator ID. |
| Asset creation | `POST /api/assets` | Adds a new asset to the knowledge base and registers metadata. |
| Purchase | `POST /api/transactions/purchase` | Logs transactions, triggers MeTTa reasoning, and triggers on-chain purchase (via frontend). |
| Funding | `/api/funding/...` | Routes contributions and withdrawals through the AI + contract layers. |
| AI Agents | `/api/agents/...` | Runs auto-approval and dynamic pricing reasoning. |
| Analytics | `/api/analytics/...` | Reports marketplace KPI snapshots from MeTTa. |

## Sample API Calls

```bash
curl -X POST http://localhost:8000/api/creators \
  -H "Content-Type: application/json" \
  -d '{"name":"Alice","email":"alice@example.com","wallet_address":"0x90F79bf6EB2c4f870365E785982E1f101E93b906"}'

curl -X POST http://localhost:8000/api/assets \\
   -H "Content-Type: application/json" \\
   -d '{"creator_wallet":"0x90F79bf6EB2c4f870365E785982E1f101E93b906","asset_type":"NFT","title":"Digital Art","description":"Series #1","metadata_uri":"ipfs://...","price":0.3,"royalty_percentage":8}'
```

The frontend uses the same contract data (ABI + address) to call `registerCreator`, `createAsset`, and `purchaseAsset` via MetaMask, so on-chain state mirrors MeTTa reasoning.

## MetaMask Interaction

- Connect wallet from the React UI and confirm MetaMask prompts.
- Register a creator, create an asset, or purchase a listing to emit the `AssetPurchased` event on the Hardhat node.
- Watch the Hardhat terminal for transaction receipts and confirm `contract_address` matches `deploy/compiled_contract.json`.

## Common Test Scenarios

- Invalid creator payload → expects FastAPI validation error (42x status, error body referencing `name`, `email`).
- Missing asset → `GET /api/assets/9999` returns `404` with `detail: "Asset not found"`.
- Purchase with insufficient funds → `POST /api/transactions/purchase` should bubble up MeTTa error "Purchase failed: Insufficient payment".

## Monitoring

- **Backend**: follow `uvicorn` logs for MeTTa evaluations and contract configuration.
- **Frontend**: the React DevTools console displays contract initialization logs, errors, and network status.
- **Hardhat node**: the JSON-RPC server prints deployed transactions and events (look for our `BasixMarketplace` address at the top of the log).

## Wrap-up

Use this demo guide when showcasing the full flow: React UI → FastAPI + MeTTa reasoning → Solidity contract enforcement. If you want automation, script the API calls above or add Cypress tests that exercise the UI-backed blockchain transactions.
