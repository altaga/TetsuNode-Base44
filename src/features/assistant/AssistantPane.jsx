import { useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import { base44 } from "@/api/base44Client";
import { ErrorState, PaneHeader } from "@/shared/StateBlock";

function MessageBubble({ message }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[min(36rem,92%)] rounded-[var(--radius)] px-3.5 py-2.5 text-sm ${
          isUser
            ? "bg-[var(--accent)] text-[var(--accent-fg)]"
            : "border border-[var(--border-1)] bg-[var(--surface-1)] text-[var(--text-1)]"
        }`}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : (
          <div className="ai-md">
            <ReactMarkdown
              components={{
                a: ({ href, children }) => (
                  <a href={href} target="_blank" rel="noreferrer noopener">
                    {children}
                  </a>
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
          </div>
        )}
      </div>
    </div>
  );
}

export function AssistantPane() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, sending]);

  const send = async (e) => {
    e.preventDefault();
    const question = input.trim();
    if (!question || sending) return;

    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setInput("");
    setSending(true);
    setError("");

    try {
      const res = await base44.functions.invoke("ask-ops", {
        question,
        history: messages.slice(-8),
      });
      if (res?.data?.ok === false) {
        throw new Error(res.data.error || "Ask AI failed");
      }
      const answer = res?.data?.answer;
      if (!answer) {
        throw new Error(res?.data?.error || "Empty answer from Ask AI");
      }
      setMessages((prev) => [...prev, { role: "assistant", content: answer }]);
    } catch (err) {
      const msg = err?.message || "Could not reach Ask AI";
      setError(msg);
      setMessages((prev) => [
        ...prev,
        { role: "assistant", content: `Could not answer right now: ${msg}` },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <PaneHeader
        index="07"
        title="Ask AI"
        subtitle="No login. Reads live boards, alerts, inventory, and approvals — will not invent sales."
      />
      {error ? <ErrorState message={error} onRetry={() => setError("")} /> : null}
      <div className="flex h-[min(68vh,34rem)] flex-col border border-[var(--border-1)] bg-[var(--surface-2)]">
        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {messages.length === 0 ? (
            <div className="flex h-full min-h-[12rem] flex-col justify-center">
              <p className="text-sm text-[var(--text-2)]">
                Try “What’s the fleet status?” or “Any pending approvals?”
              </p>
            </div>
          ) : (
            messages.map((m, i) => <MessageBubble key={i} message={m} />)
          )}
          {sending ? (
            <p className="mono text-xs text-[var(--text-3)]">Thinking…</p>
          ) : null}
          <div ref={bottomRef} />
        </div>
        <form
          onSubmit={send}
          className="flex gap-2 border-t border-[var(--border-1)] p-3"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="What’s the fleet status?"
            className="field mt-0 min-h-11 flex-1"
            disabled={sending}
            maxLength={800}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="btn-accent disabled:opacity-50"
          >
            Send
          </button>
        </form>
      </div>
    </div>
  );
}
