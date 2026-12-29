import { useState, useEffect, useRef, type ChangeEvent } from 'react';
import { jsPDF } from 'jspdf';
import { Download, Plus, Trash2, Upload, X } from 'lucide-react';
import { downloadDataUrl } from '../../utils/browser';

type Lang = 'en' | 'vi';
type TemplateId = 'classic' | 'modern' | 'minimal';

interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  period: string;
  details: string;
}

interface EducationItem {
  id: string;
  degree: string;
  school: string;
  period: string;
  details: string;
}

const LABELS: Record<Lang, Record<string, string>> = {
  en: {
    profile: 'Personal Info',
    fullName: 'Full Name',
    title: 'Job Title',
    email: 'Email',
    phone: 'Phone',
    location: 'Location',
    website: 'Website / LinkedIn',
    summary: 'Career Objective',
    experience: 'Work Experience',
    education: 'Education',
    skills: 'Skills (comma-separated)',
    certifications: 'Certifications (one per line)',
    addExp: 'Add Experience',
    addEdu: 'Add Education',
    role: 'Role / Position',
    company: 'Company',
    period: 'Period',
    details: 'Key Achievements',
    degree: 'Degree / Major',
    school: 'Institution',
    downloadPdf: 'Download CV (PDF)',
    downloadPng: 'Download PNG',
    skillsHeading: 'Skills',
    certHeading: 'Certifications',
    contactHeading: 'Contact',
    uploadPhoto: 'Upload Photo',
  },
  vi: {
    profile: 'Thông tin cá nhân',
    fullName: 'Họ và tên',
    title: 'Vị trí ứng tuyển',
    email: 'Email',
    phone: 'Số điện thoại',
    location: 'Địa chỉ',
    website: 'Website / LinkedIn',
    summary: 'Mục tiêu nghề nghiệp',
    experience: 'Kinh nghiệm làm việc',
    education: 'Học vấn',
    skills: 'Kỹ năng (ngăn cách bằng dấu phẩy)',
    certifications: 'Chứng chỉ (mỗi dòng một mục)',
    addExp: 'Thêm kinh nghiệm',
    addEdu: 'Thêm học vấn',
    role: 'Chức danh',
    company: 'Công ty',
    period: 'Thời gian',
    details: 'Mô tả / Thành tích',
    degree: 'Ngành học / Bằng cấp',
    school: 'Trường / Tổ chức',
    downloadPdf: 'Tải CV (PDF)',
    downloadPng: 'Tải PNG',
    skillsHeading: 'Kỹ năng',
    certHeading: 'Chứng chỉ',
    contactHeading: 'Liên hệ',
    uploadPhoto: 'Tải ảnh đại diện',
  },
};

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const result: string[] = [];
  const paragraphs = text.split('\n');
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let line = '';
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > maxW && line) {
        result.push(line);
        line = w;
      } else {
        line = test;
      }
    }
    if (line) result.push(line);
  }
  return result;
}

const A4_W = 1240;
const A4_H = 1754;

