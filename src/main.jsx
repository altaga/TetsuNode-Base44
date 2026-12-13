import React from "react";
import ReactDOM from "react-dom/client";
import App from "@/App.jsx";
import { base44 } from "@/api/base44Client";
import "@/index.css";

if (typeof window !== "undefined") {
  window.__BASE44_CLIENT__ = base44;
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
