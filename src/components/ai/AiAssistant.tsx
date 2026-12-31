"use client";

import * as Dialog from "@radix-ui/react-dialog";
import Link from "next/link";
import {
  ChangeEvent,
  FormEvent,
  KeyboardEvent,
  MouseEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Bot, Headphones, ImagePlus, RotateCcw, Send, SlidersHorizontal, Sparkles, Trash2, X } from "lucide-react";
import type { AiAssistantPresentation } from "@/lib/ai/assistant";
import type { AiCatalogProduct, AiCustomLookResult, AiOutfitResult } from "@/lib/ai/types";
import AiCustomLookCard from "@/components/ai/AiCustomLookCard";
import AiHumanSupportDialog, { type AiHumanSupportOptions } from "@/components/ai/AiHumanSupportDialog";
import AiOutfitCard from "@/components/ai/AiOutfitCard";
import AiProductCard from "@/components/ai/AiProductCard";

export type AiAssistantPublicConfig = {
  enabled: boolean;
  available: boolean;
  assistantName: string;
  welcomeMessage: string;
  offlineMessage: string;
  humanOnline: boolean;
  humanMode: string;
  capabilities: string[];
  retentionDays: number;
  disclosure: string;
  imageDisclosure: string;
  starters: string[];
  support: AiHumanSupportOptions;
  styleProfileManageUrl?: string | null;
};

type UiMessage = {
  id: string;
  role: "user" | "assistant" | "event";
  content: string;
  products: AiCatalogProduct[];
  outfit: AiOutfitResult | null;
  customLook: AiCustomLookResult | null;
  presentationReady: boolean;
  unavailable?: boolean;
};

type StreamPayload =
  | { type: "conversation"; conversationId: string }
  | { type: "status"; message: string }
  | { type: "delta"; delta: string }
  | { type: "products"; products: AiCatalogProduct[] }
  | { type: "outfit"; outfit: AiOutfitResult }
  | { type: "custom_look"; customLook: AiCustomLookResult }
  | { type: "done"; conversationId: string }
  | { type: "error"; code: string; message: string };

const CONVERSATION_STORAGE_KEY = "lampsi_ai_conversation";

class AiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiUnavailableError";
  }
}

class AiCustomerVisibleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "AiCustomerVisibleError";
  }
}

function newId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function welcomeMessage(config: AiAssistantPublicConfig): UiMessage {
  return { id: "welcome", role: "assistant", content: config.welcomeMessage, products: [], outfit: null, customLook: null, presentationReady: true };
}

function isCatalogProduct(value: unknown): value is AiCatalogProduct {
  return Boolean(value && typeof value === "object" && "id" in value && "canonicalPath" in value && "inventory" in value);
}

function presentationFromMetadata(metadata: unknown): Pick<UiMessage, "products" | "outfit" | "customLook"> {
  if (!metadata || typeof metadata !== "object") return { products: [], outfit: null, customLook: null };
  const candidate = metadata as Partial<AiAssistantPresentation>;
  const products = Array.isArray(candidate.products) ? candidate.products.filter(isCatalogProduct).slice(0, 8) : [];
  const outfit = candidate.outfit && typeof candidate.outfit === "object" && Array.isArray(candidate.outfit.items)
    ? candidate.outfit
    : null;
  const customLook = candidate.customLook && candidate.customLook.kind === "CUSTOM_STYLE_IDEA" && Array.isArray(candidate.customLook.ideas)
    ? candidate.customLook
    : null;
  return { products, outfit, customLook };
}

function mergeProducts(current: AiCatalogProduct[], incoming: AiCatalogProduct[]): AiCatalogProduct[] {
  const byId = new Map(current.map((product) => [product.id, product]));
  for (const product of incoming) if (isCatalogProduct(product)) byId.set(product.id, product);
  return [...byId.values()].slice(0, 8);
}

function findLatestAssistantMessage(messages: UiMessage[]): UiMessage | null {
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messages[index].role === "assistant") return messages[index];
  }
  return null;
}

