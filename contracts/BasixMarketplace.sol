// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title BASIX IP Marketplace Smart Contract
 * @dev A comprehensive marketplace for digital assets with collaborative ownership,
 * dynamic pricing, and automated royalty distribution.
 */
contract BasixMarketplace {
    // Events
    event CreatorRegistered(uint256 indexed creatorId, address indexed creatorAddress, string name);
    event AssetCreated(uint256 indexed assetId, uint256 indexed creatorId, string assetType, uint256 price, uint256 royaltyPercentage);
    event AssetPurchased(uint256 indexed assetId, address indexed buyer, address indexed seller, uint256 price, uint256 royaltyAmount);
    event OwnershipTransferred(uint256 indexed assetId, address indexed fromAddress, address indexed toAddress, uint256 percentage);
    event FundingCampaignCreated(uint256 indexed campaignId, uint256 indexed creatorId, uint256 targetAmount, uint256 deadline);
    event FundingContribution(uint256 indexed campaignId, address indexed contributor, uint256 amount);

    // Structs
    struct Creator {
        address creatorAddress;
        string name;
        string email;
        uint256 reputation;
        bool isActive;
        uint256 registrationTime;
    }

    struct Asset {
        uint256 creatorId;
        string assetType;
        string title;
        string description;
        string metadataUri;
        uint256 price;
        uint256 royaltyPercentage;
        bool isActive;
        uint256 createdTime;
    }

    struct Ownership {
        address ownerAddress;
        uint256 assetId;
        uint256 percentage;
    }

    struct FundingCampaign {
        uint256 creatorId;
        string description;
        uint256 targetAmount;
        uint256 currentAmount;
        uint256 deadline;
        uint256 minContribution;
        bool isActive;
    }

    struct Transaction {
        address fromAddress;
        address toAddress;
        uint256 assetId;
        string transactionType;
        uint256 amount;
        uint256 timestamp;
    }

    // State Variables
    address public owner;
    
    // Counters (simulating the auto-increment logic if needed, or just using IDs passed in)
    // The Vyper contract seemed to use IDs as keys. We'll assume IDs are generated externally or we need counters.
    // Looking at the Vyper code, it had `creatorIdCounter` in Metta but the contract used `HashMap[uint256, Creator]`.
    // I'll add counters to be safe and self-contained.
    uint256 private _creatorIds;
    uint256 private _assetIds;
    uint256 private _campaignIds;

    mapping(uint256 => Creator) public creators;
    mapping(uint256 => Asset) public assets;
    mapping(uint256 => Ownership[]) public ownershipRecords;
    mapping(uint256 => FundingCampaign) public fundingCampaigns;
    mapping(uint256 => Transaction) public transactions;

    // Mappings for lookups
    mapping(address => uint256) public creatorByAddress;
    mapping(uint256 => mapping(address => uint256)) public assetOwners; // assetId -> owner -> percentage
    mapping(uint256 => uint256[]) public creatorAssets;
    mapping(uint256 => mapping(address => uint256)) public campaignContributors;

    constructor() {
        owner = msg.sender;
        _creatorIds = 1000;
        _assetIds = 2000;
        _campaignIds = 4000;
    }

    // --- Modifiers ---
    modifier onlyCreator() {
        require(creatorByAddress[msg.sender] != 0, "Not a registered creator");
        _;
    }

    modifier onlyAssetOwner(uint256 assetId) {
        require(assetOwners[assetId][msg.sender] > 0, "Not an asset owner");
        _;
    }

    // --- Creator Functions ---

    function registerCreator(string memory name, string memory email) external {
        require(creatorByAddress[msg.sender] == 0, "Creator already registered");
        
        _creatorIds++;
        uint256 newCreatorId = _creatorIds;

        creators[newCreatorId] = Creator({
            creatorAddress: msg.sender,
            name: name,
            email: email,
            reputation: 0,
            isActive: true,
            registrationTime: block.timestamp
        });

        creatorByAddress[msg.sender] = newCreatorId;

        emit CreatorRegistered(newCreatorId, msg.sender, name);
    }

    function getCreator(uint256 creatorId) external view returns (Creator memory) {
        return creators[creatorId];
    }

    // --- Asset Functions ---

    function createAsset(
        string memory assetType,
        string memory title,
        string memory description,
        string memory metadataUri,
        uint256 price,
        uint256 royaltyPercentage
    ) external onlyCreator {
        require(royaltyPercentage <= 100, "Invalid royalty percentage");

        _assetIds++;
        uint256 newAssetId = _assetIds;
        uint256 creatorId = creatorByAddress[msg.sender];

        assets[newAssetId] = Asset({
            creatorId: creatorId,
            assetType: assetType,
            title: title,
            description: description,
            metadataUri: metadataUri,
            price: price,
            royaltyPercentage: royaltyPercentage,
            isActive: true,
            createdTime: block.timestamp
        });

        // Initial ownership (100% to creator)
        Ownership memory initialOwnership = Ownership({
            ownerAddress: msg.sender,
            assetId: newAssetId,
            percentage: 100
        });
        ownershipRecords[newAssetId].push(initialOwnership);
        assetOwners[newAssetId][msg.sender] = 100;
        
        creatorAssets[creatorId].push(newAssetId);

        emit AssetCreated(newAssetId, creatorId, assetType, price, royaltyPercentage);
    }

    function purchaseAsset(uint256 assetId) external payable {
        Asset storage asset = assets[assetId];
        require(asset.isActive, "Asset not active");
        require(msg.value >= asset.price, "Insufficient funds");
        require(assetOwners[assetId][msg.sender] == 0, "Already an owner");

        // Simple logic: Buying 100% ownership from current owners (simplified for porting)
        // In a real fractional marketplace, you'd specify amount/percentage to buy.
        // Assuming single owner for simplicity or buying from creator.
        // For this port, I'll implement a simple "buy full rights" or "buy from creator" logic 
        // to match the likely intent of the Vyper contract's simple structure.
        
        // Distribute payment
        uint256 royaltyAmount = (msg.value * asset.royaltyPercentage) / 100;
        uint256 sellerAmount = msg.value - royaltyAmount;

        // Find current owner (simplified: assuming 1st record is current owner for full sale)
        // A robust implementation would handle multiple owners.
        Ownership[] storage owners = ownershipRecords[assetId];
        require(owners.length > 0, "No owners found");
        
        // Paying the first owner (usually creator in this simple model)
        address payable seller = payable(owners[0].ownerAddress);
        
        // Transfer funds
        seller.transfer(sellerAmount);
        
        // Pay royalty to creator
        Creator memory creator = creators[asset.creatorId];
        payable(creator.creatorAddress).transfer(royaltyAmount);

        // Transfer Ownership
        // Remove old owner
        delete assetOwners[assetId][seller];
        // Add new owner
        assetOwners[assetId][msg.sender] = 100;
        
        // Update records
        owners[0].ownerAddress = msg.sender;

        emit AssetPurchased(assetId, msg.sender, seller, msg.value, royaltyAmount);
        emit OwnershipTransferred(assetId, seller, msg.sender, 100);
    }

    // --- Funding Functions ---

    function createFundingCampaign(
        string memory description,
        uint256 targetAmount,
        uint256 durationInSeconds,
        uint256 minContribution
    ) external onlyCreator {
        _campaignIds++;
        uint256 newCampaignId = _campaignIds;
        uint256 creatorId = creatorByAddress[msg.sender];

        fundingCampaigns[newCampaignId] = FundingCampaign({
            creatorId: creatorId,
            description: description,
            targetAmount: targetAmount,
            currentAmount: 0,
            deadline: block.timestamp + durationInSeconds,
            minContribution: minContribution,
            isActive: true
        });

        emit FundingCampaignCreated(newCampaignId, creatorId, targetAmount, block.timestamp + durationInSeconds);
    }

    function contributeToCampaign(uint256 campaignId) external payable {
        FundingCampaign storage campaign = fundingCampaigns[campaignId];
        require(campaign.isActive, "Campaign not active");
        require(block.timestamp < campaign.deadline, "Campaign ended");
        require(msg.value >= campaign.minContribution, "Contribution too low");

        campaign.currentAmount += msg.value;
        campaignContributors[campaignId][msg.sender] += msg.value;

        emit FundingContribution(campaignId, msg.sender, msg.value);
    }
    
    // Helper to withdraw funds from campaign (if successful)
    function withdrawCampaignFunds(uint256 campaignId) external {
        FundingCampaign storage campaign = fundingCampaigns[campaignId];
        require(campaign.creatorId == creatorByAddress[msg.sender], "Not campaign creator");
        require(campaign.currentAmount >= campaign.targetAmount, "Target not reached");
        require(campaign.isActive, "Already withdrawn or inactive");

        campaign.isActive = false;
        payable(msg.sender).transfer(campaign.currentAmount);
    }
}
