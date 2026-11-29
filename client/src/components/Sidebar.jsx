import React from "react";

const navItems = [
  { id: "deck", label: "Discover" },
  { id: "feed", label: "Feed" },
  { id: "search", label: "Search" },
  { id: "chat", label: "Chat" },
  { id: "profile", label: "Profile" },
  { id: "settings", label: "Settings" },
];

export function Sidebar({ user, view, collapsed, hasUnreadChat, navigate, onLogout, onToggle }) {
  return (
    <aside className="side-panel">
      <button
        className="brand"
        onClick={() => navigate("deck")}
        aria-label="Open swipe deck"
      >
        <img className="brand-mark" src="/linkuplogow.png" alt="" />
        <span className="nav-text">LinkUp</span>
      </button>
      <nav aria-label="Primary navigation">
        {navItems.map((item) => (
          <button
            key={item.id}
            className={view === item.id ? "active" : ""}
            onClick={() => navigate(item.id)}
            title={item.label}
            aria-label={
              item.id === "chat" && hasUnreadChat
                ? "Chat, unread messages"
                : item.label
            }
            aria-current={view === item.id ? "page" : undefined}
          >
            <span className="nav-icon-wrap">
              <img
                className="nav-icon"
                src={`/assets/icons/${item.id}.png`}
                alt=""
              />
              {item.id === "chat" && hasUnreadChat && (
                <span className="chat-dot" aria-hidden="true" />
              )}
            </span>
            <span className="nav-text">{item.label}</span>
          </button>
        ))}
      </nav>
      <button
        className="side-user"
        type="button"
        onClick={() => navigate("profile")}
        aria-label="Open your profile"
        title="Open your profile"
      >
        <img className="avatar" src="/defaultprofile.jpg" alt="" />
        <span className="nav-text">
          <strong>{user.name}</strong>
          <small>{user.org}</small>
        </span>
      </button>
      <button
        className="sidebar-logout"
        type="button"
        onClick={onLogout}
        aria-label="Log out"
        title="Log out"
      >
        <img className="nav-icon" src="/assets/icons/logout.png" alt="" />
        <span className="nav-text">Log out</span>
      </button>
      <button
        className="collapse-button"
        onClick={onToggle}
        title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
      >
        <span>{collapsed ? "›" : "‹"}</span>
        <span className="nav-text">Collapse</span>
      </button>
    </aside>
  );
}
