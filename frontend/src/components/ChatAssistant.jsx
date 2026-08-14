import { useEffect, useRef, useState } from "react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Sparkles, Send, Mic, Square, Volume2 } from "lucide-react";
import { API, getToken } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import api from "@/lib/api";
import { toast } from "sonner";

export default function ChatAssistant({ open, onOpenChange }) {
  const { user } = useAuth();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [recording, setRecording] = useState(false);
  const [transcribing, setTranscribing] = useState(false);
  const endRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streaming]);

  const speak = (text) => {
    try {
      if (!("speechSynthesis" in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 1.05; u.pitch = 1.0;
      window.speechSynthesis.speak(u);
    } catch {}
  };

  const send = async (overrideText) => {
    const userMsg = (overrideText ?? input).trim();
    if (!userMsg || streaming) return;
    if (!user) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: userMsg }]);
    setMessages((m) => [...m, { role: "assistant", content: "" }]);
    setStreaming(true);

    try {
      const res = await fetch(`${API}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getToken()}`,
        },
        body: JSON.stringify({ message: userMsg }),
      });
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let full = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split("\n\n");
        buf = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const data = line.slice(6);
          if (data === "[DONE]") continue;
          full += data;
          setMessages((m) => {
            const arr = [...m];
            arr[arr.length - 1] = { role: "assistant", content: arr[arr.length - 1].content + data };
            return arr;
          });
        }
      }
      if (overrideText && full) speak(full); // auto-speak for voice input
    } catch {
      setMessages((m) => [...m, { role: "assistant", content: "Sorry, I hit a snag." }]);
    } finally {
      setStreaming(false);
    }
  };

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream, { mimeType: "audio/webm" });
      chunksRef.current = [];
      rec.ondataavailable = (e) => e.data.size && chunksRef.current.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setTranscribing(true);
        try {
          const form = new FormData();
          form.append("file", blob, "clip.webm");
          const { data } = await api.post("/voice/transcribe", form, {
            headers: { "Content-Type": "multipart/form-data" },
          });
          const t = (data.text || "").trim();
          if (t) {
            await send(t);
          } else {
            toast.error("Didn't catch that. Try again.");
          }
        } catch (e) {
          toast.error("Transcription failed");
        } finally {
          setTranscribing(false);
        }
      };
      recorderRef.current = rec;
      rec.start();
      setRecording(true);
    } catch {
      toast.error("Microphone permission denied");
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-md p-0 flex flex-col">
        <SheetHeader className="p-6 border-b bg-black text-white">
          <SheetTitle className="text-white flex items-center gap-2 font-serif text-2xl">
            <Sparkles className="w-5 h-5 text-orange-400" /> FitAI Stylist
          </SheetTitle>
          <SheetDescription className="text-xs text-white/60 mt-1">
            Personal AI style guidance, powered by Claude Sonnet 5. Speak or type.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto p-6 space-y-4" data-testid="chat-messages">
          {!user && (
            <div className="text-sm text-neutral-500 border border-dashed p-4 rounded-md">
              Please log in to chat with your stylist.
            </div>
          )}
          {user && messages.length === 0 && (
            <div className="space-y-3">
              <p className="text-sm text-neutral-600">Try asking:</p>
              {[
                "What should I wear to a college fest?",
                "Style a pair of wide-leg jeans for a coffee date",
                "Which sneaker suits streetwear best?",
              ].map((s) => (
                <button
                  key={s}
                  onClick={() => setInput(s)}
                  data-testid={`chat-suggestion-${s.slice(0, 10)}`}
                  className="w-full text-left text-sm p-3 border rounded-md hover:bg-neutral-50 transition-colors duration-200"
                >
                  {s}
                </button>
              ))}
            </div>
          )}
          {messages.map((m, i) => (
            <div key={i} className={m.role === "user" ? "flex justify-end" : "flex justify-start"}>
              <div
                className={
                  m.role === "user"
                    ? "bg-black text-white rounded-2xl rounded-tr-sm px-4 py-3 max-w-[85%] text-sm"
                    : "bg-neutral-100 rounded-2xl rounded-tl-sm px-4 py-3 max-w-[90%] text-sm whitespace-pre-wrap group"
                }
              >
                {m.content || (streaming && i === messages.length - 1 ? "..." : "")}
                {m.role === "assistant" && m.content && !streaming && (
                  <button
                    onClick={() => speak(m.content)}
                    data-testid={`chat-speak-${i}`}
                    className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 mt-2 flex items-center gap-1 text-xs text-neutral-500 hover:text-orange-600"
                  >
                    <Volume2 className="w-3 h-3" /> Read aloud
                  </button>
                )}
              </div>
            </div>
          ))}
          {transcribing && (
            <div className="flex justify-end">
              <div className="bg-neutral-200 rounded-full px-4 py-2 text-xs text-neutral-600 animate-pulse">
                Transcribing…
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="p-4 border-t bg-white">
          <div className="flex gap-2 items-center">
            <Button
              data-testid="chat-mic"
              type="button"
              size="icon"
              variant={recording ? "destructive" : "outline"}
              onClick={recording ? stopRecording : startRecording}
              disabled={!user || streaming || transcribing}
              className="rounded-full"
            >
              {recording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </Button>
            <Input
              data-testid="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && send()}
              placeholder={user ? (recording ? "Listening..." : "Ask or tap the mic") : "Log in to chat"}
              disabled={!user || streaming || recording || transcribing}
              className="rounded-full"
            />
            <Button
              onClick={() => send()}
              disabled={!user || streaming || !input.trim()}
              data-testid="chat-send"
              size="icon"
              className="rounded-full bg-black hover:bg-orange-600 transition-colors duration-200"
            >
              <Send className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
