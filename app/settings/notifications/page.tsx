"use client";

import { useEffect, useState } from "react";
import { clearDemoSession, getDemoSession, supabase } from "../../../app/lib/supabase";
import WorkspaceShell from "../../../components/WorkspaceShell";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../../../features/ui/LanguageSwitcher";
import { Card, CardHeader, CardActions, Button, Badge } from "../../../components/ui";

type NotificationSettings = {
  user_id: string;
  email_requests: boolean;
  email_payments: boolean;
  email_messages: boolean;
  email_alerts: boolean;
  email_reports: boolean;
  email_security: boolean;
  in_app_requests: boolean;
  in_app_payments: boolean;
  in_app_messages: boolean;
  in_app_alerts: boolean;
  in_app_reports: boolean;
  in_app_security: boolean;
  created_at: string;
  updated_at: string;
  [key: string]: string | boolean;
};

export default function NotificationSettingsPage() {
  const { t } = useTranslation();
  const [settings, setSettings] = useState<NotificationSettings | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");
  const [userEmail, setUserEmail] = useState("");

  const loadSettings = async (activeRef: React.MutableRefObject<boolean>) => {
    const demoSession = getDemoSession();
    if (demoSession) {
      if (activeRef.current) {
        setUserEmail(demoSession.email);
        setIsLoading(false);
      }
      return;
    }

    if (!supabase) {
      if (activeRef.current) setError("Settings unavailable - Supabase not configured.");
      return;
    }

    const { data: { user } } = await supabase.auth.getUser();
    if (!activeRef.current) return;
    if (user) {
      setUserEmail(user.email ?? "Authenticated user");

      const { data, error } = await supabase
        .from("notification_settings")
        .select("*")
        .eq("user_id", user.id)
        .single();

      if (!activeRef.current) return;
      if (error && error.code !== "PGRST116") {
        setError(`Could not load settings: ${error.message}`);
        return;
      }

      if (data) {
        setSettings(data);
      } else {
        const defaultSettings = {
          user_id: user.id,
          email_requests: true,
          email_payments: true,
          email_messages: true,
          email_alerts: true,
          email_reports: true,
          email_security: true,
          in_app_requests: true,
          in_app_payments: true,
          in_app_messages: true,
          in_app_alerts: true,
          in_app_reports: true,
          in_app_security: true,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        const { data: newSettings, error: insertError } = await supabase
          .from("notification_settings")
          .insert(defaultSettings)
          .select()
          .single();

        if (!insertError && newSettings) {
          setSettings(newSettings);
        }
      }
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const activeRef = { current: true };
    loadSettings(activeRef);
    return () => { activeRef.current = false; };
  }, []);

  const handleSave = async (field: string, value: boolean) => {
    if (!supabase || !settings) return;

    if (field === "email_security" || field === "in_app_security") {
      if (!value) {
        setStatusMessage("Security notifications cannot be disabled");
        return;
      }
    }

    setStatusMessage("Saving...");
    const { error } = await supabase
      .from("notification_settings")
      .update({ [field]: value, updated_at: new Date().toISOString() })
      .eq("user_id", settings.user_id);

    if (error) {
      setStatusMessage(`Failed to save: ${error.message}`);
      return;
    }

    setSettings({ ...settings, [field]: value, updated_at: new Date().toISOString() });
    setStatusMessage("Saved");
    setTimeout(() => setStatusMessage(""), 3000);
  };

  if (isLoading) {
    return <WorkspaceShell userEmail={userEmail}><div className="p-8 text-[#0D3C25]/50">Loading settings…</div></WorkspaceShell>;
  }

  const notificationCategories = [
    { key: "email_requests", label: "Access Requests", field: "email_requests", disabled: false },
    { key: "email_payments", label: "Payments", field: "email_payments", disabled: false },
    { key: "email_messages", label: "Messages", field: "email_messages", disabled: false },
    { key: "email_alerts", label: "Saved Search Alerts", field: "email_alerts", disabled: false },
    { key: "email_reports", label: "Reports", field: "email_reports", disabled: false },
    { key: "email_security", label: "Security", field: "email_security", disabled: true },
  ];

  const inAppCategories = [
    { key: "in_app_requests", label: "Access Requests", field: "in_app_requests", disabled: false },
    { key: "in_app_payments", label: "Payments", field: "in_app_payments", disabled: false },
    { key: "in_app_messages", label: "Messages", field: "in_app_messages", disabled: false },
    { key: "in_app_alerts", label: "Saved Search Alerts", field: "in_app_alerts", disabled: false },
    { key: "in_app_reports", label: "Reports", field: "in_app_reports", disabled: false },
    { key: "in_app_security", label: "Security", field: "in_app_security", disabled: true },
  ];

  const renderCategory = ({ key, label, field, disabled }: { key: string; label: string; field: string; disabled: boolean }) => (
    <div key={key} className="flex items-center justify-between p-4 border border-[#1E7A55]/20 bg-[#F7F4EC] rounded-lg">
      <div>
        <p className="font-semibold text-[#0D3C25]">{label}</p>
        <p className="text-xs text-[#0D3C25]/50">{disabled ? "Always enabled - cannot be disabled" : "Receive email notifications for this category"}</p>
      </div>
      <label className="relative inline-flex items-center cursor-pointer" htmlFor={field}>
        <input
          id={field}
          type="checkbox"
          checked={Boolean(settings?.[field])}
          disabled={disabled}
          onChange={(e) => handleSave(field, e.target.checked)}
          className="sr-only peer"
        />
        <div className="w-11 h-6 bg-[#1E7A55]/20 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-[#62F8B3] peer-focus:ring-offset-2 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-[#F7F4EC] after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-[#F7F4EC] after:border after:border-[#1E7A55]/30 after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#0D3C25] peer-disabled:opacity-50 peer-disabled:cursor-not-allowed"></div>
      </label>
    </div>
  );

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={() => { clearDemoSession(); supabase?.auth.signOut(); window.location.href = "/login"; }}>
      <main className="min-h-[calc(100vh-4rem)] px-5 py-10 sm:px-8">
        <section className="mx-auto max-w-3xl">
          <Card>
            <CardHeader
              title="Notification Settings"
              subtitle={<LanguageSwitcher />}
            />

            {error && <p role="alert" className="rounded-md border border-[#FCA5A5]/60 bg-[#FEF2F2] px-3 py-2 text-sm text-[#EF4444]">{error}</p>}
            {statusMessage && <p role="status" className="rounded-md border border-[#62F8B3]/40 bg-[#62F8B3]/10 px-3 py-2 text-sm text-[#0D3C25]">{statusMessage}</p>}

            <section className="mb-8">
              <CardHeader title="Email Delivery" subtitle="Choose which notifications you want to receive via email. Security and payment notifications are always delivered." />
              <div className="space-y-3">
                {notificationCategories.map(renderCategory)}
              </div>
            </section>

            <section className="mb-8">
              <CardHeader title="In-App Notifications" subtitle="Choose which notifications appear in your in-app notification centre." />
              <div className="space-y-3">
                {inAppCategories.map(renderCategory)}
              </div>
            </section>

            <section>
              <CardHeader title="Language" subtitle="Choose your preferred language for the interface." />
              <LanguageSwitcher />
            </section>
          </Card>
        </section>
      </main>
    </WorkspaceShell>
  );
}