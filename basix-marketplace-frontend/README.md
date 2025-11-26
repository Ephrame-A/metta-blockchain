# Basix Marketplace Frontend

This is the React + Vite client for the BASIX IP Marketplace. It talks to the FastAPI backend for MeTTa-powered data and uses MetaMask + the deployed Solidity contract for on-chain actions.

## Project structure

- `src/contexts/Web3Context.jsx`: Connects to MetaMask, loads the ABI/address from `/api/blockchain/contract-info`, and exposes helper functions such as `registerCreator`, `createAsset`, and `purchaseAsset`.
- `src/pages/*`: Screens for creators, assets, analytics, and funding campaigns.
- `src/utils/api.js`: Axios helper that targets `VITE_API_BASE_URL` (defaults to `http://localhost:8000`).
- `vite.config.js`, `tailwind.config.js`, `postcss.config.js`: Vite + Tailwind configuration.

## Getting started

1. **Install Dependencies**

   ```bash
   npm install
   ```

2. **Run in development mode**

   ```bash
   npm run dev
   ```

   Open `http://localhost:5173` (Vite dev server) in your browser.

3. **Build for production**

   ```bash
   npm run build
   ```

4. **Preview production build**

   ```bash
   npm run preview
   ```

## Environment variables

Create a `.env` or `.env.local` file in this directory to override defaults (optional):

```env
VITE_API_BASE_URL=http://localhost:8000
VITE_CONTRACT_INFO_ENDPOINT=/api/blockchain/contract-info
```

The frontend automatically fetches `/api/blockchain/contract-info` to determine the contract ABI and address deployed by Hardhat.

## Testing blockchain interactions

1. Start the backend (`uvicorn backend.backend:app --reload --port 8000`).
2. Start the Hardhat node + deploy script, as described in the repo README.
3. Connect MetaMask to `http://127.0.0.1:8545` and import one of the Hardhat accounts.
4. Use the frontend to register a creator, create an asset, or purchase an asset. MetaMask will pop up for each transaction.
5. Inspect Hardhat logs to confirm events such as `AssetCreated` and `AssetPurchased` were emitted.

## Tips

- The frontend uses Tailwind for styling — adjust `tailwind.config.js` to add custom branding colors.
- If your API runs on another host/port, update `VITE_API_BASE_URL` and restart the dev server.
- The `Web3Context` exposes `loading`, `account`, and `contract` so you can build new buttons and widgets that reuse the contract instance.
