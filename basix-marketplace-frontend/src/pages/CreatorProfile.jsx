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
  Avatar,
  Card,
  CardContent,
  CardActions,
} from "@mui/material";
import {
  ArrowBack,
  Email,
  AccountBalanceWallet,
  Star,
  Verified,
  Palette,
  Collections,
} from "@mui/icons-material";
import { creatorAPI, assetAPI, ownershipAPI } from "../utils/api";
import { Tabs, Tab } from "@mui/material";

const CreatorProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [creator, setCreator] = useState(null);
  const [assets, setAssets] = useState([]);
  const [ownedAssets, setOwnedAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tabValue, setTabValue] = useState(0); // 0: Created, 1: Collected

  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch creator info
        const creatorRes = await creatorAPI.getById(id);
        if (creatorRes.success) {
          // Parse MeTTa result: [[creatorInfo, id, name, email, wallet]]
          const raw = creatorRes.data.creator_info;
          let info = {};
          
          // Handle nested array structure from MeTTa
          const data = (Array.isArray(raw) && Array.isArray(raw[0])) ? raw[0] : raw;

          if (Array.isArray(data)) {
            info = {
              id: data[1],
              name: data[2],
              email: data[3],
              wallet: data[4],
            };
          } else {
            info = data;
          }
          setCreator(info);
        }

        // Fetch creator assets (Created)
        const assetsRes = await assetAPI.getByCreator(id);
        if (assetsRes.success) {
          const rawAssets = assetsRes.data.assets || [];
          const parsedAssets = rawAssets.map(a => {
             if (Array.isArray(a)) {
                 // Expected: ['creatorAsset', id, type, title]
                 return {
                     asset_id: a[1],
                     type: a[2],
                     title: a[3]
                 };
             }
             return a;
          });
          setAssets(parsedAssets);
        }

        // Fetch owned assets (Collected)
        const ownedRes = await ownershipAPI.getOwnedAssets(id);
        if (ownedRes.success) {
            setOwnedAssets(ownedRes.data.assets || []);
        }
        
      } catch (error) {
        console.error("Failed to fetch creator profile:", error);
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchData();
  }, [id]);

  if (loading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  if (!creator) {
    return (
      <Container maxWidth="md" sx={{ mt: 4, textAlign: "center" }}>
        <Typography variant="h5" color="error">
          Creator not found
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
        Back
      </Button>

      {/* Profile Header */}
      <Paper
        elevation={3}
        sx={{
          p: 4,
          mb: 4,
          background: "linear-gradient(135deg, #ffffff 0%, #f8f9fa 100%)",
          borderRadius: 4,
        }}
      >
        <Grid container spacing={3} alignItems="center">
          <Grid item>
            <Avatar
              sx={{
                width: 100,
                height: 100,
                bgcolor: "primary.main",
                fontSize: "2.5rem",
                boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
              }}
            >
              {creator.name ? creator.name[0].toUpperCase() : "?"}
            </Avatar>
          </Grid>
          <Grid item xs>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
              <Typography variant="h3" fontWeight="bold">
                {creator.name}
              </Typography>
              <Verified color="primary" />
            </Box>
            <Box sx={{ display: "flex", gap: 3, color: "text.secondary" }}>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Email fontSize="small" />
                <Typography variant="body1">{creator.email}</Typography>
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <AccountBalanceWallet fontSize="small" />
                <Typography variant="body1">
                  {creator.wallet
                    ? `${creator.wallet.slice(0, 6)}...${creator.wallet.slice(
                        -4
                      )}`
                    : "No wallet"}
                </Typography>
              </Box>
            </Box>
          </Grid>
          <Grid item>
            <Paper
              elevation={0}
              sx={{
                p: 2,
                bgcolor: "rgba(255, 215, 0, 0.1)",
                border: "1px solid rgba(255, 215, 0, 0.3)",
                borderRadius: 3,
                textAlign: "center",
              }}
            >
              <Typography variant="h4" fontWeight="bold" color="#FFD700">
                {creator.reputation || 0}
              </Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 0.5 }}>
                <Star sx={{ color: "#FFD700", fontSize: 16 }} />
                <Typography variant="caption" fontWeight="bold" color="#FFD700">
                  REPUTATION
                </Typography>
              </Box>
            </Paper>
          </Grid>
        </Grid>
      </Paper>

      <Box sx={{ borderBottom: 1, borderColor: 'divider', mb: 3 }}>
        <Tabs value={tabValue} onChange={(e, v) => setTabValue(v)} aria-label="profile tabs">
          <Tab label={`Created Assets (${assets.length})`} icon={<Palette />} iconPosition="start" />
          <Tab label={`Collected Assets (${ownedAssets.length})`} icon={<Collections />} iconPosition="start" />
        </Tabs>
      </Box>

      {tabValue === 0 && (
      <Grid container spacing={3}>
        {assets.length > 0 ? (
          assets.map((asset, index) => (
            <Grid item xs={12} sm={6} md={4} key={asset.asset_id || index}>
              <Card
                sx={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  transition: "transform 0.2s",
                  "&:hover": {
                    transform: "translateY(-4px)",
                    boxShadow: 3,
                  },
                  cursor: "pointer",
                }}
                onClick={() => navigate(`/assets/${asset.asset_id}`)}
              >
                <CardContent>
                  <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
                    <Palette color="primary" sx={{ mr: 1 }} />
                    <Typography variant="h6" noWrap>
                      {asset.title || "Untitled"}
                    </Typography>
                  </Box>
                  <Chip
                    label={asset.type || "Unknown"}
                    size="small"
                    variant="outlined"
                  />
                </CardContent>
              </Card>
            </Grid>
          ))
        ) : (
          <Grid item xs={12}>
            <Typography
              variant="body1"
              color="text.secondary"
              align="center"
              sx={{ py: 4 }}
            >
              No assets created yet.
            </Typography>
          </Grid>
        )}
      </Grid>
      )}

      {tabValue === 1 && (
      <Grid container spacing={3}>
        {ownedAssets.length > 0 ? (
          ownedAssets.map((asset, index) => (
            <Grid item xs={12} sm={6} md={4} key={asset.asset_id || index}>
              <Card
                sx={{
                  height: "100%",
                  display: "flex",
                  flexDirection: "column",
                  transition: "transform 0.2s",
                  "&:hover": {
                    transform: "translateY(-4px)",
                    boxShadow: 3,
                  },
                  cursor: "pointer",
                }}
                onClick={() => navigate(`/assets/${asset.asset_id}`)}
              >
                <CardContent>
                  <Box sx={{ display: "flex", alignItems: "center", mb: 2 }}>
                    <Collections color="secondary" sx={{ mr: 1 }} />
                    <Typography variant="h6" noWrap>
                      {asset.title || "Untitled"}
                    </Typography>
                  </Box>
                  <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <Chip
                        label={asset.type || "Unknown"}
                        size="small"
                        variant="outlined"
                    />
                    <Typography variant="caption" color="success.main" fontWeight="bold">
                        Owned: {asset.percentage}%
                    </Typography>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))
        ) : (
          <Grid item xs={12}>
            <Typography
              variant="body1"
              color="text.secondary"
              align="center"
              sx={{ py: 4 }}
            >
              No assets collected yet.
            </Typography>
          </Grid>
        )}
      </Grid>
      )}
    </Container>
  );
};

export default CreatorProfile;
