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
  LinearProgress,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Snackbar,
  Alert,
  CircularProgress,
  Chip,
  useTheme,
} from "@mui/material";
import { Add, TrendingUp, AccountBalanceWallet } from "@mui/icons-material";
import { fundingAPI } from "../utils/api";
import { useWeb3 } from "../contexts/Web3Context";

const Funding = () => {
  const theme = useTheme();
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(false);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [contributeDialogOpen, setContributeDialogOpen] = useState(false);
  const [selectedCampaign, setSelectedCampaign] = useState(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  const [campaignData, setCampaignData] = useState({
    title: "",
    description: "",
    target_amount: "",
    duration_days: 30,
    min_contribution: 0.01,
  });

  const [contributionData, setContributionData] = useState({
    amount: "",
  });

  const { account, connected, createCampaignOnBlockchain, contributeToCampaignOnBlockchain, withdrawCampaignFundsOnBlockchain } = useWeb3();

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const fetchCampaigns = async () => {
    setLoading(true);
    try {
      const response = await fundingAPI.listCampaigns();
      if (response.success && response.data && response.data.campaigns) {
        setCampaigns(response.data.campaigns);
      } else {
        setCampaigns([]);
      }
    } catch (error) {
      console.error("Failed to fetch campaigns:", error);
      showSnackbar("Failed to fetch funding campaigns", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateCampaign = async (e) => {
    e.preventDefault();
    if (!connected) return;

    setLoading(true);
    try {
      const response = await fundingAPI.createCampaign({
        creator_wallet: account,
        ...campaignData,
        target_amount: parseFloat(campaignData.target_amount),
      });

      if (response.success) {
        showSnackbar(
          `Campaign created successfully! ID: ${response.data.campaign_id}`,
          "success"
        );

        if (connected) {
            try {
                const result = await createCampaignOnBlockchain(
                    campaignData.title,
                    campaignData.description,
                    parseFloat(campaignData.target_amount),
                    parseInt(campaignData.duration_days),
                    parseFloat(campaignData.min_contribution)
                );
                showSnackbar(`Blockchain campaign created! TX: ${result.transactionHash}`, "success");

                // Now create in backend with the on-chain ID
                const backendResponse = await fundingAPI.createCampaign({
                  creator_wallet: account,
                  ...campaignData,
                  target_amount: parseFloat(campaignData.target_amount),
                  campaign_id: result.campaignId
                });

                if (backendResponse.success) {
                  showSnackbar(
                    `Campaign created successfully! ID: ${result.campaignId}`,
                    "success"
                  );
                } else {
                  showSnackbar("Blockchain created, but backend failed", "warning");
                }
            } catch (blockchainError) {
                console.error("Blockchain campaign creation error:", blockchainError);
                showSnackbar("Campaign creation failed: " + blockchainError.message, "error");
            }
        }

        setCreateDialogOpen(false);
        setCampaignData({
          title: "",
          description: "",
          target_amount: "",
          duration_days: 30,
          min_contribution: 0.01,
        });
        fetchCampaigns();
      }
    } catch (error) {
      showSnackbar(error.message || "Campaign creation failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleContribute = async () => {
    if (!selectedCampaign || !contributionData.amount) return;

    const amount = parseFloat(contributionData.amount);
    const minContribution = selectedCampaign.min_contribution || selectedCampaign.minContribution || 0;

    // Validate minimum contribution
    if (amount < minContribution) {
      showSnackbar(`Contribution must be at least ${minContribution} ETH`, "error");
      return;
    }

    setLoading(true);
    try {
      const response = await fundingAPI.contribute({
        campaign_id: selectedCampaign.id || selectedCampaign.campaign_id,
        contributor_wallet: account,
        amount: amount,
      });

      if (response.success) {
        showSnackbar(
          `Contribution successful! Transaction ID: ${response.data.transaction_id}`,
          "success"
        );

        if (connected) {
            try {
                const txHash = await contributeToCampaignOnBlockchain(
                    selectedCampaign.id || selectedCampaign.campaign_id,
                    amount
                );
                showSnackbar(`Blockchain contribution successful! TX: ${txHash}`, "success");
            } catch (blockchainError) {
                console.error("Blockchain contribution error:", blockchainError);
                showSnackbar("Backend contribution successful, but blockchain transaction failed: " + blockchainError.message, "warning");
            }
        }

        setContributeDialogOpen(false);
        setContributionData({ amount: "" });
        fetchCampaigns();
      }
    } catch (error) {
      showSnackbar(error.message || "Contribution failed", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleWithdraw = async (campaign) => {
    if (!connected) return;
    setLoading(true);
    try {
        const txHash = await withdrawCampaignFundsOnBlockchain(campaign.id || campaign.campaign_id);
        showSnackbar(`Funds withdrawn successfully! TX: ${txHash}`, "success");
        fetchCampaigns();
    } catch (error) {
        console.error("Withdrawal failed:", error);
        showSnackbar("Withdrawal failed: " + error.message, "error");
    } finally {
        setLoading(false);
    }
  };

  const openContributeDialog = (campaign) => {
    setSelectedCampaign(campaign);
    setContributeDialogOpen(true);
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setCampaignData((prev) => ({ ...prev, [name]: value }));
  };

  // Helper to safely extract campaign data
  const getCampaignData = (campaign) => {
    if (Array.isArray(campaign)) {
      return {
        id: campaign[1],
        creator: campaign[2],
        title: campaign[3],
        description: campaign[4],
        target: campaign[5],
        raised: campaign[6] || 0,
        deadline: campaign[7],
        status: campaign[8],
      };
    }
    return {
      id: campaign.campaign_id || campaign.id,
      creator: campaign.creator_wallet || campaign.creator,
      title: campaign.title,
      description: campaign.description,
      target: campaign.target_amount,
      raised: campaign.current_amount || 0,
      deadline: campaign.deadline,
      status: campaign.status,
      creator_wallet: campaign.creator_wallet,
    };
  };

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
            Crowdfunding
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Support innovative projects and earn rewards
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setCreateDialogOpen(true)}
          disabled={!connected}
          sx={{ px: 3, py: 1.5 }}
        >
          Start Campaign
        </Button>
      </Box>

      {!connected && (
        <Alert severity="warning" sx={{ mb: 4, borderRadius: 2 }}>
          Please connect your wallet to participate in funding
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={3}>
          {campaigns.map((rawCampaign, index) => {
            const campaign = getCampaignData(rawCampaign);
            const progress = Math.min(
              ((campaign.raised || 0) / (campaign.target || 1)) * 100,
              100
            );

            return (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={campaign.id || index}>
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
                          bgcolor: theme.palette.success.light + "20",
                          color: theme.palette.success.main,
                          mr: 2,
                        }}
                      >
                        <TrendingUp />
                      </Box>
                      <Box sx={{ flexGrow: 1, overflow: "hidden" }}>
                        <Typography variant="h6" fontWeight="bold" noWrap>
                          {campaign.title || "Untitled Campaign"}
                        </Typography>
                        <Chip
                          label={campaign.status || "Active"}
                          size="small"
                          color={
                            campaign.status === "completed"
                              ? "success"
                              : "primary"
                          }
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
                      {campaign.description || "No description available"}
                    </Typography>

                    <Box sx={{ mb: 2 }}>
                      <Box
                        sx={{
                          display: "flex",
                          justifyContent: "space-between",
                          mb: 1,
                        }}
                      >
                        <Typography variant="body2" fontWeight="bold">
                          {campaign.raised || 0} ETH
                        </Typography>
                        <Typography variant="body2" color="text.secondary">
                          of {campaign.target || 0} ETH
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={progress}
                        sx={{ height: 8, borderRadius: 4 }}
                      />
                    </Box>
                  </CardContent>

                  <CardActions sx={{ p: 2, pt: 0 }}>
                    <Button
                      variant="contained"
                      fullWidth
                      startIcon={<AccountBalanceWallet />}
                      onClick={() => openContributeDialog(campaign)}
                      disabled={!connected || campaign.status === "completed"}
                    >
                      Contribute
                    </Button>
                    {/* Add Withdraw Button if creator and campaign completed */}
                    {connected && account && campaign.creator_wallet && campaign.creator_wallet.toLowerCase() === account.toLowerCase() && campaign.status === "completed" && (
                        <Button
                            variant="outlined"
                            fullWidth
                            color="success"
                            onClick={() => handleWithdraw(campaign)}
                            sx={{ mt: 1 }}
                        >
                            Withdraw Funds
                        </Button>
                    )}
                  </CardActions>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* Create Campaign Dialog */}
      <Dialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3 },
        }}
      >
        <form onSubmit={handleCreateCampaign}>
          <DialogTitle sx={{ pb: 1 }}>Start Funding Campaign</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Raise funds for your creative projects.
            </Typography>
            <TextField
              autoFocus
              margin="dense"
              name="title"
              label="Campaign Title"
              type="text"
              fullWidth
              variant="outlined"
              value={campaignData.title}
              onChange={handleInputChange}
              required
              sx={{ mb: 2 }}
            />
            <TextField
              margin="dense"
              name="description"
              label="Description"
              type="text"
              fullWidth
              variant="outlined"
              multiline
              rows={3}
              value={campaignData.description}
              onChange={handleInputChange}
              required
              sx={{ mb: 2 }}
            />
            <Grid container spacing={2}>
              <Grid item xs={6}>
                <TextField
                  margin="dense"
                  name="target_amount"
                  label="Target Amount (ETH)"
                  type="number"
                  fullWidth
                  variant="outlined"
                  value={campaignData.target_amount}
                  onChange={handleInputChange}
                  required
                  inputProps={{ min: 0.01, step: 0.01 }}
                />
              </Grid>
              <Grid item xs={6}>
                <TextField
                  margin="dense"
                  name="duration_days"
                  label="Duration (Days)"
                  type="number"
                  fullWidth
                  variant="outlined"
                  value={campaignData.duration_days}
                  onChange={handleInputChange}
                  required
                  inputProps={{ min: 1, max: 365 }}
                />
              </Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 3 }}>
            <Button onClick={() => setCreateDialogOpen(false)} sx={{ mr: 1 }}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="contained"
              disabled={loading}
              sx={{ px: 4 }}
            >
              {loading ? <CircularProgress size={24} /> : "Create"}
            </Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Contribute Dialog */}
      <Dialog
        open={contributeDialogOpen}
        onClose={() => setContributeDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3 },
        }}
      >
        <DialogTitle sx={{ pb: 1 }}>Contribute to Campaign</DialogTitle>
        <DialogContent>
          {selectedCampaign && (
            <Box>
              <Typography variant="h6" gutterBottom color="primary">
                {selectedCampaign.title}
              </Typography>
              <Typography variant="body2" color="text.secondary" paragraph>
                {selectedCampaign.description}
              </Typography>
              <TextField
                autoFocus
                margin="dense"
                label="Contribution Amount (ETH)"
                type="number"
                fullWidth
                variant="outlined"
                value={contributionData.amount}
                onChange={(e) =>
                  setContributionData({ amount: e.target.value })
                }
                required
                inputProps={{ min: 0.01, step: 0.01 }}
                sx={{ mt: 2 }}
              />
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => setContributeDialogOpen(false)} sx={{ mr: 1 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleContribute}
            disabled={loading || !contributionData.amount}
            sx={{ px: 4 }}
          >
            {loading ? <CircularProgress size={24} /> : "Contribute"}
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

export default Funding;
//
