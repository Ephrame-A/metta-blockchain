import React, { useState, useEffect } from "react";
import {
  Container,
  Typography,
  Box,
  Paper,
  Grid,
  Card,
  CardContent,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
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
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { TrendingUp, Person, Palette, Store } from "@mui/icons-material";
import { analyticsAPI } from "../utils/api";

const Analytics = () => {
  const theme = useTheme();
  const [loading, setLoading] = useState(false);
  const [marketplaceStats, setMarketplaceStats] = useState({
    creators: 0,
    assets: 0,
    transactions: 0
  });

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    setLoading(true);
    try {
      const response = await analyticsAPI.getMarketplaceStats();
      if (response.success) {
        const raw = response.data.marketplace_stats;
        // Handle MeTTa response: ['marketplaceStats', creators, assets, transactions]
        // Note: counts might include multiple atoms per entity depending on MeTTa implementation
        if (Array.isArray(raw) && raw.length >= 4 && raw[0] === 'marketplaceStats') {
             setMarketplaceStats({
                 creators: Math.floor(Number(raw[1]) / 2), // Approx correction for creator + profile atoms
                 assets: Math.floor(Number(raw[2]) / 3),   // Approx correction for asset + pricing + status
                 transactions: Math.floor(Number(raw[3]) / 2) // Approx correction for transaction + details
             });
        } else if (raw && typeof raw === 'object') {
            // Fallback if response structure changes
             setMarketplaceStats({
                 creators: raw.creators || 0,
                 assets: raw.assets || 0,
                 transactions: raw.transactions || 0
             });
        }
      }
    } catch (error) {
      console.error("Failed to fetch analytics:", error);
    } finally {
      setLoading(false);
    }
  };

  // Mock data for demonstration
  const salesData = [
    { name: "Jan", sales: 4000, assets: 240, revenue: 12.5 },
    { name: "Feb", sales: 3000, assets: 139, revenue: 9.2 },
    { name: "Mar", sales: 2000, assets: 980, revenue: 15.8 },
    { name: "Apr", sales: 2780, assets: 390, revenue: 18.3 },
    { name: "May", sales: 1890, assets: 480, revenue: 22.1 },
    { name: "Jun", sales: 2390, assets: 380, revenue: 25.6 },
  ];

  const assetTypeData = [
    { name: "NFT", value: 45, color: "#667eea" },
    { name: "Video", value: 32, color: "#764ba2" },
    { name: "Audio", value: 28, color: "#f093fb" },
    { name: "Ticket", value: 15, color: "#4facfe" },
    { name: "Course", value: 12, color: "#fa709a" },
  ];

  const topCreators = [
    { name: "Alice", sales: 25.6, assets: 12, reputation: 95 },
    { name: "Bob", sales: 18.3, assets: 8, reputation: 87 },
    { name: "Carol", sales: 15.2, assets: 6, reputation: 82 },
    { name: "David", sales: 12.8, assets: 5, reputation: 76 },
    { name: "Eve", sales: 9.4, assets: 4, reputation: 71 },
  ];

  return (
    <Container maxWidth="lg" sx={{ py: 4 }}>
      <Typography variant="h4" fontWeight="bold" sx={{ mb: 4 }}>
        Analytics Dashboard
      </Typography>

      {loading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
          <CircularProgress />
        </Box>
      )}

      {/* Key Metrics */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card
            sx={{
              background: "linear-gradient(135deg, #667eea 0%, #764ba2 100%)",
              color: "white",
              boxShadow: "0 8px 16px rgba(102, 126, 234, 0.25)",
            }}
          >
            <CardContent>
              <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                <Person sx={{ mr: 1 }} />
                <Typography variant="h6">Total Creators</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                {marketplaceStats.creators}
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>
                Registered Users
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card
            sx={{
              background: "linear-gradient(135deg, #f093fb 0%, #f5576c 100%)",
              color: "white",
              boxShadow: "0 8px 16px rgba(240, 147, 251, 0.25)",
            }}
          >
            <CardContent>
              <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                <Palette sx={{ mr: 1 }} />
                <Typography variant="h6">Total Assets</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                {marketplaceStats.assets}
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>
                Digital Items
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card
            sx={{
              background: "linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)",
              color: "white",
              boxShadow: "0 8px 16px rgba(79, 172, 254, 0.25)",
            }}
          >
            <CardContent>
              <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                <Store sx={{ mr: 1 }} />
                <Typography variant="h6">Transactions</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                {marketplaceStats.transactions}
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>
                Total Activity
              </Typography>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Card
            sx={{
              background: "linear-gradient(135deg, #fa709a 0%, #fee140 100%)",
              color: "white",
              boxShadow: "0 8px 16px rgba(250, 112, 154, 0.25)",
            }}
          >
            <CardContent>
              <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                <TrendingUp sx={{ mr: 1 }} />
                <Typography variant="h6">Avg. Asset Price</Typography>
              </Box>
              <Typography variant="h4" fontWeight="bold">
                0.28 ETH
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.8 }}>
                +5% from last month
              </Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Charts */}
      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Paper sx={{ p: 3, borderRadius: 3, boxShadow: 3 }}>
            <Typography variant="h6" gutterBottom fontWeight="bold">
              Sales & Revenue Trends
            </Typography>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={salesData}>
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
                  dataKey="revenue"
                  stroke="#764ba2"
                  strokeWidth={3}
                  dot={{ r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <Paper sx={{ p: 3, borderRadius: 3, boxShadow: 3, height: "100%" }}>
            <Typography variant="h6" gutterBottom fontWeight="bold">
              Asset Distribution
            </Typography>
            <Box
              sx={{
                height: 300,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={assetTypeData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {assetTypeData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      borderRadius: 8,
                      border: "none",
                      boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </Box>
          </Paper>
        </Grid>
      </Grid>

      {/* Top Creators Table */}
      <Paper sx={{ p: 3, borderRadius: 3, boxShadow: 3 }}>
        <Typography variant="h6" gutterBottom fontWeight="bold">
          Top Creators Leaderboard
        </Typography>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: "bold" }}>Creator</TableCell>
                <TableCell align="right" sx={{ fontWeight: "bold" }}>
                  Total Sales (ETH)
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: "bold" }}>
                  Assets Created
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: "bold" }}>
                  Reputation Score
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {topCreators.map((creator, index) => (
                <TableRow
                  key={creator.name}
                  sx={{ "&:last-child td, &:last-child th": { border: 0 } }}
                >
                  <TableCell component="th" scope="row">
                    <Box sx={{ display: "flex", alignItems: "center" }}>
                      <Box
                        sx={{
                          width: 24,
                          height: 24,
                          borderRadius: "50%",
                          bgcolor:
                            index < 3 ? "primary.main" : "action.disabled",
                          color: "white",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "0.75rem",
                          mr: 2,
                        }}
                      >
                        {index + 1}
                      </Box>
                      <Typography
                        variant="body1"
                        fontWeight={index < 3 ? "bold" : "normal"}
                      >
                        {creator.name}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell align="right">{creator.sales}</TableCell>
                  <TableCell align="right">{creator.assets}</TableCell>
                  <TableCell align="right">
                    <Box
                      sx={{
                        display: "inline-block",
                        px: 1,
                        py: 0.5,
                        borderRadius: 1,
                        bgcolor:
                          creator.reputation > 90
                            ? "success.light"
                            : creator.reputation > 80
                            ? "info.light"
                            : "warning.light",
                        color: "white",
                        fontSize: "0.75rem",
                        fontWeight: "bold",
                      }}
                    >
                      {creator.reputation}
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Container>
  );
};

export default Analytics;

