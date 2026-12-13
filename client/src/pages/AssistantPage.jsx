import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Check,
  Database,
  Loader2,
  Mic,
  MicOff,
  ReceiptText,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import PageHeader from '../components/PageHeader';
import SalesSummaryCard from '../components/SalesSummaryCard';
import StatusBadge from '../components/StatusBadge';
import { useLanguage } from '../context/LanguageContext';
import { fetchAssistantStatus, sendAssistantMessage } from '../lib/api';
import { formatCurrency } from '../lib/format';
import { formatTextForSpeech, selectPreferredHindiVoice } from '../lib/speech';

const QUICK_SALES_QUESTIONS = [
  {
    labelHi: 'आज की बिक्री',
    labelEn: "Today's Sales",
    query: 'Aaj ki total sale kitni hui?',
  },
  {
    labelHi: 'इस हफ्ते की बिक्री',
    labelEn: 'This Week',
    query: 'Last 7 days ki sales kitni hui?',
  },
  {
    labelHi: 'इस महीने का बिज़नेस',
    labelEn: 'This Month',
    query: 'Is month kitna business hua?',
  },
  {
    labelHi: 'कुल मुनाफा',
    labelEn: 'Total Profit',
    query: 'Kitna profit hua?',
  },
  {
    labelHi: 'सबसे ज़्यादा बिका सामान',
    labelEn: 'Top Selling Products',
    query: 'Sabse jyada kaunsa product bika?',
  },
];

function createSessionId() {
  return `shop-session-${Date.now().toString(36)}`;
}

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

