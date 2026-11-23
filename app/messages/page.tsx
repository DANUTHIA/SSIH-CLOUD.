"use client";

import { useEffect, useState, Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { clearDemoSession, getDemoSession, supabase } from "../../app/lib/supabase";
import WorkspaceShell from "../../components/WorkspaceShell";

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

type Message = {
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
    return <WorkspaceShell userEmail={userEmail} onSignOut={handleLogout}><div className="p-8 text-slate-500">Loading messages…</div></WorkspaceShell>;
  }

  return (
    <WorkspaceShell userEmail={userEmail} onSignOut={handleLogout}>
      <main className="min-h-[calc(100vh-4rem)] px-4 py-5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-5">
          <section className="flex flex-col justify-between gap-4 border-b border-[#dbe3eb] pb-5 sm:flex-row sm:items-end">
            <div>
              <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#006194]">Messages</p>
              <h1 className="text-2xl font-bold tracking-tight text-[#0b1c30]">Conversations</h1>
              <p className="mt-1 max-w-2xl text-sm text-[#526174]">Communicate with data providers. Students and researchers can start conversations about datasets or request information.</p>
            </div>
            <button onClick={() => setShowNewThread(true)} className="rounded bg-[#006194] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#00527c]">New conversation</button>
          </section>

          {error && <p role="alert" className="border-l-2 border-rose-600 bg-rose-50 px-3 py-2 text-xs text-rose-900">{error}</p>}

          <section className="grid gap-4 lg:grid-cols-[320px_1fr]">
            {/* Threads list */}
            <aside className="space-y-2 overflow-y-auto max-h-[calc(100vh-8rem)] p-4 border border-[#dbe3eb] bg-white rounded-lg sticky top-20">
              <h2 className="text-sm font-bold text-[#0b1c30] mb-3">Conversations</h2>
              {threads.length === 0 ? (
                <p className="text-sm text-slate-500">No conversations yet. Start a new one!</p>
              ) : (
                threads.map((thread) => (
                  <button
                    key={thread.id}
                    onClick={() => setActiveThread(thread)}
                    className={`w-full text-left p-3 rounded border transition ${activeThread?.id === thread.id ? "border-sky-600 bg-sky-50" : "border-slate-200 hover:bg-slate-50"}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0b1c30] truncate">{thread.subject}</p>
                        <p className="text-[10px] text-slate-500 truncate mt-1">{thread.lastMessage?.content || "No messages yet"}</p>
                      </div>
                      {thread.unreadCount > 0 && <span className="text-[10px] font-bold bg-sky-600 text-white px-1.5 py-0.5 rounded">{thread.unreadCount}</span>}
                    </div>
                    <p className="mt-1 text-[10px] text-slate-400">{new Date(thread.updatedAt).toLocaleString()}</p>
                  </button>
                ))
              )}
            </aside>

            {/* Message view */}
            {activeThread ? (
              <section className="space-y-4">
                <div className="flex items-center justify-between p-4 border border-[#dbe3eb] bg-white rounded-lg">
                  <div>
                    <h2 className="text-sm font-bold text-[#0b1c30]">{activeThread.subject}</h2>
                    <p className="text-xs text-slate-500">Conversation with {activeThread.participant.role}</p>
                  </div>
                  <span className={`rounded border px-2 py-1 text-[10px] font-bold uppercase ${activeThread.status === "open" ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-50 text-slate-700"}`}>{activeThread.status}</span>
                </div>

                <div className="h-[500px] overflow-y-auto space-y-3 p-4 border border-[#dbe3eb] bg-white rounded-lg">
                  {messages.map((message) => {
                    const isOwn = message.senderId === currentUserId;
                    return (
                      <div key={message.id} className={`flex ${isOwn ? "justify-end" : "justify-start"}`}>
                        <div className={`max-w-[70%] rounded-lg px-3 py-2 text-xs ${isOwn ? "bg-sky-600 text-white rounded-br-none" : "bg-slate-100 text-slate-900 rounded-bl-none"}`}>
                          <p>{message.content}</p>
                          <p className={`mt-1 text-[9px] ${isOwn ? "text-sky-200" : "text-slate-400"}`}>{new Date(message.createdAt).toLocaleString()}</p>
                        </div>
                      </div>
                    );
                  })}
                  {messages.length === 0 && <p className="text-center text-slate-500 text-sm py-10">No messages yet. Start the conversation!</p>}
                </div>

                <form onSubmit={handleSendMessage} className="flex gap-2">
                  <input
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Type a message..."
                    className="flex-1 h-10 rounded border border-[#cbd5e1] bg-white px-3 text-xs text-[#0f172a] focus:border-[#0284c7] focus:outline-none focus:ring-1 focus:ring-[#0284c7]"
                    disabled={!activeThread}
                  />
                  <button type="submit" disabled={!newMessage.trim() || !activeThread} className="rounded bg-[#006194] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#00527c] disabled:opacity-50">Send</button>
                </form>
              </section>
            ) : (
              <div className="border border-dashed border-[#cbd5e1] bg-white rounded-lg p-10 text-center">
                <p className="text-sm text-slate-500">Select a conversation or start a new one</p>
                <button onClick={() => setShowNewThread(true)} className="mt-3 inline-block text-sm font-semibold text-sky-800 underline">Start new conversation</button>
              </div>
            )}
          </section>
        </div>
      </main>
    </WorkspaceShell>
  );
}

export default function MessagesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-slate-500">Loading messages…</div>}>
      <MessagesContent />
    </Suspense>
  );
}