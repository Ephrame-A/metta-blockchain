import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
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
  Avatar,
  CircularProgress,
  useTheme,
} from "@mui/material";
import {
  Person,
  Email,
  AccountBalanceWallet,
  Add,
  Star,
  ArrowForward,
} from "@mui/icons-material";
import { creatorAPI } from "../utils/api";
import { useWeb3 } from "../contexts/Web3Context";

const Creators = () => {
  const theme = useTheme();
  const [creators, setCreators] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    wallet_address: "",
    bio: "",
  });

  const { account, connected, registerCreatorOnBlockchain } = useWeb3();

  useEffect(() => {
    if (connected && account) {
      setFormData((prev) => ({ ...prev, wallet_address: account }));
    }
  }, [account, connected]);

  useEffect(() => {
    fetchCreators();
  }, []);

  const fetchCreators = async () => {
    setLoading(true);
    try {
      const response = await creatorAPI.list();
      if (response.success) {
        setCreators(response.data?.creators || []);
      }
    } catch (error) {
      showSnackbar("Failed to fetch creators", error.message);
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
    if (!formData.name || !formData.email || !formData.wallet_address) {
      showSnackbar("Please fill in all required fields", "error");
      return;
    }

    setLoading(true);
    try {
      // First register on blockchain
      let blockchainTxHash = null;
      if (connected && account) {
        try {
          const txHash = await registerCreatorOnBlockchain(
            formData.name,
            formData.email
          );
          
          if (txHash === "ALREADY_REGISTERED") {
            showSnackbar(
              "Wallet already registered on blockchain. Proceeding with backend registration.",
              "info"
            );
          } else {
            blockchainTxHash = txHash;
            showSnackbar(
              `Blockchain registration successful! TX: ${txHash}`,
              "success"
            );
          }
        } catch (blockchainError) {
          console.error("Blockchain registration error:", blockchainError);
          showSnackbar(
            `Blockchain registration failed: ${blockchainError.message}. Cannot proceed with registration.`,
            "error"
          );
          setLoading(false);
          return;
        }
      } else {
        showSnackbar("Wallet not connected. Cannot register on blockchain.", "error");
        setLoading(false);
        return;
      }

      // Then register creator in backend/MeTTa
      const response = await creatorAPI.register(formData);

      if (response.success) {
        showSnackbar(
          `Creator registered successfully! ID: ${response.data.creator_id}`,
          "success"
        );

        setDialogOpen(false);
        setFormData({ name: "", email: "", wallet_address: "", bio: "" });
        fetchCreators();
      } else {
        throw new Error(response.message || "Backend registration failed");
      }
    } catch (error) {
      if (error.data?.already_registered) {
        showSnackbar(
          "This wallet is already registered as a creator. Please use a different wallet or connect with the registered one.",
          "warning"
        );
      } else {
        showSnackbar(error.message || "Registration failed", "error");
      }
    } finally {
      setLoading(false);
    }
  };

  const showSnackbar = (message, severity) => {
    setSnackbar({ open: true, message, severity });
  };

  // Helper to safely extract creator data
  const getCreatorData = (creator) => {
    if (Array.isArray(creator)) {
      return {
        id: creator[1],
        name: creator[2],
        email: creator[3],
        wallet: creator[4],
        reputation: creator.reputation || 0, // This might be undefined if not enriched
      };
    }
    // Handle enriched object from backend
    if (creator.creator_info && Array.isArray(creator.creator_info)) {
        return {
            id: creator.creator_id,
            name: creator.creator_info[2],
            email: creator.creator_info[3],
            wallet: creator.creator_info[4],
            reputation: creator.reputation || 0
        };
    }
    return creator;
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
            Creator Community
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Discover and connect with talented creators on Basix
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Add />}
          onClick={() => setDialogOpen(true)}
          disabled={!connected}
          sx={{ px: 3, py: 1.5 }}
        >
          Register as Creator
        </Button>
      </Box>

      {!connected && (
        <Alert severity="warning" sx={{ mb: 4, borderRadius: 2 }}>
          Please connect your wallet to register as a creator
        </Alert>
      )}

      {loading ? (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={3}>
          {creators.map((rawCreator, index) => {
            const creator = getCreatorData(rawCreator);
            return (
              <Grid item xs={12} sm={6} md={4} key={creator.id || index}>
                <Card
                  sx={{
                    height: "100%",
                    display: "flex",
                    flexDirection: "column",
                    transition: "transform 0.2s",
                    "&:hover": {
                      transform: "translateY(-4px)",
                    },
                  }}
                >
                  <CardContent sx={{ flexGrow: 1 }}>
                    <Box sx={{ display: "flex", alignItems: "center", mb: 3 }}>
                      <Avatar
                        sx={{
                          bgcolor: theme.palette.primary.main,
                          width: 56,
                          height: 56,
                          mr: 2,
                          boxShadow: "0 4px 12px rgba(102, 126, 234, 0.3)",
                        }}
                      >
                        {creator.name ? creator.name[0].toUpperCase() : <Person />}
                      </Avatar>
                      <Box>
                        <Typography variant="h6" fontWeight="bold" noWrap>
                          {creator.name || "Unknown Creator"}
                        </Typography>
                        <Chip
                          label={`ID: ${creator.id}`}
                          size="small"
                          variant="outlined"
                          sx={{ mt: 0.5, height: 20, fontSize: "0.7rem" }}
                        />
                      </Box>
                    </Box>

                    <Box sx={{ display: "flex", alignItems: "center", mb: 1.5 }}>
                      <Email
                        sx={{ mr: 1.5, fontSize: 20, color: "text.secondary" }}
                      />
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {creator.email || "No email"}
                      </Typography>
                    </Box>

                    <Box sx={{ display: "flex", alignItems: "center", mb: 1.5 }}>
                      <AccountBalanceWallet
                        sx={{ mr: 1.5, fontSize: 20, color: "text.secondary" }}
                      />
                      <Typography variant="body2" color="text.secondary" noWrap>
                        {creator.wallet
                          ? `${creator.wallet.slice(0, 6)}...${creator.wallet.slice(
                              -4
                            )}`
                          : "No wallet"}
                      </Typography>
                    </Box>

                    <Box sx={{ display: "flex", alignItems: "center" }}>
                      <Star sx={{ mr: 1.5, fontSize: 20, color: "#FFD700" }} />
                      <Typography variant="body2" fontWeight="medium">
                        Reputation: {creator.reputation || 0}
                      </Typography>
                    </Box>
                  </CardContent>

                  <CardActions sx={{ p: 2, pt: 0 }}>
                    <Button
                      component={Link}
                      to={`/creators/${creator.id}`}
                      fullWidth
                      variant="outlined"
                      endIcon={<ArrowForward />}
                    >
                      View Profile
                    </Button>
                  </CardActions>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      {/* Registration Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3 },
        }}
      >
        <form onSubmit={handleSubmit}>
          <DialogTitle sx={{ pb: 1 }}>Register as Creator</DialogTitle>
          <DialogContent>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
              Join our community of creators and start showcasing your assets.
            </Typography>
            <TextField
              autoFocus
              margin="dense"
              name="name"
              label="Creator Name"
              type="text"
              fullWidth
              variant="outlined"
              value={formData.name}
              onChange={handleInputChange}
              required
              sx={{ mb: 2 }}
            />
            <TextField
              margin="dense"
              name="email"
              label="Email Address"
              type="email"
              fullWidth
              variant="outlined"
              value={formData.email}
              onChange={handleInputChange}
              required
              sx={{ mb: 2 }}
            />
            <TextField
              margin="dense"
              name="wallet_address"
              label="Wallet Address"
              type="text"
              fullWidth
              variant="outlined"
              value={formData.wallet_address}
              onChange={handleInputChange}
              required
              disabled={connected}
              helperText={
                connected
                  ? "Auto-filled from connected wallet"
                  : "Connect wallet to auto-fill"
              }
              sx={{ mb: 2 }}
            />
            <TextField
              margin="dense"
              name="bio"
              label="Bio (Optional)"
              type="text"
              fullWidth
              variant="outlined"
              multiline
              rows={3}
              value={formData.bio}
              onChange={handleInputChange}
            />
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
              {loading ? <CircularProgress size={24} /> : "Register"}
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

export default Creators;
//
