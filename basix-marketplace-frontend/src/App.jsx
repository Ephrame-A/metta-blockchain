// src/App.jsx
import React from "react";
import { Routes, Route } from "react-router-dom";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { Web3Provider } from "./contexts/Web3Context";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Creators from "./pages/Creators";
import CreatorProfile from "./pages/CreatorProfile";
import Assets from "./pages/Assets";
import AssetDetails from "./pages/AssetDetails";
import Marketplace from "./pages/Marketplace";
import Funding from "./pages/Funding";
import Analytics from "./pages/Analytics";

const theme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: "#859af3",
      dark: "#5a6fd6",
      light: "#aebefc",
    },
    secondary: {
      main: "#9165c4",
      dark: "#764ba2",
      light: "#b388e0",
    },
    background: {
      default: "#0a0b14",
      paper: "#13141f",
    },
    text: {
      primary: "#ffffff",
      secondary: "rgba(255, 255, 255, 0.7)",
    },
  },
  typography: {
    fontFamily: '"Inter", "Roboto", "Helvetica", "Arial", sans-serif',
    h3: { fontWeight: 700 },
    h4: { fontWeight: 600 },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
    button: { textTransform: "none", fontWeight: 600 },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    MuiButton: {
      styleOverrides: {
        root: {
          borderRadius: 8,
          boxShadow: "none",
          "&:hover": {
            boxShadow: "0 4px 12px rgba(0,0,0,0.1)",
          },
        },
      },
    },
    MuiCard: {
      styleOverrides: {
        root: {
          borderRadius: 16,
          boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
        },
      },
    },
    MuiPaper: {
      styleOverrides: {
        rounded: {
          borderRadius: 16,
        },
      },
    },
  },
});

function App() {
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <Web3Provider>
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/creators" element={<Creators />} />
            <Route path="/creators/:id" element={<CreatorProfile />} />
            <Route path="/assets" element={<Assets />} />
            <Route path="/assets/:id" element={<AssetDetails />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/funding" element={<Funding />} />
            <Route path="/analytics" element={<Analytics />} />
          </Routes>
        </Layout>
      </Web3Provider>
    </ThemeProvider>
  );
}

export default App;
