// src/pages/Marketplace.jsx
import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Grid,
  Card,
  CardContent,
  CardActions,
  Button,
  Chip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Snackbar,
  Alert,
  CircularProgress,
  Paper,
  Tabs,
  Tab,
} from "@mui/material";
import { ShoppingCart, Visibility, SwapHoriz } from "@mui/icons-material";
import { assetAPI, transactionAPI, ownershipAPI } from "../utils/api";
import { useWeb3 } from "../contexts/Web3Context";

const Marketplace = () => {
  const [tabValue, setTabValue] = useState(0);
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [purchaseDialogOpen, setPurchaseDialogOpen] = useState(false);
  const [transferDialogOpen, setTransferDialogOpen] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });
  const [purchaseData, setPurchaseData] = useState({
    quantity: 1,
    payment_amount: 0,
  });
  const [transferData, setTransferData] = useState({
    to_wallet: "",
    percentage: 25,
  });

  const { account, connected, purchaseAssetOnBlockchain } = useWeb3();

  useEffect(() => {
    fetchAssets();
  }, []);

  const fetchAssets = async () => {
    setLoading(true);
    try {
      const response = await assetAPI.list();
      if (response.success) {
        setAssets(response.data?.assets || []);
      }
    } catch (error) {
      showSnackbar("Failed to fetch marketplace assets", "error");
    } finally {
      setLoading(false);
    }
  };

  const handlePurchase = async () => {
    if (!selectedAsset || !connected) return;

    setLoading(true);
    try {
      const response = await transactionAPI.purchase({
        buyer_wallet: account,
        asset_id: selectedAsset[1], // Use index 1 for asset_id
        quantity: purchaseData.quantity,
        payment_amount: purchaseData.payment_amount,
      });

      if (response.success) {
        showSnackbar("Purchase processed successfully!", "success");

        if (connected) {
          try {
            const txHash = await purchaseAssetOnBlockchain(
              selectedAsset[1], // Use index 1 for asset_id
              purchaseData.payment_amount
            );
            showSnackbar(
              `Blockchain purchase successful! TX: ${txHash}`,
              "success"
            );
          } catch (blockchainError) {
            showSnackbar(
              "Backend purchase successful, but blockchain transaction failed",
              "warning"
            );
          }
        }

        setPurchaseDialogOpen(false);
        fetchAssets();
      }
    } catch (error) {
      showSnackbar(error.message || "Purchase failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleTransfer = async () => {
    if (!selectedAsset || !connected) return;

    setLoading(true);
    try {
      const response = await ownershipAPI.transfer({
        from_wallet: account,
        to_wallet: transferData.to_wallet,
        asset_id: selectedAsset[1], // Use index 1 for asset_id
        percentage: transferData.percentage,
      });

      if (response.success) {
        showSnackbar("Ownership transfer initiated!", "success");
        setTransferDialogOpen(false);
      }
    } catch (error) {
      showSnackbar(error.message || "Transfer failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  const openPurchaseDialog = (asset) => {
    setSelectedAsset(asset);
    setPurchaseData({
      quantity: 1,
      payment_amount: asset[8] || asset.price || asset.price_eth || 0,
    });
    setPurchaseDialogOpen(true);
  };

  const openTransferDialog = (asset) => {
    setSelectedAsset(asset);
    setTransferData({ to_wallet: "", percentage: 25 });
    setTransferDialogOpen(true);
  };

  // 🔹 Deduplicate assets by title (index 4)
  const uniqueAssets = Array.from(
    new Map(assets.map((asset) => [asset[4], asset])).values()
  );

  return (
    <Container maxWidth={false} sx={{ py: 4 }}>
      <Box
        sx={{
          mb: 6,
          p: 6,
          borderRadius: 4,
          background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
          color: "white",
          boxShadow: "0 20px 40px rgba(0,0,0,0.15)",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <Box
          sx={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            opacity: 0.1,
            background:
              "radial-gradient(circle at 20% 150%, white 0%, transparent 50%)",
          }}
        />
        <Typography variant="h3" fontWeight="800" gutterBottom>
          Digital Marketplace
        </Typography>
        <Typography variant="h6" sx={{ opacity: 0.9, maxWidth: 600 }}>
          Discover, buy, and trade unique digital assets secured by blockchain
          technology.
        </Typography>
      </Box>

      {!connected && (
        <Alert severity="warning" sx={{ mb: 4, borderRadius: 2 }}>
          Please connect your wallet to purchase assets or transfer ownership
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{
          mb: 4,
          borderRadius: 3,
          overflow: "hidden",
          border: "1px solid rgba(255,255,255,0.08)",
          bgcolor: "background.paper",
        }}
      >
        <Tabs
          value={tabValue}
          onChange={(e, newValue) => setTabValue(newValue)}
          variant="fullWidth"
          textColor="inherit"
          sx={{
            "& .MuiTab-root": { py: 2.5, fontSize: "1rem", fontWeight: 600 },
            "& .Mui-selected": { color: "#9165c4" },
            "& .MuiTabs-indicator": { backgroundColor: "#9165c4", height: 3 },
          }}
        >
          <Tab label="Browse Assets" />
          <Tab label="My Purchases" />
          <Tab label="My Ownership" />
        </Tabs>
      </Paper>

      {loading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress size={60} thickness={4} sx={{ color: "#764ba2" }} />
        </Box>
      )}

      {tabValue === 0 && (
        <Grid container spacing={4}>
          {uniqueAssets.map((asset, index) => (
            <Grid item xs={12} sm={6} md={4} lg={3} key={asset[1] || index}>
              <Card
                sx={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  borderRadius: 4,
                  transition: "all 0.3s ease",
                  border: "1px solid rgba(255,255,255,0.05)",
                  bgcolor: "background.paper",
                  "&:hover": {
                    transform: "translateY(-8px)",
                    boxShadow: "0 12px 30px rgba(0,0,0,0.3)",
                  },
                }}
              >
                <Box
                  sx={{
                    height: 160,
                    background:
                      "linear-gradient(135deg, #2a2d3e 0%, #1f2029 100%)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Typography
                    variant="h1"
                    sx={{ opacity: 0.5, fontSize: "4rem" }}
                  >
                    💎
                  </Typography>
                </Box>
                <CardContent sx={{ flexGrow: 1, p: 3 }}>
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      mb: 2,
                    }}
                  >
                    <Typography variant="h6" fontWeight="bold" noWrap>
                      {asset[4] || "Untitled Asset"}
                    </Typography>
                    <Chip
                      label={asset[3] || asset.asset_type || asset.type}
                      size="small"
                      sx={{
                        bgcolor: "rgba(145, 101, 196, 0.15)",
                        color: "#b388e0",
                        fontWeight: 600,
                      }}
                    />
                  </Box>

                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{
                      mb: 3,
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                      height: 40,
                    }}
                  >
                    {asset[5] ||
                      asset.description ||
                      "No description available for this asset."}
                  </Typography>

                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "baseline",
                      gap: 0.5,
                      mb: 1,
                    }}
                  >
                    <Typography
                      variant="h5"
                      sx={{ color: "#b388e0", fontWeight: 800 }}
                    >
                      {asset[8] || asset.price || asset.price_eth || 0}
                    </Typography>
                    <Typography variant="subtitle1" fontWeight="600">
                      ETH
                    </Typography>
                  </Box>
                </CardContent>

                <CardActions sx={{ p: 2, pt: 0, gap: 1 }}>
                  <Button
                    variant="outlined"
                    startIcon={<Visibility />}
                    fullWidth
                    sx={{
                      borderRadius: 2,
                      borderColor: "rgba(255,255,255,0.12)",
                      color: "text.secondary",
                      "&:hover": {
                        borderColor: "#b388e0",
                        color: "#b388e0",
                        bgcolor: "rgba(145, 101, 196, 0.05)",
                      },
                    }}
                  >
                    Details
                  </Button>
                  <Button
                    variant="contained"
                    startIcon={<ShoppingCart />}
                    onClick={() => openPurchaseDialog(asset)}
                    disabled={!connected}
                    fullWidth
                    sx={{
                      borderRadius: 2,
                      background:
                        "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
                      boxShadow: "0 4px 10px rgba(118, 75, 162, 0.3)",
                      "&:hover": {
                        background:
                          "linear-gradient(135deg, #764ba2 0%, #667eea 100%)",
                      },
                    }}
                  >
                    Buy
                  </Button>
                </CardActions>
                <Box sx={{ px: 2, pb: 2 }}>
                  <Button
                    size="small"
                    startIcon={<SwapHoriz />}
                    onClick={() => openTransferDialog(asset)}
                    disabled={!connected}
                    fullWidth
                    sx={{ color: "text.secondary", textTransform: "none" }}
                  >
                    Transfer Ownership
                  </Button>
                </Box>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {tabValue === 1 && (
        <Box sx={{ textAlign: "center", py: 8, opacity: 0.6 }}>
          <ShoppingCart sx={{ fontSize: 60, color: "#ccc", mb: 2 }} />
          <Typography variant="h6" color="text.secondary">
            Your purchase history will appear here
          </Typography>
        </Box>
      )}

      {tabValue === 2 && (
        <Box sx={{ textAlign: "center", py: 8, opacity: 0.6 }}>
          <SwapHoriz sx={{ fontSize: 60, color: "#ccc", mb: 2 }} />
          <Typography variant="h6" color="text.secondary">
            Your ownership stakes will appear here
          </Typography>
        </Box>
      )}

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
          {selectedAsset && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="h5" fontWeight="bold" gutterBottom>
                {selectedAsset[4] || selectedAsset.title}
              </Typography>
              <Typography variant="body1" color="text.secondary" paragraph>
                {selectedAsset[5] || selectedAsset.description}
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
                            (selectedAsset[8] || selectedAsset.price || 0) *
                            parseInt(e.target.value),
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
                  {selectedAsset[9] || selectedAsset.royalty_percentage || 5}%
                </strong>{" "}
                will go to the creator.
              </Alert>
            </Box>
          )}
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
            disabled={loading || !connected}
            sx={{
              px: 4,
              borderRadius: 2,
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            }}
          >
            {loading ? <CircularProgress size={24} color="inherit" /> : "Confirm Purchase"}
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
          {selectedAsset && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="h6" gutterBottom>
                {selectedAsset[4] || selectedAsset.title}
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
          )}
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
            disabled={loading || !connected || !transferData.to_wallet}
            sx={{
              px: 4,
              borderRadius: 2,
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
            }}
          >
            {loading ? <CircularProgress size={24} color="inherit" /> : "Transfer"}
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

export default Marketplace;
