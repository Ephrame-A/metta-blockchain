import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Paper,
  Grid,
  Card,
  CardContent,
  Button,
  Chip,
  LinearProgress,
  useTheme,
} from "@mui/material";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { TrendingUp, Person, Palette, Store } from "@mui/icons-material";
import { healthCheck } from "../utils/api";
import { useWeb3 } from "../contexts/Web3Context";
import { useNavigate } from "react-router-dom";

const Home = () => {
  const theme = useTheme();
  const [systemHealth, setSystemHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const { connected, account, connectWallet } = useWeb3();
  const navigate = useNavigate();

  useEffect(() => {
    const fetchSystemStatus = async () => {
      try {
        const health = await healthCheck();
        setSystemHealth(health);
      } catch (error) {
        console.error("Failed to fetch system status:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchSystemStatus();
  }, []);

  const mockMetrics = [
    { name: "Jan", sales: 4000, assets: 240 },
    { name: "Feb", sales: 3000, assets: 139 },
    { name: "Mar", sales: 2000, assets: 980 },
    { name: "Apr", sales: 2780, assets: 390 },
    { name: "May", sales: 1890, assets: 480 },
    { name: "Jun", sales: 2390, assets: 380 },
  ];

  if (loading) {
    return (
      <Container sx={{ py: 8, textAlign: "center" }}>
        <LinearProgress sx={{ maxWidth: 400, mx: "auto", mb: 2 }} />
        <Typography variant="h6" color="text.secondary">
          Loading system status...
        </Typography>
      </Container>
    );
  }

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Box sx={{ mb: 6, textAlign: "center" }}>
        <Typography
          variant="h3"
          component="h1"
          sx={{
            fontWeight: "bold",
            background: `linear-gradient(90deg, ${theme.palette.primary.main} 0%, ${theme.palette.secondary.main} 100%)`,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
            mb: 2,
          }}
        >
          BASIX IP Marketplace
        </Typography>
        <Typography
          variant="h6"
          color="text.secondary"
          sx={{ maxWidth: 800, mx: "auto" }}
        >
          AI-powered marketplace with MeTTa knowledge representation and Vyper
          smart contracts
        </Typography>
      </Box>

      {/* System Status */}
      <Paper
        sx={{
          p: 3,
          mb: 6,
          borderRadius: 3,
          boxShadow: 3,
          background: theme.palette.background.paper,
        }}
      >
        <Typography variant="h6" gutterBottom fontWeight="bold">
          System Status
        </Typography>
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6} md={3}>
            <Chip
              label={`API: ${systemHealth?.status || "Unknown"}`}
              color={systemHealth?.status === "healthy" ? "success" : "error"}
              variant="outlined"
              sx={{ width: "100%", fontWeight: "bold" }}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Chip
              label={`MeTTa: ${
                systemHealth?.metta_initialized ? "Ready" : "Not Ready"
              }`}
              color={systemHealth?.metta_initialized ? "success" : "error"}
              variant="outlined"
              sx={{ width: "100%", fontWeight: "bold" }}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Chip
              label={`Blockchain: ${connected ? "Connected" : "Disconnected"}`}
              color={connected ? "success" : "warning"}
              variant="outlined"
              sx={{ width: "100%", fontWeight: "bold" }}
            />
          </Grid>
          <Grid item xs={12} sm={6} md={3}>
            <Chip
              label={`Wallet: ${account ? "Connected" : "Not Connected"}`}
              color={account ? "success" : "warning"}
              variant="outlined"
              sx={{ width: "100%", fontWeight: "bold" }}
            />
          </Grid>
        </Grid>
      </Paper>

      {/* Quick Stats */}
      <Grid container spacing={3} sx={{ mb: 6 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              color: "white",
              cursor: "pointer",
              transition: "transform 0.2s, box-shadow 0.2s",
              "&:hover": {
                transform: "translateY(-4px)",
                boxShadow: "0 12px 24px rgba(102, 126, 234, 0.3)",
              },
              borderRadius: 3,
            }}
            onClick={() => navigate("/creators")}
          >
            <CardContent>
              <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                <Person sx={{ mr: 1 }} />
                <Typography variant="h6">Creators</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                1,234
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>
                +12% from last month
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              background: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
              color: "white",
              cursor: "pointer",
              transition: "transform 0.2s, box-shadow 0.2s",
              "&:hover": {
                transform: "translateY(-4px)",
                boxShadow: "0 12px 24px rgba(240, 147, 251, 0.3)",
              },
              borderRadius: 3,
            }}
            onClick={() => navigate("/assets")}
          >
            <CardContent>
              <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                <Palette sx={{ mr: 1 }} />
                <Typography variant="h6">Assets</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                5,678
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>
                +23% from last month
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              background: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
              color: "white",
              cursor: "pointer",
              transition: "transform 0.2s, box-shadow 0.2s",
              "&:hover": {
                transform: "translateY(-4px)",
                boxShadow: "0 12px 24px rgba(79, 172, 254, 0.3)",
              },
              borderRadius: 3,
            }}
            onClick={() => navigate("/marketplace")}
          >
            <CardContent>
              <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                <Store sx={{ mr: 1 }} />
                <Typography variant="h6">Sales Volume</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                142.5 ETH
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>
                +8% from last month
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} sm={6} md={3}>
          <Card
            sx={{
              background: "linear-gradient(135deg, #fa709a 0%, #fee140 100%)",
              color: "white",
              cursor: "pointer",
              transition: "transform 0.2s, box-shadow 0.2s",
              "&:hover": {
                transform: "translateY(-4px)",
                boxShadow: "0 12px 24px rgba(250, 112, 154, 0.3)",
              },
              borderRadius: 3,
            }}
            onClick={() => navigate("/funding")}
          >
            <CardContent>
              <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                <TrendingUp sx={{ mr: 1 }} />
                <Typography variant="h6">Active Campaigns</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                89
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>
                +15% from last month
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={3}>
        <Grid item xs={12} md={8}>
          <Paper sx={{ p: 3, borderRadius: 3, boxShadow: 3 }}>
            <Typography variant="h6" gutterBottom fontWeight="bold">
              Marketplace Performance
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={mockMetrics}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eee" />
                <XAxis dataKey="name" />
                <YAxis />
                <Tooltip
                  contentStyle={{
                    borderRadius: 8,
                    border: "none",
                    boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="sales"
                  stroke="#667eea"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
                <Line
                  type="monotone"
                  dataKey="assets"
                  stroke="#764ba2"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        <Grid item xs={12} md={4}>
          <Paper sx={{ p: 3, height: "100%", borderRadius: 3, boxShadow: 3 }}>
            <Typography variant="h6" gutterBottom fontWeight="bold">
              Quick Actions
            </Typography>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
              <Button
                variant="contained"
                fullWidth
                size="large"
                onClick={async () => {
                  try {
                    if (!connected) await connectWallet();
                    navigate("/creators");
                  } catch (err) {
                    console.error("Connect wallet failed:", err);
                  }
                }}
                sx={{ py: 1.5 }}
              >
                Register as Creator
              </Button>
              <Button
                variant="outlined"
                fullWidth
                size="large"
                onClick={async () => {
                  try {
                    if (!connected) await connectWallet();
                    navigate("/assets");
                  } catch (err) {
                    console.error("Connect wallet failed:", err);
                  }
                }}
                sx={{ py: 1.5 }}
              >
                Create New Asset
              </Button>
              <Button
                variant="outlined"
                fullWidth
                size="large"
                onClick={() => navigate("/marketplace")}
                sx={{ py: 1.5 }}
              >
                Browse Marketplace
              </Button>
              <Button
                variant="outlined"
                fullWidth
                size="large"
                onClick={async () => {
                  try {
                    if (!connected) await connectWallet();
                    navigate("/funding");
                  } catch (err) {
                    console.error("Connect wallet failed:", err);
                  }
                }}
                sx={{ py: 1.5 }}
              >
                Start Funding Campaign
              </Button>
            </Box>
          </Paper>
        </Grid>
      </Grid>
    </Container>
  );
};

export default Home;
//
