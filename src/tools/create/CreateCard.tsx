import { useState, useEffect, useRef, type ChangeEvent } from 'react';
import { jsPDF } from 'jspdf';
import { Download, Upload, X } from 'lucide-react';
import { downloadDataUrl } from '../../utils/browser';

type OccasionId = 'birthday' | 'thank-you' | 'congratulations' | 'christmas' | 'holiday';
type CardOrientation = 'landscape' | 'portrait' | 'square';
type FrameStyle = 'classic' | 'double' | 'minimal' | 'corner-dots';
type FontStyle = 'display' | 'serif' | 'sans';

interface OccasionTemplate {
  label: string;
  headline: string;
  subtitle: string;
  message: string;
  sender: string;
  bg: string;
  accent: string;
  text: string;
  frame: FrameStyle;
  font: FontStyle;
}

const TEMPLATES: Record<OccasionId, OccasionTemplate> = {
  birthday: {
    label: 'Birthday',
    headline: 'Happy Birthday!',
    subtitle: 'Wishing you a joyful year ahead',
    message: 'May your day be filled with laughter, warm moments, and everything you love most.',
    sender: 'With warmest wishes, Quang',
    bg: '#fffbeb',
    accent: '#b45309',
    text: '#1e293b',
    frame: 'double',
    font: 'serif',
  },
  'thank-you': {
    label: 'Thank You',
    headline: 'Thank You',
    subtitle: 'For your kindness and support',
    message: 'I truly appreciate your thoughtful gesture and the time you shared. It meant so much!',
    sender: 'Sincerely, Your Friend',
    bg: '#f8fafc',
    accent: '#1e3a5f',
    text: '#0f172a',
    frame: 'classic',
    font: 'serif',
  },
  congratulations: {
    label: 'Congratulations',
    headline: 'Congratulations!',
    subtitle: 'Well deserved success',
    message: 'Your dedication and hard work have truly paid off. Wishing you continued milestones ahead.',
    sender: 'Cheers & Best Regards',
    bg: '#ecfdf5',
    accent: '#047857',
    text: '#064e3b',
    frame: 'double',
    font: 'display',
  },
  christmas: {
    label: 'Christmas',
    headline: 'Merry Christmas',
    subtitle: 'Season of peace and joy',
    message: 'Wishing you and your family a cozy holiday season wrapped in love, peace, and happiness.',
    sender: 'Warm Holiday Wishes',
    bg: '#fef2f2',
    accent: '#991b1b',
    text: '#1f2937',
    frame: 'corner-dots',
    font: 'serif',
  },
  holiday: {
    label: 'Holiday',
    headline: 'Happy Holidays',
    subtitle: 'Sending warm seasonal cheer',
    message: 'Here is to bright memories, restful days, and exciting adventures in the new year.',
    sender: 'Best Wishes Always',
    bg: '#eff6ff',
    accent: '#1d4ed8',
    text: '#0f172a',
    frame: 'minimal',
    font: 'display',
  },
};

