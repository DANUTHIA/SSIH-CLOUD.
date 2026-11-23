"use client";

import { useEffect, useMemo, useState } from "react";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import { useTranslation } from "react-i18next";

type Notification = {
  id: string;
  type: "access_request" | "access_decision" | "payment" | "message" | "alert" | "report" | "security";
  title: string;
  body: string;
  read: boolean;
  created_at: string;
  link?: string;
};

const typeLabels: Record<Notification["type"], string> = {
  access_request: "Access requests",
  access_decision: "Access decisions",
  payment: "Payments",
  message: "Messages",
  alert: "Saved search alerts",
  report: "Reports",
  security: "Security",
};

const typeColors: Record<Notification["type"], string> = {
  access_request: "bg-sky-50 text-sky-900 border-sky-200",
  access_decision: "bg-emerald-50 text-emerald-900 border-emerald-200",
  payment: "bg-amber-50 text-amber-900 border-amber-200",
  message: "bg-indigo-50 text-indigo-900 border-indigo-200",
  alert: "bg-purple-50 text-purple-900 border-purple-200",
  report: "bg-rose-50 text-rose-900 border-rose-200",
  security: "bg-red-50 text-red-900 border-red-200",
};

export default function NotificationCentrePage() {
  const { t } = useTranslation();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<Notification["type"] | "all">("all");
  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    let active = true;
    const client = supabase;

    const loadNotifications = async () => {
      const demoSession = getDemoSession();
      if (demoSession) {
        if (active) {
          setUserEmail(demoSession.email);
          setIsLoading(false);
        }
        return;
      }

      if (!client) {
        if (active) setError("Notification centre unavailable - Supabase not configured.");
        return;
      }

      const { data: { user } } = await client.auth.getUser();
      if (!active) return;
      if (user) {
        setUserEmail(user.email ?? "Authenticated user");
      }

      // Load notifications from hub_audit_log for this user
      const { data, error } = await client
        .from("hub_audit_log")
        .select("id, action, table_name, record_id, old_data, new_data, user_id, created_at")
        .eq("user_id", user?.id)
        .order("created_at", { ascending: false })
        .limit(100);

      if (!active) return;
      if (error) {
        setError(`Could not load notifications: ${error.message}`);
        return;
      }

      // Transform audit log entries to notifications
      const mappedNotifications = (data ?? []).map(entry => {
        let type: Notification["type"] = "security";
        let title = "Activity";
        let body = `${entry.action} on ${entry.table_name}`;

        if (entry.table_name === "dataset_access_requests") {
          if (entry.action === "INSERT") {
            type = "access_request";
            title = "New access request";
            body = `Access request for dataset ${entry.record_id}`;
          } else if (entry.action === "UPDATE" && entry.new_data?.status === "approved") {
            type = "access_decision";
            title = "Access approved";
            body = `Your request for dataset ${entry.record_id} was approved`;
          } else if (entry.action === "UPDATE" && entry.new_data?.status === "denied") {
            type = "access_decision";
            title = "Access denied";
            body = `Your request for dataset ${entry.record_id} was denied`;
          }
        } else if (entry.table_name === "payments") {
          type = "payment";
          title = "Payment confirmed";
          body = `Payment of ${entry.new_data?.amount_kes || "KES"} confirmed`;
        } else if (entry.table_name === "messages") {
          type = "message";
          title = "New message";
          body = "New message received";
        } else if (entry.table_name === "search_alerts") {
          type = "alert";
          title = "Saved search alert";
          body = "A new dataset matches your saved search";
        } else if (entry.table_name === "dataset_problem_reports") {
          type = "report";
          title = "Problem reported";
          body = "A problem was reported on your dataset";
        }

        return {
          id: entry.id,
          type,
          title,
          body,
          read: false, // In a real app, you'd track read status per user
          created_at: entry.created_at,
        };
      });

      setNotifications(mappedNotifications);
      setIsLoading(false);
    };

    void loadNotifications();
    return () => { active = false; };
  }, []);

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const filtered = useMemo(() => {
    if (filter === "all") return notifications;
    return notifications.filter((n) => n.type === filter);
  }, [notifications, filter]);

  const markAsRead = (id: string) => {
    setNotifications((current) =>
      current.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
  };

  const markAllAsRead = () => {
    setNotifications((current) => current.map((n) => ({ ...n, read: true })));
  };

  return (
    <main className="min-h-screen bg-[#f3f6fa] px-5 py-10 text-[#0b1c30] sm:px-8">
      <section className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between mb-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#006194]">Notification centre</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight">Notifications</h1>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllAsRead}
              className="text-xs font-semibold text-[#006194] hover:text-[#00527c]"
            >
              Mark all as read
            </button>
          )}
        </div>

        <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
          <button
            onClick={() => setFilter("all")}
            className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
              filter === "all"
                ? "bg-[#006194] text-white"
                : "bg-white border border-[#cbd5e1] text-[#334155] hover:bg-[#f1f5f9]"
            }`}
          >
            All ({notifications.length})
          </button>
          {Object.entries(typeLabels).map(([key, label]) => {
            const type = key as Notification["type"];
            const count = notifications.filter((n) => n.type === type).length;
            const unreadOfType = notifications.filter((n) => n.type === type && !n.read).length;
            return (
              <button
                key={type}
                onClick={() => setFilter(type)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  filter === type
                    ? "bg-[#006194] text-white"
                    : "bg-white border border-[#cbd5e1] text-[#334155] hover:bg-[#f1f5f9]"
                }`}
              >
                {label} ({count}){unreadOfType > 0 && ` · ${unreadOfType} new`}
              </button>
            );
          })}
        </div>

        <div className="mb-4 text-xs font-semibold uppercase tracking-wide text-[#718096]">
          {unreadCount} unread
        </div>

        <div className="space-y-2">
          {filtered.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">No notifications.</p>
          ) : (
            filtered.map((notification) => (
              <div
                key={notification.id}
                onClick={() => {
                  markAsRead(notification.id);
                  if (notification.link) window.location.href = notification.link;
                }}
                className={`cursor-pointer rounded border p-3 transition-colors hover:bg-[#f1f5f9] ${
                  notification.read
                    ? "border-[#cbd5e1] bg-white"
                    : "border-[#0284c7] bg-[#eaf5fb]"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-6 w-6 rounded-full flex items-center justify-center text-[10px] font-bold ${typeColors[notification.type]}`}
                    >
                      {notification.type.charAt(0).toUpperCase()}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-[#0f172a]">{notification.title}</p>
                      <p className="mt-1 text-xs text-[#526174]">{notification.body}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 text-[10px]">
                    <span className="text-[#64748b]">{new Date(notification.created_at).toLocaleDateString()}</span>
                    {!notification.read && (
                      <span className="h-2 w-2 rounded-full bg-[#0284c7]" />
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <p className="mt-6 text-[10px] text-[#64748b]">
          Security and payment notifications (new-device sign-in, payment confirmation, access revocation) are always delivered and cannot be switched off.
          Manage email delivery per category in your account settings.
        </p>
      </section>
    </main>
  );
}