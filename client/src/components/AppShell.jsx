import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { Sidebar } from "./Sidebar";
import { Feed } from "./Feed";
import { Search } from "./Search";
import { Deck } from "./Deck";
import { Chat } from "./Chat";
import { Profile } from "./Profile";
import { Settings } from "./Settings";

export function AppShell({ user, setUser, onLogout }) {
  const [view, setView] = useState("deck");
  const [collapsed, setCollapsed] = useState(false);
  const [profileUserId, setProfileUserId] = useState(user.id);
  const [conversations, setConversations] = useState([]);
  const [chatLoading, setChatLoading] = useState(true);
  const [chatError, setChatError] = useState("");
  const readKey = `linkup:read-collaborations:${user.id}`;
  const [readThrough, setReadThrough] = useState(() =>
    JSON.parse(localStorage.getItem(readKey) || "{}"),
  );

  useEffect(() => {
    let stopped = false;
    let timer;
    async function pollConversations() {
      try {
        const data = await api("/conversations");
        if (!stopped) {
          setConversations(data.conversations);
          setChatError("");
        }
      } catch (error) {
        if (!stopped) setChatError(error.message);
      } finally {
        if (!stopped) {
          setChatLoading(false);
          timer = window.setTimeout(pollConversations, 3000);
        }
      }
    }
    pollConversations();
    return () => {
      stopped = true;
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(readKey, JSON.stringify(readThrough));
  }, [readKey, readThrough]);

  const markRead = useCallback((conversationId, messageId) => {
    setReadThrough((previous) =>
      messageId > (previous[conversationId] || 0)
        ? { ...previous, [conversationId]: messageId }
        : previous,
    );
  }, []);

  const hasUnreadChat = conversations.some(
    ({ id, latest_incoming_message_id }) =>
      latest_incoming_message_id > (readThrough[id] || 0),
  );

  function navigate(next) {
    if (next === "profile") setProfileUserId(user.id);
    setView(next);
  }

  function openUserProfile(userId) {
    setProfileUserId(userId);
    setView("profile");
  }

  const views = {
    deck: <Deck onOpenFeed={() => navigate("feed")} />,
    feed: (
      <Feed
        currentUser={user}
        onOpenDeck={() => navigate("deck")}
        onViewProfile={openUserProfile}
      />
    ),
    search: <Search onViewProfile={openUserProfile} />,
    chat: (
      <Chat
        currentUser={user}
        conversations={conversations}
        loading={chatLoading}
        conversationError={chatError}
        onRead={markRead}
        onViewProfile={openUserProfile}
      />
    ),
    profile: <Profile currentUser={user} userId={profileUserId} />,
    settings: <Settings user={user} setUser={setUser} />,
  };

  return (
    <div className={`app-shell ${collapsed ? "nav-collapsed" : ""}`}>
      <Sidebar
        user={user}
        view={view}
        collapsed={collapsed}
        hasUnreadChat={hasUnreadChat}
        navigate={navigate}
        onLogout={onLogout}
        onToggle={() => setCollapsed(!collapsed)}
      />
      <section className="main-panel">{views[view]}</section>
    </div>
  );
}
