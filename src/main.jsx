import React, { lazy, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.jsx";
import { LegalPage, resolveLegalDocument } from "./LegalPage.jsx";
import "./styles.css";
import "./guest-home.css";

const AdminApp = lazy(() => import("./AdminApp.jsx").then((module) => ({ default: module.AdminApp })));
const legalDocument = resolveLegalDocument(location.pathname);
// The standalone host serves admin.html. Keep the exact legacy path for Vite and previews.
const RootApp = /^\/admin(?:\/|$)/.test(location.pathname) ? AdminApp : App;
createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <Suspense fallback={<div className="loading-screen"><span className="spinner" />OneShowTools</div>}>
      {legalDocument ? <LegalPage type={legalDocument} /> : <RootApp />}
    </Suspense>
  </React.StrictMode>,
);
