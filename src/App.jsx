import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Bot,
  Menu,
  MessageSquarePlus,
  MoreHorizontal,
  Moon,
  PanelLeftClose,
  Plus,
  Send,
  Settings,
  Sun,
  Trash2,
  User,
  X
} from 'lucide-react';
import './App.css';

const CHAT_STORAGE_KEY = 'campus-guide-chats';
const ACTIVE_CHAT_STORAGE_KEY = 'campus-guide-active-chat';
const INSTRUCTION_STORAGE_KEY = 'campus-guide-instruction';
const PDF_REFERENCE_STORAGE_KEY = 'campus-guide-use-pdf-reference';
const DARK_MODE_STORAGE_KEY = 'campus-guide-dark-mode';
const EMPTY_MESSAGES = [];
const WELCOME_MESSAGE = {
  role: 'model',
  text: 'Hi! How can I help you today?'
};

function createChat() {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    title: 'New chat',
    messages: [{ ...WELCOME_MESSAGE }],
    updatedAt: Date.now()
  };
}

function loadChatState() {
  try {
    const storedChats = JSON.parse(localStorage.getItem(CHAT_STORAGE_KEY) || '[]');
    const chats = Array.isArray(storedChats)
      ? storedChats.filter((chat) =>
        chat &&
        typeof chat.id === 'string' &&
        typeof chat.title === 'string' &&
        Array.isArray(chat.messages) &&
        chat.messages.every((message) =>
          message &&
          ['user', 'model'].includes(message.role) &&
          typeof message.text === 'string'
        )
      )
      : [];
    const availableChats = chats.length ? chats : [createChat()];
    const savedActiveId = localStorage.getItem(ACTIVE_CHAT_STORAGE_KEY);

    return {
      chats: availableChats,
      activeChatId: availableChats.some((chat) => chat.id === savedActiveId)
        ? savedActiveId
        : availableChats[0].id
    };
  } catch {
    const chat = createChat();
    return { chats: [chat], activeChatId: chat.id };
  }
}

function chatTitle(messages) {
  const firstUserMessage = messages.find((message) => message.role === 'user')?.text;
  if (!firstUserMessage) return 'New chat';
  return firstUserMessage.length > 38
    ? `${firstUserMessage.slice(0, 38).trimEnd()}…`
    : firstUserMessage;
}