export default function AiAssistant({ config }: { config: AiAssistantPublicConfig }) {
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([welcomeMessage(config)]);
  const [draft, setDraft] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [supportOpen, setSupportOpen] = useState(false);
  const [restored, setRestored] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [announcement, setAnnouncement] = useState("");
  const [variantSelections, setVariantSelections] = useState<Record<string, string>>({});
  const endRef = useRef<HTMLDivElement>(null);
  const transcriptRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const supportTriggerRef = useRef<HTMLButtonElement>(null);
  const footerSupportTriggerRef = useRef<HTMLButtonElement>(null);
  const loadedConversationRef = useRef<string | null>(null);
  const autoScrollRef = useRef(true);
  const busyRef = useRef(false);

  useEffect(() => {
    const stored = sessionStorage.getItem(CONVERSATION_STORAGE_KEY);
    if (stored && /^[A-Za-z0-9_-]{8,100}$/.test(stored)) setConversationId(stored);
    else setHistoryLoading(false);
    setRestored(true);
  }, []);

  useEffect(() => {
    if (!open || !restored || !conversationId || loadedConversationRef.current === conversationId) return;
    loadedConversationRef.current = conversationId;
    setHistoryLoading(true);
    const abortController = new AbortController();
    let cancelled = false;
    let completed = false;
    void (async () => {
      try {
        const response = await fetch(`/api/ai/conversations/${encodeURIComponent(conversationId)}`, {
          cache: "no-store",
          signal: abortController.signal,
        });
        if (response.status === 403 || response.status === 404) {
          if (cancelled) return;
          sessionStorage.removeItem(CONVERSATION_STORAGE_KEY);
          loadedConversationRef.current = null;
          setConversationId(null);
          setMessages([welcomeMessage(config)]);
          setVariantSelections({});
          completed = true;
          return;
        }
        if (!response.ok) throw new Error(String(response.status));
        const payload = await response.json() as {
          messages: Array<{ id: string; role: "USER" | "ASSISTANT" | "EVENT"; content: string; metadata: unknown }>;
        };
        if (cancelled) return;
        setMessages(payload.messages.map((message) => ({
          id: message.id,
          role: message.role === "USER" ? "user" : message.role === "EVENT" ? "event" : "assistant",
          content: message.content,
          ...presentationFromMetadata(message.metadata),
          presentationReady: true,
        })));
        setVariantSelections({});
        completed = true;
      } catch (error) {
        if (cancelled || (error instanceof Error && error.name === "AbortError")) return;
        loadedConversationRef.current = null;
        setStatus("Previous messages could not be restored. Close and reopen the assistant to retry.");
      } finally {
        if (!cancelled) setHistoryLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      abortController.abort();
      if (!completed && loadedConversationRef.current === conversationId) {
        loadedConversationRef.current = null;
      }
    };
  }, [config, conversationId, open, restored]);

  useEffect(() => {
    if (open && autoScrollRef.current) endRef.current?.scrollIntoView({ block: "end" });
  }, [messages, open, status]);

  function updateAssistantMessage(id: string, updater: (message: UiMessage) => UiMessage) {
    setMessages((current) => current.map((message) => message.id === id ? updater(message) : message));
  }

  async function sendMessage(message: string) {
    const trimmed = message.trim();
    if (!config.available || busy || busyRef.current || historyLoading || (!trimmed && !image)) return;
    autoScrollRef.current = true;
    const assistantMessageId = newId();
    const userMessage: UiMessage = {
      id: newId(),
      role: "user",
      content: trimmed || "Find LAMPSI products that work with this image.",
      products: [],
      outfit: null,
      customLook: null,
      presentationReady: true,
    };
    busyRef.current = true;
    try {
      setMessages((current) => [...current, userMessage, { id: assistantMessageId, role: "assistant", content: "", products: [], outfit: null, customLook: null, presentationReady: false }]);
      setDraft("");
      setBusy(true);
      setAnnouncement(`${config.assistantName} is responding.`);
      setStatus(image ? "Preparing your image..." : `${config.assistantName} is thinking...`);
      setSupportOpen(false);

      const form = new FormData();
      form.set("message", trimmed);
      if (conversationId) form.set("conversationId", conversationId);
      form.set("sourcePage", window.location.pathname);
      if (image) form.set("image", image);
      const pathOrder = window.location.pathname.match(/\/track\/(LMP-[A-Z0-9-]+)/i)?.[1]?.toUpperCase();
      const accessToken = new URLSearchParams(window.location.search).get("access");
      if (pathOrder && accessToken) {
        form.set("orderNumber", pathOrder);
        form.set("orderAccessToken", accessToken);
      }
      setImage(null);
      if (imageInputRef.current) imageInputRef.current.value = "";

      const response = await fetch("/api/ai/chat", { method: "POST", body: form });
      if (!response.ok || !response.body) {
        const payload = await response.json().catch(() => null) as { error?: string } | null;
        const responseMessage = payload?.error || config.offlineMessage;
        if (response.status >= 500 || !response.body || !payload?.error) throw new AiUnavailableError(responseMessage);
        throw new AiCustomerVisibleError(responseMessage);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let streamError: Extract<StreamPayload, { type: "error" }> | null = null;
      let streamCompleted = false;

      const handle = (payload: StreamPayload) => {
        if (payload.type === "conversation") {
          loadedConversationRef.current = payload.conversationId;
          setConversationId(payload.conversationId);
          sessionStorage.setItem(CONVERSATION_STORAGE_KEY, payload.conversationId);
        } else if (payload.type === "status") {
          setStatus(payload.message);
        } else if (payload.type === "delta") {
          setStatus(`${config.assistantName} is responding...`);
          updateAssistantMessage(assistantMessageId, (current) => ({ ...current, content: current.content + payload.delta }));
        } else if (payload.type === "products") {
          updateAssistantMessage(assistantMessageId, (current) => ({ ...current, products: mergeProducts(current.products, payload.products) }));
        } else if (payload.type === "outfit") {
          updateAssistantMessage(assistantMessageId, (current) => ({ ...current, outfit: payload.outfit }));
        } else if (payload.type === "custom_look") {
          updateAssistantMessage(assistantMessageId, (current) => ({ ...current, customLook: payload.customLook }));
        } else if (payload.type === "error") {
          streamError = payload;
        } else if (payload.type === "done") {
          streamCompleted = true;
          updateAssistantMessage(assistantMessageId, (current) => ({ ...current, presentationReady: true }));
          setAnnouncement(`${config.assistantName} finished responding.`);
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";
        for (const line of lines) if (line.trim()) handle(JSON.parse(line) as StreamPayload);
        if (done) break;
      }
      if (buffer.trim()) handle(JSON.parse(buffer) as StreamPayload);
      if (streamError) {
        const failure = streamError as Extract<StreamPayload, { type: "error" }>;
        if (failure.code === "PROVIDER_UNAVAILABLE" || failure.code === "TIMEOUT") {
          throw new AiUnavailableError(failure.message);
        }
        throw new AiCustomerVisibleError(failure.message);
      }
      if (!streamCompleted) throw new AiUnavailableError(config.offlineMessage);
    } catch (error) {
      const unavailable = !(error instanceof AiCustomerVisibleError);
      const messageText = error instanceof AiUnavailableError
        ? error.message || config.offlineMessage
        : error instanceof AiCustomerVisibleError
          ? error.message
          : config.offlineMessage;
      updateAssistantMessage(assistantMessageId, (current) => ({
        ...current,
        content: current.content ? `${current.content}\n\nResponse interrupted: ${messageText}` : messageText,
        presentationReady: false,
        unavailable,
      }));
      setAnnouncement(messageText);
    } finally {
      busyRef.current = false;
      setBusy(false);
      setStatus("");
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void sendMessage(draft);
  }

  function keyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      if (!busy) void sendMessage(draft);
    }
  }

  function chooseImage(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null;
    if (selected && selected.size > 4 * 1024 * 1024) {
      setStatus("Choose an image no larger than 4 MiB.");
      event.target.value = "";
      return;
    }
    setStatus("");
    setImage(selected);
  }

  async function newChat() {
    if (busy || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    try {
      const current = conversationId;
      setConversationId(null);
      loadedConversationRef.current = null;
      sessionStorage.removeItem(CONVERSATION_STORAGE_KEY);
      setMessages([welcomeMessage(config)]);
      setSupportOpen(false);
      setHistoryLoading(false);
      setVariantSelections({});
      setImage(null);
      if (current) await fetch(`/api/ai/conversations/${encodeURIComponent(current)}`, { method: "DELETE" }).catch(() => undefined);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  if (!config.enabled) return null;
  const canUpload = config.capabilities.includes("image_search");
  const canHandoff = config.capabilities.includes("human_handoff");
  const catalogGrounded = config.capabilities.includes("catalog");
  const hasHumanSupport = canHandoff || Boolean(config.support.email || config.support.phone || config.support.whatsapp || config.support.contactPageUrl);
  const latestAssistantMessage = findLatestAssistantMessage(messages);
  const unavailableSupportMessageId = config.available && latestAssistantMessage?.unavailable
    ? latestAssistantMessage.id
    : null;
  const hasContextualSupportAction = !config.available || unavailableSupportMessageId !== null;

  function openHumanSupport(event: MouseEvent<HTMLButtonElement>) {
    supportTriggerRef.current = event.currentTarget;
    setSupportOpen(true);
  }

  function rememberSupportConversation(nextConversationId: string) {
    loadedConversationRef.current = nextConversationId;
    setConversationId(nextConversationId);
    sessionStorage.setItem(CONVERSATION_STORAGE_KEY, nextConversationId);
  }

  return (
    <Dialog.Root open={open} onOpenChange={(nextOpen) => {
      setOpen(nextOpen);
      if (!nextOpen) setSupportOpen(false);
    }}>
      <Dialog.Trigger asChild>
        <button
          type="button"
          className="btn-sweep btn-sweep-left btn-sweep-gold group peer fixed bottom-[calc(9rem+env(safe-area-inset-bottom))] right-3 z-40 inline-flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-full border border-white/20 bg-neutral-950 text-xs font-extrabold text-white shadow-[0_14px_36px_rgba(0,0,0,0.28)] lg:bottom-20 lg:right-4 lg:px-4"
          data-floating-control-open={open}
          aria-label={config.available ? `Ask ${config.assistantName}, LAMPSI AI Style Assistant` : `Open Human Support through ${config.assistantName}`}
        >
          {config.available ? <Sparkles size={16} className="text-brand-gold transition-colors group-hover:text-brand-black" aria-hidden="true" /> : <Headphones size={16} className="text-brand-gold transition-colors group-hover:text-brand-black" aria-hidden="true" />}
          <span className="sr-only lg:not-sr-only">{config.available ? `Ask ${config.assistantName}` : "Human Support"}</span>
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-black/35 backdrop-blur-[2px] motion-safe:animate-in motion-safe:fade-in" />
        <Dialog.Content className="fixed inset-0 z-[61] flex min-w-0 flex-col overflow-hidden bg-[#f7f5f1] shadow-2xl focus:outline-none sm:inset-auto sm:bottom-20 sm:right-4 sm:h-[min(760px,calc(100vh-7rem))] sm:w-[430px] sm:max-w-[calc(100vw-2rem)] sm:rounded-2xl sm:border sm:border-black/10">
          <div className="shrink-0 bg-neutral-950 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] text-white sm:pt-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-pink text-white shadow-[0_0_0_4px_rgba(233,30,140,0.18)]"><Bot size={20} aria-hidden="true" /></span>
              <div className="min-w-0 flex-1">
                <Dialog.Title className="truncate text-base font-extrabold">{config.assistantName}</Dialog.Title>
                <Dialog.Description className="text-[11px] text-white/60">LAMPSI AI Style Assistant · {config.available ? (catalogGrounded ? "Live catalog grounded" : "AI support") : "Human support available"}</Dialog.Description>
              </div>
              <button type="button" onClick={() => void newChat()} disabled={busy} className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white disabled:opacity-40" aria-label="Start a new AI conversation"><RotateCcw size={17} aria-hidden="true" /></button>
              <Dialog.Close className="flex min-h-11 min-w-11 items-center justify-center rounded-full text-white/70 hover:bg-white/10 hover:text-white" aria-label="Close AI Style Assistant"><X size={19} aria-hidden="true" /></Dialog.Close>
            </div>
            <p className="mt-3 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-[10px] leading-relaxed text-white/60">{config.disclosure}</p>
          </div>

          <div
            ref={transcriptRef}
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-4"
            aria-busy={busy || historyLoading}
            onScroll={() => {
              const container = transcriptRef.current;
              if (container) autoScrollRef.current = container.scrollHeight - container.scrollTop - container.clientHeight < 96;
            }}
          >
            <div className="space-y-4">
              {!config.available ? (
                <section className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-neutral-900 shadow-sm" role="status" aria-label="AI Assistant unavailable">
                  <p className="whitespace-pre-wrap text-sm leading-6">{config.offlineMessage}</p>
                  {hasHumanSupport ? (
                    <button
                      type="button"
                      onClick={openHumanSupport}
                      className="mt-4 inline-flex min-h-11 min-w-fit shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full bg-neutral-950 px-4 text-xs font-extrabold text-white hover:bg-brand-pink"
                      aria-label="Open Human Support"
                      aria-haspopup="dialog"
                    >
                      <Headphones size={16} aria-hidden="true" /> Human Support
                    </button>
                  ) : null}
                </section>
              ) : null}
              {messages.map((message) => !config.available && message.id === "welcome" ? null : message.role === "event" ? (
                <p key={message.id} className="mx-auto w-fit rounded-full bg-neutral-200 px-3 py-1 text-center text-[10px] font-bold uppercase tracking-[0.1em] text-neutral-600">{message.content}</p>
              ) : (
                <div key={message.id} className={message.role === "user" ? "ml-auto max-w-[86%]" : "mr-auto w-full min-w-0"}>
                  <div className={message.role === "user"
                    ? "whitespace-pre-wrap rounded-2xl rounded-br-sm bg-neutral-950 px-4 py-3 text-sm leading-relaxed text-white"
                    : "max-w-[92%] whitespace-pre-wrap rounded-2xl rounded-bl-sm border border-black/5 bg-white px-4 py-3 text-sm leading-relaxed text-neutral-800 shadow-sm"}
                  >
                    {message.content || (busy && message === messages[messages.length - 1] ? <span className="inline-flex gap-1" aria-label={`${config.assistantName} is typing`}><span className="animate-pulse motion-reduce:animate-none">●</span><span className="animate-pulse [animation-delay:120ms] motion-reduce:animate-none">●</span><span className="animate-pulse [animation-delay:240ms] motion-reduce:animate-none">●</span></span> : null)}
                  </div>
                  {message.id === unavailableSupportMessageId && hasHumanSupport ? (
                    <button
                      type="button"
                      onClick={openHumanSupport}
                      className="mt-2 inline-flex min-h-11 min-w-fit shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-neutral-300 bg-white px-4 text-xs font-extrabold text-neutral-800 hover:border-brand-pink hover:text-brand-pink"
                      aria-label="Open Human Support"
                      aria-haspopup="dialog"
                    >
                      <Headphones size={16} aria-hidden="true" /> Human Support
                    </button>
                  ) : null}
                  {message.customLook && <div className="mt-3"><AiCustomLookCard customLook={message.customLook} onPrompt={(prompt) => void sendMessage(prompt)} interactionReady={!busy && message.presentationReady} /></div>}
                  {message.outfit && <div className="mt-3"><AiOutfitCard outfit={message.outfit} conversationId={conversationId} assistantName={config.assistantName} selectedVariants={variantSelections} onPrompt={(prompt) => void sendMessage(prompt)} interactionReady={!busy && message.presentationReady} /></div>}
                  {message.products.length > 0 && (
                    <div className="mt-3 grid min-w-0 gap-3" aria-label="Recommended LAMPSI products">
                      {message.products.map((product) => <AiProductCard key={product.id} product={product} conversationId={conversationId} interactionReady={!busy && message.presentationReady} onVariantSelect={(productId, variantId) => setVariantSelections((current) => ({ ...current, [productId]: variantId }))} />)}
                    </div>
                  )}
                </div>
              ))}

              {config.available && messages.length <= 1 && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2" aria-label="Suggested questions">
                  {config.starters.map((starter) => (
                    <button key={starter} type="button" onClick={() => void sendMessage(starter)} disabled={busy || historyLoading} className="min-h-11 rounded-xl border border-black/10 bg-white px-3 py-2 text-left text-[11px] font-bold leading-snug text-neutral-800 shadow-sm hover:border-brand-pink hover:text-brand-pink disabled:opacity-50">{starter}</button>
                  ))}
                </div>
              )}
              <div ref={endRef} />
            </div>
          </div>

          <div className="shrink-0 border-t border-black/10 bg-white px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            <p className="min-h-4 text-[11px] font-medium text-neutral-600" role="status" aria-live="polite">{status}</p>
            <span className="sr-only" role="status" aria-live="polite">{announcement}</span>
            {image && (
              <div className="mt-1 flex min-w-0 items-center justify-between gap-2 rounded-lg bg-pink-50 px-3 py-2 text-xs text-neutral-800">
                <span className="truncate">Image: {image.name}</span>
                <button type="button" onClick={() => { setImage(null); if (imageInputRef.current) imageInputRef.current.value = ""; }} className="flex min-h-9 min-w-9 items-center justify-center rounded-full hover:bg-black/5" aria-label="Remove selected image"><Trash2 size={14} aria-hidden="true" /></button>
              </div>
            )}
            <form onSubmit={submit} className="mt-2 flex min-w-0 items-end gap-2">
              {canUpload && config.available && (
                <>
                  <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={chooseImage} className="sr-only" id="ai-image-upload" />
                  <label htmlFor="ai-image-upload" className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-xl border border-neutral-300 bg-white text-neutral-700 hover:border-brand-pink hover:text-brand-pink" aria-label="Add a styling image" title="Add a styling image"><ImagePlus size={18} aria-hidden="true" /></label>
                </>
              )}
              <textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={keyDown}
                rows={1}
                maxLength={2000}
                disabled={!config.available || busy || historyLoading}
                placeholder={config.available ? `Ask ${config.assistantName} a question...` : "AI currently unavailable — choose Human Support below."}
                aria-label={`Message ${config.assistantName}`}
                className="max-h-28 min-h-11 min-w-0 flex-1 resize-none rounded-xl border border-neutral-300 bg-white px-3 py-3 text-sm text-neutral-900 placeholder:text-neutral-400 disabled:bg-neutral-100"
              />
              <button type="submit" disabled={!config.available || busy || historyLoading || (!draft.trim() && !image)} className="flex min-h-11 min-w-11 items-center justify-center rounded-xl bg-brand-pink text-white hover:bg-pink-600 disabled:cursor-not-allowed disabled:bg-neutral-300" aria-label="Send message"><Send size={17} aria-hidden="true" /></button>
            </form>
            <div className="mt-2 flex min-w-0 flex-col gap-2">
              <p className="min-w-0 text-[9px] leading-tight text-neutral-500">{canUpload ? `JPG, PNG or WebP, 4 MiB max. ${config.imageDisclosure}` : `Chat retention target: ${config.retentionDays} days; unresolved human handoffs are retained until resolved.`}</p>
              <div className="flex w-full min-w-0 flex-wrap items-center gap-2">
                {config.styleProfileManageUrl && (
                  <Link href={config.styleProfileManageUrl} className="inline-flex min-h-11 min-w-fit shrink-0 items-center gap-1 whitespace-nowrap text-[10px] font-bold text-neutral-700 underline underline-offset-3 hover:text-brand-pink">
                    <SlidersHorizontal size={13} aria-hidden="true" /> Style preferences
                  </Link>
                )}
                {hasHumanSupport && !hasContextualSupportAction ? (
                  <button
                    ref={footerSupportTriggerRef}
                    type="button"
                    onClick={openHumanSupport}
                    className="inline-flex min-h-11 min-w-fit shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full border border-neutral-300 bg-white px-4 text-xs font-extrabold text-neutral-800 hover:border-brand-pink hover:text-brand-pink"
                    aria-label="Open Human Support"
                    aria-haspopup="dialog"
                    aria-expanded={supportOpen}
                  >
                    <Headphones size={15} aria-hidden="true" /> Human Support
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
      <AiHumanSupportDialog
        open={supportOpen}
        onOpenChange={setSupportOpen}
        conversationId={conversationId}
        onConversationReady={rememberSupportConversation}
        canRequestHandoff={canHandoff}
        support={config.support}
        returnFocusRef={supportTriggerRef}
        fallbackFocusRef={footerSupportTriggerRef}
      />
    </Dialog.Root>
  );
}
