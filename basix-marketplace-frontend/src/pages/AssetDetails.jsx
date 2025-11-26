import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Container,
  Typography,
  Box,
  Paper,
  Grid,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Card,
  CardContent,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Snackbar,
  Alert,
} from "@mui/material";
import {
  ArrowBack,
  ShoppingCart,
  SwapHoriz,
  Verified,
  Description,
  Tag,
} from "@mui/icons-material";
import { assetAPI, ownershipAPI, transactionAPI } from "../utils/api";
import { useWeb3 } from "../contexts/Web3Context";

const normalizeAsset = (rawAsset) => {
  if (!rawAsset) return null;

  // Handle nested array structure from MeTTa
  // Expected: [['assetComplete', ['assetDetails', ...], ['pricingInfo', ...]]]
  // Or: ['assetComplete', ['assetDetails', ...], ['pricingInfo', ...]]
  
  let data = rawAsset;
  if (Array.isArray(rawAsset) && Array.isArray(rawAsset[0]) && rawAsset[0][0] === 'assetComplete') {
    data = rawAsset[0];
  } else if (Array.isArray(rawAsset) && Array.isArray(rawAsset[0]) && Array.isArray(rawAsset[0][0])) {
     // Triple nested? Just in case
     data = rawAsset[0][0];
  }

  // Check for assetComplete structure
  if (Array.isArray(data) && data[0] === 'assetComplete') {
      const details = data[1];
      const pricing = data[2];
      
      if (Array.isArray(details) && Array.isArray(pricing)) {
        return {
            asset_id: details[1],
            creator_id: details[2],
            type: details[3],
            title: details[4],
            description: details[5],
            metadata_uri: details[6],
            price: pricing[1],
            royalty_percentage: pricing[2]
        };
      }
  }

  // Fallback for flat structure (if any)
  if (Array.isArray(data)) {
    return {
      asset_id: data[1] ?? null,
      type: data[3] ?? "Unknown",
      title: data[4] ?? "Untitled Asset",
      description: data[5] ?? "No description provided",
      metadata_uri: data[6] ?? "",
      price: data[8] ?? data[7] ?? 0,
      royalty_percentage: data[9] ?? 5,
      creator_id: data[2] ?? null,
    };
  }

  return {
    asset_id: rawAsset.asset_id ?? rawAsset.id ?? null,
    type: rawAsset.asset_type ?? rawAsset.type ?? "Unknown",
    title: rawAsset.title ?? rawAsset.name ?? "Untitled Asset",
    description: rawAsset.description ?? "No description provided",
    metadata_uri: rawAsset.metadata_uri ?? "",
    price: rawAsset.price ?? rawAsset.price_eth ?? 0,
    royalty_percentage: rawAsset.royalty_percentage ?? 5,
    creator_id: rawAsset.creator_id ?? null,
  };
};

const AssetDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { account, connected, purchaseAssetOnBlockchain, transferAssetOnBlockchain } = useWeb3();

  const [asset, setAsset] = useState(null);
  const [loading, setLoading] = useState(true);
  const [ownership, setOwnership] = useState(null);
  const [purchaseDialogOpen, setPurchaseDialogOpen] = useState(false);
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [purchaseData, setPurchaseData] = useState({
    quantity: 1,
    payment_amount: 0,
  });
  const [transferData, setTransferData] = useState({
    to_wallet: "",
    percentage: 25,
  });
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    const fetchAssetDetails = async () => {
      try {
        const response = await assetAPI.getById(id);
        if (response.success) {
          setAsset(normalizeAsset(response.data.asset_info));
        }
      } catch (error) {
        console.error("Failed to fetch asset details:", error);
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchAssetDetails();
  }, [id]);

  useEffect(() => {
    const fetchOwnership = async () => {
      if (connected && account && id) {
        try {
          const response = await ownershipAPI.get(account, id);
          if (response.success) {
            setOwnership(response.data.ownership_percentage);
          }
        } catch (error) {
          console.error("Failed to fetch ownership:", error);
        }
      }
    };
    fetchOwnership();
  }, [connected, account, id]);

  const handlePurchase = async () => {
    if (!asset || !connected) return;

    // Prevent creator from buying their own asset if they own it fully
    if (ownership >= 100) {
        showSnackbar("You already own 100% of this asset.", "warning");
        return;
    }

    setActionLoading(true);
    try {
      const paymentAmount = parseFloat(purchaseData.payment_amount);
      if (isNaN(paymentAmount) || paymentAmount <= 0) {
          throw new Error("Invalid payment amount");
      }

      const response = await transactionAPI.purchase({
        buyer_wallet: account,
        asset_id: asset.asset_id,
        quantity: parseInt(purchaseData.quantity),
        payment_amount: paymentAmount,
      });

      if (response.success) {
        showSnackbar("Purchase processed successfully!", "success");

        if (connected) {
          try {
            const txHash = await purchaseAssetOnBlockchain(
              asset.asset_id,
              paymentAmount
            );
            showSnackbar(
              `Blockchain purchase successful! TX: ${txHash}`,
              "success"
            );
          } catch (blockchainError) {
            console.error("Blockchain purchase error:", blockchainError);
            showSnackbar(
              "Backend purchase successful, but blockchain transaction failed: " + blockchainError.message,
              "warning"
            );
          }
        }

        setPurchaseDialogOpen(false);
        // Refresh ownership
        const ownRes = await ownershipAPI.get(account, id);
        if (ownRes.success) setOwnership(ownRes.data.ownership_percentage);
      }
    } catch (error) {
      showSnackbar(error.message || "Purchase failed", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const handleTransfer = async () => {
    if (!asset || !connected) return;

    if (!ownership || ownership <= 0) {
        showSnackbar("You do not own this asset to transfer it.", "error");
        return;
    }

    setActionLoading(true);
    try {
      const response = await ownershipAPI.transfer({
        from_wallet: account,
        to_wallet: transferData.to_wallet,
        asset_id: asset.asset_id,
        percentage: parseInt(transferData.percentage),
      });

      if (response.success) {
        showSnackbar("Ownership transfer initiated!", "success");
        
        if (connected) {
            try {
                const txHash = await transferAssetOnBlockchain(
                    transferData.to_wallet,
                    asset.asset_id,
                    parseInt(transferData.percentage)
                );
                showSnackbar(`Blockchain transfer successful! TX: ${txHash}`, "success");
            } catch (blockchainError) {
                console.error("Blockchain transfer error:", blockchainError);
                showSnackbar("Backend transfer successful, but blockchain transaction failed: " + blockchainError.message, "warning");
            }
        }

        setTransferDialogOpen(false);
        // Refresh ownership
        const ownRes = await ownershipAPI.get(account, id);
        if (ownRes.success) setOwnership(ownRes.data.ownership_percentage);
      }
    } catch (error) {
      showSnackbar(error.message || "Transfer failed", "error");
    } finally {
      setActionLoading(false);
    }
  };

  const openPurchaseDialog = () => {
    setPurchaseData({
      quantity: 1,
      payment_amount: asset.price || 0,
    });
    setPurchaseDialogOpen(true);
  };

  const openTransferDialog = () => {
    setTransferData({ to_wallet: "", percentage: 25 });
    setTransferDialogOpen(true);
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  if (loading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "60vh",
        }}
      >
        <CircularProgress />
      </Box>
    );
  }

  if (!asset) {
    return (
      <Container maxWidth="md" sx={{ mt: 4, textAlign: "center" }}>
        <Typography variant="h5" color="error">
          Asset not found
        </Typography>
        <Button
          startIcon={<ArrowBack />}
          onClick={() => navigate(-1)}
          sx={{ mt: 2 }}
        >
          Go Back
        </Button>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Button
        startIcon={<ArrowBack />}
        onClick={() => navigate(-1)}
        sx={{ mb: 3 }}
      >
        Back to Assets
      </Button>

      <Grid container spacing={4}>
        {/* Left Column: Image/Preview */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Paper
            elevation={0}
            sx={{
              height: 400,
              borderRadius: 4,
              bgcolor: "background.paper",
              border: "1px solid rgba(255,255,255,0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "column",
            }}
          >
            <Description sx={{ fontSize: 80, color: "text.secondary", mb: 2 }} />
            <Typography variant="body1" color="text.secondary">
              Asset Preview
            </Typography>
            <Chip label={asset.type} sx={{ mt: 2 }} color="primary" />
          </Paper>
        </Grid>

        {/* Right Column: Details */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Box>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <Typography variant="h3" fontWeight="bold" gutterBottom>
                {asset.title}
              </Typography>
              <Chip 
                icon={<Verified />} 
                label={`ID: ${asset.asset_id}`} 
                variant="outlined" 
                size="small" 
              />
            </Box>

            <Box sx={{ display: "flex", alignItems: "center", mb: 3, gap: 2 }}>
              <Chip 
                label={`Creator ID: ${asset.creator_id}`} 
                onClick={() => navigate(`/creators/${asset.creator_id}`)} 
                clickable 
                color="secondary"
                variant="outlined"
              />
              <Chip icon={<Tag />} label={`Royalty: ${asset.royalty_percentage}%`} variant="outlined" />
            </Box>

            <Typography variant="body1" paragraph sx={{ color: "text.secondary", fontSize: "1.1rem" }}>
              {asset.description}
            </Typography>

            <Divider sx={{ my: 3 }} />

            <Grid container spacing={2} sx={{ mb: 4 }}>
              <Grid size={{ xs: 6 }}>
                <Typography variant="overline" color="text.secondary">
                  Current Price
                </Typography>
                <Typography variant="h4" color="primary" fontWeight="bold">
                  {asset.price} ETH
                </Typography>
              </Grid>
              <Grid size={{ xs: 6 }}>
                <Typography variant="overline" color="text.secondary">
                  Your Ownership
                </Typography>
                <Typography variant="h4" fontWeight="bold">
                  {ownership !== null ? `${ownership}%` : "-"}
                </Typography>
              </Grid>
            </Grid>

            <Box sx={{ display: "flex", gap: 2 }}>
              <Button
                variant="contained"
                size="large"
                startIcon={<ShoppingCart />}
                fullWidth
                disabled={!connected}
                onClick={openPurchaseDialog}
                sx={{ 
                  py: 1.5,
                  background: "linear-gradient(45deg, #667eea 30%, #764ba2 90%)",
                  boxShadow: "0 3px 5px 2px rgba(102, 126, 234, .3)",
                }}
              >
                Buy Now
              </Button>
              <Button
                variant="outlined"
                size="large"
                startIcon={<SwapHoriz />}
                fullWidth
                disabled={!connected || !ownership}
                onClick={openTransferDialog}
                sx={{ py: 1.5 }}
              >
                Transfer
              </Button>
            </Box>
            
            {!connected && (
              <Typography variant="caption" color="error" sx={{ display: "block", mt: 1 }}>
                Connect wallet to perform actions
              </Typography>
            )}
          </Box>
        </Grid>
      </Grid>

      {/* Purchase Dialog */}
      <Dialog
        open={purchaseDialogOpen}
        onClose={() => setPurchaseDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, bgcolor: "background.paper" } }}
      >
        <DialogTitle sx={{ borderBottom: "1px solid rgba(255,255,255,0.1)", pb: 2 }}>
          Purchase Asset
        </DialogTitle>
        <DialogContent sx={{ pt: 4 }}>
          <Box sx={{ mt: 2 }}>
            <Typography variant="h5" fontWeight="bold" gutterBottom>
              {asset.title}
            </Typography>
            <Typography variant="body1" color="text.secondary" paragraph>
              {asset.description}
            </Typography>

            <Paper
              variant="outlined"
              sx={{ p: 3, my: 3, borderRadius: 2, bgcolor: "background.default", border: "1px solid rgba(255,255,255,0.1)" }}
            >
              <Grid container spacing={2}>
                <Grid item xs={6}>
                  <TextField
                    fullWidth
                    label="Quantity"
                    type="number"
                    value={purchaseData.quantity}
                    onChange={(e) =>
                      setPurchaseData((prev) => ({
                        ...prev,
                        quantity: parseInt(e.target.value),
                        payment_amount:
                          (asset.price || 0) * parseInt(e.target.value),
                      }))
                    }
                    inputProps={{ min: 1 }}
                    variant="outlined"
                    size="small"
                  />
                </Grid>
                <Grid item xs={6}>
                  <TextField
                    fullWidth
                    label="Total (ETH)"
                    type="number"
                    value={purchaseData.payment_amount}
                    onChange={(e) =>
                      setPurchaseData((prev) => ({
                        ...prev,
                        payment_amount: parseFloat(e.target.value),
                      }))
                    }
                    inputProps={{ min: 0, step: 0.01 }}
                    variant="outlined"
                    size="small"
                  />
                </Grid>
              </Grid>
            </Paper>

            <Alert severity="info" icon={false} sx={{ borderRadius: 2 }}>
              Royalty:{" "}
              <strong>
                {asset.royalty_percentage}%
              </strong>{" "}
              will go to the creator.
            </Alert>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button
            onClick={() => setPurchaseDialogOpen(false)}
            sx={{ color: "text.secondary" }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handlePurchase}
            disabled={actionLoading || !connected}
            sx={{
              px: 4,
              borderRadius: 2,
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            }}
          >
            {actionLoading ? <CircularProgress size={24} color="inherit" /> : "Confirm Purchase"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Transfer Dialog */}
      <Dialog
        open={transferDialogOpen}
        onClose={() => setTransferDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, bgcolor: "background.paper" } }}
      >
        <DialogTitle sx={{ borderBottom: "1px solid rgba(255,255,255,0.1)", pb: 2 }}>
          Transfer Ownership
        </DialogTitle>
        <DialogContent sx={{ pt: 4 }}>
          <Box sx={{ mt: 2 }}>
            <Typography variant="h6" gutterBottom>
              {asset.title}
            </Typography>

            <TextField
              fullWidth
              label="Recipient Wallet Address"
              value={transferData.to_wallet}
              onChange={(e) =>
                setTransferData((prev) => ({
                  ...prev,
                  to_wallet: e.target.value,
                }))
              }
              placeholder="0x..."
              sx={{ mb: 3 }}
            />

            <TextField
              fullWidth
              label="Ownership Percentage"
              type="number"
              value={transferData.percentage}
              onChange={(e) =>
                setTransferData((prev) => ({
                  ...prev,
                  percentage: parseInt(e.target.value),
                }))
              }
              inputProps={{ min: 1, max: 100 }}
              helperText="Transfer partial ownership to enable collaborative control"
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3, pt: 0 }}>
          <Button
            onClick={() => setTransferDialogOpen(false)}
            sx={{ color: "text.secondary" }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleTransfer}
            disabled={actionLoading || !connected || !transferData.to_wallet}
            sx={{
              px: 4,
              borderRadius: 2,
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            }}
          >
            {actionLoading ? <CircularProgress size={24} color="inherit" /> : "Transfer"}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          severity={snackbar.severity}
          sx={{ width: "100%", borderRadius: 2, boxShadow: 3 }}
          onClose={() => setSnackbar({ ...snackbar, open: false })}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default AssetDetails;