export default function CampusChatbot() {
  const [chatState, setChatState] = useState(loadChatState);
  const [instruction, setInstruction] = useState(() => (
    localStorage.getItem(INSTRUCTION_STORAGE_KEY) === 'knowledge-base'
      ? 'knowledge-base'
      : 'system'
  ));
  const [usePdfReference, setUsePdfReference] = useState(
    () => localStorage.getItem(PDF_REFERENCE_STORAGE_KEY) !== 'false'
  );
  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem(DARK_MODE_STORAGE_KEY) === 'true'
  );
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => window.innerWidth > 760);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [loadingChatIds, setLoadingChatIds] = useState([]);
  const [input, setInput] = useState('');
  const [error, setError] = useState(null);
  const [openMenuChatId, setOpenMenuChatId] = useState(null);
  const messagesEndRef = useRef(null);
  const historyMenuRef = useRef(null);

  const { chats, activeChatId } = chatState;
  const activeChat = chats.find((chat) => chat.id === activeChatId) || chats[0];
  const messages = activeChat?.messages || EMPTY_MESSAGES;
  const isLoading = loadingChatIds.includes(activeChatId);

  useEffect(() => {
    localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(chats));
    localStorage.setItem(ACTIVE_CHAT_STORAGE_KEY, activeChatId);
  }, [chats, activeChatId]);

  useEffect(() => {
    localStorage.setItem(INSTRUCTION_STORAGE_KEY, instruction);
  }, [instruction]);

  useEffect(() => {
    localStorage.setItem(PDF_REFERENCE_STORAGE_KEY, String(usePdfReference));
  }, [usePdfReference]);

  useEffect(() => {
    localStorage.setItem(DARK_MODE_STORAGE_KEY, String(darkMode));
  }, [darkMode]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView();
  }, [messages, isLoading]);

  useEffect(() => {
    if (!openMenuChatId) return undefined;

    const closeMenu = (event) => {
      if (!historyMenuRef.current?.contains(event.target)) {
        setOpenMenuChatId(null);
      }
    };
    const handleMenuKeyDown = (event) => {
      if (event.key === 'Escape') setOpenMenuChatId(null);
    };

    document.addEventListener('pointerdown', closeMenu);
    document.addEventListener('keydown', handleMenuKeyDown);
    return () => {
      document.removeEventListener('pointerdown', closeMenu);
      document.removeEventListener('keydown', handleMenuKeyDown);
    };
  }, [openMenuChatId]);

  const updateChatMessages = (chatId, update) => {
    setChatState((previous) => ({
      ...previous,
      chats: previous.chats.map((chat) => {
        if (chat.id !== chatId) return chat;
        const nextMessages = typeof update === 'function'
          ? update(chat.messages)
          : update;
        return {
          ...chat,
          messages: nextMessages,
          title: chatTitle(nextMessages),
          updatedAt: Date.now()
        };
      })
    }));
  };

  const startNewChat = () => {
    const chat = createChat();
    setChatState((previous) => ({
      chats: [chat, ...previous.chats],
      activeChatId: chat.id
    }));
    setInput('');
    setError(null);
  };

  const selectChat = (chatId) => {
    setChatState((previous) => ({ ...previous, activeChatId: chatId }));
    setInput('');
    setError(null);
    setOpenMenuChatId(null);
    setIsSidebarOpen(false);
  };

  const deleteChat = (chatId) => {
    const replacementChat = createChat();
    setChatState((previous) => {
      const remainingChats = previous.chats.filter((chat) => chat.id !== chatId);
      if (remainingChats.length === 0) {
        return { chats: [replacementChat], activeChatId: replacementChat.id };
      }

      const activeId = previous.activeChatId === chatId
        ? [...remainingChats].sort((first, second) => second.updatedAt - first.updatedAt)[0].id
        : previous.activeChatId;
      return { chats: remainingChats, activeChatId: activeId };
    });
    setOpenMenuChatId(null);
    setInput('');
    setError(null);
  };

  const handleSend = async (customText) => {
    const textToSend = (customText ?? input).trim();
    if (!textToSend || loadingChatIds.includes(activeChatId)) return;

    const chatId = activeChatId;
    const currentMessages = activeChat?.messages || [];
    const newMessages = [...currentMessages, { role: 'user', text: textToSend }];
    updateChatMessages(chatId, newMessages);
    setInput('');
    setError(null);
    setLoadingChatIds((previous) => [...previous, chatId]);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToSend,
          history: currentMessages.slice(1),
          instruction,
          usePdfReference
        })
      });

      if (!response.ok) {
        const responseText = await response.text();
        let data;
        try {
          data = responseText ? JSON.parse(responseText) : null;
        } catch {
          data = null;
        }
        throw new Error(
          data?.error ||
          `The backend returned HTTP ${response.status}. Make sure it is running with "npm run server".`
        );
      }

      if (response.headers.get('content-type')?.includes('application/json')) {
        const data = await response.json();
        if (typeof data.reply !== 'string' || !data.reply.trim()) {
          throw new Error(data.error || 'Gemini returned no text.');
        }
        updateChatMessages(chatId, (previous) => [
          ...previous,
          { role: 'model', text: data.reply.trim() }
        ]);
        return;
      }

      if (!response.body) {
        throw new Error('Streaming responses are not supported by this browser.');
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      let reply = '';
      const assistantIndex = newMessages.length;

      const processRecord = (line) => {
        if (!line.trim()) return;
        const record = JSON.parse(line);
        if (record.error) throw new Error(record.error);
        if (typeof record.text !== 'string') return;

        reply += record.text;
        updateChatMessages(chatId, (previous) => {
          const updated = [...previous];
          updated[assistantIndex] = { role: 'model', text: reply };
          return updated;
        });
      };

      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        lines.forEach(processRecord);
        if (done) break;
      }
      processRecord(buffer);
      if (!reply.trim()) {
        throw new Error('Gemini returned an empty response. Check the backend logs and try again.');
      }
    } catch (sendError) {
      setError(sendError.message || 'Something went wrong.');
    } finally {
      setLoadingChatIds((previous) => previous.filter((id) => id !== chatId));
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  return (
    <div className={`chat-app${darkMode ? ' dark-mode' : ''}`}>
      {isSidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close chat history"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      <aside className={`chat-sidebar${isSidebarOpen ? ' sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-mark"><Bot size={19} /></div>
          <span>CampusGuide</span>
          <button
            type="button"
            className="icon-button sidebar-hide-button"
            aria-label="Hide sidebar"
            onClick={() => setIsSidebarOpen(false)}
          >
            <PanelLeftClose size={18} />
          </button>
        </div>

        <button type="button" className="new-chat-button" onClick={startNewChat}>
          <Plus size={17} />
          <span>New chat</span>
        </button>

        <div className="history-heading">Recent</div>
        <nav className="chat-history" aria-label="Chat history">
          {[...chats]
            .sort((first, second) => second.updatedAt - first.updatedAt)
            .map((chat) => (
              <div className="history-item-wrap" key={chat.id}>
                <button
                  type="button"
                  className={`history-item${chat.id === activeChatId ? ' history-item-active' : ''}`}
                  onClick={() => selectChat(chat.id)}
                  title={chat.title}
                >
                  <span>{chat.title}</span>
                </button>
                <div
                  className="history-item-actions"
                  ref={openMenuChatId === chat.id ? historyMenuRef : null}
                >
                  <button
                    type="button"
                    className="icon-button history-menu-trigger"
                    aria-label={`Actions for ${chat.title}`}
                    aria-haspopup="menu"
                    aria-expanded={openMenuChatId === chat.id}
                    title="Chat actions"
                    onClick={() => setOpenMenuChatId((current) => (
                      current === chat.id ? null : chat.id
                    ))}
                  >
                    <MoreHorizontal size={18} />
                  </button>
                  {openMenuChatId === chat.id && (
                    <div className="history-item-menu" role="menu">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => deleteChat(chat.id)}
                      >
                        <Trash2 size={15} />
                        <span>Delete chat</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
        </nav>

        <button
          type="button"
          className="sidebar-settings-button"
          onClick={() => setIsSettingsOpen(true)}
        >
          <Settings size={17} />
          <span>Settings</span>
        </button>
      </aside>

      <div className="chat-main">
        <header className="chat-toolbar">
          <div className="toolbar-leading">
            {!isSidebarOpen && (
              <button
                type="button"
                className="icon-button"
                aria-label="Show chat history"
                onClick={() => setIsSidebarOpen(true)}
              >
                <Menu size={19} />
              </button>
            )}
            <div className="toolbar-title">
              <span>{activeChat?.title === 'New chat' ? 'CampusGuide AI' : activeChat?.title}</span>
              {usePdfReference && <small>PDF reference on</small>}
            </div>
          </div>
          <div className="toolbar-actions">
            <button
              type="button"
              className="icon-button"
              aria-label="Start a new chat"
              title="New chat"
              onClick={startNewChat}
            >
              <MessageSquarePlus size={18} />
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label="Open settings"
              onClick={() => setIsSettingsOpen(true)}
            >
              <Settings size={18} />
            </button>
          </div>
        </header>

        <main className="conversation">
          <div className="conversation-content">
            {messages.length === 1 && messages[0].role === 'model' ? (
              <div className="welcome-panel">
                <div className="welcome-mark"><Bot size={23} /></div>
                <h1>What can I help with?</h1>
                <p>
                  {usePdfReference
                    ? 'Ask about your campus PDF or anything else.'
                    : 'Ask me anything. PDF referencing is turned off.'}
                </p>
              </div>
            ) : (
              <div className="message-list">
                {messages.map((message, index) => (
                  <article
                    className={`message-row ${message.role === 'user' ? 'user-row' : 'assistant-row'}`}
                    key={`${activeChatId}-${index}`}
                  >
                    {message.role === 'model' && (
                      <div className="message-avatar assistant-avatar"><Bot size={17} /></div>
                    )}
                    <div className="message-content">
                      <div className="message-role">
                        {message.role === 'user' ? <User size={14} /> : 'CampusGuide'}
                        {message.role === 'user' && 'You'}
                      </div>
                      <div className="message-text">{message.text}</div>
                    </div>
                  </article>
                ))}
                {isLoading && (
                  <div className="message-row assistant-row">
                    <div className="message-avatar assistant-avatar"><Bot size={17} /></div>
                    <div className="message-content">
                      <div className="message-role">CampusGuide</div>
                      <div className="thinking-indicator" aria-label="Thinking">
                        <span /><span /><span />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {error && (
              <div className="chat-error" role="alert">
                <AlertCircle size={17} />
                <span>{error}</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>
        </main>

        <footer className="composer-area">
          <div className="composer">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              disabled={isLoading}
              placeholder="Message CampusGuide…"
              aria-label="Message CampusGuide"
              rows={1}
            />
            <button
              type="button"
              className="send-button"
              onClick={() => handleSend()}
              disabled={isLoading || !input.trim()}
              aria-label="Send message"
            >
              <Send size={17} />
            </button>
          </div>
          <p>CampusGuide can make mistakes. Check important information.</p>
        </footer>
      </div>

      {isSettingsOpen && (
        <div
          className="settings-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsSettingsOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
            className="settings-dialog"
          >
            <div className="settings-heading">
              <h2 id="settings-title">Settings</h2>
              <button
                type="button"
                className="icon-button"
                onClick={() => setIsSettingsOpen(false)}
                aria-label="Close settings"
              >
                <X size={18} />
              </button>
            </div>

            <label className="setting-row">
              <span className="setting-copy">
                <strong>Reference the PDF</strong>
                <small>
                  Automatically search the campus document when it may help answer a question.
                </small>
              </span>
              <input
                type="checkbox"
                checked={usePdfReference}
                disabled={isLoading}
                onChange={(event) => setUsePdfReference(event.target.checked)}
              />
            </label>

            <label className="setting-select">
              <span className="setting-copy">
                <strong>System instructions</strong>
                <small>Choose the assistant’s instruction set.</small>
              </span>
              <select
                value={instruction}
                disabled={isLoading}
                onChange={(event) => setInstruction(event.target.value)}
              >
                <option value="system">Built-in system prompt</option>
                <option value="knowledge-base">knowledge-base.txt</option>
              </select>
            </label>

            <button
              type="button"
              className="setting-row theme-setting"
              onClick={() => setDarkMode((previous) => !previous)}
              aria-pressed={darkMode}
            >
              <span className="setting-copy">
                <strong>Dark mode</strong>
                <small>Change the appearance of the chat.</small>
              </span>
              <span className="theme-choice">
                {darkMode ? <Moon size={16} /> : <Sun size={16} />}
                {darkMode ? 'On' : 'Off'}
              </span>
            </button>
          </section>
        </div>
      )}
    </div>
  );
}
