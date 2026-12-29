import { useState, useMemo, useRef, useEffect } from 'react';
import {
  NetActions,
  NetError,
  NetKvTable,
  NetNotice,
  netInputClass,
} from '../../components/network/NetworkPrimitives';

// ---------------- 38. URL Parser ----------------
export function UrlParserTool() {
  const [input, setInput] = useState('https://example.com:8443/search/tools?q=network+dns&page=2#results');
  const [submitError, setSubmitError] = useState('');
  const parsed = useMemo(() => {
    const raw = input.trim();
    if (!raw) return { url: null, params: [], error: '' };
    try {
      const u = new URL(raw);
      return {
        url: u,
        params: Array.from(u.searchParams.entries()),
        error: '',
      };
    } catch {
      return { url: null, params: [], error: 'Invalid URL. Include a valid scheme such as https:// or http://' };
    }
  }, [input]);

  const handleParse = () => {
    if (!input.trim()) setSubmitError('Enter a URL to parse.');
    else if (!parsed.url) setSubmitError(parsed.error);
    else setSubmitError('');
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">URL to Parse</label>
        <input
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setSubmitError('');
          }}
          onKeyDown={(e) => e.key === 'Enter' && handleParse()}
          placeholder="https://example.com/path?foo=bar#hash"
          className={`${netInputClass} font-mono`}
        />
      </div>
      <NetActions
        onRun={handleParse}
        runLabel="Parse URL"
        copyText={parsed.url ? JSON.stringify({ origin: parsed.url.origin, host: parsed.url.host, pathname: parsed.url.pathname, hash: parsed.url.hash, params: Object.fromEntries(parsed.params) }, null, 2) : undefined}
        onClear={() => {
          setInput('');
          setSubmitError('');
        }}
      />
      <NetError message={submitError || parsed.error} />
      {parsed.url && (parsed.url.username || parsed.url.password) && (
        <NetNotice>Warning: This URL contains embedded credentials (username/password). Avoid sharing it publicly.</NetNotice>
      )}
      {parsed.url && (
        <div className="space-y-5">
          <NetKvTable
            rows={[
              { label: 'Protocol', value: parsed.url.protocol, mono: true },
              { label: 'Origin', value: parsed.url.origin, mono: true },
              { label: 'Hostname', value: parsed.url.hostname, mono: true },
              { label: 'Port', value: parsed.url.port || '(default)', mono: true },
              { label: 'Path', value: parsed.url.pathname, mono: true },
              { label: 'Query String', value: parsed.url.search || '(none)', mono: true },
              { label: 'Hash / Fragment', value: parsed.url.hash || '(none)', mono: true },
            ]}
          />
          {parsed.params.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Query Parameters ({parsed.params.length})
              </h3>
              <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-xl">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-left text-xs text-slate-500">
                    <tr>
                      <th className="px-4 py-2 font-medium">Key</th>
                      <th className="px-4 py-2 font-medium">Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs sm:text-sm">
                    {parsed.params.map(([k, v], i) => (
                      <tr key={`${k}-${i}`}>
                        <td className="px-4 py-2 text-slate-900 dark:text-slate-100">{k}</td>
                        <td className="px-4 py-2 text-slate-600 dark:text-slate-300 break-all">{v}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------- 39. URL Encoder / Decoder ----------------
export function UrlEncoderDecoderTool() {
  const [input, setInput] = useState('https://example.com/search?q=hello world&lang=vi');
  const [mode, setMode] = useState<'component' | 'uri'>('component');
  const [action, setAction] = useState<'encode' | 'decode'>('encode');
  const [error, setError] = useState('');

  const decodedState = useMemo(() => {
    if (!input) return { value: '', error: '' };
    try {
      if (action === 'encode') {
        return {
          value: mode === 'component' ? encodeURIComponent(input) : encodeURI(input),
          error: '',
        };
      }
      return {
        value: mode === 'component' ? decodeURIComponent(input) : decodeURI(input),
        error: '',
      };
    } catch {
      return {
        value: '',
        error: 'Malformed percent-encoded sequence. Check for incomplete or stray % characters.',
      };
    }
  }, [input, mode, action]);

  const handleRun = () => {
    if (!input) setError('Enter text or a URL to process.');
    else setError(decodedState.error);
  };

  const handleSwap = () => {
    if (!decodedState.value) return;
    setInput(decodedState.value);
    setAction((prev) => (prev === 'encode' ? 'decode' : 'encode'));
    setError('');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          {(['encode', 'decode'] as const).map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => {
                setAction(a);
                setError('');
              }}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize cursor-pointer ${
                action === a ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {a}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => {
              setMode('component');
              setError('');
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              mode === 'component' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Component
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('uri');
              setError('');
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              mode === 'uri' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Full URI
          </button>
        </div>
        <button
          type="button"
          onClick={handleSwap}
          disabled={!decodedState.value}
          className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
        >
          Swap ⇄
        </button>
      </div>

      <div className="space-y-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Input</label>
        <textarea
          rows={4}
          value={input}
          onChange={(e) => {
            setInput(e.target.value);
            setError('');
          }}
          placeholder="Paste text, query parameters, or a percent-encoded URL..."
          className={`${netInputClass} font-mono`}
        />
      </div>
      <NetActions
        onRun={handleRun}
        runLabel={action === 'encode' ? 'Encode' : 'Decode'}
        copyText={decodedState.value}
        onClear={() => {
          setInput('');
          setError('');
        }}
      />
      <NetError message={error || decodedState.error} />
      <div className="space-y-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">Output</label>
        <textarea readOnly rows={4} value={decodedState.value} className={`${netInputClass} font-mono`} />
      </div>
    </div>
  );
}

// ---------------- 40. User Agent Parser ----------------
export function parseUserAgent(ua: string) {
  const s = ua.trim();
  const browser =
    /Edg\/([\d.]+)/.exec(s) ? `Microsoft Edge ${/Edg\/([\d.]+)/.exec(s)![1]}` :
    /OPR\/([\d.]+)/.exec(s) ? `Opera ${/OPR\/([\d.]+)/.exec(s)![1]}` :
    /Firefox\/([\d.]+)/.exec(s) ? `Firefox ${/Firefox\/([\d.]+)/.exec(s)![1]}` :
    /Chrome\/([\d.]+)/.exec(s) ? `Chrome ${/Chrome\/([\d.]+)/.exec(s)![1]}` :
    /Version\/([\d.]+).*Safari/.exec(s) ? `Safari ${/Version\/([\d.]+)/.exec(s)![1]}` :
    /curl\/([\d.]+)/i.exec(s) ? `cURL ${/curl\/([\d.]+)/i.exec(s)![1]}` :
    'Unknown';

  const engine =
    /Gecko\//.test(s) && /Firefox\//.test(s) ? 'Gecko' :
    /AppleWebKit\//.test(s) && /Chrome\//.test(s) ? 'Blink' :
    /AppleWebKit\//.test(s) ? 'WebKit' :
    /Trident\//.test(s) ? 'Trident' :
    'Unknown';

  const os =
    /Windows NT 10\.0/.test(s) ? 'Windows 10 / 11' :
    /Windows NT 6\.3/.test(s) ? 'Windows 8.1' :
    /Mac OS X ([\d_]+)/.exec(s) ? `macOS ${/Mac OS X ([\d_]+)/.exec(s)![1].replace(/_/g, '.')}` :
    /Android ([\d.]+)/.exec(s) ? `Android ${/Android ([\d.]+)/.exec(s)![1]}` :
    /iPhone OS ([\d_]+)/.exec(s) ? `iOS ${/iPhone OS ([\d_]+)/.exec(s)![1].replace(/_/g, '.')}` :
    /iPad.*OS ([\d_]+)/.exec(s) ? `iPadOS ${/iPad.*OS ([\d_]+)/.exec(s)![1].replace(/_/g, '.')}` :
    /Linux/.test(s) ? 'Linux' :
    'Unknown';

  const isBot = /bot|crawler|spider|slurp|bingpreview|facebookexternalhit|curl|wget/i.test(s);
  const isTablet = /iPad|Tablet/i.test(s);
  const isMobile = !isTablet && /Mobi|Android|iPhone/i.test(s);
  const device = isBot ? 'Bot / Crawler' : isTablet ? 'Tablet' : isMobile ? 'Mobile' : 'Desktop';

  return { browser, engine, os, device, isBot: isBot ? 'Yes' : 'No', isMobile: isMobile ? 'Yes' : 'No' };
}

const UA_PRESETS: Array<{ label: string; value: string }> = [
  {
    label: 'Safari iOS',
    value: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  },
  {
    label: 'Firefox Linux',
    value: 'Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0',
  },
  {
    label: 'Googlebot',
    value: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  },
];

export function UserAgentParserTool() {
  const [ua, setUa] = useState(() => (typeof navigator !== 'undefined' ? navigator.userAgent : ''));
  const hasInput = ua.trim().length > 0;
  const parsed = useMemo(() => (hasInput ? parseUserAgent(ua) : null), [ua, hasInput]);

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">User-Agent String</label>
          <div className="flex flex-wrap gap-1.5">
            {UA_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => setUa(p.value)}
                className="px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <textarea
          rows={3}
          value={ua}
          onChange={(e) => setUa(e.target.value)}
          placeholder="Paste any User-Agent string..."
          className={`${netInputClass} font-mono`}
        />
      </div>
      <NetActions
        onRun={() => setUa(typeof navigator !== 'undefined' ? navigator.userAgent : '')}
        runLabel="Use My Browser"
        copyText={parsed ? JSON.stringify(parsed, null, 2) : undefined}
        onClear={() => setUa('')}
      />
      {parsed ? (
        <NetKvTable
          rows={[
            { label: 'Browser', value: parsed.browser },
            { label: 'Rendering Engine', value: parsed.engine },
            { label: 'Operating System', value: parsed.os },
            { label: 'Device Type', value: parsed.device },
            { label: 'Mobile Flag', value: parsed.isMobile },
            { label: 'Bot / Crawler', value: parsed.isBot },
          ]}
        />
      ) : (
        <NetNotice>Paste a User-Agent string or click &ldquo;Use My Browser&rdquo; to parse browser, OS, engine, and device details.</NetNotice>
      )}
    </div>
  );
}

// ---------------- 36. WebSocket Tester ----------------
export function WebSocketTesterTool() {
  const [url, setUrl] = useState('wss://echo.websocket.events');
  const [message, setMessage] = useState('Hello QUANG TOOLBOX');
  const [status, setStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [error, setError] = useState('');
  const [logs, setLogs] = useState<Array<{ time: string; dir: 'in' | 'out' | 'sys'; text: string }>>([]);
  const wsRef = useRef<WebSocket | null>(null);

  const pushLog = (dir: 'in' | 'out' | 'sys', text: string) => {
    setLogs((prev) => [{ time: new Date().toLocaleTimeString(), dir, text }, ...prev].slice(0, 100));
  };

  const timeoutRef = useRef<number | null>(null);

  const clearConnectTimeout = () => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearConnectTimeout();
      wsRef.current?.close();
    };
  }, []);

  const connect = () => {
    setError('');
    const target = url.trim();
    let parsed: URL;
    try {
      parsed = new URL(target);
    } catch {
      setError('Enter a valid WebSocket URL such as wss://echo.websocket.events');
      return;
    }
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') {
      setError('WebSocket URL must start with ws:// or wss://');
      return;
    }
    if (typeof window !== 'undefined' && window.location.protocol === 'https:' && parsed.protocol === 'ws:') {
      setError('Browsers block insecure ws:// connections from HTTPS pages. Use wss:// instead.');
      return;
    }
    try {
      clearConnectTimeout();
      wsRef.current?.close();
      setStatus('connecting');
      const ws = new WebSocket(parsed.toString());
      wsRef.current = ws;
      timeoutRef.current = window.setTimeout(() => {
        if (ws.readyState === WebSocket.CONNECTING) {
          ws.close();
          setStatus('disconnected');
          setError('Connection timed out after 8 seconds.');
          pushLog('sys', 'Connection timed out');
        }
      }, 8000);
      ws.onopen = () => {
        clearConnectTimeout();
        setStatus('connected');
        pushLog('sys', `Connected to ${parsed.toString()}`);
      };
      ws.onmessage = (ev) => pushLog('in', typeof ev.data === 'string' ? ev.data : '[binary message]');
      ws.onerror = () => {
        clearConnectTimeout();
        setError('WebSocket connection error. Verify the endpoint supports ws:// or wss://.');
        pushLog('sys', 'Connection error');
      };
      ws.onclose = (ev) => {
        clearConnectTimeout();
        setStatus('disconnected');
        pushLog('sys', `Disconnected (code ${ev.code})`);
      };
    } catch (e) {
      clearConnectTimeout();
      setStatus('disconnected');
      setError(e instanceof Error ? e.message : 'Unable to open WebSocket.');
    }
  };

  const send = () => {
    if (!message.trim()) {
      setError('Enter a message before sending.');
      return;
    }
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      setError('');
      wsRef.current.send(message);
      pushLog('out', message);
    }
  };

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          WebSocket Endpoint ({status})
        </label>
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="wss://echo.websocket.events"
          className={`${netInputClass} font-mono`}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        {status === 'connected' ? (
          <>
            <button
              type="button"
              onClick={() => wsRef.current?.close()}
              className="px-4 py-2.5 rounded-lg bg-rose-600 text-white text-sm font-medium hover:bg-rose-500 cursor-pointer"
            >
              Disconnect
            </button>
            <button
              type="button"
              onClick={() => setLogs([])}
              className="px-3.5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Clear Logs
            </button>
          </>
        ) : (
          <NetActions
            loading={status === 'connecting'}
            onRun={connect}
            runLabel="Connect"
            onClear={() => setLogs([])}
          />
        )}
      </div>
      <NetError message={error} />
      <div className="flex gap-2">
        <input
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Message to send..."
          disabled={status !== 'connected'}
          className={netInputClass}
          onKeyDown={(e) => e.key === 'Enter' && send()}
        />
        <button
          type="button"
          onClick={send}
          disabled={status !== 'connected'}
          className="px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          Send
        </button>
      </div>
      <div className="border border-slate-200 dark:border-slate-800 rounded-xl bg-slate-50 dark:bg-slate-950 p-3 h-56 overflow-y-auto font-mono text-xs space-y-1.5">
        {logs.length === 0 ? (
          <div className="text-slate-400 py-8 text-center">No WebSocket messages yet.</div>
        ) : (
          logs.map((l, i) => (
            <div key={i} className="flex gap-2 break-all">
              <span className="text-slate-400 shrink-0">[{l.time}]</span>
              <span
                className={
                  l.dir === 'in'
                    ? 'text-emerald-600 dark:text-emerald-400 shrink-0'
                    : l.dir === 'out'
                    ? 'text-blue-600 dark:text-blue-400 shrink-0'
                    : 'text-slate-500 shrink-0'
                }
              >
                {l.dir === 'in' ? 'RECV' : l.dir === 'out' ? 'SENT' : 'INFO'}
              </span>
              <span className="text-slate-800 dark:text-slate-200">{l.text}</span>
            </div>
          ))
        )}
      </div>
      <NetNotice>
        WebSocket connections run directly from your browser. Public echo servers may occasionally be offline or rate-limited.
      </NetNotice>
    </div>
  );
}
