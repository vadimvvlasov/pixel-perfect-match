import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { LeadDialog } from "./LeadDialog";
import { ApiProvider, RateLimitError, ValidationError } from "@/services/api";
import { MockFieldsApi } from "@/services/api/mock/MockFieldsApi";
import { LEAD_SENT_KEY, leadFormSchema, leadSchema, storedLeadSent } from "@/lib/leads";

const toastSuccess = vi.hoisted(() => vi.fn());
vi.mock("sonner", () => ({ toast: { success: toastSuccess } }));
const lead = { name: "Анна", email: "anna@example.com", company: null, region: null, season: "2025", lon: -93.58, lat: 42.03, purpose: "research" as const, comment: null };
function setup() {
  const api = new MockFieldsApi();
  const send = vi.spyOn(api, "createLead").mockResolvedValue(undefined);
  const close = vi.fn();
  const sent = vi.fn();
  render(<QueryClientProvider client={new QueryClient()}><ApiProvider api={api}>
    <LeadDialog point={{ lon: -93.58, lat: 42.03 }} region="42.03000, -93.58000 — Айова" season="2025" onClose={close} onSent={sent} />
  </ApiProvider></QueryClientProvider>);
  return { send, close, sent };
}
async function fill() {
  await userEvent.type(screen.getByRole("textbox", { name: "Имя" }), "Анна");
  await userEvent.type(screen.getByRole("textbox", { name: "Email" }), "anna@example.com");
  await userEvent.click(screen.getByRole("checkbox"));
}
describe("D2 lead form", () => {
  it("prefills region, coordinates and editable season", () => {
    setup();
    expect(screen.getByRole("textbox", { name: "Регион или точка" })).toHaveValue("42.03000, -93.58000 — Айова");
    expect(screen.getByRole("textbox", { name: "Сезон" })).toHaveValue("2025");
    expect(screen.getByTestId("lead-context")).toHaveTextContent("42.03000, -93.58000");
  });
  it("rejects empty name, invalid email and missing consent without sending", async () => {
    const { send } = setup();
    fireEvent.submit(screen.getByTestId("lead-form"));
    expect(screen.getByRole("textbox", { name: /Имя/ })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("textbox", { name: /Email/ })).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("checkbox")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("textbox", { name: /Имя/ })).toHaveFocus();
    expect(send).not.toHaveBeenCalled();
    expect(leadSchema.safeParse({ ...lead, email: "bad" }).success).toBe(false);
    expect(leadFormSchema.safeParse({ ...lead, consent: false }).success).toBe(false);
  });
  it("requires consent even when name and email are valid", () => {
    expect(leadFormSchema.safeParse({ ...lead, consent: false }).success).toBe(false);
    expect(leadFormSchema.safeParse({ ...lead, consent: true }).success).toBe(true);
  });
  it("accepts 1000 comment characters and rejects 1001", () => {
    expect(leadSchema.safeParse({ ...lead, comment: "x".repeat(1000) }).success).toBe(true);
    expect(leadSchema.safeParse({ ...lead, comment: "x".repeat(1001) }).success).toBe(false);
  });
  it("sends the prefill, closes, toasts and remembers success", async () => {
    const { send, close, sent } = setup();
    await fill();
    await userEvent.click(screen.getByTestId("lead-submit"));
    await waitFor(() => expect(close).toHaveBeenCalledOnce());
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ name: "Анна", email: "anna@example.com", season: "2025", lon: -93.58, lat: 42.03, region: "42.03000, -93.58000 — Айова" }));
    expect(sent).toHaveBeenCalledOnce();
    expect(localStorage.getItem(LEAD_SENT_KEY)).toBe("1");
    expect(storedLeadSent()).toBe(true);
    expect(toastSuccess).toHaveBeenCalled();
  });
  it("a filled honeypot pretends success without calling the API", async () => {
    const { send, close } = setup();
    const input = screen.getByTestId("lead-form").querySelector('input[name="website"]');
    if (!(input instanceof HTMLInputElement)) throw new Error("Missing honeypot");
    fireEvent.change(input, { target: { value: "spam.example" } });
    fireEvent.submit(screen.getByTestId("lead-form"));
    expect(send).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
  });
  it("rate limiting keeps the form and announces an error", async () => {
    const { send, close } = setup();
    send.mockRejectedValue(new RateLimitError("limited", 429));
    await fill();
    await userEvent.click(screen.getByTestId("lead-submit"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Слишком много заявок с этого адреса, попробуйте завтра");
    expect(close).not.toHaveBeenCalled();
    expect(storedLeadSent()).toBe(false);
  });
  it("service validation messages appear next to the field and focus it", async () => {
    const { send } = setup();
    send.mockRejectedValue(new ValidationError("Этот email недоступен", 400, "email"));
    await fill();
    await userEvent.click(screen.getByTestId("lead-submit"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Этот email недоступен");
    const input = screen.getByRole("textbox", { name: /Email/ });
    expect(input).toHaveAttribute("aria-describedby", "lead-error-email");
    expect(input).toHaveFocus();
  });
  it("mock success waits exactly 600 ms", async () => {
    vi.useFakeTimers();
    try {
      const done = vi.fn();
      const promise = new MockFieldsApi().createLead(lead).then(done);
      await act(() => vi.advanceTimersByTimeAsync(599));
      expect(done).not.toHaveBeenCalled();
      await act(() => vi.advanceTimersByTimeAsync(1));
      await promise;
      expect(done).toHaveBeenCalledOnce();
    } finally { vi.useRealTimers(); }
  });
});