"use client";

import { useEffect, useState } from "react";
import { clearDemoSession, getDemoSession, supabase } from "../../../app/lib/supabase";
import WorkspaceShell from "../../../components/WorkspaceShell";
import { useTranslation } from "react-i18next";
import LanguageSwitcher from "../../../features/ui/LanguageSwitcher";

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
        if (error && error.code !== "PGRST116") { // PGRST116 = no rows returned
          setError(`Could not load settings: ${error.message}`);
          return;
        }
        
        if (data) {
          setSettings(data);
        } else {
          // Create default settings
          const defaultSettings = {
            user_id: user.id,
            email_requests: true,
            email_payments: true,
            email_messages: true,
            email_alerts: true,
            email_reports: true,
            email_security: true, // Always true, cannot be disabled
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
      };

  useEffect(() => {
    const activeRef = { current: true };
    loadSettings(activeRef);
    return () => { activeRef.current = false; };
  }, []);

    const handleSave = async (field: string, value: boolean) => {
      if (!supabase || !settings) return;
      
      // Security notifications cannot be disabled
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

    const handleLanguageChange = (lng: string) => {
      // Language change handled by LanguageSwitcher
    };

    if (isLoading) {
      return <WorkspaceShell userEmail={userEmail}><div className="p-8 text-slate-500">Loading settings…</div></WorkspaceShell>;
    }

    return (
      <WorkspaceShell userEmail={userEmail} onSignOut={() => { clearDemoSession(); supabase?.auth.signOut(); window.location.href = "/login"; }}>
        <main className="min-h-screen bg-[#f3f6fa] px-5 py-10 text-[#0b1c30] sm:px-8">
          <section className="mx-auto max-w-3xl">
            <div className="flex items-center justify-between mb-8">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#006194]">{t("common.settings") || "Settings"}</p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight">{t("notifications.title") || "Notification Settings"}</h1>
              </div>
            </div>

            {error && <p role="alert" className="mb-4 border-l-2 border-rose-600 bg-rose-50 px-3 py-2 text-xs text-rose-900">{error}</p>}
            {statusMessage && <p role="status" className="mb-4 border-l-2 border-[#0284c7] bg-[#f1f8fc] px-3 py-2 text-xs text-[#334155]">{statusMessage}</p>}

            <section className="mb-8">
              <h2 className="mb-4 text-lg font-bold text-[#0b1c30]">{t("notifications.emailDelivery") || "Email Delivery"}</h2>
              <p className="mb-4 text-sm text-[#526174]">Choose which notifications you want to receive via email. Security and payment notifications are always delivered.</p>
              
              <div className="space-y-3">
                {[
                  { key: "email_requests", label: t("notifications.types.access_request") || "Access Requests", field: "email_requests" },
                  { key: "email_payments", label: t("notifications.types.payment") || "Payments", field: "email_payments" },
                  { key: "email_messages", label: t("notifications.types.message") || "Messages", field: "email_messages" },
                  { key: "email_alerts", label: t("notifications.types.alert") || "Saved Search Alerts", field: "email_alerts" },
                  { key: "email_reports", label: t("notifications.types.report") || "Reports", field: "email_reports" },
                  { key: "email_security", label: t("notifications.types.security") || "Security", field: "email_security", disabled: true },
                ].map(({ key, label, field, disabled }) => (
                  <div key={key} className="flex items-center justify-between p-4 border border-[#dbe3eb] bg-white rounded">
                    <div>
                      <p className="font-semibold text-[#0b1c30]">{label}</p>
                      <p className="text-xs text-[#64748b]">{disabled ? (t("notifications.alwaysOn") || "Always enabled - cannot be disabled") : (t("notifications.emailDescription") || "Receive email notifications for this category")}</p>
                    </div>
<label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings?.[field])}
                        disabled={disabled}
                        onChange={(e) => handleSave(field, e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#0284c7] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#006194]"></div>
                    </label>
                  </div>
                ))}
              </div>
            </section>
            
            <section className="mb-8">
              <h2 className="mb-4 text-lg font-bold text-[#0b1c30]">{t("notifications.inAppDelivery") || "In-App Notifications"}</h2>
              <p className="mb-4 text-sm text-[#526174]">Choose which notifications appear in your in-app notification centre.</p>
              
              <div className="space-y-3">
                {[
                  { key: "in_app_requests", label: t("notifications.types.access_request") || "Access Requests", field: "in_app_requests" },
                  { key: "in_app_payments", label: t("notifications.types.payment") || "Payments", field: "in_app_payments" },
                  { key: "in_app_messages", label: t("notifications.types.message") || "Messages", field: "in_app_messages" },
                  { key: "in_app_alerts", label: t("notifications.types.alert") || "Saved Search Alerts", field: "in_app_alerts" },
                  { key: "in_app_reports", label: t("notifications.types.report") || "Reports", field: "in_app_reports" },
                  { key: "in_app_security", label: t("notifications.types.security") || "Security", field: "in_app_security", disabled: true },
                ].map(({ key, label, field, disabled }) => (
                  <div key={key} className="flex items-center justify-between p-4 border border-[#dbe3eb] bg-white rounded">
                    <div>
                      <p className="font-semibold text-[#0b1c30]">{label}</p>
                      <p className="text-xs text-[#64748b]">{disabled ? (t("notifications.alwaysOn") || "Always enabled - cannot be disabled") : (t("notifications.inAppDescription") || "Show in notification centre for this category")}</p>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings?.[field])}
                        disabled={disabled}
                        onChange={(e) => handleSave(field, e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-[#0284c7] rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#006194]"></div>
                    </label>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h2 className="mb-4 text-lg font-bold text-[#0b1c30]">{t("common.language") || "Language"}</h2>
              <p className="mb-4 text-sm text-[#526174]">Choose your preferred language for the interface.</p>
              <LanguageSwitcher />
            </section>
          </section>
        </main>
      </WorkspaceShell>
    );
  }
}