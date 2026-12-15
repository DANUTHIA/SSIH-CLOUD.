"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";
import { Card, CardHeader, CardMeta, CardMetaItem, CardActions, Button, Input, Badge, Modal } from "../../components/ui";
import { useRealtimeMessages } from "../../features/realtime/useRealtimeSubscription";

type Thread = {
  id: string;
  datasetId: string | null;
  subject: string;
  status: string;
  createdAt: string;
  updatedAt: string;
  lastMessage: { content: string; senderId: string; createdAt: string } | null;
  unreadCount: number;
  participant: { id: string; role: "student" | "provider" };
};

type Message = Record<string, unknown> & {
  id: string;
  threadId: string;
  senderId: string;
  content: string;
  messageType: "text" | "dataset_link" | "dataset_upload";
  linkedDatasetId: string | null;
  createdAt: string;
  readAt: string | null;
};

function MessagesContent() {
  const searchParams = useSearchParams();
  const threadId = searchParams.get("thread");
  const router = useRouter();

  const [userEmail, setUserEmail] = useState("");
  const [organization, setOrganization] = useState("");
  const [threads, setThreads] = useState<Thread[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [activeThread, setActiveThread] = useState<Thread | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [newMessage, setNewMessage] = useState("");
  const [showNewThread, setShowNewThread] = useState(false);
  const [newThreadForm, setNewThreadForm] = useState({ providerId: "", subject: "", initialMessage: "", datasetId: "" });
  const [providers, setProviders] = useState<Array<{id: string, name: string, email: string}>>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const client = supabase;

    const loadData = async () => {
      const demoSession = getDemoSession();
      if (demoSession) {
        if (active) {
          setUserEmail(demoSession.email);
          setOrganization(demoSession.name);
          setError("Sign in to access messaging.");
        }
        return;
      }

      if (!client) {
        if (active) setError("Messaging unavailable because Supabase is not configured.");
        return;
      }

      const { data: { user }, error: userError } = await client.auth.getUser();
      if (!active) return;
      if (userError) {
        setError(`Could not verify your account: ${userError.message}`);
        return;
      }
      if (!user) {
        router.replace("/login");
        return;
      }

      setUserEmail(user.email ?? "Authenticated user");
      setCurrentUserId(user.id);
      const metadataOrganization = user.user_metadata?.organization_name;
      setOrganization(typeof metadataOrganization === "string" ? metadataOrganization : "");

      // Load threads
      const { data: threadsData, error: threadsError } = await client
        .from("message_threads")
        .select(`
          id,
          dataset_id,
          student_id,
          provider_id,
          subject,
          status,
          created_at,
          updated_at,
          messages!inner(id, content, sender_id, created_at, read_at)
        `)
        .or(`student_id.eq.${user.id},provider_id.eq.${user.id}`)
        .order("updated_at", { ascending: false });

      if (!active) return;
      if (threadsError) {
        setError(`Could not load messages: ${threadsError.message}`);
        return;
      }

      const formattedThreads = (threadsData ?? []).map((t: any) => {
        const msgs = t.messages ?? [];
        const lastMsg = msgs[msgs.length - 1];
        const unreadCount = msgs.filter((m: any) => m.sender_id !== user.id && !m.read_at).length;
        return {
          id: t.id,
          datasetId: t.dataset_id,
          subject: t.subject,
          status: t.status,
          createdAt: t.created_at,
          updatedAt: t.updated_at,
          lastMessage: lastMsg ? { content: lastMsg.content, senderId: lastMsg.sender_id, createdAt: lastMsg.created_at } : null,
          unreadCount,
          participant: t.student_id === user.id ? { id: t.provider_id, role: "provider" as const } : { id: t.student_id, role: "student" as const },
        };
      });

      setThreads(formattedThreads);

      // Load providers for new thread
      const { data: providersData } = await client
        .from("user_authorizations")
        .select("user_id, full_name:user_metadata->full_name, email")
        .in("account_category", ["professional", "organization"])
        .eq("access_status", "approved");

      setProviders((providersData ?? []).map((p: any) => ({
        id: p.user_id,
        name: p.full_name || p.email,
        email: p.email,
      })));

      if (threadId) {
        setActiveThread(formattedThreads.find(t => t.id === threadId) || null);
      }

      setIsLoading(false);
    };

    void loadData();
    return () => { active = false; };
  }, [router, threadId]);

  // Realtime messages subscription
  useRealtimeMessages<Message>(currentUserId, (newMessage) => {
    setMessages((prev) => {
      if (prev.some((m) => m.id === newMessage.id)) return prev;
      return [...prev, newMessage];
    });
    // Update thread's last message and unread count
    setThreads((prev) =>
      prev.map((t) =>
        t.id === newMessage.threadId
          ? { ...t, lastMessage: { content: newMessage.content, senderId: newMessage.senderId, createdAt: newMessage.createdAt }, unreadCount: t.unreadCount + 1, updatedAt: newMessage.createdAt }
          : t
      )
    );
  });

  useEffect(() => {
    if (!activeThread) {
      setMessages([]);
      return;
    }

    const loadMessages = async () => {
      if (!supabase) return;
      const { data, error } = await supabase
        .from("messages")
        .select("*")
        .eq("thread_id", activeThread.id)
        .order("created_at", { ascending: true });

      if (error) {
        setError(`Could not load messages: ${error.message}`);
        return;
      }

      setMessages(data ?? []);

      // Mark as read
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from("messages")
        .update({ read_at: new Date().toISOString() })
        .eq("thread_id", activeThread.id)
        .neq("sender_id", user.id)
        .is("read_at", null);

      // Update thread unread count
      setThreads(prev => prev.map(t => t.id === activeThread.id ? { ...t, unreadCount: 0 } : t));
    };

    void loadMessages();
  }, [activeThread]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMessage.trim() || !activeThread || !supabase) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase.from("messages").insert({
        thread_id: activeThread.id,
        sender_id: user.id,
        content: newMessage.trim(),
        message_type: "text",
      });

      await supabase
        .from("message_threads")
        .update({ updated_at: new Date().toISOString() })
        .eq("id", activeThread.id);

      setNewMessage("");
    } catch (err) {
      setError("Failed to send message");
    }
  };

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newThreadForm.providerId || !newThreadForm.initialMessage.trim() || !supabase) return;

    try {
      const session = await supabase.auth.getSession();
      if (!session?.data?.session?.access_token) return;

      const response = await fetch("/api/messages/threads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.data.session.access_token}`
        },
        body: JSON.stringify({
          providerId: newThreadForm.providerId,
          subject: newThreadForm.subject,
          initialMessage: newThreadForm.initialMessage,
          datasetId: newThreadForm.datasetId || null,
        }),
      });

      if (!response.ok) throw new Error("Failed to create thread");

      const { threadId } = await response.json();
      setShowNewThread(false);
      setNewThreadForm({ providerId: "", subject: "", initialMessage: "", datasetId: "" });

      // Reload threads
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: threadsData } = await supabase
        .from("message_threads")
        .select(`
          id,
          dataset_id,
          student_id,
          provider_id,
          subject,
          status,
          created_at,
          updated_at,
          messages!inner(id, content, sender_id, created_at, read_at)
        `)
        .or(`student_id.eq.${user.id},provider_id.eq.${user.id}`)
        .order("updated_at", { ascending: false });

      if (threadsData) {
        const formattedThreads = threadsData.map((t: any) => {
          const msgs = t.messages ?? [];
          const lastMsg = msgs[msgs.length - 1];
          const unreadCount = msgs.filter((m: any) => m.sender_id !== user.id && !m.read_at).length;
          return {
            id: t.id,
            datasetId: t.dataset_id,
            subject: t.subject,
            status: t.status,
            createdAt: t.created_at,
            updatedAt: t.updated_at,
            lastMessage: lastMsg ? { content: lastMsg.content, senderId: lastMsg.sender_id, createdAt: lastMsg.created_at } : null,
            unreadCount,
            participant: t.student_id === user.id ? { id: t.provider_id, role: "provider" as const } : { id: t.student_id, role: "student" as const },
          };
        });
        setThreads(formattedThreads);
        setActiveThread(formattedThreads.find(t => t.id === threadId) || null);
      }
    } catch (err) {
      setError("Failed to create conversation");
    }
  };

  const handleLogout = async () => {
    clearDemoSession();
    if (supabase) await supabase.auth.signOut();
    router.replace("/login");
  };

  if (isLoading) {
    return <WorkspaceShell userEmail={userEmail} onSignOut={handleLogout}><div className="p-8 text-[var(--color-ink)]/50">Loading messages…</div></WorkspaceShell>;
  }

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={handleLogout}>
      <main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
          <section className="flex flex-col justify-between gap-4 border-b border-[var(--color-pin)]/20 pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-[var(--color-pin)]">Messages</p>
              <h1 className="text-2xl font-bold tracking-tight text-[var(--color-ink)] text-balance">Conversations</h1>
              <p className="mt-1 max-w-2xl text-sm text-[var(--color-ink)]/70 text-pretty">Communicate with data providers. Students and researchers can start conversations about datasets or request information.</p>
            </div>
            <Button variant="primary" onClick={() => setShowNewThread(true)}>New conversation</Button>
          </section>

          {error && <p role="alert" className="rounded-md border border-[var(--color-danger)]/60 bg-[var(--color-danger-bg)] px-3 py-2 text-sm text-[var(--color-danger)]">{error}</p>}

          <section className="grid gap-4 lg:grid-cols-[320px_1fr]">
            {/* Threads list */}
            <aside className="space-y-2 overflow-y-auto max-h-[calc(100vh-8rem)] p-4 border border-[var(--color-pin)]/20 bg-[var(--color-cream)] rounded-xl sticky top-20">
              <h2 className="text-sm font-bold text-[var(--color-ink)] mb-3">Conversations</h2>
              {threads.length === 0 ? (
                <p className="text-sm text-[var(--color-ink)]/60">No conversations yet. Start a new one!</p>
              ) : (
                threads.map((thread) => (
                  <button
                    key={thread.id}
                    onClick={() => setActiveThread(thread)}
                    className={`w-full text-left p-3 rounded-lg border transition-colors duration-200 ${activeThread?.id === thread.id ? "border-[var(--color-accent)] bg-[var(--color-accent)]/10" : "border-[var(--color-pin)]/20 hover:bg-[var(--color-ink)]/5"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--color-ink)] truncate">{thread.subject}</p>
                        <p className="text-[10px] text-[var(--color-ink)]/50 truncate mt-1">{thread.lastMessage?.content || "No messages yet"}</p>
                      </div>
                      {thread.unreadCount > 0 && <span className="text-[10px] font-bold bg-[var(--color-accent)] text-[var(--color-cream)] px-1.5 py-0.5 rounded-full">{thread.unreadCount}</span>}
                    </div>
                    <p className="mt-1 text-[10px] text-[var(--color-ink)]/40">{new Date(thread.updatedAt).toLocaleString()}</p>
                  </button>
                ))
              )}
            </aside>

            {/* Message view */}
            {activeThread ? (
              <section className="space-y-4">
                <Card>
                  <CardHeader
                    title={activeThread.subject}
                    subtitle={`Conversation with ${activeThread.participant.role}`}
                    badge={<Badge variant={activeThread.status === "open" ? "success" : "default"} size="sm">{activeThread.status}</Badge>}
                  />
                </Card>

                <Card className="h-[500px] overflow-hidden">
                  <div className="h-full overflow-y-auto space-y-3 p-4">
                    {messages.map((message) => {
                      const isOwn = message.senderId === currentUserId;
                      return (
                        <div key={message.id} className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[70%] rounded-xl px-3 py-2 text-xs ${isOwn ? "bg-[var(--color-ink)] text-[var(--color-cream)] rounded-br-none" : "bg-[var(--color-cream)] text-[var(--color-ink)] border border-[var(--color-pin)]/20 rounded-bl-none"}`}>
                            <p>{message.content}</p>
                            <p className={`mt-1 text-[9px] ${isOwn ? "text-[var(--color-accent)]/70" : "text-[var(--color-ink)]/40"}`}>{new Date(message.createdAt).toLocaleString()}</p>
                          </div>
                        </div>
                      );
                    })}
                    {messages.length === 0 && <p className="text-center text-[var(--color-ink)]/50 text-sm py-10">No messages yet. Start the conversation!</p>}
                  </div>
                </Card>

                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <Input
                    id="new-message"
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1"
                    disabled={!activeThread}
                    label="Message"
                  />
                  <Button type="submit" variant="primary" disabled={!newMessage.trim() || !activeThread}>Send</Button>
                </form>
              </section>
            ) : (
              <Card className="border-dashed border-[var(--color-pin)]/30 text-center py-10">
                <p className="text-sm text-[var(--color-ink)]/70">Select a conversation or start a new one</p>
                <Button variant="ghost" size="sm" onClick={() => setShowNewThread(true)} className="mt-3">Start new conversation</Button>
              </Card>
            )}
          </section>
        </div>
      </main>
    </WorkspaceShell>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-[var(--color-ink)]/50">Loading messages…</div>}>
      <MessagesContent />
    </Suspense>
  );
}