export default function AssistantPage() {
  const { t } = useLanguage();
  const [conversationId, setConversationId] = useState(() => createSessionId());
  const [inputText, setInputText] = useState('');
  const [messages, setMessages] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [errorState, setErrorState] = useState(null);
  const [lastFailedMessage, setLastFailedMessage] = useState('');

  // Transaction preview state (non-persisted in Phase 2/3)
  const [proposal, setProposal] = useState(null);
  const [proposalState, setProposalState] = useState('idle');
  const [previewNotice, setPreviewNotice] = useState('');

  // Backend Gemini status
  const [assistantStatus, setAssistantStatus] = useState({
    loading: true,
    aiConfigured: false,
    model: 'gemini-3.8-flash',
    reachable: false,
  });

  // Voice Input (Web Speech API) & Voice Output (SpeechSynthesis)
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [availableVoices, setAvailableVoices] = useState([]);

  const recognitionRef = useRef(null);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);

  const speechSupported = Boolean(getSpeechRecognitionCtor());
  const ttsSupported =
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof SpeechSynthesisUtterance !== 'undefined';

  const loadStatus = useCallback(async () => {
    try {
      const status = await fetchAssistantStatus();
      setAssistantStatus({
        loading: false,
        aiConfigured: Boolean(status?.aiConfigured ?? status?.geminiConfigured),
        model: status?.model || 'gemini-3.8-flash',
        reachable: true,
      });
    } catch {
      setAssistantStatus((prev) => ({
        ...prev,
        loading: false,
        reachable: false,
      }));
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!ttsSupported) return undefined;
    const syncVoices = () => {
      try {
        setAvailableVoices(window.speechSynthesis.getVoices() || []);
      } catch {
        setAvailableVoices([]);
      }
    };
    syncVoices();
    window.speechSynthesis.onvoiceschanged = syncVoices;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, [ttsSupported]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isSending]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // Ignore cleanup errors
        }
      }
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeakingMessageId(null);
  }, []);

  const speakMessage = useCallback(
    (text, messageId) => {
      if (!ttsSupported) {
        setVoiceNotice(
          t(
            'इस ब्राउज़र में वॉयस आउटपुट (SpeechSynthesis) उपलब्ध नहीं है।',
            'Voice output (SpeechSynthesis) is not supported in this browser.'
          )
        );
        return;
      }

      const spokenText = formatTextForSpeech(text);
      if (!spokenText) return;

      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(spokenText);
        const preferredVoice = selectPreferredHindiVoice(
          availableVoices.length > 0 ? availableVoices : window.speechSynthesis.getVoices()
        );
        if (preferredVoice) {
          utterance.voice = preferredVoice;
          utterance.lang = preferredVoice.lang;
        } else {
          utterance.lang = 'hi-IN';
        }
        utterance.rate = 1;
        utterance.onstart = () => setSpeakingMessageId(messageId);
        utterance.onend = () => setSpeakingMessageId(null);
        utterance.onerror = () => {
          setSpeakingMessageId(null);
          setVoiceNotice(
            t(
              'इस डिवाइस पर हिंदी आवाज़ उपलब्ध नहीं है।',
              'Speech playback could not start on this browser/device.'
            )
          );
        };
        setSpeakingMessageId(messageId);
        window.speechSynthesis.speak(utterance);
      } catch {
        setSpeakingMessageId(null);
      }
    },
    [availableVoices, t, ttsSupported]
  );

  const handleToggleMic = () => {
    setVoiceNotice('');
    const SpeechRecognitionCtor = getSpeechRecognitionCtor();

    if (!SpeechRecognitionCtor) {
      setVoiceNotice(
        t(
          'इस ब्राउज़र में Web Speech API उपलब्ध नहीं है। कृपया नीचे टाइप करके भेजें।',
          'Web Speech API voice input is not supported in this browser. Please type your message below.'
        )
      );
      return;
    }

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = 'hi-IN';
      recognition.interimResults = true;
      recognition.continuous = false;

      recognition.onresult = (event) => {
        const transcript = Array.from(event.results)
          .map((result) => result[0]?.transcript || '')
          .join(' ')
          .trim();
        setInputText(transcript);
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        const errCode = event?.error;
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setVoiceNotice(
            t(
              'माइक्रोफ़ोन की अनुमति अस्वीकृत हुई है। आप नीचे टाइप करके संदेश भेज सकते हैं।',
              'Microphone permission was denied. Typed input remains available below.'
            )
          );
        } else if (errCode === 'no-speech') {
          setVoiceNotice(
            t(
              'कोई आवाज़ सुनाई नहीं दी। दोबारा माइक दबाएँ या टाइप करें।',
              'No speech detected. Try the mic again or type your command.'
            )
          );
        } else {
          setVoiceNotice(
            t(
              'वॉयस पहचान में समस्या आई। कृपया नीचे टाइप करके भेजें।',
              'Voice recognition encountered an error. Please type your message below.'
            )
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    } catch {
      setIsListening(false);
      setVoiceNotice(
        t(
          'माइक्रोफ़ोन शुरू नहीं हो सका। कृपया टाइप करके संदेश भेजें।',
          'Could not start microphone recognition. Please type your message instead.'
        )
      );
    }
  };

  const dispatchMessage = async (rawText, { appendUserBubble = true } = {}) => {
    const trimmed = rawText.trim();
    if (!trimmed || isSending) return;

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore stop errors
      }
      setIsListening(false);
    }

    setErrorState(null);
    setLastFailedMessage('');
    setPreviewNotice('');

    if (appendUserBubble) {
      setMessages((prev) => [
        ...prev,
        {
          id: `user-${Date.now()}`,
          role: 'user',
          text: trimmed,
          timestamp: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);
      setInputText('');
    }

    setIsSending(true);
    try {
      const response = await sendAssistantMessage({
        message: trimmed,
        conversationId,
      });

      if (response.conversationId) {
        setConversationId(response.conversationId);
      }

      const assistantMsgId = `assistant-${Date.now()}`;
      setMessages((prev) => [
        ...prev,
        {
          id: assistantMsgId,
          role: 'assistant',
          text: response.assistantMessage,
          intent: response.intent,
          salesReport: response.salesReport || null,
          toolActivity: response.toolActivity || [],
          model: response.model,
          timestamp: new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit',
          }),
        },
      ]);

      if (response.proposal) {
        setProposal(response.proposal);
        setProposalState('pending');
      }

      if (autoSpeak) {
        speakMessage(response.assistantMessage, assistantMsgId);
      }
    } catch (err) {
      setLastFailedMessage(trimmed);
      setErrorState({
        message:
          err?.message ||
          t('सर्वर या डेटाबेस से उत्तर नहीं मिल सका।', 'Failed to reach assistant backend.'),
        code: err?.code || 'API_ERROR',
        details: err?.details || null,
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    dispatchMessage(inputText, { appendUserBubble: true });
  };

  const handleQuickQuestion = (query) => {
    dispatchMessage(query, { appendUserBubble: true });
  };

  const handleRetry = () => {
    if (!lastFailedMessage) return;
    dispatchMessage(lastFailedMessage, { appendUserBubble: false });
  };

  const handleConfirmProposal = () => {
    if (!proposal) return;
    setProposalState('confirmed');
    setPreviewNotice(
      t(
        'प्रीव्यू कन्फर्म किया गया। असली बिक्री दर्ज करने के लिए Sales पेज का उपयोग करें।',
        'Preview confirmed — use the Sales page to commit live sales transactions.'
      )
    );
  };

  const handleCancelProposal = () => {
    setProposal(null);
    setProposalState('cancelled');
    setPreviewNotice(
      t('प्रस्ताव रद्द किया गया। कोई डेटा सेव नहीं हुआ।', 'Proposal discarded. Nothing was saved.')
    );
  };

  const handleNewSession = () => {
    stopSpeaking();
    setConversationId(createSessionId());
    setMessages([]);
    setProposal(null);
    setProposalState('idle');
    setPreviewNotice('');
    setErrorState(null);
    setLastFailedMessage('');
  };

  const previewStatusBadge = () => {
    if (proposalState === 'pending') {
      return <StatusBadge variant="warning">{t('पुष्टि प्रतीक्षारत', 'Needs Review')}</StatusBadge>;
    }
    if (proposalState === 'confirmed') {
      return <StatusBadge variant="info">{t('प्रीव्यू कन्फर्म', 'Preview Confirmed')}</StatusBadge>;
    }
    if (proposalState === 'cancelled') {
      return <StatusBadge variant="neutral">{t('रद्द किया गया', 'Cancelled')}</StatusBadge>;
    }
    return <StatusBadge variant="neutral">{t('प्रतीक्षारत', 'Standby')}</StatusBadge>;
  };

  return (
    <div>
      <PageHeader
        title={t('AI बिज़नेस सहायक', 'AI Business Assistant')}
        subtitle={t(
          'हिंदी व हिंग्लिश में बिक्री रिपोर्ट, मुनाफा और स्टॉक पूछें — लाइव Supabase डेटा + Gemini AI',
          'Ask sales, profit, and inventory questions in Hindi & Hinglish — powered by live Supabase data + Gemini AI'
        )}
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {ttsSupported && (
              <button
                type="button"
                onClick={() => {
                  if (autoSpeak && speakingMessageId) stopSpeaking();
                  setAutoSpeak((prev) => !prev);
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  autoSpeak
                    ? 'border-teal-300 bg-teal-50 text-teal-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {autoSpeak ? (
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>
                  {autoSpeak
                    ? t('ऑटो-आवाज़ चालू', 'Auto-speak On')
                    : t('ऑटो-आवाज़ बंद', 'Auto-speak Off')}
                </span>
              </button>
            )}
            {speakingMessageId && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
              >
                <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                <span>{t('बोलना रोकें', 'Stop Speaking')}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleNewSession}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('नया चैट', 'New Chat')}</span>
            </button>
          </div>
        }
      />

      {/* Status Strip: Gemini, Supabase Live Data, Voice, Preview */}
      <div className="mb-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white p-2.5 text-[11px] sm:p-3 sm:text-xs lg:grid-cols-4">
        <div className="flex items-center justify-between gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 sm:px-3 sm:py-2">
          <span className="truncate text-slate-600">{t('Gemini', 'Gemini')}</span>
          {assistantStatus.loading ? (
            <StatusBadge variant="neutral">{t('जाँच...', 'Checking')}</StatusBadge>
          ) : !assistantStatus.reachable ? (
            <StatusBadge variant="danger">{t('ऑफ़लाइन', 'Offline')}</StatusBadge>
          ) : assistantStatus.aiConfigured ? (
            <StatusBadge variant="success">{assistantStatus.model}</StatusBadge>
          ) : (
            <StatusBadge variant="warning">{t('Key सेट करें', 'Setup Key')}</StatusBadge>
          )}
        </div>

        <div className="flex items-center justify-between gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 sm:px-3 sm:py-2">
          <span className="flex items-center gap-1 truncate text-slate-600">
            <Database className="h-3 w-3 shrink-0 text-slate-500" aria-hidden="true" />
            {t('डेटा', 'Data')}
          </span>
          <StatusBadge variant="info">{t('लाइव Supabase', 'Live Supabase')}</StatusBadge>
        </div>

        <div className="flex items-center justify-between gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 sm:px-3 sm:py-2">
          <span className="truncate text-slate-600">{t('वॉयस', 'Voice')}</span>
          <StatusBadge variant={speechSupported ? 'success' : 'neutral'}>
            {speechSupported ? 'hi-IN' : t('टाइपिंग', 'Typed')}
          </StatusBadge>
        </div>

        <div className="flex items-center justify-between gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 sm:px-3 sm:py-2">
          <span className="truncate text-slate-600">{t('मोड', 'Mode')}</span>
          <StatusBadge variant={speakingMessageId ? 'warning' : 'neutral'}>
            {speakingMessageId ? t('बोल रहा है...', 'Speaking...') : t('रिपोर्ट + चैट', 'Sales + Chat')}
          </StatusBadge>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Conversation Area */}
        <section className="flex min-h-[300px] flex-col rounded-xl border border-slate-200 bg-white shadow-xs sm:min-h-[440px] lg:col-span-7 lg:min-h-[540px]">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <Bot className="h-4 w-4" aria-hidden="true" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  {t('दुकानदोस्त संवाद क्षेत्र', 'DukaanDost Conversation')}
                </h2>
                <p className="text-xs text-slate-500">
                  {t(
                    'हिंदी / हिंग्लिश में बिक्री और मुनाफे के सवाल पूछें',
                    'Ask sales & profit questions in Hindi / Hinglish'
                  )}
                </p>
              </div>
            </div>
            <StatusBadge variant={isListening ? 'warning' : isSending ? 'info' : 'neutral'}>
              {isListening
                ? t('सुन रहा है...', 'Listening...')
                : isSending
                  ? t('सोच रहा है...', 'Thinking...')
                  : t('तैयार', 'Ready')}
            </StatusBadge>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col justify-center py-4">
                <div className="mx-auto max-w-md text-center">
                  <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                    <Sparkles className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    {t('अपने दुकान डेटा से सीधे सवाल पूछें', 'Ask questions about your live shop sales')}
                  </h3>
                  <p className="mt-1 text-xs text-slate-600">
                    {t(
                      'तुरंत जवाब पाने के लिए नीचे किसी त्वरित बिक्री प्रश्न पर क्लिक करें या बोलकर पूछें:',
                      'Click a quick sales question below to submit immediately, or type/speak your own query:'
                    )}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {QUICK_SALES_QUESTIONS.map((item) => (
                    <button
                      key={item.labelEn}
                      type="button"
                      disabled={isSending}
                      onClick={() => handleQuickQuestion(item.query)}
                      className="rounded-full border border-teal-200 bg-teal-50/70 px-3 py-1.5 text-xs font-medium text-teal-900 transition-colors hover:border-teal-400 hover:bg-teal-100 disabled:opacity-60"
                    >
                      {t(item.labelHi, item.labelEn)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((msg) => {
                  const isThisSpeaking = speakingMessageId === msg.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[92%] rounded-2xl px-4 py-2.5 text-sm ${
                          msg.role === 'user'
                            ? 'rounded-br-sm bg-teal-700 text-white'
                            : 'w-full rounded-bl-sm border border-slate-200 bg-slate-50 text-slate-800'
                        }`}
                      >
                        <p className="whitespace-pre-line leading-relaxed">{msg.text}</p>

                        {msg.role === 'assistant' && msg.salesReport && (
                          <SalesSummaryCard report={msg.salesReport} />
                        )}

                        {msg.role === 'assistant' && (
                          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {Array.isArray(msg.toolActivity) &&
                                msg.toolActivity.map((act, idx) => (
                                  <span
                                    key={idx}
                                    title={act.summary}
                                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                      act.status === 'rejected'
                                        ? 'bg-amber-100 text-amber-800'
                                        : 'bg-teal-100/80 text-teal-900'
                                    }`}
                                  >
                                    <Wrench className="h-2.5 w-2.5" aria-hidden="true" />
                                    {act.tool}
                                  </span>
                                ))}
                            </div>

                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  isThisSpeaking
                                    ? stopSpeaking()
                                    : speakMessage(msg.text, msg.id)
                                }
                                aria-label={
                                  isThisSpeaking
                                    ? t('बोलना रोकें', 'Stop speaking')
                                    : t('जवाब सुनें', 'Speak response')
                                }
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors ${
                                  isThisSpeaking
                                    ? 'border-red-200 bg-red-50 text-red-700'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                {isThisSpeaking ? (
                                  <>
                                    <Square className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                                    <span>{t('रोकें', 'Stop')}</span>
                                  </>
                                ) : (
                                  <>
                                    <Volume2 className="h-3 w-3" aria-hidden="true" />
                                    <span>{t('सुनें', 'Replay')}</span>
                                  </>
                                )}
                              </button>
                              <span className="text-[10px] text-slate-400">{msg.timestamp}</span>
                            </div>
                          </div>
                        )}

                        {msg.role === 'user' && (
                          <p className="mt-1 text-right text-[10px] text-teal-100">{msg.timestamp}</p>
                        )}
                      </div>
                    </div>
                  );
                })}

                {isSending && (
                  <div className="flex justify-start">
                    <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-sm border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-700" aria-hidden="true" />
                      <span>
                        {t(
                          'Gemini आपका डेटाबेस जाँच रहा है...',
                          'Gemini is checking your sales data...'
                        )}
                      </span>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Error Banner with Retry */}
          {errorState && (
            <div className="mx-4 mb-3 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <div>
                  <p className="font-medium">{errorState.message}</p>
                  {errorState.details?.setupHint && (
                    <p className="mt-0.5 text-[11px] text-red-700">{errorState.details.setupHint}</p>
                  )}
                  {errorState.details?.suggestion && (
                    <p className="mt-0.5 text-[11px] text-red-700">{errorState.details.suggestion}</p>
                  )}
                </div>
              </div>
              {lastFailedMessage && (
                <button
                  type="button"
                  onClick={handleRetry}
                  disabled={isSending}
                  className="shrink-0 self-start rounded-md border border-red-300 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100 sm:self-center"
                >
                  {t('पुनः प्रयास करें', 'Retry')}
                </button>
              )}
            </div>
          )}

          {/* Quick Sales Questions Bar (always accessible during chat) */}
          {messages.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto border-t border-slate-100 px-3 py-2 sm:px-4">
              {QUICK_SALES_QUESTIONS.map((item) => (
                <button
                  key={item.labelEn}
                  type="button"
                  disabled={isSending}
                  onClick={() => handleQuickQuestion(item.query)}
                  className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-300 hover:text-teal-800 disabled:opacity-60"
                >
                  {t(item.labelHi, item.labelEn)}
                </button>
              ))}
            </div>
          )}

          {/* Input Bar */}
          <div className="border-t border-slate-200 p-3 sm:p-4">
            {voiceNotice && (
              <p className="mb-2 text-xs text-amber-700" role="status">
                {voiceNotice}
              </p>
            )}
            <form onSubmit={handleSubmit} className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMic}
                aria-label={t('हिंदी में बोलें', 'Voice input')}
                title={
                  speechSupported
                    ? t('बोलने के लिए दबाएँ (hi-IN)', 'Click to speak (hi-IN)')
                    : t('इस ब्राउज़र में वॉयस उपलब्ध नहीं', 'Voice input unsupported in this browser')
                }
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                  isListening
                    ? 'border-red-300 bg-red-50 text-red-600'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              <input
                ref={inputRef}
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={t(
                  'पूछें: "Aaj ki total sale kitni hui?" या माइक से बोलें...',
                  'Ask: "Aaj ki total sale kitni hui?" or use mic...'
                )}
                className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
              />

              <button
                type="submit"
                disabled={!inputText.trim() || isSending}
                className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 text-sm font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                {isSending ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Send className="h-4 w-4" aria-hidden="true" />
                )}
                <span className="hidden sm:inline">{t('भेजें', 'Send')}</span>
              </button>
            </form>
          </div>
        </section>

        {/* Transaction Preview & Approval Panel */}
        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
            <div className="flex items-center gap-2">
              <ReceiptText className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">
                {t('लेनदेन प्रीव्यू क्षेत्र', 'Transaction Preview')}
              </h2>
            </div>
            {previewStatusBadge()}
          </div>

          {previewNotice && (
            <div
              role="status"
              className={`mb-4 rounded-lg border p-3 text-xs font-medium ${
                proposalState === 'confirmed'
                  ? 'border-teal-200 bg-teal-50 text-teal-900'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              {previewNotice}
            </div>
          )}

          {proposal ? (
            <div>
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {proposal.type === 'sale'
                      ? t('बिक्री प्रस्ताव (Sale Draft)', 'Sale Proposal (Preview)')
                      : t('खर्च प्रस्ताव (Expense Draft)', 'Expense Proposal (Preview)')}
                  </span>
                  <StatusBadge variant="neutral">{proposal.paymentMode}</StatusBadge>
                </div>

                {proposal.type === 'sale' ? (
                  <div className="mt-3 space-y-3">
                    {proposal.customerName && (
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-500">{t('ग्राहक', 'Customer')}</span>
                        <span className="font-medium text-slate-800">{proposal.customerName}</span>
                      </div>
                    )}

                    <ul className="divide-y divide-slate-200/80">
                      {proposal.items.map((item) => (
                        <li key={item.productId} className="py-2.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-slate-900">{item.productName}</p>
                              <p className="mt-0.5 text-slate-600 tabular-nums">
                                {item.quantity} {item.unit} × {formatCurrency(item.unitPrice)}
                                {item.isCustomPrice && (
                                  <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                    {t('कस्टम रेट', 'Custom Rate')} (Catalog:{' '}
                                    {formatCurrency(item.catalogSellingPrice)})
                                  </span>
                                )}
                              </p>
                              <p className="mt-0.5 text-[11px] text-slate-500">
                                {t('मंजूरी के बाद स्टॉक:', 'Stock after approval:')}{' '}
                                <span className="font-medium text-slate-700">
                                  {item.stockAfterApproval} {item.unit}
                                </span>{' '}
                                ({t('अभी:', 'Current:')} {item.stockBefore})
                              </p>
                            </div>
                            <span className="shrink-0 font-bold text-slate-900 tabular-nums">
                              {formatCurrency(item.lineTotal)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>

                    <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-sm font-bold text-slate-900">
                      <span>{t('कुल राशि', 'Total Amount')}</span>
                      <span className="tabular-nums">{formatCurrency(proposal.totalAmount)}</span>
                    </div>
                  </div>
                ) : (
                  <dl className="mt-3 space-y-2.5 text-xs">
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-500">{t('विवरण', 'Description')}</dt>
                      <dd className="font-semibold text-slate-900">{proposal.title}</dd>
                    </div>
                    <div className="flex items-center justify-between">
                      <dt className="text-slate-500">{t('श्रेणी', 'Category')}</dt>
                      <dd className="font-medium text-slate-800">{proposal.category}</dd>
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-200 pt-2.5 text-sm font-bold text-slate-900">
                      <dt>{t('कुल खर्च', 'Expense Total')}</dt>
                      <dd className="tabular-nums">{formatCurrency(proposal.totalAmount)}</dd>
                    </div>
                  </dl>
                )}
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleCancelProposal}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('रद्द करें', 'Cancel')}</span>
                </button>
                <button
                  type="button"
                  onClick={handleConfirmProposal}
                  disabled={proposalState === 'confirmed'}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:bg-teal-600/70"
                >
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {proposalState === 'confirmed'
                      ? t('प्रीव्यू कन्फर्म', 'Confirmed')
                      : t('कन्फर्म करें', 'Confirm Preview')}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-4">
                <p className="text-xs font-medium text-slate-700">
                  {t(
                    'बिक्री या खर्च कमांड भेजने पर यहाँ जाँच और पुष्टि के लिए प्रीव्यू दिखेगा, और बिक्री रिपोर्ट चैट में कार्ड के रूप में दिखेगी:',
                    'Sale/expense drafts appear here for confirmation, while live sales reports render as cards inside the chat:'
                  )}
                </p>

                <dl className="mt-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                    <dt className="text-slate-500">{t('प्रकार (Type)', 'Action Type')}</dt>
                    <dd className="font-medium text-slate-400">—</dd>
                  </div>
                  <div className="flex items-center justify-between border-b border-slate-200/80 pb-2">
                    <dt className="text-slate-500">{t('आइटम व मात्रा', 'Items & Quantity')}</dt>
                    <dd className="font-medium text-slate-400">—</dd>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <dt className="font-semibold text-slate-700">{t('कुल राशि', 'Total Amount')}</dt>
                    <dd className="font-semibold text-slate-400">₹0</dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled
                  className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-xs font-medium text-slate-400 cursor-not-allowed"
                >
                  {t('रद्द करें', 'Cancel')}
                </button>
                <button
                  type="button"
                  disabled
                  className="rounded-lg bg-slate-200 px-3 py-2 text-xs font-medium text-slate-500 cursor-not-allowed"
                >
                  {t('कन्फर्म करें', 'Confirm Preview')}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
