import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { api, getToken, setToken } from "./api";
import { AuthGate } from "./components/AuthGate";
import { AppShell } from "./components/AppShell";
import "./styles.css";

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(getToken()));

  function logout() {
    setToken(null);
    setUser(null);
  }

  useEffect(() => {
    const unauthorized = () => logout();
    window.addEventListener("linkup:unauthorized", unauthorized);
    if (getToken()) {
      api("/me")
        .then((data) => setUser(data.user))
        .catch(() => logout())
        .finally(() => setLoading(false));
    }
    return () =>
      window.removeEventListener("linkup:unauthorized", unauthorized);
  }, []);

  if (loading)
    return (
      <div className="page-state">
        <span className="spinner" />
        Restoring your workspace…
      </div>
    );
  return user ? (
    <AppShell user={user} setUser={setUser} onLogout={logout} />
  ) : (
    <AuthGate onAuthenticated={setUser} />
  );
}

createRoot(document.getElementById("root")).render(<App />);
