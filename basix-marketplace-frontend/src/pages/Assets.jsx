// src/pages/Assets.jsx
import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Grid,
  TextField,
  Button,
  Card,
  CardContent,
  CardActions,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Snackbar,
  Alert,
  Chip,
  MenuItem,
  FormControl,
  InputLabel,
  Select,
  CircularProgress,
  useTheme,
} from "@mui/material";
import {
  Palette,
  Add,
  PriceChange,
  SmartToy,
  ArrowForward,
  Edit,
} from "@mui/icons-material";
import { assetAPI, agentsAPI } from "../utils/api";
import { useWeb3 } from "../contexts/Web3Context";
import { useNavigate, Link } from "react-router-dom";

const assetTypes = [
  "NFT",
  "Video",
  "Audio",
  "Ticket",
  "eBook",
  "Course",
  "Art",
  "Photography",
];

const Assets = () => {
  const theme = useTheme();
  const [assets, setAssets] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });
  const [formData, setFormData] = useState({
    creator_wallet: "",
    asset_type: "",
    title: "",
    description: "",
    metadata_uri: "",
    price: "",
    royalty_percentage: 5,
    tags: [],
  });

  const navigate = useNavigate();
  const { account, connected, createAssetOnBlockchain } = useWeb3();

  useEffect(() => {
    if (connected && account) {
      setFormData((prev) => ({ ...prev, creator_wallet: account }));
    }
  }, [account, connected]);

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
      showSnackbar("Failed to fetch assets", error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.title || !formData.asset_type || !formData.price) {
      showSnackbar("Please fill in all required fields", "error");
      return;
    }

    setLoading(true);
    try {
      const response = await assetAPI.create({
        ...formData,
        price: parseFloat(formData.price),
      });

      if (response.success) {
        showSnackbar(
          `Asset created successfully! ID: ${response.data.asset_id}`,
          "success"
        );

        if (connected && account) {
          try {
            const txHash = await createAssetOnBlockchain(formData);
            showSnackbar(
              `Blockchain asset creation successful! TX: ${txHash}`,
              "success"
            );
          } catch (blockchainError) {
            console.error("Blockchain asset creation error:", blockchainError);
            showSnackbar(
              `Backend creation successful, but blockchain creation failed: ${blockchainError.message}`,
              "warning"
            );
          }
        }

        setDialogOpen(false);
        setFormData({
          creator_wallet: account || "",
          asset_type: "",
          title: "",
          description: "",
          metadata_uri: "",
          price: "",
          royalty_percentage: 5,
          tags: [],
        });
        fetchAssets();
      }
    } catch (error) {
      showSnackbar(error.message || "Asset creation failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleAutoApprove = async (assetId) => {
    try {
      const response = await agentsAPI.autoApprove(assetId);
      if (response.success) {
        showSnackbar(
          `Auto-approval result: ${response.data.approval_result}`,
          "success"
        );
      }
    } catch (error) {
      showSnackbar("Auto-approval failed", error.message);
    }
  };

  const handleDynamicPricing = async (assetId) => {
    try {
      const response = await agentsAPI.dynamicPricing(assetId);
      if (response.success) {
        showSnackbar(
          `Dynamic pricing result: ${response.data.pricing_result}`,
          "success"
        );
        fetchAssets();
      }
    } catch (error) {
      showSnackbar("Dynamic pricing failed", error.message);
    }
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  // Helper to safely extract asset data
  const getAssetData = (asset) => {
    if (Array.isArray(asset)) {
      // Check if the last element is the owner ID (added by backend enrichment)
      // Standard length from Metta is roughly 10 items.
      // We appended owner_id at the end.
      const lastIdx = asset.length - 1;
      const possibleOwner = asset[lastIdx];
      
      return {
        id: asset[1],
        creatorId: asset[2],
        type: asset[3],
        title: asset[4],
        description: asset[5],
        price: asset[8],
        status: asset[9],
        ownerId: (typeof possibleOwner === 'number' || (typeof possibleOwner === 'string' && !possibleOwner.startsWith('pricingInfo'))) ? possibleOwner : asset[2] // Fallback to creator if not found
      };
    }
    return {
      id: asset.asset_id,
      creatorId: asset.creator_id,
      type: asset.asset_type,
      title: asset.title,
      description: asset.description,
      price: asset.price,
      status: asset.status,
      ownerId: asset.owner_id || asset.creator_id
    };
  };

  // Deduplicate assets by title (index 4 or title property)
  const uniqueAssets = Array.from(
    new Map(
      assets.map((asset) => {
        const data = getAssetData(asset);
        return [data.title, asset];
      })
    ).values()
  );

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box
        sx={{
          mb: 5,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h4" fontWeight="bold" gutterBottom>
            Asset Marketplace
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Explore, buy, and sell unique digital assets
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setDialogOpen(true)}
          disabled={!connected}
          sx={{ px: 3, py: 1.5 }}
        >
          Create Asset
        </Button>
      </Box>

      {!connected && (
        <Alert severity="warning" sx={{ mb: 4, borderRadius: 2 }}>
          Please connect your wallet to create assets
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={3}>
          {uniqueAssets.map((rawAsset, index) => {
            const asset = getAssetData(rawAsset);
            return (
              <Grid item xs={12} sm={6} md={4} key={asset.id || index}>
                <Card
                  sx={{
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    transition: "transform 0.2s, box-shadow 0.2s",
                    "&:hover": {
                      transform: "translateY(-4px)",
                      boxShadow: "0 12px 24px rgba(0,0,0,0.1)",
                    },
                  }}
                >
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
                      <Box
                        sx={{
                          p: 1.5,
                          borderRadius: 2,
                          bgcolor: theme.palette.primary.light + "20",
                          color: theme.palette.primary.main,
                          mr: 2,
                        }}
                      >
                        <Palette />
                      </Box>
                      <Box sx={{ flexGrow: 1, overflow: "hidden" }}>
                        <Typography variant="h6" fontWeight="bold" noWrap>
                          {asset.title || "Untitled Asset"}
                        </Typography>
                        <Chip
                          label={asset.type || "Unknown"}
                          size="small"
                          color="primary"
                          variant="outlined"
                          sx={{ mt: 0.5, height: 20, fontSize: "0.7rem" }}
                        />
                      </Box>
                    </Box>

                    <Typography
                      variant="body2"
                      color="text.secondary"
                      sx={{
                        mb: 3,
                        display: "-webkit-box",
                        WebkitLineClamp: 3,
                        WebkitBoxOrient: "vertical",
                        overflow: "hidden",
                        height: 60,
                      }}
                    >
                      {asset.description || "No description available"}
                    </Typography>

                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        mt: "auto",
                      }}
                    >
                      <Typography variant="h5" color="primary" fontWeight="bold">
                        {asset.price || 0} ETH
                      </Typography>
                      <Box sx={{ textAlign: "right" }}>
                        <Typography variant="caption" display="block" color="text.secondary">
                            ID: {asset.id}
                        </Typography>
                        <Typography variant="caption" display="block" color="text.secondary">
                            Owner: {asset.ownerId}
                        </Typography>
                      </Box>
                    </Box>
                  </CardContent>

                  <CardActions sx={{ p: 2, pt: 0, flexDirection: "column", gap: 1 }}>
                    <Button
                      component={Link}
                      to={`/assets/${asset.id}`}
                      fullWidth
                      variant="contained"
                      endIcon={<ArrowForward />}
                    >
                      View Details
                    </Button>
                    
                    <Box sx={{ display: "flex", gap: 1, width: "100%" }}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<SmartToy />}
                        onClick={() => handleAutoApprove(asset.id)}
                        fullWidth
                        sx={{ fontSize: "0.75rem" }}
                      >
                        Auto Approve
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<PriceChange />}
                        onClick={() => handleDynamicPricing(asset.id)}
                        fullWidth
                        sx={{ fontSize: "0.75rem" }}
                      >
                        Dynamic Price
                      </Button>
                    </Box>
                  </CardActions>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* Asset Creation Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3 },
        }}
      >
        <form onSubmit={handleSubmit}>
          <DialogTitle sx={{ pb: 1 }}>Create New Asset</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Fill in the details to mint your new digital asset.
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <FormControl fullWidth margin="dense">
                  <InputLabel>Asset Type</InputLabel>
                  <Select
                    name="asset_type"
                    value={formData.asset_type}
                    onChange={handleInputChange}
                    required
                    label="Asset Type"
                  >
                    {assetTypes.map((type) => (
                      <MenuItem key={type} value={type}>
                        {type}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  margin="dense"
                  name="title"
                  label="Asset Title"
                  type="text"
                  fullWidth
                  variant="outlined"
                  value={formData.title}
                  onChange={handleInputChange}
                  required
                />
              </Grid>

              <Grid item xs={12}>
                <TextField
                  margin="dense"
                  name="description"
                  label="Description"
                  type="text"
                  fullWidth
                  variant="outlined"
                  multiline
                  rows={3}
                  value={formData.description}
                  onChange={handleInputChange}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  margin="dense"
                  name="price"
                  label="Price (ETH)"
                  type="number"
                  fullWidth
                  variant="outlined"
                  value={formData.price}
                  onChange={handleInputChange}
                  required
                  inputProps={{ min: 0, step: 0.01 }}
                />
              </Grid>

              <Grid item xs={12} sm={6}>
                <TextField
                  margin="dense"
                  name="royalty_percentage"
                  label="Royalty Percentage"
                  type="number"
                  fullWidth
                  variant="outlined"
                  value={formData.royalty_percentage}
                  onChange={handleInputChange}
                  inputProps={{ min: 0, max: 20, step: 1 }}
                />
              </Grid>

              <Grid item xs={12}>
                <TextField
                  margin="dense"
                  name="metadata_uri"
                  label="Metadata URI (IPFS/HTTP)"
                  type="text"
                  fullWidth
                  variant="outlined"
                  value={formData.metadata_uri}
                  onChange={handleInputChange}
                  placeholder="ipfs://... or https://..."
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3 }}>
            <Button onClick={() => setDialogOpen(false)} sx={{ mr: 1 }}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={loading}
              sx={{ px: 4 }}
            >
              {loading ? <CircularProgress size={24} /> : "Create Asset"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Snackbar for notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={() => setSnackbar({ ...snackbar, open: false })}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: "100%" }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Container>
  );
};

export default Assets;
