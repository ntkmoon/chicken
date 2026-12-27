import { useRef, useState } from 'react';
import { Check, Copy, Download, Upload, X } from 'lucide-react';
import { exportSaveCode, importSaveCode } from '../game/constants';
import { sound } from '../game/sound';
import { PlayerSaveData } from '../game/types';

interface SaveBackupModalProps {
  saveData: PlayerSaveData;
  onImport: (data: PlayerSaveData) => void;
  onClose: () => void;
}

export function SaveBackupModal({ saveData, onImport, onClose }: SaveBackupModalProps) {
  const [backupCode] = useState(() => exportSaveCode(saveData));
  const [importInput, setImportInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err'; text: string } | null>(null);
  const codeAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCopy = async () => {
    sound.dodge();
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(backupCode);
      } else {
        throw new Error('Clipboard API unavailable');
      }
      setCopied(true);
      setFeedback({ tone: 'ok', text: 'Đã sao chép mã sao lưu! Hãy dán lưu vào Ghi chú.' });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      codeAreaRef.current?.select();
      try {
        document.execCommand('copy');
        setCopied(true);
        setFeedback({ tone: 'ok', text: 'Đã sao chép mã sao lưu!' });
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        setFeedback({ tone: 'err', text: 'Chạm giữ ô mã phía trên rồi chọn Sao chép.' });
      }
    }
  };

  const handleDownloadJson = () => {
    sound.dodge();
    try {
      const blob = new Blob([JSON.stringify(saveData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chicken-revolution-save-stage-${saveData.highestUnlockedStage}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setFeedback({ tone: 'ok', text: 'Đã xuất file JSON sao lưu!' });
    } catch {
      setFeedback({ tone: 'err', text: 'Thiết bị không hỗ trợ tải file trực tiếp — hãy dùng mã sao lưu.' });
    }
  };

  const handleApplyImport = (rawText: string) => {
    const parsed = importSaveCode(rawText);
    if (!parsed) {
      setFeedback({ tone: 'err', text: 'Mã hoặc file sao lưu không hợp lệ!' });
      return;
    }
    sound.pickup(false);
    onImport(parsed);
    setImportInput('');
    setFeedback({
      tone: 'ok',
      text: `Đã khôi phục: ${parsed.gold.toLocaleString('en-US')} vàng · Màn ${parsed.highestUnlockedStage}!`,
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        handleApplyImport(reader.result);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-3 p-safe"
      onClick={() => {
        sound.dodge();
        onClose();
      }}
    >
      <div
        className="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#0c111a] border border-slate-700 shadow-2xl p-4 sm:p-5 space-y-4 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-black text-amber-300 tracking-wide">
              DỮ LIỆU GAME
            </h2>
            <p className="text-[11px] text-slate-400">
              {saveData.gold.toLocaleString('en-US')} vàng · Màn {saveData.highestUnlockedStage} · {saveData.unlockedWeapons.length} vũ khí
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.dodge();
              onClose();
            }}
            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 flex items-center justify-center cursor-pointer shrink-0"
            aria-label="Đóng"
          >
            <X className="w-4 h-4 text-slate-200" />
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-200">1. Sao lưu tiến độ hiện tại</div>
          <textarea
            ref={codeAreaRef}
            readOnly
            value={backupCode}
            rows={2}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-[10px] font-mono-num text-amber-200/90 break-all resize-none focus:outline-none focus:border-amber-400"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleCopy}
              className="flex-1 min-h-[38px] px-3 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Đã sao chép' : 'Sao chép mã'}
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="min-h-[38px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Xuất JSON
            </button>
          </div>
        </div>

        <div className="h-px bg-slate-800" />

        <div className="space-y-2">
          <div className="text-xs font-bold text-slate-200">2. Khôi phục từ mã hoặc file</div>
          <textarea
            value={importInput}
            onChange={(e) => setImportInput(e.target.value)}
            placeholder="Dán mã CRW1:... hoặc nội dung JSON vào đây"
            rows={2}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-[10px] font-mono-num text-slate-100 placeholder:text-slate-500 resize-none focus:outline-none focus:border-sky-400"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={!importInput.trim()}
              onClick={() => handleApplyImport(importInput)}
              className="flex-1 min-h-[38px] px-3 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:opacity-45 text-slate-950 font-bold text-xs cursor-pointer"
            >
              Khôi phục mã
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="min-h-[38px] px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Chọn file
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json,text/plain"
              className="hidden"
              onChange={handleFileChange}
            />
          </div>
        </div>

        {feedback && (
          <div
            className={`rounded-lg px-3 py-2 text-xs font-semibold border ${
              feedback.tone === 'ok'
                ? 'bg-emerald-950/70 border-emerald-500/60 text-emerald-200'
                : 'bg-rose-950/70 border-rose-500/60 text-rose-200'
            }`}
          >
            {feedback.text}
          </div>
        )}
      </div>
    </div>
  );
}
