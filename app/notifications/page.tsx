"use client";

import { useEffect, useMemo, useState } from "react";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import { useTranslation } from "react-i18next";
import { Card, CardHeader, CardActions, Button, Badge, Tag } from "../../components/ui";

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

const typeBadgeVariant: Record<Notification["type"], "default" | "success" | "warning" | "danger" | "info"> = {
  access_request: "info",
  access_decision: "success",
  payment: "warning",
  message: "info",
  alert: "info",
  report: "danger",
  security: "danger",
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
        .select("id, action, resource_type, resource_id, old_status, new_status, actor_id, occurred_at")
        .eq("actor_id", user?.id)
        .order("occurred_at", { ascending: false })
        .limit(100);

      if (!active) return;
      if (error) {
        setError(`Could not load notifications: ${error.message}`);
        return;
      }

      // Transform audit log entries to notifications
      const mappedNotifications = await Promise.all((data ?? []).map(async (entry) => {
        let type: Notification["type"] = "security";
        let title = "Activity";
        let body = `${entry.action} on ${entry.resource_type}`;

        if (entry.resource_type === "dataset_access_requests") {
          if (entry.action === "INSERT") {
            type = "access_request";
            title = "New access request";
            body = `Access request for dataset ${entry.resource_id}`;
          } else if (entry.action === "UPDATE" && entry.new_status === "approved") {
            type = "access_decision";
            title = "Access approved";
            body = `Your request for dataset ${entry.resource_id} was approved`;
          } else if (entry.action === "UPDATE" && entry.new_status === "denied") {
            type = "access_decision";
            title = "Access denied";
            body = `Your request for dataset ${entry.resource_id} was denied`;
          }
        } else if (entry.resource_type === "payments") {
          type = "payment";
          title = "Payment confirmed";
          // new_data/old_data were dropped from hub_audit_log; amount_kes is not in
          // old_status/new_status, so fetch the payment row to preserve the amount.
          let amountKes = "KES";
          try {
            const { data: payment } = await client
              .from("payments")
              .select("amount_kes")
              .eq("id", entry.resource_id)
              .maybeSingle();
            if (payment?.amount_kes != null) amountKes = `KES ${payment.amount_kes}`;
          } catch {
            // payment row unavailable; amount falls back to "KES" (approximated)
          }
          body = `Payment of ${amountKes} confirmed`;
        } else if (entry.resource_type === "messages") {
          type = "message";
          title = "New message";
          body = "New message received";
        } else if (entry.resource_type === "search_alerts") {
          type = "alert";
          title = "Saved search alert";
          body = "A new dataset matches your saved search";
        } else if (entry.resource_type === "dataset_problem_reports") {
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
          created_at: entry.occurred_at,
        };
      }));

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
    <WorkspaceShell userEmail={userEmail} onSignOut={() => { clearDemoSession(); supabase?.auth.signOut(); }}>
      <main className="min-h-[calc(100vh-4rem)] px-5 py-10 sm:px-8">
        <section className="mx-auto max-w-3xl">
          <Card>
            <CardHeader
              title="Notifications"
              subtitle={unreadCount > 0 && <Button variant="ghost" size="sm" onClick={markAllAsRead}>Mark all as read</Button>}
              badge={<Badge variant="info" size="sm">{notifications.length} total</Badge>}
            />

            <CardActions className="mb-4">
              <div className="flex gap-2 overflow-x-auto pb-2">
                <Button variant={filter === "all" ? "primary" : "secondary"} size="sm" onClick={() => setFilter("all")}>
                  All ({notifications.length})
                </Button>
                {Object.entries(typeLabels).map(([key, label]) => {
                  const type = key as Notification["type"];
                  const count = notifications.filter((n) => n.type === type).length;
                  const unreadOfType = notifications.filter((n) => n.type === type && !n.read).length;
                  return (
                    <Button key={type} variant={filter === type ? "primary" : "secondary"} size="sm" onClick={() => setFilter(type)}>
                      {label} ({count}){unreadOfType > 0 && ` · ${unreadOfType} new`}
                    </Button>
                  );
                })}
              </div>
            </CardActions>

            <div className="mb-4 text-xs font-semibold uppercase tracking-wide text-[var(--color-ink)]/50">
              {unreadCount} unread
            </div>

            <div className="space-y-2">
              {filtered.length === 0 ? (
                <p className="text-sm text-[var(--color-ink)]/60 text-center py-8">No notifications.</p>
              ) : (
                filtered.map((notification) => (
                  <Card
                    key={notification.id}
                    padded={false}
                    className={`p-3 cursor-pointer transition-colors ${notification.read ? "bg-[var(--color-cream)]" : "border-[var(--color-accent)]/30 bg-[var(--color-accent)]/5 border"}`}
                    onClick={() => {
                      markAsRead(notification.id);
                      if (notification.link) window.location.href = notification.link;
                    }}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <Badge variant={typeBadgeVariant[notification.type]} size="sm">{notification.type.charAt(0).toUpperCase()}</Badge>
                        <div>
                          <p className="text-sm font-semibold text-[var(--color-ink)]">{notification.title}</p>
                          <p className="mt-1 text-xs text-[var(--color-ink)]/70">{notification.body}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-[10px]">
                        <span className="text-[var(--color-ink)]/40">{new Date(notification.created_at).toLocaleDateString()}</span>
                        {!notification.read && <span className="h-2 w-2 rounded-full bg-[var(--color-accent)]" aria-hidden="true" />}
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </div>

            <p className="mt-6 text-[10px] text-[var(--color-ink)]/50">
              Security and payment notifications (new-device sign-in, payment confirmation, access revocation) are always delivered and cannot be switched off.
              Manage email delivery per category in your account settings.
            </p>
          </Card>
        </section>
      </main>
    </WorkspaceShell>
  );
}