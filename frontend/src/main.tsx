import React from "react";
import ReactDOM from "react-dom/client";
import { createDarkTheme, FluentProvider } from "@fluentui/react-components";
import App from "./App";
import "./styles.css";

const reelBrand = createDarkTheme({
  10: "#2a1018", 20: "#451821", 30: "#65232b", 40: "#822d33",
  50: "#a33b3d", 60: "#c14848", 70: "#e04f4e", 80: "#ff5c5c",
  90: "#f27b68", 100: "#f78e72", 110: "#faa27e", 120: "#fbb48d",
  130: "#fcc69f", 140: "#fdd8b7", 150: "#fee9d6", 160: "#fff4ea",
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <FluentProvider theme={reelBrand}>
      <App />
    </FluentProvider>
  </React.StrictMode>,
);
