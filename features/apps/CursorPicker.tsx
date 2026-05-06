/**
 * CursorPicker — app window for selecting and managing mouse cursors.
 * Mounted via APP_REGISTRY as 'cursor-picker'.
 */
import React, { useRef, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import { Check, Upload, Trash2, MousePointer2, Sparkles, Zap, Timer } from 'lucide-react';
import { useCursorStore } from '../os/stores/cursor-store';
import type { CursorData, CursorFormat, CursorEffects } from '@/types';

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_FILE_SIZE = 1024 * 1024; // 1 MB
const ALLOWED_FORMATS: CursorFormat[] = ['cur', 'png', 'gif', 'ico'];
const ALLOWED_EXTENSIONS = ALLOWED_FORMATS.join(',.');

// ---------------------------------------------------------------------------
// Helper
// ---------------------------------------------------------------------------

function fileExtension(filename: string): CursorFormat | null {
  const ext = filename.split('.').pop()?.toLowerCase();
  return ALLOWED_FORMATS.includes(ext as CursorFormat) ? (ext as CursorFormat) : null;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

const SectionLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h3 className="text-[10px] font-black uppercase tracking-widest text-os-muted mb-3 mt-5 first:mt-0">
    {children}
  </h3>
);

interface CursorCardProps {
  cursor: CursorData;
  isSelected: boolean;
  onSelect: () => void;
  onRemove?: () => void;
}

const CursorCard: React.FC<CursorCardProps> = ({ cursor, isSelected, onSelect, onRemove }) => (
  <button
    onClick={onSelect}
    className={[
      'relative flex flex-col items-center gap-2 p-3 border-2 transition-all w-full text-left group',
      isSelected
        ? 'border-os-accent bg-os-window'
        : 'border-os-border bg-os-window hover:border-os-accent',
    ].join(' ')}
    style={{ boxShadow: isSelected ? '3px 3px 0 0 var(--os-accent)' : 'none' }}
    aria-pressed={isSelected}
  >
    {/* Selected check */}
    {isSelected && (
      <span className="absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center text-white bg-os-accent border border-black">
        <Check size={10} strokeWidth={3} />
      </span>
    )}

    {/* Cursor preview */}
    <div className="w-10 h-10 flex items-center justify-center border border-os-border bg-os-bg">
      {cursor.id === 'system-default' ? (
        <MousePointer2 size={20} className="text-os-text" />
      ) : (
        <img
          src={cursor.url}
          alt={cursor.name}
          className="max-w-full max-h-full object-contain"
          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
        />
      )}
    </div>

    <span className="text-[10px] font-bold text-os-text text-center leading-tight break-all">
      {cursor.name}
    </span>

    {/* Remove button for user-uploaded */}
    {!cursor.isPreset && onRemove && (
      <button
        onClick={(e) => { e.stopPropagation(); onRemove(); }}
        className="absolute top-1 left-1 w-5 h-5 rounded-full flex items-center justify-center bg-red-500 text-white border border-black opacity-0 group-hover:opacity-100 transition-opacity"
        aria-label={`Remove ${cursor.name}`}
      >
        <Trash2 size={10} />
      </button>
    )}
  </button>
);

// ---------------------------------------------------------------------------
// Effects toggle panel
// ---------------------------------------------------------------------------

interface EffectRowProps {
  label: string;
  description: string;
  icon: React.ReactNode;
  enabled: boolean;
  onToggle: () => void;
}

const EffectRow: React.FC<EffectRowProps> = ({ label, description, icon, enabled, onToggle }) => (
  <button
    onClick={onToggle}
    className={[
      'flex items-center gap-3 w-full p-3 border-2 text-left transition-all',
      enabled
        ? 'border-os-accent bg-os-window'
        : 'border-os-border bg-os-window hover:border-os-accent',
    ].join(' ')}
    aria-pressed={enabled}
  >
    <span className={enabled ? 'text-os-accent' : 'text-os-muted'}>{icon}</span>
    <span className="flex-1 min-w-0">
      <span className="block text-xs font-bold text-os-text">{label}</span>
      <span className="block text-[10px] text-os-muted">{description}</span>
    </span>
    <span
      className={[
        'w-9 h-5 rounded-full relative border transition-colors',
        enabled ? 'bg-os-accent border-os-accent' : 'bg-os-bg border-os-border',
      ].join(' ')}
    >
      <motion.span
        animate={{ x: enabled ? 16 : 2 }}
        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
        className="absolute top-0.5 w-3.5 h-3.5 rounded-full bg-white border border-black block"
      />
    </span>
  </button>
);

// ---------------------------------------------------------------------------
// Upload zone
// ---------------------------------------------------------------------------

interface UploadZoneProps {
  onFile: (file: File) => void;
  error: string | null;
}

const UploadZone: React.FC<UploadZoneProps> = ({ onFile, error }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    onFile(files[0]);
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  }, []);

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        className={[
          'flex flex-col items-center gap-2 p-5 border-2 border-dashed cursor-pointer transition-colors',
          dragOver ? 'border-os-accent bg-os-accent/10' : 'border-os-border hover:border-os-accent',
        ].join(' ')}
        role="button"
        tabIndex={0}
        aria-label="Upload cursor file"
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') inputRef.current?.click(); }}
      >
        <Upload size={20} className="text-os-muted" />
        <span className="text-[11px] text-os-muted font-mono text-center">
          Drop .cur / .png / .gif / .ico<br />or click to browse (max 1 MB)
        </span>
      </div>
      {error && (
        <p className="mt-1 text-[10px] text-red-500 font-mono">{error}</p>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={`.${ALLOWED_EXTENSIONS}`}
        className="sr-only"
        onChange={(e) => handleFiles(e.target.files)}
        aria-hidden="true"
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

type Tab = 'presets' | 'my-cursors';

export const CursorPicker: React.FC = () => {
  const {
    selectedCursor,
    cursors,
    effects,
    selectCursor,
    addCursor,
    removeCursor,
    toggleEffect,
  } = useCursorStore();

  const [activeTab, setActiveTab] = useState<Tab>('presets');
  const [uploadError, setUploadError] = useState<string | null>(null);

  const presets = Object.values(cursors).filter((c) => c.isPreset);
  const userCursors = Object.values(cursors).filter((c) => !c.isPreset);
  const currentCursor = cursors[selectedCursor];

  // ---------------------------------------------------------------------------
  // Upload handler
  // ---------------------------------------------------------------------------

  const handleUpload = useCallback((file: File) => {
    setUploadError(null);

    const format = fileExtension(file.name);
    if (!format) {
      setUploadError('Unsupported format. Use .cur, .png, .gif, or .ico');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setUploadError('File too large. Maximum size is 1 MB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const url = e.target?.result as string;
      const newCursor: CursorData = {
        id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name.replace(/\.[^.]+$/, ''),
        url,
        format,
        uploadedAt: Date.now(),
        isPreset: false,
      };
      addCursor(newCursor);
      selectCursor(newCursor.id);
      setActiveTab('my-cursors');
    };
    reader.onerror = () => setUploadError('Failed to read file. Please try again.');
    reader.readAsDataURL(file);
  }, [addCursor, selectCursor]);

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div className="flex h-full bg-os-bg text-os-text font-mono overflow-hidden">
      {/* ------------------------------------------------------------------ */}
      {/* Left panel — cursor list                                            */}
      {/* ------------------------------------------------------------------ */}
      <div className="w-52 flex-shrink-0 flex flex-col border-r-2 border-os-border">
        {/* Header */}
        <div className="p-3 border-b-2 border-os-border">
          <div className="flex items-center gap-2 mb-3">
            <MousePointer2 size={14} className="text-os-accent" />
            <h2 className="text-xs font-black uppercase tracking-widest text-os-text">Mouse Cursor</h2>
          </div>
          {/* Tabs */}
          <div className="flex gap-0.5">
            {(['presets', 'my-cursors'] as Tab[]).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={[
                  'flex-1 text-[9px] font-bold uppercase tracking-wider py-1 border transition-colors',
                  activeTab === tab
                    ? 'bg-os-accent text-white border-os-accent'
                    : 'bg-os-bg text-os-muted border-os-border hover:border-os-accent',
                ].join(' ')}
              >
                {tab === 'presets' ? 'Presets' : 'Mine'}
              </button>
            ))}
          </div>
        </div>

        {/* Cursor grid */}
        <div className="flex-1 overflow-y-auto p-2">
          {activeTab === 'presets' && (
            <div className="grid grid-cols-2 gap-1.5">
              {presets.map((c) => (
                <CursorCard
                  key={c.id}
                  cursor={c}
                  isSelected={selectedCursor === c.id}
                  onSelect={() => selectCursor(c.id)}
                />
              ))}
            </div>
          )}

          {activeTab === 'my-cursors' && (
            <>
              {userCursors.length === 0 ? (
                <p className="text-[10px] text-os-muted text-center py-6 leading-relaxed">
                  No custom cursors yet.<br />Upload one below →
                </p>
              ) : (
                <div className="grid grid-cols-2 gap-1.5 mb-3">
                  {userCursors.map((c) => (
                    <CursorCard
                      key={c.id}
                      cursor={c}
                      isSelected={selectedCursor === c.id}
                      onSelect={() => selectCursor(c.id)}
                      onRemove={() => removeCursor(c.id)}
                    />
                  ))}
                </div>
              )}
              <UploadZone onFile={handleUpload} error={uploadError} />
            </>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* Right panel — preview + effects                                     */}
      {/* ------------------------------------------------------------------ */}
      <div className="flex-1 flex flex-col overflow-y-auto p-4">
        {/* Preview */}
        <SectionLabel>Preview</SectionLabel>
        <div
          className="w-full h-28 border-2 border-os-border bg-os-window flex flex-col items-center justify-center gap-2 mb-2 select-none"
          style={
            currentCursor?.id === 'system-default'
              ? {}
              : { cursor: currentCursor ? `url('${currentCursor.url}') 0 0, auto` : 'auto' }
          }
        >
          <span className="text-[10px] text-os-muted">Move mouse here</span>
          <span className="text-[11px] font-bold text-os-text">
            {currentCursor?.name ?? 'Unknown'}
          </span>
          {currentCursor && !currentCursor.isPreset && currentCursor.uploadedAt && (
            <span className="text-[9px] text-os-muted">
              Uploaded {new Date(currentCursor.uploadedAt).toLocaleDateString()}
            </span>
          )}
        </div>

        {/* Effects */}
        <SectionLabel>Effects</SectionLabel>
        <div className="flex flex-col gap-1.5">
          <EffectRow
            label="Cursor Trail"
            description="Sparkle particles follow the cursor"
            icon={<Sparkles size={14} />}
            enabled={effects.trail}
            onToggle={() => toggleEffect('trail')}
          />
          <EffectRow
            label="Click Ripple"
            description="Expanding ring on mouse click"
            icon={<Zap size={14} />}
            enabled={effects.clickRipple}
            onToggle={() => toggleEffect('clickRipple')}
          />
          <EffectRow
            label="Idle Wiggle"
            description="Cursor wiggles after 3s of inactivity"
            icon={<Timer size={14} />}
            enabled={effects.idle}
            onToggle={() => toggleEffect('idle')}
          />
        </div>
      </div>
    </div>
  );
};