const DIMENSIONS: Record<CardOrientation, { label: string; w: number; h: number }> = {
  landscape: { label: 'Landscape (1400×1000)', w: 1400, h: 1000 },
  portrait: { label: 'Portrait (1000×1400)', w: 1000, h: 1400 },
  square: { label: 'Square (1200×1200)', w: 1200, h: 1200 },
};

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export default function CreateCard() {
  const [occasion, setOccasion] = useState<OccasionId>('birthday');
  const [orientation, setOrientation] = useState<CardOrientation>('landscape');
  const [headline, setHeadline] = useState(TEMPLATES.birthday.headline);
  const [subtitle, setSubtitle] = useState(TEMPLATES.birthday.subtitle);
  const [message, setMessage] = useState(TEMPLATES.birthday.message);
  const [sender, setSender] = useState(TEMPLATES.birthday.sender);
  const [bgColor, setBgColor] = useState(TEMPLATES.birthday.bg);
  const [accentColor, setAccentColor] = useState(TEMPLATES.birthday.accent);
  const [textColor, setTextColor] = useState(TEMPLATES.birthday.text);
  const [frame, setFrame] = useState<FrameStyle>(TEMPLATES.birthday.frame);
  const [font, setFont] = useState<FontStyle>(TEMPLATES.birthday.font);
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const applyTemplate = (id: OccasionId) => {
    const tpl = TEMPLATES[id];
    setOccasion(id);
    setHeadline(tpl.headline);
    setSubtitle(tpl.subtitle);
    setMessage(tpl.message);
    setSender(tpl.sender);
    setBgColor(tpl.bg);
    setAccentColor(tpl.accent);
    setTextColor(tpl.text);
    setFrame(tpl.frame);
    setFont(tpl.font);
  };

  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

  const handlePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    const url = URL.createObjectURL(file);
    setPhotoUrl(url);
    const img = new Image();
    img.onload = () => setPhotoImg(img);
    img.src = url;
    e.target.value = '';
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = DIMENSIONS[orientation];
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, w, h);

    // Subtle soft accent wash
    const grad = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.1, w / 2, h / 2, Math.max(w, h) * 0.7);
    grad.addColorStop(0, '#ffffff44');
    grad.addColorStop(1, `${accentColor}12`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Frame
    ctx.save();
    ctx.strokeStyle = accentColor;
    if (frame === 'classic') {
      ctx.lineWidth = 6;
      ctx.strokeRect(48, 48, w - 96, h - 96);
    } else if (frame === 'double') {
      ctx.lineWidth = 5;
      ctx.strokeRect(44, 44, w - 88, h - 88);
      ctx.lineWidth = 2;
      ctx.strokeRect(60, 60, w - 120, h - 120);
    } else if (frame === 'corner-dots') {
      ctx.lineWidth = 3;
      ctx.strokeRect(52, 52, w - 104, h - 104);
      ctx.fillStyle = accentColor;
      const corners = [
        [52, 52],
        [w - 52, 52],
        [52, h - 52],
        [w - 52, h - 52],
      ];
      corners.forEach(([cx, cy]) => {
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (frame === 'minimal') {
      ctx.fillStyle = accentColor;
      ctx.fillRect(0, 0, w, 18);
      ctx.fillRect(0, h - 18, w, 18);
    }
    ctx.restore();

    const headingFont =
      font === 'serif'
        ? 'Georgia, "Times New Roman", serif'
        : font === 'display'
        ? '"Plus Jakarta Sans", "DM Sans", sans-serif'
        : '"DM Sans", system-ui, sans-serif';
    const bodyFont =
      font === 'serif' ? 'Georgia, "Times New Roman", serif' : '"DM Sans", system-ui, sans-serif';

    const cx = w / 2;
    let curY = photoImg ? h * 0.14 : h * 0.25;

    // Optional uploaded photo in circular/rounded frame
    if (photoImg) {
      const box = Math.min(w, h) * 0.28;
      const px = cx - box / 2;
      const py = curY;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, py + box / 2, box / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      const sc = Math.max(box / photoImg.width, box / photoImg.height);
      const dw = photoImg.width * sc;
      const dh = photoImg.height * sc;
      ctx.drawImage(photoImg, cx - dw / 2, py + box / 2 - dh / 2, dw, dh);
      ctx.restore();

      ctx.strokeStyle = accentColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, py + box / 2, box / 2 + 4, 0, Math.PI * 2);
      ctx.stroke();

      curY += box + 56;
    }

    // Small decorative diamond
    ctx.fillStyle = accentColor;
    ctx.save();
    ctx.translate(cx, curY);
    ctx.rotate(Math.PI / 4);
    ctx.fillRect(-7, -7, 14, 14);
    ctx.restore();
    curY += 54;

    // Headline
    ctx.fillStyle = accentColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titleSize = Math.round(Math.min(w, h) * 0.088);
    ctx.font = `700 ${titleSize}px ${headingFont}`;
    const hLines = wrapCanvasText(ctx, headline || 'Greeting Card', w - 220);
    hLines.forEach((l) => {
      ctx.fillText(l, cx, curY);
      curY += titleSize * 1.12;
    });

    // Subtitle
    if (subtitle.trim()) {
      curY += 8;
      ctx.fillStyle = textColor;
      ctx.globalAlpha = 0.72;
      ctx.font = `500 ${Math.round(Math.min(w, h) * 0.032)}px ${bodyFont}`;
      ctx.fillText(subtitle, cx, curY);
      ctx.globalAlpha = 1;
      curY += 46;
    }

    // Divider line
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 90, curY);
    ctx.lineTo(cx + 90, curY);
    ctx.stroke();
    ctx.globalAlpha = 1;
    curY += 50;

    // Message
    const msgSize = Math.round(Math.min(w, h) * 0.033);
    ctx.fillStyle = textColor;
    ctx.font = `400 ${msgSize}px ${bodyFont}`;
    const mLines = wrapCanvasText(ctx, message, w - 260);
    mLines.slice(0, 6).forEach((l) => {
      ctx.fillText(l, cx, curY);
      curY += msgSize * 1.5;
    });

    // Sender
    if (sender.trim()) {
      ctx.fillStyle = accentColor;
      ctx.font = `italic 600 ${Math.round(Math.min(w, h) * 0.034)}px ${headingFont}`;
      ctx.fillText(sender, cx, Math.min(h - 115, curY + 46));
    }
  }, [orientation, headline, subtitle, message, sender, bgColor, accentColor, textColor, frame, font, photoImg]);

  const exportImg = (format: 'png' | 'jpeg') => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    downloadDataUrl(
      `greeting-card-${occasion}.${format === 'jpeg' ? 'jpg' : 'png'}`,
      canvas.toDataURL(`image/${format}`, 0.94)
    );
  };

  const exportPdf = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = DIMENSIONS[orientation];
    const pdf = new jsPDF({
      orientation: w >= h ? 'landscape' : 'portrait',
      unit: 'px',
      format: [w, h],
    });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.94), 'JPEG', 0, 0, w, h);
    pdf.save(`greeting-card-${occasion}.pdf`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-4">
        <div className="space-y-2">
          <span className="block text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            Occasion Template
          </span>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(TEMPLATES) as OccasionId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => applyTemplate(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer transition-colors ${
                  occasion === id
                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {TEMPLATES[id].label}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          Headline
          <input
            type="text"
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          />
        </label>

        <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          Subtitle
          <input
            type="text"
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          />
        </label>

        <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          Message
          <textarea
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          />
        </label>

        <label className="block space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
          Sender
          <input
            type="text"
            value={sender}
            onChange={(e) => setSender(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          />
        </label>

        <div className="grid grid-cols-3 gap-2">
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Orientation
            <select
              value={orientation}
              onChange={(e) => setOrientation(e.target.value as CardOrientation)}
              className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              <option value="landscape">Landscape</option>
              <option value="portrait">Portrait</option>
              <option value="square">Square</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Frame
            <select
              value={frame}
              onChange={(e) => setFrame(e.target.value as FrameStyle)}
              className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              <option value="double">Double</option>
              <option value="classic">Classic</option>
              <option value="corner-dots">Corner Dots</option>
              <option value="minimal">Minimal</option>
            </select>
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Font
            <select
              value={font}
              onChange={(e) => setFont(e.target.value as FontStyle)}
              className="w-full px-2 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs"
            >
              <option value="serif">Serif</option>
              <option value="display">Display</option>
              <option value="sans">Sans</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Background
            <input
              type="color"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
              className="w-full h-9 rounded cursor-pointer border border-slate-200 dark:border-slate-700"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Accent
            <input
              type="color"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
              className="w-full h-9 rounded cursor-pointer border border-slate-200 dark:border-slate-700"
            />
          </label>
          <label className="space-y-1 text-xs font-medium text-slate-600 dark:text-slate-400">
            Text
            <input
              type="color"
              value={textColor}
              onChange={(e) => setTextColor(e.target.value)}
              className="w-full h-9 rounded cursor-pointer border border-slate-200 dark:border-slate-700"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
            <Upload className="w-3.5 h-3.5" />
            {photoImg ? 'Replace Photo' : 'Add Photo (Optional)'}
            <input type="file" accept="image/*" onChange={handlePhoto} className="hidden" />
          </label>
          {photoImg && (
            <button
              type="button"
              onClick={() => {
                if (photoUrl) URL.revokeObjectURL(photoUrl);
                setPhotoUrl('');
                setPhotoImg(null);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Remove
            </button>
          )}
        </div>
      </div>

      <div className="lg:col-span-7 space-y-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/70 dark:bg-slate-950 flex items-center justify-center">
          <canvas
            ref={canvasRef}
            className="max-w-full max-h-[540px] w-auto h-auto rounded-lg shadow-sm bg-white"
          />
        </div>

        <div className="flex flex-wrap gap-2 justify-end">
          <button
            type="button"
            onClick={() => exportImg('png')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export PNG
          </button>
          <button
            type="button"
            onClick={() => exportImg('jpeg')}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export JPG
          </button>
          <button
            type="button"
            onClick={exportPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" /> Printable PDF
          </button>
        </div>
      </div>
    </div>
  );
}
