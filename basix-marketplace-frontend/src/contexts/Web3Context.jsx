// src/contexts/Web3Context.jsx
import React, { createContext, useContext, useState, useEffect } from "react";
import Web3 from "web3";
import { blockchainAPI } from "../utils/api";

const Web3Context = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useWeb3 = () => {
  const context = useContext(Web3Context);
  if (!context) {
    throw new Error("useWeb3 must be used within a Web3Provider");
  }
  return context;
};

export const Web3Provider = ({ children }) => {
  const [web3, setWeb3] = useState(null);
  const [account, setAccount] = useState(null);
  const [connected, setConnected] = useState(false);
  const [chainId, setChainId] = useState(null);
  const [contract, setContract] = useState(null);
  const [loading, setLoading] = useState(false);

  // Initialize Web3 and MetaMask connection
  const connectWallet = async () => {
    setLoading(true);
    try {
      if (typeof window.ethereum !== "undefined") {
        const web3Instance = new Web3(window.ethereum);

        // Request account access
        const accounts = await window.ethereum.request({
          method: "eth_requestAccounts",
        });

        if (accounts.length > 0) {
          setWeb3(web3Instance);
          setAccount(accounts[0]);
          setConnected(true);

          // Get chain ID
          const chainId = await web3Instance.eth.getChainId();
          setChainId(chainId);

          // Initialize contract
          await initializeContract(web3Instance);

          console.log("Wallet connected:", accounts[0]);
        }
      } else {
        throw new Error("MetaMask not detected. Please install MetaMask.");
      }
    } catch (error) {
      console.error("Failed to connect wallet:", error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  // Initialize smart contract
  const initializeContract = async (web3Instance) => {
    try {
      const contractInfo = await blockchainAPI.getContractInfo();
      const contractData = contractInfo?.data || contractInfo;
      const contractAddress = contractData?.contract_address;
      const contractAbi = contractData?.contract_abi;

      if (contractAddress && contractAbi) {
        const contractInstance = new web3Instance.eth.Contract(
          contractAbi,
          contractAddress
        );
        setContract(contractInstance);
        console.log("Contract initialized:", contractAddress);
        return contractInstance;
      }

      console.warn("Contract info missing from backend response");
    } catch (error) {
      console.error("Failed to initialize contract:", error);
    }
    return null;
  };

  // Disconnect wallet
  const disconnectWallet = () => {
    setWeb3(null);
    setAccount(null);
    setConnected(false);
    setChainId(null);
    setContract(null);
  };

  // Check if address is registered creator
  const checkIsCreator = async (address, existingContract = null) => {
    let activeContract = existingContract || contract;
    if (!activeContract && web3) {
        activeContract = await initializeContract(web3);
    }
    if (!activeContract) return false;

    try {
        const creatorId = await activeContract.methods.creatorByAddress(address).call();
        // Handle BigInt or String return values safely
        return creatorId && String(creatorId) !== "0";
    } catch (error) {
        console.error("Failed to check creator status:", error);
        return false;
    }
  };

  // Register creator on blockchain
  const registerCreatorOnBlockchain = async (name, email) => {
    let activeContract = contract;
    if (!activeContract) {
        console.warn("Contract not initialized, attempting to initialize...");
        if (web3) {
            activeContract = await initializeContract(web3);
        } else {
             throw new Error("Wallet not connected");
        }
    }
    
    // Re-check after initialization attempt
    if (!activeContract || !account) {
      throw new Error("Wallet not connected or contract not initialized");
    }

    try {
      // Check if already registered
      const isRegistered = await checkIsCreator(account, activeContract);
      if (isRegistered) {
          console.log("User already registered on blockchain, skipping transaction.");
          return "ALREADY_REGISTERED";
      }

      const gasEstimate = await activeContract.methods
        .registerCreator(name, email)
        .estimateGas({ from: account });

      const result = await activeContract.methods.registerCreator(name, email).send({
        from: account,
        gas: gasEstimate,
      });

      return result.transactionHash;
    } catch (error) {
      console.error("Blockchain registration failed:", error);
      // Provide more user-friendly error if possible
      if (error.message.includes("Internal JSON-RPC error")) {
          throw new Error("Blockchain transaction failed. You might already be registered or the contract rejected the request.");
      }
      throw error;
    }
  };

  // Create asset on blockchain
  const createAssetOnBlockchain = async (assetData) => {
    let activeContract = contract;
    if (!activeContract) {
        console.warn("Contract not initialized, attempting to initialize...");
        if (web3) {
            activeContract = await initializeContract(web3);
        } else {
             throw new Error("Wallet not connected");
        }
    }

    if (!activeContract || !account) {
      throw new Error("Wallet not connected or contract not initialized");
    }

    try {
      // Check if registered
      const isRegistered = await checkIsCreator(account, activeContract);
      if (!isRegistered) {
          throw new Error("You must be registered as a creator on the blockchain to create assets.");
      }

      const normalizedPrice = Number(assetData.price || 0);
      const priceWei = Web3.utils.toWei(normalizedPrice.toString(), "ether");

      const gasEstimate = await activeContract.methods
        .createAsset(
          assetData.asset_type,
          assetData.title,
          assetData.description,
          assetData.metadata_uri,
          priceWei,
          assetData.royalty_percentage
        )
        .estimateGas({ from: account });

      const result = await activeContract.methods
        .createAsset(
          assetData.asset_type,
          assetData.title,
          assetData.description,
          assetData.metadata_uri,
          priceWei,
          assetData.royalty_percentage
        )
        .send({
          from: account,
          gas: gasEstimate,
        });

      return result.transactionHash;
    } catch (error) {
      console.error("Blockchain asset creation failed:", error);
      if (error.message.includes("Internal JSON-RPC error")) {
          throw new Error("Blockchain transaction failed. Ensure you are a registered creator and inputs are valid.");
      }
      throw error;
    }
  };

  // Purchase asset on blockchain
  const purchaseAssetOnBlockchain = async (assetId, priceEth) => {
    let activeContract = contract;
    if (!activeContract) {
        console.warn("Contract not initialized, attempting to initialize...");
        if (web3) {
            activeContract = await initializeContract(web3);
        } else {
             throw new Error("Wallet not connected");
        }
    }

    if (!activeContract || !account) {
      throw new Error("Wallet not connected or contract not initialized");
    }

    try {
      const normalizedPrice = Number(priceEth || 0);
      const priceWei = Web3.utils.toWei(normalizedPrice.toString(), "ether");

      const gasEstimate = await activeContract.methods
        .purchaseAsset(assetId)
        .estimateGas({
          from: account,
          value: priceWei,
        });

      const result = await activeContract.methods
        .purchaseAsset(assetId)
        .send({
          from: account,
          value: priceWei,
          gas: gasEstimate,
        });

      return result.transactionHash;
    } catch (error) {
      console.error("Blockchain purchase failed:", error);
      throw error;
    }
  };

  // Transfer asset ownership on blockchain
  const transferAssetOnBlockchain = async (toAddress, assetId, percentage) => {
    let activeContract = contract;
    if (!activeContract) {
        if (web3) {
            activeContract = await initializeContract(web3);
        } else {
             throw new Error("Wallet not connected");
        }
    }

    if (!activeContract || !account) {
      throw new Error("Wallet not connected or contract not initialized");
    }

    try {
      const gasEstimate = await activeContract.methods
        .transferAsset(toAddress, assetId, percentage)
        .estimateGas({ from: account });

      const result = await activeContract.methods
        .transferAsset(toAddress, assetId, percentage)
        .send({
          from: account,
          gas: gasEstimate,
        });

      return result.transactionHash;
    } catch (error) {
      console.error("Blockchain transfer failed:", error);
      throw error;
    }
  };

  // Create funding campaign on blockchain
  const createCampaignOnBlockchain = async (title, description, targetAmount, durationDays, minContribution = 0.01) => {
      let activeContract = contract;
      if (!activeContract) {
          if (web3) {
              activeContract = await initializeContract(web3);
          } else {
               throw new Error("Wallet not connected");
          }
      }
  
      if (!activeContract || !account) {
        throw new Error("Wallet not connected or contract not initialized");
      }
  
      try {
        const targetWei = Web3.utils.toWei(targetAmount.toString(), "ether");
        const minContributionWei = Web3.utils.toWei(minContribution.toString(), "ether");
        const durationSeconds = durationDays * 24 * 60 * 60;
        
        // Contract signature: createFundingCampaign(description, targetAmount, durationInSeconds, minContribution)
        // Note: 'title' is not stored on-chain in this contract version
        const gasEstimate = await activeContract.methods
          .createFundingCampaign(description, targetWei, durationSeconds, minContributionWei)
          .estimateGas({ from: account });
  
        const result = await activeContract.methods
          .createFundingCampaign(description, targetWei, durationSeconds, minContributionWei)
          .send({
            from: account,
            gas: gasEstimate,
          });
  
        return result.transactionHash;
      } catch (error) {
        console.error("Blockchain campaign creation failed:", error);
        throw error;
      }
  };

  // Contribute to campaign on blockchain
  const contributeToCampaignOnBlockchain = async (campaignId, amountEth) => {
      let activeContract = contract;
      if (!activeContract) {
          if (web3) {
              activeContract = await initializeContract(web3);
          } else {
               throw new Error("Wallet not connected");
          }
      }
  
      if (!activeContract || !account) {
        throw new Error("Wallet not connected or contract not initialized");
      }
  
      try {
        const amountWei = Web3.utils.toWei(amountEth.toString(), "ether");
        
        const gasEstimate = await activeContract.methods
          .contributeToCampaign(campaignId)
          .estimateGas({ 
              from: account,
              value: amountWei
          });
  
        const result = await activeContract.methods
          .contributeToCampaign(campaignId)
          .send({
            from: account,
            value: amountWei,
            gas: gasEstimate,
          });
  
        return result.transactionHash;
      } catch (error) {
        console.error("Blockchain contribution failed:", error);
        throw error;
      }
  };

  // Withdraw campaign funds
  const withdrawCampaignFundsOnBlockchain = async (campaignId) => {
      let activeContract = contract;
      if (!activeContract) {
          if (web3) {
              activeContract = await initializeContract(web3);
          } else {
               throw new Error("Wallet not connected");
          }
      }
  
      if (!activeContract || !account) {
        throw new Error("Wallet not connected or contract not initialized");
      }
  
      try {
        const gasEstimate = await activeContract.methods
          .withdrawCampaignFunds(campaignId)
          .estimateGas({ from: account });
  
        const result = await activeContract.methods
          .withdrawCampaignFunds(campaignId)
          .send({
            from: account,
            gas: gasEstimate,
          });
  
        return result.transactionHash;
      } catch (error) {
        console.error("Blockchain withdrawal failed:", error);
        throw error;
      }
  };

  // Listen for account changes
  useEffect(() => {
    if (typeof window.ethereum !== "undefined") {
      const handleAccountsChanged = (accounts) => {
        if (accounts.length === 0) {
          disconnectWallet();
        } else if (accounts[0] !== account) {
          setAccount(accounts[0]);
        }
      };

      const handleChainChanged = (chainId) => {
        setChainId(parseInt(chainId, 16));
        window.location.reload(); // Recommended by MetaMask
      };

      window.ethereum.on("accountsChanged", handleAccountsChanged);
      window.ethereum.on("chainChanged", handleChainChanged);

      return () => {
        if (window.ethereum.removeListener) {
          window.ethereum.removeListener(
            "accountsChanged",
            handleAccountsChanged
          );
          window.ethereum.removeListener("chainChanged", handleChainChanged);
        }
      };
    }
  }, [account]);

  const value = {
    web3,
    account,
    connected,
    chainId,
    contract,
    loading,
    connectWallet,
    disconnectWallet,
    registerCreatorOnBlockchain,
    createAssetOnBlockchain,
    purchaseAssetOnBlockchain,
    transferAssetOnBlockchain,
    createCampaignOnBlockchain,
    contributeToCampaignOnBlockchain,
    withdrawCampaignFundsOnBlockchain,
    checkIsCreator,
  };

  return <Web3Context.Provider value={value}>{children}</Web3Context.Provider>;
};
