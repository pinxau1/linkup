import React, { useState } from "react";
import { api, setToken } from "../api";

export function AuthGate({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    email: "",
    username: "",
    password: "",
    name: "",
    org: "",
    bio: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const update = (event) =>
    setForm({ ...form, [event.target.name]: event.target.value });

  async function submit(event) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const data = await api(`/${mode}`, {
        method: "POST",
        body: JSON.stringify(form),
      });
      setToken(data.token);
      onAuthenticated(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function switchMode(next) {
    setMode(next);
    setError("");
  }

  return (
    <main className="auth-page">
      <section className="auth-brand">
        <div className="auth-brand-name">
          <img src="/linkuplogow.png" alt="" />
          <span>LinkUp</span>
        </div>
        <figure className="auth-deck-preview" aria-label="Example collaboration card">
          <div className="auth-preview-card">
            <p className="eyebrow">Looking for a collaborator</p>
            <span className="auth-preview-title">Design a campus zine</span>
            <p>Illustration · Editorial design</p>
          </div>
          <figcaption>
            <span>← Pass</span>
            <span>Connect →</span>
          </figcaption>
        </figure>
        <div className="auth-manifesto">
          <p>No man is an island.</p>
          <h1>
            Swipe
            <br />& Collab
          </h1>
          <p>
            Discover projects, swipe right on ideas you’d like to work on, and
            start a conversation.
          </p>
        </div>
      </section>
      <section className="auth-card">
        <div className="auth-form-wrap">
          <div className="auth-heading">
            <img className="brand-sign" src="/linkuplogow.png" alt="LinkUp" />
            <p className="eyebrow">Your collaboration space</p>
            <h2>{mode === "login" ? "Welcome back." : "Make your mark."}</h2>
            <p>
              {mode === "login"
                ? "Enter your details to continue."
                : "Tell us a little about the work you do."}
            </p>
          </div>
          <div
            className="auth-tabs"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "login"}
              className={mode === "login" ? "active" : ""}
              onClick={() => switchMode("login")}
            >
              Log in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "register"}
              className={mode === "register" ? "active" : ""}
              onClick={() => switchMode("register")}
            >
              Create account
            </button>
          </div>
          <form onSubmit={submit}>
            {mode === "register" && (
              <>
                <label>
                  Username
                  <input
                    name="username"
                    value={form.username}
                    onChange={update}
                    minLength="3"
                    maxLength="30"
                    pattern="[a-zA-Z0-9_]+"
                    required
                    autoComplete="username"
                    placeholder="example_jpkurtfrankent"
                  />
                </label>
                <label>
                  Name
                  <input
                    name="name"
                    value={form.name}
                    onChange={update}
                    maxLength="100"
                    required
                    autoComplete="name"
                  />
                </label>
                <label>
                  Organization
                  <input
                    name="org"
                    value={form.org}
                    onChange={update}
                    maxLength="150"
                    required
                    autoComplete="organization"
                  />
                </label>
                <label>
                  Short bio <small>120 characters max</small>
                  <textarea
                    name="bio"
                    value={form.bio}
                    onChange={update}
                    maxLength="120"
                    rows="3"
                    placeholder="What do you work on?"
                  />
                </label>
              </>
            )}
            <label>
              Email
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={update}
                required
                autoComplete="email"
              />
            </label>
            <label>
              Password
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={update}
                minLength="8"
                required
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
              />
            </label>
            {error && (
              <p className="form-error" role="alert">
                {error}
              </p>
            )}
            <button className="primary wide auth-submit" disabled={loading}>
              <span>
                {loading
                  ? "Please wait…"
                  : mode === "login"
                    ? "Enter LinkUp"
                    : "Create account"}
              </span>
              <b>↗</b>
            </button>
          </form>
        </div>
      </section>
    </main>
  );
}
