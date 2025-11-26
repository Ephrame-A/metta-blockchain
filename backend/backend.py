"""
BASIX IP Marketplace - FastAPI Backend with MeTTa-Hyperon Integration
Proper integration flow: Frontend → FastAPI → MeTTa (via Hyperon) → Blockchain
"""

import asyncio
import json
import os
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Any, Union
import uuid

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field, EmailStr
from web3 import Web3
import uvicorn

# MeTTa-Hyperon Integration
from hyperon import MeTTa, E, S, V, G, ValueAtom, OperationAtom

class MettaSymbol:
    """Wrapper for MeTTa symbols to prevent string quoting"""
    def __init__(self, name: str):
        self.name = name
    
    def __str__(self):
        return self.name

# Initialize FastAPI app
app = FastAPI(
    title="BASIX IP Marketplace API",
    description="AI-powered marketplace with MeTTa knowledge representation",
    version="1.0.0"
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:8501", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security
security = HTTPBearer()

# Configuration
class Config:
    ETHEREUM_RPC_URL = os.getenv("ETHEREUM_RPC_URL", "http://localhost:8545")
    CONTRACT_ADDRESS = os.getenv("CONTRACT_ADDRESS", "")
    PRIVATE_KEY = os.getenv("PRIVATE_KEY", "")
    METTA_KB_PATH = "./basix_kb.metta"

config = Config()

# Web3 and Contract Setup
web3 = Web3(Web3.HTTPProvider(config.ETHEREUM_RPC_URL))
contract = None

def initialize_contract():
    """Initialize blockchain contract"""
    global contract
    if not contract and config.CONTRACT_ADDRESS:
        try:
            # Get contract info from deploy file
            deploy_path = os.path.join(os.path.dirname(__file__), '..', 'deploy', 'compiled_contract.json')
            with open(deploy_path, 'r') as f:
                contract_data = json.load(f)
            
            contract_address = contract_data.get('contract_address')
            contract_abi = contract_data.get('contract_abi')
            
            if contract_address and contract_abi:
                contract = web3.eth.Contract(contract_abi, contract_address)
                print(f"Contract initialized: {contract_address}")
            else:
                print("Contract address or ABI missing in deploy file")
        except Exception as e:
            print(f"Failed to initialize contract: {e}")

# Initialize contract on startup
initialize_contract()

def check_wallet_registered(wallet_address: str) -> bool:
    """Check if wallet is registered as creator on blockchain"""
    global contract
    if not contract:
        initialize_contract()
    
    if not contract:
        print("Contract not initialized, cannot check registration")
        return False
    
    try:
        creator_id = contract.functions.creatorByAddress(wallet_address).call()
        # Handle BigInt return safely
        return creator_id is not None and int(creator_id) != 0
    except Exception as e:
        print(f"Error checking wallet registration: {e}")
        return False

# MeTTa Knowledge Base Manager
class MeTTaKnowledgeManager:
    def __init__(self):
        self.metta = None
        self.initialized = False
        self.creators_space = None
        self.assets_space = None
        
        self.initialize_metta()
    
    def initialize_metta(self):
        """Initialize MeTTa interpreter and load knowledge base"""
        try:
            self.metta = MeTTa()
            
            # Load the knowledge base from file if it exists
            knowledge_path = os.path.join(os.path.dirname(__file__), 'basix_kb.metta')
            print("Metta path", knowledge_path)
            with open(knowledge_path, 'r') as f:
                kb_content = f.read()
            self.metta.run(kb_content)
            
            # Create dedicated spaces for different domains
            
            # Register Python operations for complex calculations
            self.register_python_operations()
            
            self.initialized = True
            print("MeTTa Knowledge Base initialized successfully")
            
        except Exception as e:
            print(f"Failed to initialize MeTTa: {e}")
            self.initialized = False
    
    def register_python_operations(self):
        """Register Python operations that can be called from MeTTa"""
        if not self.metta:
            return
        
        # Register timestamp function
        def current_timestamp():
            return [ValueAtom(int(datetime.now().timestamp()), 'Number')]
        
        timestamp_op = OperationAtom("current-timestamp", current_timestamp, unwrap=False)
        self.metta.register_atom("current-timestamp", timestamp_op)
        
        # Register UUID generation
        def generate_uuid():
            return [ValueAtom(str(uuid.uuid4()), 'String')]
        
        uuid_op = OperationAtom("generate-uuid", generate_uuid, unwrap=False)
        self.metta.register_atom("generate-uuid", uuid_op)
        
        # Register reputation calculation
        def calculate_reputation(base_rep: int, transaction_bonus: int, review_score: int):
            new_rep = base_rep + transaction_bonus + (review_score * 2)
            return [ValueAtom(max(0, min(100, new_rep)), 'Number')]
        
        rep_op = OperationAtom("calculate-reputation", calculate_reputation)
        self.metta.register_atom("calculate-reputation", rep_op)
    
    def execute_query(self, query: str) -> Dict[str, Any]:
        """Execute MeTTa query and return structured result"""
        if not self.initialized or not self.metta:
            return {"success": False, "error": "MeTTa not initialized"}
        
        try:
            result = self.metta.run(query)
            print(f'query {query}')
            print("Metta Execute Query Result", result)
            return {
                "success": True,
                "result": self.parse_metta_result(result),
                "query": query
            }
        except Exception as e:
            return {
                "success": False,
                "error": str(e),
                "query": query
            }
    
    def parse_metta_result(self, result: List) -> Any:
        """Parse MeTTa result into Python-friendly format"""
        if not result:
            return None
        
        parsed_results = []
        for item in result:
            if isinstance(item, list):
                parsed_item = []
                for atom in item:
                    parsed_item.append(self.atom_to_python(atom))
                parsed_results.append(parsed_item)
            else:
                parsed_results.append(self.atom_to_python(item))
        
        return parsed_results[0] if len(parsed_results) == 1 else parsed_results
    
    def atom_to_python(self, atom) -> Any:
        """Convert MeTTa atom to Python value"""
        if hasattr(atom, 'get_object'):
            # Grounded atom
            obj = atom.get_object()
            if hasattr(obj, 'value'):
                return obj.value
            return str(obj)
        elif hasattr(atom, 'get_name'):
            # Symbol or Variable atom
            return atom.get_name()
        elif hasattr(atom, 'get_children'):
            # Expression atom
            return [self.atom_to_python(child) for child in atom.get_children()]
        else:
            return str(atom)
    
    def python_to_metta_args(self, *args) -> str:
        """Convert Python arguments to MeTTa format"""
        metta_args = []
        for arg in args:
            if isinstance(arg, MettaSymbol):
                metta_args.append(str(arg))
            elif isinstance(arg, str):
                metta_args.append(f'"{arg}"')
            elif isinstance(arg, (int, float)):
                metta_args.append(str(arg))
            elif isinstance(arg, bool):
                metta_args.append("True" if arg else "False")
            elif isinstance(arg, dict):
                # Convert dict to MeTTa expression
                pairs = [f'({k} {self.python_to_metta_args(v)[0]})' for k, v in arg.items()]
                metta_args.append(f'({" ".join(pairs)})')
            else:
                metta_args.append(f'"{str(arg)}"')
        
        return " ".join(metta_args)


def _extract_metta_id(raw_result: Any) -> Optional[int]:
    """Normalize MeTTa execute_query parsed result to a single numeric id when possible.

    raw_result may be:
      - an int/str representing the id
      - a list like [ [ 'creatorInfo', 1000, 'name', ... ] ]
      - a list like [1000]
      - an empty list or None
      - an Error expression like [(Error "..." ...)]
    Returns int id or None when it cannot be determined.
    """
    if raw_result is None:
        return None

    # Helper to check if a value looks like an ID
    def is_valid_id(val):
        return isinstance(val, int) or (isinstance(val, str) and val.isdigit())

    # If it's a direct value
    if is_valid_id(raw_result):
        return int(raw_result)

    # If it's a list wrapper, try to unwrap
    if isinstance(raw_result, list):
        if len(raw_result) == 0:
            return None
        
        # Check for Error expression
        if len(raw_result) > 0 and isinstance(raw_result[0], (list, tuple)) and len(raw_result[0]) > 0 and str(raw_result[0][0]) == 'Error':
            print(f"MeTTa Error encountered: {raw_result}")
            return None

        # Case: Nested list [[...]] - recurse
        if isinstance(raw_result[0], list):
            return _extract_metta_id(raw_result[0])

        # Case: ['creatorInfo', ID, ...] or similar structured atoms
        # We assume ID is usually the second element (index 1) if the first is a symbol
        if len(raw_result) > 1 and isinstance(raw_result[0], str) and is_valid_id(raw_result[1]):
            return int(raw_result[1])

        # Case: [ID] or [ID, ...]
        if len(raw_result) > 0 and is_valid_id(raw_result[0]):
            return int(raw_result[0])
            
    return None

# Initialize MeTTa Knowledge Manager
metta_kb = MeTTaKnowledgeManager()

# Pydantic Models
class CreatorRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    email: EmailStr
    wallet_address: str = Field(..., min_length=42, max_length=42)
    bio: Optional[str] = Field("", max_length=500)

class AssetRequest(BaseModel):
    creator_id: Optional[int] = None
    creator_wallet: str = Field(..., min_length=42, max_length=42)
    asset_type: str = Field(..., min_length=1, max_length=50)
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(default="", max_length=500)
    metadata_uri: str = Field(default="", max_length=200)
    price: float = Field(..., gt=0)
    royalty_percentage: int = Field(default=5, ge=0, le=20)
    tags: Optional[List[str]] = Field(default=[])

class PurchaseRequest(BaseModel):
    buyer_wallet: str
    asset_id: int = Field(..., gt=0)
    quantity: int = Field(default=1, gt=0)
    payment_amount: float = Field(..., gt=0)

class OwnershipTransferRequest(BaseModel):
    from_wallet: str
    to_wallet: str
    asset_id: int = Field(..., gt=0)
    percentage: int = Field(..., gt=0, le=100)

class FundingCampaignRequest(BaseModel):
    creator_wallet: str
    title: str = Field(..., min_length=1, max_length=200)
    description: str = Field(..., min_length=1, max_length=1000)
    target_amount: float = Field(..., gt=0)
    duration_days: int = Field(..., gt=0, le=365)
    min_contribution: float = Field(default=0.01, gt=0)
    campaign_id: Optional[int] = None  # On-chain campaign ID

class ContributionRequest(BaseModel):
    contributor_wallet: str
    campaign_id: int = Field(..., gt=0)
    amount: float = Field(..., gt=0)

# Response Models
class APIResponse(BaseModel):
    success: bool
    message: str
    data: Optional[Dict[str, Any]] = None
    timestamp: str = Field(default_factory=lambda: datetime.now().isoformat())

# Utility Functions
def create_response(success: bool, message: str, data: Any = None) -> APIResponse:
    """Create standardized API response"""
    return APIResponse(success=success, message=message, data=data)

async def log_transaction(transaction_type: str, details: Dict[str, Any]):
    """Log transaction to MeTTa knowledge base"""
    if not metta_kb.initialized:
        return None

    # Map common detail keys to MeTTa logTransaction parameters:
    # logTransaction expects: fromUserId, toUserId, assetId, transactionType, amount, price
    from_user = (
        details.get("from")
        or details.get("from_user")
        or details.get("creator_id")
        or details.get("buyer_id")
        or details.get("contributor_id")
        or 0
    )

    to_user = details.get("to") or details.get("to_user") or 0

    asset_id = details.get("asset_id") or details.get("campaign_id") or details.get("asset") or 0

    amount = details.get("amount") or details.get("target_amount") or details.get("payment_amount") or 0

    price = details.get("price") or details.get("value") or 0

    tx_data = metta_kb.python_to_metta_args(
        from_user,
        to_user,
        asset_id,
        MettaSymbol(transaction_type),
        amount,
        price,
    )

    query = f"!(logTransaction {tx_data})"
    print("logTransaction query:", query)
    return metta_kb.execute_query(query)

# API Endpoints

@app.get("/health")
async def health_check():
    """Health check with detailed system status"""
    return {
        "status": "healthy",

        "metta_available": True,
        "metta_initialized": metta_kb.initialized,
        "timestamp": datetime.now().isoformat(),
        "version": "1.0.0"
    }

@app.on_event("startup")
async def startup_event():
    """Initialize services on startup"""
    if not metta_kb.initialized:
        metta_kb.initialize_metta()

# Creator Management Endpoints

@app.post("/api/creators", response_model=APIResponse)
async def register_creator(creator_data: CreatorRequest):
    """Register a new creator in the marketplace"""
    try:
        wallet_addr = creator_data.wallet_address.lower()
        
        # Check if wallet is already registered in MeTTa
        query = f'!(getCreatorByWallet "{wallet_addr}")'
        result = metta_kb.execute_query(query)
        if result.get("success") and result.get("result"):
            # Already registered in MeTTa
            return create_response(
                False,
                "Wallet is already registered as a creator",
                {
                    "wallet_address": wallet_addr,
                    "already_registered": True
                }
            )
        
        # Execute MeTTa query to register creator
        query_args = metta_kb.python_to_metta_args(
            creator_data.name,
            creator_data.email,
            wallet_addr
        )
        print("Query Args", query_args)
        query = f"!(registerCreator {query_args})"
        
        result = metta_kb.execute_query(query)
        
        if result.get("success"):
            creator_id = _extract_metta_id(result["result"])
            
            # Log the registration
            try:
                await log_transaction("creator_registration", {
                    "creator_id": creator_id,
                    "wallet": wallet_addr,
                    "name": creator_data.name
                })
            except Exception as log_err:
                print(f"Logging failed: {log_err}")
            
            return create_response(
                True,
                f"Creator registered successfully with ID: {creator_id}",
                {
                    "creator_id": creator_id,
                    "name": creator_data.name,
                    "wallet_address": wallet_addr,
                    "metta_query": query
                }
            )
        else:
            raise HTTPException(
                status_code=500,
                detail=f"MeTTa registration failed: {result.get('error', 'Unknown error')}"
            )
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/creators/{creator_id}", response_model=APIResponse)
async def get_creator(creator_id: int):
    """Get creator information by ID"""
    try:
        query = f"!(getCreator {creator_id})"
        result = metta_kb.execute_query(query)
        
        if result.get("success") and result.get("result"):
            creator_data = result["result"]
            
            # Fetch reputation separately
            rep_query = f"!(match &creators (creatorProfile {creator_id} $status $created (reputation $rep)) (reputationInfo $rep))"
            rep_result = metta_kb.execute_query(rep_query)
            
            reputation = 0
            if rep_result.get("success"):
                raw_rep = rep_result["result"]
                # Parse (reputationInfo X)
                if isinstance(raw_rep, list) and len(raw_rep) > 0:
                    # Handle nested list [[...]]
                    if isinstance(raw_rep[0], list):
                        raw_rep = raw_rep[0]
                    
                    if len(raw_rep) > 1 and raw_rep[0] == 'reputationInfo':
                        reputation = raw_rep[1]
            
            # Inject reputation into creator_data if it's a list/structure we can modify
            # creator_data is likely [creatorInfo, id, name, email, wallet]
            # We'll wrap it in a dict for the frontend
            
            return create_response(
                True,
                "Creator retrieved successfully",
                {
                    "creator_id": creator_id,
                    "creator_info": creator_data,
                    "reputation": reputation,
                    "metta_query": query
                }
            )
        else:
            raise HTTPException(status_code=404, detail="Creator not found")
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/creators", response_model=APIResponse)
async def list_creators():
    """List all registered creators"""
    try:
        query = "!(getTopCreators)"
        result = metta_kb.execute_query(query)
        print("Metta get Creators", result)
        
        creators = result.get("result", [])
        # Handle single result unwrapped by parse_metta_result
        if isinstance(creators, list) and len(creators) > 0 and isinstance(creators[0], str):
             creators = [creators]

        # Enrich with reputation
        enriched_creators = []
        if isinstance(creators, list):
            for item in creators:
                # item: [creatorInfo, id, name, email, wallet]
                creator_id = None
                if isinstance(item, list) and len(item) > 1 and item[0] == 'creatorInfo':
                    creator_id = item[1]
                
                reputation = 0
                if creator_id:
                    rep_query = f"!(match &creators (creatorProfile {creator_id} $status $created (reputation $rep)) (reputationInfo $rep))"
                    rep_result = metta_kb.execute_query(rep_query)
                    if rep_result.get("success"):
                        raw_rep = rep_result["result"]
                        if isinstance(raw_rep, list) and len(raw_rep) > 0:
                             if isinstance(raw_rep[0], list): raw_rep = raw_rep[0]
                             if len(raw_rep) > 1 and raw_rep[0] == 'reputationInfo':
                                 reputation = raw_rep[1]
                
                # We can't easily append to the list if it's a fixed structure expected by frontend
                # But we can wrap it in a dict or append if frontend handles it
                # Let's return a list of dicts to be cleaner, or a structure the frontend understands
                # The frontend expects an array or object.
                # Let's return a dict structure for enriched data
                enriched_creators.append({
                    "creator_id": creator_id,
                    "creator_info": item,
                    "reputation": reputation
                })

        return create_response(
            True,
            "Creators listed successfully",
            {
                "creators": enriched_creators,
                "metta_query": query
            }
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/creators/wallet/{wallet_address}", response_model=APIResponse)
async def get_creator_by_wallet(wallet_address: str):
    """Retrieve creator information by wallet address"""
    try:
        normalized_wallet = wallet_address.lower()
        query = f'!(getCreatorByWallet "{normalized_wallet}")'
        result = metta_kb.execute_query(query)

        if result.get("success") and result.get("result"):
            data = result["result"]

            # Unwrap potential nesting from MeTTa parser
            if isinstance(data, list) and len(data) > 0 and isinstance(data[0], list):
                data = data[0]

            if isinstance(data, list) and len(data) >= 5 and data[0] == 'creatorInfo':
                creator_id = data[1]
                name = data[2]
                email = data[3]
                wallet = data[4]

                return create_response(
                    True,
                    "Creator retrieved successfully",
                    {
                        "creator_id": creator_id,
                        "name": name,
                        "email": email,
                        "wallet": wallet
                    }
                )

        raise HTTPException(status_code=404, detail="Creator not found")
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Asset Management Endpoints

@app.post("/api/assets", response_model=APIResponse)
async def create_asset(asset_data: AssetRequest):
    """Create a new digital asset"""
    try:
        # First, get or resolve creator ID from wallet address
        if asset_data.creator_id:
            creator_query = f'!(getCreator {asset_data.creator_id})'
        else:
            wallet_addr = asset_data.creator_wallet.lower()
            creator_query = f'!(getCreatorByWallet "{wallet_addr}")'
            
        creator_result = metta_kb.execute_query(creator_query)
        print("Creator Result", creator_result)
        
        if not creator_result.get("success"):
            raise HTTPException(status_code=400, detail="Creator wallet not found")
        
        creator_id = _extract_metta_id(creator_result.get("result"))
        if creator_id is None:
             raise HTTPException(status_code=400, detail="Could not resolve creator ID")
        
        # Create asset
        query_args = metta_kb.python_to_metta_args(
            creator_id,
            asset_data.asset_type,
            asset_data.title,
            asset_data.description,
            asset_data.metadata_uri,
            asset_data.price,
            asset_data.royalty_percentage
        )

        print("Query Result", query_args)
        query = f"!(createAsset {query_args})"
        
        result = metta_kb.execute_query(query)
        
        if result.get("success"):
            asset_id = _extract_metta_id(result["result"])
            
            # Log asset creation
            await log_transaction("asset_creation", {
                "asset_id": asset_id,
                "creator_id": creator_id,
                "title": asset_data.title,
                "type": asset_data.asset_type,
                "price": asset_data.price
            })
            
            return create_response(
                True,
                f"Asset created successfully with ID: {asset_id}",
                {
                    "asset_id": asset_id,
                    "creator_id": creator_id,
                    "title": asset_data.title,
                    "asset_type": asset_data.asset_type,
                    "price": asset_data.price,
                    "metta_query": query
                }
            )
        else:
            raise HTTPException(
                status_code=500,
                detail=f"Asset creation failed: {result.get('error', 'Unknown error')}"
            )
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/assets/{asset_id}", response_model=APIResponse)
async def get_asset(asset_id: int):
    """Get asset information by ID"""
    try:
        query = f"!(getAsset {asset_id})"
        result = metta_kb.execute_query(query)
        
        if result.get("success") and result.get("result"):
            asset_data = result["result"]
            return create_response(
                True,
                "Asset retrieved successfully",
                {
                    "asset_id": asset_id,
                    "asset_info": asset_data,
                    "metta_query": query
                }
            )
        else:
            raise HTTPException(status_code=404, detail="Asset not found")
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/assets", response_model=APIResponse)
async def list_assets():
    """List all available assets in marketplace"""
    try:
        query = "!(getMarketplaceAssets)"
        result = metta_kb.execute_query(query)
        
        assets = result.get("result", [])
        # Handle single result unwrapped by parse_metta_result
        if isinstance(assets, list) and len(assets) > 0 and isinstance(assets[0], str):
             assets = [assets]

        # Enrich assets with ownership info
        enriched_assets = []
        if isinstance(assets, list):
            for item in assets:
                # item structure: [assetDetails, id, creatorId, type, title, desc, uri, pricingInfo, price, royalty]
                # Note: The structure depends on how union-atom works in getMarketplaceAssets.
                # Based on previous read, it returns (union-atom $assetInfo $pricing)
                # This might result in a flat list or nested.
                # Let's assume the frontend handles the basic structure, but we want to add "owner_id".
                
                # We need to extract asset_id to query ownership
                asset_id = None
                if isinstance(item, list) and len(item) > 1:
                    # Try to find ID. Usually index 1 in assetDetails
                    if item[0] == 'assetDetails':
                        asset_id = item[1]
                
                if asset_id:
                    # Query ownership: find who owns 100% (or majority)
                    own_query = f"!(match &ownership (owns $ownerId {asset_id} 100) (ownerInfo $ownerId))"
                    own_result = metta_kb.execute_query(own_query)
                    
                    owner_id = None
                    if own_result.get("success"):
                        raw_own = own_result["result"]
                        if isinstance(raw_own, list) and len(raw_own) > 0:
                             if isinstance(raw_own[0], list): raw_own = raw_own[0]
                             if len(raw_own) > 1 and raw_own[0] == 'ownerInfo':
                                 owner_id = raw_own[1]
                    
                    # Append owner_id to the item if possible, or wrap it
                    # Since item is a list, we can append
                    item.append(owner_id if owner_id else "Unknown")
                
                enriched_assets.append(item)

        return create_response(
            True,
            "Assets listed successfully",
            {
                "assets": enriched_assets,
                "metta_query": query
            }
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Purchase and Transaction Endpoints

@app.post("/api/transactions/purchase", response_model=APIResponse)
async def purchase_asset(purchase_data: PurchaseRequest):
    """Process asset purchase with royalty distribution"""
    try:
        # Get buyer ID from wallet
        print("Purchase data", purchase_data)
        wallet_addr = purchase_data.buyer_wallet.lower()
        buyer_query = f'!(getCreatorByWallet "{wallet_addr}")'
        buyer_result = metta_kb.execute_query(buyer_query)
        print("Buyer Output", buyer_result)
        
        buyer_id = _extract_metta_id(buyer_result.get("result"))
        if buyer_id is None:
             raise HTTPException(status_code=400, detail="Buyer not registered")
        print("Buyer result", buyer_id)
        
        # Process purchase
        query_args = metta_kb.python_to_metta_args(
            buyer_id,
            purchase_data.asset_id,
            purchase_data.payment_amount,
            purchase_data.quantity
        )
        query = f"!(purchaseAsset {query_args})"
        
        result = metta_kb.execute_query(query)
        
        if result.get("success"):
            purchase_result = result["result"]
            
            # Log purchase transaction
            try:
                await log_transaction("purchase", {
                    "buyer_id": buyer_id,
                    "asset_id": purchase_data.asset_id,
                    "amount": purchase_data.payment_amount,
                    "quantity": purchase_data.quantity
                })
            except Exception as log_err:
                print(f"Logging failed: {log_err}")
            
            return create_response(
                True,
                "Purchase processed successfully",
                {
                    "purchase_result": purchase_result,
                    "buyer_id": buyer_id,
                    "asset_id": purchase_data.asset_id,
                    "amount": purchase_data.payment_amount,
                    "metta_query": query
                }
            )
        else:
            raise HTTPException(
                status_code=400,
                detail=f"Purchase failed: {result.get('error', 'Unknown error')}"
            )
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Ownership Management Endpoints

@app.get("/api/ownership/{wallet_address}/{asset_id}", response_model=APIResponse)
async def get_ownership(wallet_address: str, asset_id: int):
    """Get ownership information for wallet and asset"""
    try:
        # Get user ID from wallet
        wallet_addr = wallet_address.lower()
        user_query = f'!(getCreatorByWallet "{wallet_addr}")'
        user_result = metta_kb.execute_query(user_query)
        
        user_id = _extract_metta_id(user_result.get("result"))
        if user_id is None:
            return create_response(True, "No ownership found (User not registered)", {"ownership_percentage": 0})
        
        query = f"!(getOwnership {user_id} {asset_id})"
        result = metta_kb.execute_query(query)
        
        ownership_percentage = result.get("result", 0) if result.get("success") else 0
        
        return create_response(
            True,
            "Ownership retrieved successfully",
            {
                "wallet_address": wallet_addr,
                "asset_id": asset_id,
                "ownership_percentage": ownership_percentage,
                "metta_query": query
            }
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/ownership/transfer", response_model=APIResponse)
async def transfer_ownership(transfer_data: OwnershipTransferRequest):
    """Transfer ownership of an asset"""
    try:
        # Resolve wallet addresses to user IDs
        from_wallet = transfer_data.from_wallet.lower()
        to_wallet = transfer_data.to_wallet.lower()
        
        from_query = f'!(getCreatorByWallet "{from_wallet}")'
        to_query = f'!(getCreatorByWallet "{to_wallet}")'
        
        from_result = metta_kb.execute_query(from_query)
        to_result = metta_kb.execute_query(to_query)
        
        from_id = _extract_metta_id(from_result.get("result"))
        to_id = _extract_metta_id(to_result.get("result"))
        
        if from_id is None:
            raise HTTPException(status_code=400, detail="Sender wallet not registered")
        if to_id is None:
             # Auto-register recipient if not exists? For now, fail
             raise HTTPException(status_code=400, detail="Recipient wallet not registered")
             
        query_args = metta_kb.python_to_metta_args(
            from_id,
            to_id,
            transfer_data.asset_id,
            transfer_data.percentage
        )
        
        query = f"!(transferOwnership {query_args})"
        result = metta_kb.execute_query(query)
        
        if result.get("success"):
             # Result might be (transferSuccess txId)
             res_data = result["result"]
             tx_id = 0
             if isinstance(res_data, list) and len(res_data) > 0:
                 inner = res_data[0]
                 if isinstance(inner, list) and len(inner) > 1 and inner[0] == 'transferSuccess':
                     tx_id = inner[1]
             
             return create_response(
                 True,
                 "Ownership transferred successfully",
                 {
                     "transaction_id": tx_id,
                     "from_id": from_id,
                     "to_id": to_id,
                     "asset_id": transfer_data.asset_id,
                     "percentage": transfer_data.percentage,
                     "metta_query": query
                 }
             )
        else:
             raise HTTPException(status_code=400, detail=f"Transfer failed: {result.get('error', 'Unknown error')}")
             
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Funding Campaign Endpoints

@app.post("/api/funding/campaigns", response_model=APIResponse)
async def create_funding_campaign(campaign_data: FundingCampaignRequest):
    """Create a new funding campaign"""
    try:
        # Get creator ID from wallet
        wallet_addr = campaign_data.creator_wallet.lower()
        creator_query = f'!(getCreatorByWallet "{wallet_addr}")'
        creator_result = metta_kb.execute_query(creator_query)
        print(creator_result)
        if not creator_result.get("success"):
            raise HTTPException(status_code=400, detail="Creator wallet not found")

        raw_creator = creator_result.get("result")
        creator_id = _extract_metta_id(raw_creator)
        if creator_id is None:
            raise HTTPException(status_code=400, detail="Creator not found or invalid creator record")
        deadline = int((datetime.now() + timedelta(days=campaign_data.duration_days)).timestamp())
        
        campaign_id = campaign_data.campaign_id if campaign_data.campaign_id else 0
        
        query_args = metta_kb.python_to_metta_args(
            creator_id,
            campaign_data.title,
            campaign_data.description,
            campaign_data.target_amount,
            deadline,
            campaign_data.min_contribution,
            campaign_id
        )
        query = f"!(createFundingCampaign {query_args})"
        
        result = metta_kb.execute_query(query)
        print(f'createFundingCampaign {result}')
        if result.get("success"):
            campaign_id = _extract_metta_id(result["result"])
            
            await log_transaction("campaign_creation", {
                "campaign_id": campaign_id,
                "creator_id": creator_id,
                "target_amount": campaign_data.target_amount
            })
            
            return create_response(
                True,
                f"Funding campaign created with ID: {campaign_id}",
                {
                    "campaign_id": campaign_id,
                    "creator_id": creator_id,
                    "title": campaign_data.title,
                    "target_amount": campaign_data.target_amount,
                    "deadline": deadline,
                    "metta_query": query
                }
            )
        else:
            raise HTTPException(
                status_code=500,
                detail=f"Campaign creation failed: {result.get('error', 'Unknown error')}"
            )
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/funding/contribute", response_model=APIResponse)
async def contribute_funding(contribution_data: ContributionRequest):
    """Contribute to a funding campaign"""
    try:
        # Get contributor ID from wallet
        wallet_addr = contribution_data.contributor_wallet.lower()
        contributor_query = f'!(getCreatorByWallet "{wallet_addr}")'
        contributor_result = metta_kb.execute_query(contributor_query)
        
        contributor_id = _extract_metta_id(contributor_result.get("result"))
        if contributor_id is None:
             raise HTTPException(status_code=400, detail="Contributor wallet not registered")

        # Validate campaign exists and is active
        campaign_query = f"!(match &funding (campaignDetails {contribution_data.campaign_id} $deadline $minContrib (currentAmount $currentAmount) (status $status)) ($deadline $minContrib (currentAmount $currentAmount) (status $status)))"
        campaign_result = metta_kb.execute_query(campaign_query)
        
        if not campaign_result.get("success") or not campaign_result.get("result"):
            raise HTTPException(status_code=404, detail="Campaign not found")
        
        # Parse campaign details
        campaign_data = campaign_result["result"]
        if isinstance(campaign_data, list) and len(campaign_data) > 0:
            inner = campaign_data[0] if isinstance(campaign_data[0], list) else campaign_data
            if isinstance(inner, list) and len(inner) >= 4:
                deadline = inner[0]
                min_contrib = inner[1]
                
                # Parse currentAmount from (currentAmount value)
                current_amount_expr = inner[2]
                current_amount = 0
                if isinstance(current_amount_expr, list) and len(current_amount_expr) >= 2 and str(current_amount_expr[0]) == 'currentAmount':
                    current_amount = current_amount_expr[1]
                
                # Parse status from (status value)
                status_expr = inner[3]
                status = 'inactive'
                if isinstance(status_expr, list) and len(status_expr) >= 2 and str(status_expr[0]) == 'status':
                    status = status_expr[1]
                
                if status != 'active':
                    raise HTTPException(status_code=400, detail="Campaign is not active")
                
                if contribution_data.amount < min_contrib:
                    raise HTTPException(status_code=400, detail=f"Contribution amount must be at least {min_contrib}")
                
                # Check deadline (assuming deadline is timestamp)
                current_time = int(datetime.now().timestamp())
                if current_time >= deadline:
                    raise HTTPException(status_code=400, detail="Campaign deadline has passed")

        query_args = metta_kb.python_to_metta_args(
            contributor_id,
            contribution_data.campaign_id,
            contribution_data.amount
        )
        query = f"!(contributeFunding {query_args})"
        
        result = metta_kb.execute_query(query)
        
        if result.get("success"):
            # Parse result: [['contributionSuccess', txId, newAmount]]
            res_data = result["result"]
            tx_id = 0
            new_amount = 0
            
            # Handle nested list structure
            if isinstance(res_data, list) and len(res_data) > 0:
                inner = res_data[0]
                if isinstance(inner, list) and len(inner) >= 3:
                    # inner[0] is 'contributionSuccess'
                    tx_id = inner[1]
                    new_amount = inner[2]
            
            return create_response(
                 True, 
                 "Contribution successful", 
                 {
                     "transaction_id": tx_id,
                     "new_amount": new_amount,
                     "campaign_id": contribution_data.campaign_id,
                     "metta_query": query
                 }
             )
        else:
             raise HTTPException(status_code=400, detail=f"Contribution failed: {result.get('error', 'Unknown error')}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/funding/campaigns", response_model=APIResponse)
async def list_campaigns():
    """List all funding campaigns"""
    try:
        def _normalize_id(value):
            if isinstance(value, (int, float)):
                return int(value)
            if isinstance(value, str) and value.isdigit():
                return int(value)
            return value

        def _to_number(value):
            if isinstance(value, (int, float)):
                return float(value)
            if isinstance(value, str):
                try:
                    return float(value)
                except ValueError:
                    return None
            if isinstance(value, list) and len(value) > 0:
                if len(value) >= 2 and isinstance(value[1], (int, float, str)):
                    nested = _to_number(value[1])
                    if nested is not None:
                        return nested
                for item in value:
                    nested = _to_number(item)
                    if nested is not None:
                        return nested
            return None

        def _to_status(value):
            if isinstance(value, str):
                return value
            if isinstance(value, list) and len(value) > 0:
                if str(value[0]) == 'status' and len(value) >= 2:
                    return _to_status(value[1])
                for item in value:
                    resolved = _to_status(item)
                    if resolved:
                        return resolved
            return None

        # Use a more robust query to get campaign info
        # We will fetch campaigns and details separately and join them in Python
        # This avoids complex MeTTa matching issues if one part is missing
        
        # 1. Get basic campaign info
        campaigns_query = "!(listCampaigns)"
        campaigns_result = metta_kb.execute_query(campaigns_query)
        
        campaigns_map = {}
        if campaigns_result.get("success"):
            raw_data = campaigns_result["result"]
            
            # Handle single result unwrapped by parse_metta_result
            if isinstance(raw_data, list) and len(raw_data) > 0 and isinstance(raw_data[0], str):
                 raw_data = [raw_data]

            if isinstance(raw_data, list):
                for item in raw_data:
                    if isinstance(item, list) and len(item) >= 6 and item[0] == 'campaignInfo':
                        raw_id = item[1]
                        normalized_id = _normalize_id(raw_id)
                        map_key = str(normalized_id if isinstance(normalized_id, int) else raw_id)
                        target_amount = _to_number(item[5])

                        campaigns_map[map_key] = {
                            "id": normalized_id if isinstance(normalized_id, int) else raw_id,
                            "creator_id": _normalize_id(item[2]),
                            "title": item[3],
                            "description": item[4],
                            "target_amount": target_amount if target_amount is not None else 0.0,
                            # Defaults
                            "current_amount": 0.0,
                            "deadline": 0,
                            "status": "active",
                            "min_contribution": 0.0
                        }

        # 2. Get campaign details
        details_query = "!(match &funding (campaignDetails $id $deadline $min (currentAmount $current) (status $status)) ($id $deadline $min $current $status))"
        details_result = metta_kb.execute_query(details_query)

        print("list_campaigns details query", details_query)
        print("details_result", details_result)
        
        if details_result.get("success"):
             raw_details = details_result["result"]
             if isinstance(raw_details, list):
                 for item in raw_details:
                     if isinstance(item, list) and len(item) >= 5:
                         raw_id = item[0]
                         normalized_id = _normalize_id(raw_id)
                         map_key = str(normalized_id if isinstance(normalized_id, int) else raw_id)

                         if map_key in campaigns_map:
                             deadline_value = _to_number(item[1])
                             min_contrib_value = _to_number(item[2])
                             current_amt_value = _to_number(item[3])
                             status_value = _to_status(item[4])

                             if deadline_value is not None:
                                 campaigns_map[map_key]["deadline"] = int(deadline_value)
                             if min_contrib_value is not None:
                                 campaigns_map[map_key]["min_contribution"] = float(min_contrib_value)
                             if current_amt_value is not None:
                                 campaigns_map[map_key]["current_amount"] = float(current_amt_value)
                             if status_value:
                                 campaigns_map[map_key]["status"] = status_value

        # 3. Resolve Creator Names
        for c_id, campaign in campaigns_map.items():
            creator_id = campaign.get("creator_id")
            if creator_id:
                creator_query = f"!(getCreator {creator_id})"
                creator_result = metta_kb.execute_query(creator_query)
                if creator_result.get("success"):
                    # Result: (creatorInfo id name email wallet)
                    res = creator_result["result"]
                    if isinstance(res, list) and len(res) >= 3:
                         # Handle wrapped list [[...]]
                         if isinstance(res[0], list):
                             res = res[0]
                         
                         if len(res) >= 3:
                             campaign["creator"] = res[2] # name
                             if len(res) >= 5:
                                 campaign["creator_wallet"] = res[4] # wallet
                         else:
                             campaign["creator"] = f"Creator {creator_id}"
                    else:
                        campaign["creator"] = f"Creator {creator_id}"
                else:
                    campaign["creator"] = "Unknown"
            else:
                campaign["creator"] = "Unknown"

        campaigns = list(campaigns_map.values())
        
        return create_response(
            True,
            "Campaigns listed successfully",
            {
                "campaigns": campaigns,
                "metta_query": "Split query strategy"
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/funding/{campaign_id}/status", response_model=APIResponse)
async def check_funding_status(campaign_id: int):
    """Check status of a funding campaign"""
    try:
        query = f"!(checkFundingStatus {campaign_id})"
        result = metta_kb.execute_query(query)
        
        if result.get("success"):
            return create_response(
                True,
                "Funding status retrieved",
                {
                    "status": result["result"],
                    "campaign_id": campaign_id,
                    "metta_query": query
                }
            )
        else:
            raise HTTPException(status_code=404, detail="Campaign not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/creators/{creator_id}/assets", response_model=APIResponse)
async def get_creator_assets(creator_id: int):
    """Get all assets created by a specific creator"""
    try:
        query = f"!(getCreatorAssets {creator_id})"
        result = metta_kb.execute_query(query)
        
        assets = []
        if result.get("success"):
            raw_assets = result["result"]
            
            # Handle single result unwrapped by parse_metta_result
            if isinstance(raw_assets, list) and len(raw_assets) > 0 and isinstance(raw_assets[0], str):
                 raw_assets = [raw_assets]

            # Parse [['creatorAsset', id, type, title], ...]
            if isinstance(raw_assets, list):
                for item in raw_assets:
                    if isinstance(item, list) and len(item) >= 4 and item[0] == 'creatorAsset':
                        assets.append({
                            "asset_id": item[1],
                            "type": item[2],
                            "title": item[3]
                        })
                    elif isinstance(item, list) and len(item) >= 3 and item[0] == 'creatorAsset':
                         # Handle case where description/uri might be missing or structure is different
                         assets.append({
                            "asset_id": item[1],
                            "type": item[2],
                            "title": "Unknown" # Should not happen based on KB
                        })

        return create_response(
            True,
            "Creator assets retrieved",
            {
                "assets": assets,
                "creator_id": creator_id,
                "metta_query": query
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# AI Agents Endpoints

@app.post("/api/agents/auto-approve/{asset_id}", response_model=APIResponse)
async def auto_approve_content(asset_id: int):
    """Run autonomous content approval agent"""
    try:
        query = f"!(autoApproveContent {asset_id})"
        result = metta_kb.execute_query(query)
        
        if result.get("success"):
            approval_result = result["result"]
            
            await log_transaction("auto_approval", {
                "asset_id": asset_id,
                "result": approval_result
            })
            
            return create_response(
                True,
                f"Auto-approval completed: {approval_result}",
                {
                    "asset_id": asset_id,
                    "approval_result": approval_result,
                    "metta_query": query
                }
            )
        else:
            raise HTTPException(
                status_code=500,
                detail=f"Auto-approval failed: {result.get('error', 'Unknown error')}"
            )
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/agents/dynamic-pricing/{asset_id}", response_model=APIResponse)
async def run_dynamic_pricing(asset_id: int):
    """Run dynamic pricing agent"""
    try:
        query = f"!(dynamicPricingAgent {asset_id})"
        result = metta_kb.execute_query(query)
        
        if result.get("success"):
            pricing_result = result["result"]
            
            await log_transaction("dynamic_pricing", {
                "asset_id": asset_id,
                "result": pricing_result
            })
            
            return create_response(
                True,
                f"Dynamic pricing completed: {pricing_result}",
                {
                    "asset_id": asset_id,
                    "pricing_result": pricing_result,
                    "metta_query": query
                }
            )
        else:
            raise HTTPException(
                status_code=500,
                detail=f"Dynamic pricing failed: {result.get('error', 'Unknown error')}"
            )
            
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Analytics Endpoints

@app.get("/api/analytics/marketplace", response_model=APIResponse)
async def get_marketplace_analytics():
    """Get comprehensive marketplace analytics"""
    try:
        query = "!(getMarketplaceStats)"
        result = metta_kb.execute_query(query)
        
        return create_response(
            True,
            "Analytics retrieved successfully",
            {
                "marketplace_stats": result.get("result", {}),
                "timestamp": datetime.now().isoformat(),
                "metta_query": query
            }
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Debug and Development Endpoints

@app.get("/api/metta/query")
async def execute_custom_metta_query(query: str):
    """Execute custom MeTTa query (for development/debugging)"""
    try:
        if not query.startswith("!(") and not query.startswith("("):
            query = f"!({query})"
            
        result = metta_kb.execute_query(query)
        
        return create_response(
            True,
            "Custom query executed",
            {
                "query": query,
                "result": result.get("result"),
                "success": result.get("success"),
                "error": result.get("error")
            }
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/metta/spaces")
async def get_metta_spaces():
    """Get information about MeTTa spaces"""
    try:
        spaces_info = {}
        
        # Query each space for atom count
        spaces = ["&creators", "&assets", "&marketplace", "&ownership", "&transactions", "&funding"]
        
        for space in spaces:
            query = f"!(get-atoms {space})"
            result = metta_kb.execute_query(query)
            spaces_info[space.replace("&", "")] = {
                "atom_count": len(result.get("result", [])) if result.get("success") else 0,
                "status": "active" if result.get("success") else "error"
            }
        
        return create_response(
            True,
            "MeTTa spaces information retrieved",
            {"spaces": spaces_info}
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/blockchain/contract-info")
async def get_contract_info():
    """Get smart contract address and ABI"""
    try:
        # Path to compiled contract JSON
        # Assuming backend is running from repo root or backend folder
        # We'll try to find it relative to current file
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        contract_path = os.path.join(base_dir, "deploy", "compiled_contract.json")
        
        if not os.path.exists(contract_path):
             # Fallback for dev environment if running from root
             contract_path = os.path.join("deploy", "compiled_contract.json")
        
        if os.path.exists(contract_path):
            with open(contract_path, "r") as f:
                contract_data = json.load(f)
            return create_response(True, "Contract info retrieved", contract_data)
        else:
            raise HTTPException(status_code=404, detail="Contract info not found")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/users/{user_id}/owned-assets", response_model=APIResponse)
async def get_user_owned_assets(user_id: int):
    """Get assets owned by a specific user"""
    try:
        # Query ownership space directly
        query = f"!(match &ownership (owns {user_id} $assetId $pct) (ownedAsset $assetId $pct))"
        result = metta_kb.execute_query(query)
        
        owned_assets = []
        if result.get("success"):
            raw_data = result["result"]
            # Handle single result unwrapped
            if isinstance(raw_data, list) and len(raw_data) > 0 and isinstance(raw_data[0], str):
                 raw_data = [raw_data]

            if isinstance(raw_data, list):
                for item in raw_data:
                    # item: [ownedAsset, assetId, pct]
                    if isinstance(item, list) and len(item) >= 3 and item[0] == 'ownedAsset':
                        asset_id = item[1]
                        percentage = item[2]
                        
                        # Fetch asset details for display
                        asset_query = f"!(getAsset {asset_id})"
                        asset_res = metta_kb.execute_query(asset_query)
                        
                        title = "Unknown Asset"
                        asset_type = "Unknown"
                        
                        if asset_res.get("success"):
                            # Parse asset details... reusing logic or simplified
                            # asset_res['result'] -> [assetComplete, [assetDetails...], [pricing...]]
                            a_data = asset_res["result"]
                            if isinstance(a_data, list) and len(a_data) > 0:
                                if isinstance(a_data[0], list): a_data = a_data[0] # Unwrap outer list
                                if len(a_data) > 1 and isinstance(a_data[1], list):
                                    details = a_data[1] # [assetDetails, id, creator, type, title...]
                                    if len(details) > 4:
                                        asset_type = details[3]
                                        title = details[4]

                        owned_assets.append({
                            "asset_id": asset_id,
                            "percentage": percentage,
                            "title": title,
                            "type": asset_type
                        })

        return create_response(
            True,
            "Owned assets retrieved",
            {
                "assets": owned_assets,
                "user_id": user_id,
                "metta_query": query
            }
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    uvicorn.run(
        "backend:app", 
        host="0.0.0.0", 
        port=8000, 
        reload=True,
        log_level="info"
    )
