const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Deploying BasixMarketplace...");

  const BasixMarketplace = await hre.ethers.getContractFactory("BasixMarketplace");
  const basixMarketplace = await BasixMarketplace.deploy();

  await basixMarketplace.waitForDeployment();

  const address = await basixMarketplace.getAddress();
  console.log("BasixMarketplace deployed to:", address);

  // Save the contract address and ABI for the frontend/backend to use
  const artifact = await hre.artifacts.readArtifact("BasixMarketplace");
  const contractData = {
    contract_address: address,
    contract_abi: artifact.abi
  };

  // Save to deploy/compiled_contract.json (overwriting the old one for compatibility)
  const deployDir = path.join(__dirname, "../deploy");
  if (!fs.existsSync(deployDir)) {
    fs.mkdirSync(deployDir);
  }
  
  fs.writeFileSync(
    path.join(deployDir, "compiled_contract.json"),
    JSON.stringify(contractData, null, 2)
  );
  
  console.log("Contract data saved to deploy/compiled_contract.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