export default function CreateJobApplication() {
  const [lang, setLang] = useState<Lang>('en');
  const [template, setTemplate] = useState<TemplateId>('modern');
  const [accent, setAccent] = useState('#1e3a5f');

  const [fullName, setFullName] = useState('Nguyễn Minh Quang');
  const [jobTitle, setJobTitle] = useState('Senior Frontend Engineer');
  const [email, setEmail] = useState('quang.nguyen@example.com');
  const [phone, setPhone] = useState('+84 901 234 567');
  const [location, setLocation] = useState('Ho Chi Minh City, Vietnam');
  const [website, setWebsite] = useState('linkedin.com/in/quang-example');
  const [summary, setSummary] = useState(
    'Product-focused software engineer with 6+ years building fast, accessible web applications with React, TypeScript, and modern tooling.'
  );
  const [skills, setSkills] = useState('TypeScript, React, Next.js, Tailwind CSS, Node.js, Accessibility, UI Systems');
  const [certifications, setCertifications] = useState(
    'AWS Certified Cloud Practitioner (2024)\nMeta Front-End Developer Certificate (2023)'
  );
  const [experience, setExperience] = useState<ExperienceItem[]>([
    {
      id: 'e1',
      role: 'Senior Frontend Engineer',
      company: 'Atlas Digital Studio',
      period: '2022 – Present',
      details: 'Led redesign of the core SaaS dashboard, improving load performance by 42% and establishing a shared component system.',
    },
    {
      id: 'e2',
      role: 'Frontend Developer',
      company: 'BlueWave Tech',
      period: '2019 – 2022',
      details: 'Built responsive document and productivity tools used by over 80,000 monthly active users.',
    },
  ]);
  const [education, setEducation] = useState<EducationItem[]>([
    {
      id: 'ed1',
      degree: 'B.Sc. in Computer Science',
      school: 'Ho Chi Minh City University of Technology',
      period: '2015 – 2019',
      details: 'Graduated with Distinction · Focus on Human-Computer Interaction',
    },
  ]);
  const [photoImg, setPhotoImg] = useState<HTMLImageElement | null>(null);
  const [photoUrl, setPhotoUrl] = useState('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const t = LABELS[lang];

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
    canvas.width = A4_W;
    canvas.height = A4_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const fontBody = '"DM Sans", system-ui, -apple-system, sans-serif';
    const fontHead = '"Plus Jakarta Sans", "DM Sans", system-ui, sans-serif';

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, A4_W, A4_H);
    ctx.textBaseline = 'top';

    const drawAvatar = (cx: number, cy: number, r: number, ringColor?: string) => {
      if (!photoImg) return;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      const sc = Math.max((r * 2) / photoImg.width, (r * 2) / photoImg.height);
      const dw = photoImg.width * sc;
      const dh = photoImg.height * sc;
      ctx.drawImage(photoImg, cx - dw / 2, cy - dh / 2, dw, dh);
      ctx.restore();
      if (ringColor) {
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(cx, cy, r + 2, 0, Math.PI * 2);
        ctx.stroke();
      }
    };

    const drawSectionHeading = (text: string, x: number, y: number, w: number, color = accent) => {
      ctx.fillStyle = color;
      ctx.font = `700 22px ${fontHead}`;
      ctx.fillText(text.toUpperCase(), x, y);
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.25;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y + 32);
      ctx.lineTo(x + w, y + 32);
      ctx.stroke();
      ctx.globalAlpha = 1;
      return y + 48;
    };

    const skillList = skills.split(',').map((s) => s.trim()).filter(Boolean);
    const certList = certifications.split('\n').map((s) => s.trim()).filter(Boolean);
    const contactItems = [email, phone, location, website].filter((s) => s.trim());

    if (template === 'modern') {
      const sideW = 390;
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, sideW, A4_H);

      let sy = 76;
      if (photoImg) {
        drawAvatar(sideW / 2, sy + 84, 84, '#ffffff80');
        sy += 206;
      }

      // Sidebar Contact
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 20px ${fontHead}`;
      ctx.fillText(t.contactHeading.toUpperCase(), 44, sy);
      ctx.fillStyle = '#ffffff55';
      ctx.fillRect(44, sy + 30, sideW - 88, 2);
      sy += 48;

      ctx.fillStyle = '#f1f5f9';
      ctx.font = `400 18px ${fontBody}`;
      contactItems.forEach((line) => {
        wrapLines(ctx, line, sideW - 88).forEach((l) => {
          ctx.fillText(l, 44, sy);
          sy += 28;
        });
        sy += 6;
      });

      // Sidebar Skills
      if (skillList.length > 0) {
        sy += 34;
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 20px ${fontHead}`;
        ctx.fillText(t.skillsHeading.toUpperCase(), 44, sy);
        ctx.fillStyle = '#ffffff55';
        ctx.fillRect(44, sy + 30, sideW - 88, 2);
        sy += 48;
        ctx.fillStyle = '#f1f5f9';
        ctx.font = `400 18px ${fontBody}`;
        skillList.forEach((sk) => {
          ctx.fillText(`•  ${sk}`, 44, sy);
          sy += 30;
        });
      }

      // Sidebar Certifications
      if (certList.length > 0) {
        sy += 34;
        ctx.fillStyle = '#ffffff';
        ctx.font = `700 20px ${fontHead}`;
        ctx.fillText(t.certHeading.toUpperCase(), 44, sy);
        ctx.fillStyle = '#ffffff55';
        ctx.fillRect(44, sy + 30, sideW - 88, 2);
        sy += 48;
        ctx.fillStyle = '#f1f5f9';
        ctx.font = `400 17px ${fontBody}`;
        certList.forEach((c) => {
          wrapLines(ctx, c, sideW - 88).forEach((l) => {
            ctx.fillText(l, 44, sy);
            sy += 26;
          });
          sy += 10;
        });
      }

      // Main Column
      const mx = sideW + 64;
      const mw = A4_W - mx - 64;
      let my = 86;

      ctx.fillStyle = '#0f172a';
      ctx.font = `800 46px ${fontHead}`;
      wrapLines(ctx, fullName || 'Your Name', mw).forEach((l) => {
        ctx.fillText(l, mx, my);
        my += 56;
      });
      ctx.fillStyle = accent;
      ctx.font = `600 24px ${fontBody}`;
      ctx.fillText(jobTitle, mx, my + 2);
      my += 68;

      if (summary.trim()) {
        my = drawSectionHeading(t.summary, mx, my, mw);
        ctx.fillStyle = '#334155';
        ctx.font = `400 20px ${fontBody}`;
        wrapLines(ctx, summary, mw).forEach((l) => {
          ctx.fillText(l, mx, my);
          my += 31;
        });
        my += 36;
      }

      if (experience.length > 0) {
        my = drawSectionHeading(t.experience, mx, my, mw);
        experience.forEach((ex) => {
          ctx.fillStyle = '#0f172a';
          ctx.font = `700 22px ${fontHead}`;
          ctx.fillText(ex.role || t.role, mx, my);
          my += 30;
          ctx.fillStyle = accent;
          ctx.font = `600 18px ${fontBody}`;
          ctx.fillText(`${ex.company}${ex.period ? `  ·  ${ex.period}` : ''}`, mx, my);
          my += 30;
          if (ex.details.trim()) {
            ctx.fillStyle = '#475569';
            ctx.font = `400 18px ${fontBody}`;
            wrapLines(ctx, ex.details, mw).forEach((l) => {
              ctx.fillText(l, mx, my);
              my += 27;
            });
          }
          my += 28;
        });
        my += 16;
      }

      if (education.length > 0) {
        my = drawSectionHeading(t.education, mx, my, mw);
        education.forEach((ed) => {
          ctx.fillStyle = '#0f172a';
          ctx.font = `700 21px ${fontHead}`;
          ctx.fillText(ed.degree || t.degree, mx, my);
          my += 29;
          ctx.fillStyle = accent;
          ctx.font = `600 18px ${fontBody}`;
          ctx.fillText(`${ed.school}${ed.period ? `  ·  ${ed.period}` : ''}`, mx, my);
          my += 28;
          if (ed.details.trim()) {
            ctx.fillStyle = '#475569';
            ctx.font = `400 18px ${fontBody}`;
            wrapLines(ctx, ed.details, mw).forEach((l) => {
              ctx.fillText(l, mx, my);
              my += 27;
            });
          }
          my += 24;
        });
      }
    } else {
      // Classic & Minimal full-width layouts
      const padX = 86;
      const cw = A4_W - padX * 2;
      let y = 78;

      if (template === 'classic') {
        ctx.fillStyle = accent;
        ctx.fillRect(0, 0, A4_W, 18);
      }

      const textStartX = photoImg ? padX + 150 : padX;
      if (photoImg) {
        drawAvatar(padX + 58, y + 58, 58, template === 'classic' ? accent : '#cbd5e1');
      }

      ctx.fillStyle = '#0f172a';
      ctx.font = `800 46px ${fontHead}`;
      ctx.fillText(fullName || 'Your Name', textStartX, y);
      ctx.fillStyle = accent;
      ctx.font = `600 24px ${fontBody}`;
      ctx.fillText(jobTitle, textStartX, y + 56);
      ctx.fillStyle = '#475569';
      ctx.font = `400 17px ${fontBody}`;
      ctx.fillText(contactItems.join('   ·   '), textStartX, y + 94);
      y += 150;

      ctx.strokeStyle = template === 'classic' ? accent : '#e2e8f0';
      ctx.lineWidth = template === 'classic' ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(padX, y);
      ctx.lineTo(padX + cw, y);
      ctx.stroke();
      y += 40;

      if (summary.trim()) {
        y = drawSectionHeading(t.summary, padX, y, cw);
        ctx.fillStyle = '#334155';
        ctx.font = `400 20px ${fontBody}`;
        wrapLines(ctx, summary, cw).forEach((l) => {
          ctx.fillText(l, padX, y);
          y += 31;
        });
        y += 32;
      }

      if (experience.length > 0) {
        y = drawSectionHeading(t.experience, padX, y, cw);
        experience.forEach((ex) => {
          ctx.fillStyle = '#0f172a';
          ctx.font = `700 22px ${fontHead}`;
          ctx.fillText(ex.role || t.role, padX, y);
          ctx.fillStyle = '#64748b';
          ctx.font = `500 18px ${fontBody}`;
          ctx.textAlign = 'right';
          ctx.fillText(ex.period, padX + cw, y + 2);
          ctx.textAlign = 'left';
          y += 30;
          ctx.fillStyle = accent;
          ctx.font = `600 18px ${fontBody}`;
          ctx.fillText(ex.company, padX, y);
          y += 28;
          if (ex.details.trim()) {
            ctx.fillStyle = '#475569';
            ctx.font = `400 18px ${fontBody}`;
            wrapLines(ctx, ex.details, cw).forEach((l) => {
              ctx.fillText(l, padX, y);
              y += 27;
            });
          }
          y += 24;
        });
        y += 12;
      }

      if (education.length > 0) {
        y = drawSectionHeading(t.education, padX, y, cw);
        education.forEach((ed) => {
          ctx.fillStyle = '#0f172a';
          ctx.font = `700 21px ${fontHead}`;
          ctx.fillText(ed.degree || t.degree, padX, y);
          ctx.fillStyle = '#64748b';
          ctx.font = `500 18px ${fontBody}`;
          ctx.textAlign = 'right';
          ctx.fillText(ed.period, padX + cw, y + 2);
          ctx.textAlign = 'left';
          y += 29;
          ctx.fillStyle = accent;
          ctx.font = `600 18px ${fontBody}`;
          ctx.fillText(ed.school, padX, y);
          y += 28;
          if (ed.details.trim()) {
            ctx.fillStyle = '#475569';
            ctx.font = `400 18px ${fontBody}`;
            wrapLines(ctx, ed.details, cw).forEach((l) => {
              ctx.fillText(l, padX, y);
              y += 27;
            });
          }
          y += 20;
        });
        y += 12;
      }

      if (skillList.length > 0) {
        y = drawSectionHeading(t.skillsHeading, padX, y, cw);
        ctx.fillStyle = '#334155';
        ctx.font = `400 19px ${fontBody}`;
        wrapLines(ctx, skillList.join('   ·   '), cw).forEach((l) => {
          ctx.fillText(l, padX, y);
          y += 30;
        });
        y += 26;
      }

      if (certList.length > 0) {
        y = drawSectionHeading(t.certHeading, padX, y, cw);
        ctx.fillStyle = '#334155';
        ctx.font = `400 18px ${fontBody}`;
        certList.forEach((c) => {
          ctx.fillText(`•  ${c}`, padX, y);
          y += 28;
        });
      }
    }
  }, [
    lang,
    template,
    accent,
    fullName,
    jobTitle,
    email,
    phone,
    location,
    website,
    summary,
    skills,
    certifications,
    experience,
    education,
    photoImg,
    t,
  ]);

  const exportPdf = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297);
    const slug = fullName.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'resume';
    pdf.save(`${slug}-cv.pdf`);
  };

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    downloadDataUrl('resume-cv.png', canvas.toDataURL('image/png'));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-6 space-y-5 max-h-[820px] overflow-y-auto pr-1">
        <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="inline-flex p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800">
            {(['en', 'vi'] as Lang[]).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLang(l)}
                className={`px-3 py-1 text-xs font-semibold rounded-md cursor-pointer ${
                  lang === l
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {l === 'en' ? 'English' : 'Tiếng Việt'}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            {(['modern', 'classic', 'minimal'] as TemplateId[]).map((tpl) => (
              <button
                key={tpl}
                type="button"
                onClick={() => setTemplate(tpl)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium capitalize border cursor-pointer ${
                  template === tpl
                    ? 'bg-slate-900 dark:bg-blue-600 text-white border-transparent'
                    : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                }`}
              >
                {tpl}
              </button>
            ))}
            <input
              type="color"
              value={accent}
              onChange={(e) => setAccent(e.target.value)}
              title="Accent color"
              className="w-7 h-7 rounded cursor-pointer border border-slate-200 dark:border-slate-700"
            />
          </div>
        </div>

        <section className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            {t.profile}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder={t.fullName} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="text" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} placeholder={t.title} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder={t.email} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder={t.phone} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="text" value={location} onChange={(e) => setLocation(e.target.value)} placeholder={t.location} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
            <input type="text" value={website} onChange={(e) => setWebsite(e.target.value)} placeholder={t.website} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
          </div>
          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
              <Upload className="w-3.5 h-3.5" /> {t.uploadPhoto}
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
                className="inline-flex items-center gap-1 text-xs text-rose-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Remove
              </button>
            )}
          </div>
        </section>

        <section className="space-y-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            {t.summary}
          </h3>
          <textarea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm" />
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              {t.experience}
            </h3>
            <button
              type="button"
              onClick={() =>
                setExperience((prev) => [
                  ...prev,
                  { id: `e-${Date.now()}`, role: '', company: '', period: '', details: '' },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {t.addExp}
            </button>
          </div>
          {experience.map((ex) => (
            <div key={ex.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="text" value={ex.role} onChange={(e) => setExperience((p) => p.map((x) => (x.id === ex.id ? { ...x, role: e.target.value } : x)))} placeholder={t.role} className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                <input type="text" value={ex.company} onChange={(e) => setExperience((p) => p.map((x) => (x.id === ex.id ? { ...x, company: e.target.value } : x)))} placeholder={t.company} className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                <div className="flex gap-1">
                  <input type="text" value={ex.period} onChange={(e) => setExperience((p) => p.map((x) => (x.id === ex.id ? { ...x, period: e.target.value } : x)))} placeholder={t.period} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                  <button type="button" onClick={() => setExperience((p) => p.filter((x) => x.id !== ex.id))} className="p-1.5 rounded border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <textarea rows={2} value={ex.details} onChange={(e) => setExperience((p) => p.map((x) => (x.id === ex.id ? { ...x, details: e.target.value } : x)))} placeholder={t.details} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          ))}
        </section>

        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              {t.education}
            </h3>
            <button
              type="button"
              onClick={() =>
                setEducation((prev) => [
                  ...prev,
                  { id: `ed-${Date.now()}`, degree: '', school: '', period: '', details: '' },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {t.addEdu}
            </button>
          </div>
          {education.map((ed) => (
            <div key={ed.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input type="text" value={ed.degree} onChange={(e) => setEducation((p) => p.map((x) => (x.id === ed.id ? { ...x, degree: e.target.value } : x)))} placeholder={t.degree} className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                <input type="text" value={ed.school} onChange={(e) => setEducation((p) => p.map((x) => (x.id === ed.id ? { ...x, school: e.target.value } : x)))} placeholder={t.school} className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                <div className="flex gap-1">
                  <input type="text" value={ed.period} onChange={(e) => setEducation((p) => p.map((x) => (x.id === ed.id ? { ...x, period: e.target.value } : x)))} placeholder={t.period} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                  <button type="button" onClick={() => setEducation((p) => p.filter((x) => x.id !== ed.id))} className="p-1.5 rounded border border-rose-200 dark:border-rose-900 text-rose-600 cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <input type="text" value={ed.details} onChange={(e) => setEducation((p) => p.map((x) => (x.id === ed.id ? { ...x, details: e.target.value } : x)))} placeholder={t.details} className="w-full px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
            </div>
          ))}
        </section>

        <section className="space-y-2">
          <label className="block space-y-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            {t.skills}
            <input type="text" value={skills} onChange={(e) => setSkills(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-normal normal-case" />
          </label>
          <label className="block space-y-1 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-400">
            {t.certifications}
            <textarea rows={2} value={certifications} onChange={(e) => setCertifications(e.target.value)} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm font-normal normal-case" />
          </label>
        </section>
      </div>

      <div className="lg:col-span-6 space-y-4">
        <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-950 flex justify-center">
          <canvas
            ref={canvasRef}
            className="w-full max-w-[490px] h-auto rounded shadow-md bg-white"
          />
        </div>
        <div className="flex flex-wrap gap-2 justify-end">
          <button
            type="button"
            onClick={exportPng}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" /> {t.downloadPng}
          </button>
          <button
            type="button"
            onClick={exportPdf}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-medium cursor-pointer"
          >
            <Download className="w-4 h-4" /> {t.downloadPdf}
          </button>
        </div>
      </div>
    </div>
  );
}
