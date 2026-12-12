import { render, screen, waitFor } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { User } from "@supabase/auth-js";
import { supabase, getDemoSession } from "../app/lib/supabase";
import Greeting from "./Greeting";

vi.mock("../app/lib/supabase", () => ({
  getDemoSession: vi.fn(() => null),
  supabase: {
    auth: { getUser: vi.fn() },
    from: vi.fn(),
  },
}));

const mockGetUser = vi.mocked(supabase!.auth.getUser);
const mockFrom = vi.mocked(supabase!.from);
const mockGetDemo = vi.mocked(getDemoSession);

function mockUser(overrides: Record<string, unknown> = {}) {
  mockGetUser.mockResolvedValue({
    data: { user: { id: "user-1", email: "jane@example.com", user_metadata: {}, ...overrides } as unknown as User },
    error: null,
  });
}

function mockRows(authorization: unknown, application: unknown) {
  mockFrom.mockImplementation(((table: string) => ({
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn().mockResolvedValue({
      data: table === "user_authorizations" ? authorization : application,
      error: null,
    }),
  })) as unknown as ReturnType<typeof mockFrom.mockImplementation>);
}

function renderGreeting() {
  render(<Greeting />);
}

describe("Greeting", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetDemo.mockReturnValue(null);
    vi.setSystemTime(new Date("2026-12-12T07:00:00Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("greets approved professional by first name with account type", async () => {
    mockUser({ user_metadata: { full_name: "Jane Wanjiku" } });
    mockRows(
      { role: "professional", account_category: "professional", portal: "professional", access_status: "approved", is_active: true, last_login_at: "2026-12-01T00:00:00Z", institution_name: null, organization_id: null, is_platform_admin: false },
      { full_name: "Jane Wanjiku", organization_name: null, institution: null },
    );
    renderGreeting();
    await waitFor(() => expect(screen.getByText("Good morning, Jane")).toBeInTheDocument());
    expect(screen.getByText("Professional account")).toBeInTheDocument();
  });

  it("shows welcome message on first login", async () => {
    mockUser({ user_metadata: { full_name: "John Doe" } });
    mockRows(
      { role: "student", account_category: "student", portal: "student", access_status: "approved", is_active: true, last_login_at: null, institution_name: null, organization_id: null, is_platform_admin: false },
      { full_name: "John Doe", organization_name: null, institution: null },
    );
    renderGreeting();
    await waitFor(() => expect(screen.getByText("Welcome to SSIH, John")).toBeInTheDocument());
    expect(screen.getByText("Student account")).toBeInTheDocument();
  });

  it("shows administrator account for platform admins", async () => {
    mockUser({ user_metadata: { name: "Ada" } });
    mockRows(
      { role: "member", account_category: "member", portal: "professional", access_status: "approved", is_active: true, last_login_at: "2026-12-01T00:00:00Z", institution_name: null, organization_id: null, is_platform_admin: true },
      { full_name: "Ada", organization_name: null, institution: null },
    );
    renderGreeting();
    await waitFor(() => expect(screen.getByText("Good morning, Ada")).toBeInTheDocument());
    expect(screen.getByText("Administrator account")).toBeInTheDocument();
  });

  it("falls back to email prefix when name is missing", async () => {
    mockUser({ email: "nobody@example.com", user_metadata: {} });
    mockRows(
      { role: "professional", account_category: "professional", portal: "professional", access_status: "approved", is_active: true, last_login_at: "2026-12-01T00:00:00Z", institution_name: null, organization_id: null, is_platform_admin: false },
      { full_name: "", organization_name: null, institution: null },
    );
    renderGreeting();
    await waitFor(() => expect(screen.getByText("Good morning, nobody")).toBeInTheDocument());
  });

  it("includes organization name where present", async () => {
    mockUser({ user_metadata: { full_name: "Sam" } });
    mockRows(
      { role: "researcher", account_category: "researcher", portal: "professional", access_status: "approved", is_active: true, last_login_at: "2026-12-01T00:00:00Z", institution_name: "Geo Institute", organization_id: null, is_platform_admin: false },
      { full_name: "Sam", organization_name: null, institution: null },
    );
    renderGreeting();
    await waitFor(() => expect(screen.getByText("Good morning, Sam")).toBeInTheDocument());
    expect(screen.getByText("Researcher account · Geo Institute")).toBeInTheDocument();
  });

  it("renders nothing for pending or unapproved accounts", async () => {
    mockUser({ user_metadata: { full_name: "Pending User" } });
    mockRows(
      { role: "student", account_category: "student", portal: "student", access_status: "pending", is_active: true, last_login_at: null, institution_name: null, organization_id: null, is_platform_admin: false },
      { full_name: "Pending User", organization_name: null, institution: null },
    );
    renderGreeting();
    await waitFor(() => expect(screen.queryByText(/Welcome/)).not.toBeInTheDocument());
    expect(screen.queryByText(/account/i)).not.toBeInTheDocument();
  });

  it("falls back to demo session name and portal", async () => {
    mockGetDemo.mockReturnValue({ email: "demo.student@ssih.local", name: "Demo Student", portal: "student" });
    renderGreeting();
    await waitFor(() => expect(screen.getByText("Welcome back, Demo")).toBeInTheDocument());
    expect(screen.getByText("Student account")).toBeInTheDocument();
  });
});
