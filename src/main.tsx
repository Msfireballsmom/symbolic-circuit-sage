import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import ErrorBoundary from "./components/ErrorBoundary";
import { registerAppServiceWorker } from "./lib/register-sw";
import "./index.css";

void registerAppServiceWorker();

const root = document.getElementById("root");
if (!root) throw new Error("Root element not found");
createRoot(root).render(
  <ErrorBoundary label="Circuit Sage">
    <App />
  </ErrorBoundary>,
);
