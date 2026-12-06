import { useState, useRef, useEffect } from 'react';
import { Check, ChevronDown, GraduationCap, Shield } from 'lucide-react';
import { Badge } from './uistacks';

export type UserRole = 'user' | 'admin' | 'buyer' | 'seller';

interface RoleSelectDropdownProps {
  currentRole: UserRole;
  onChangeRole: (newRole: UserRole) => void;
  disabled?: boolean;
}

const ROLE_OPTIONS = [
  {
    id: 'user' as const,
    title: 'Siswa / Warga Sekolah',
    desc: 'Akses penuh C2C: bebas beli & jual produk, posting utas sosial, dan transaksi COD.',
    Icon: GraduationCap,
  },
  {
    id: 'admin' as const,
    title: 'Staff Admin',
    desc: 'Akses penuh ke portal manajemen, moderasi konten, dan sistem sekolah.',
    Icon: Shield,
  },
];

export function RoleSelectDropdown({
  currentRole,
  onChangeRole,
  disabled = false,
}: RoleSelectDropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const normalizedRole = currentRole === 'buyer' || currentRole === 'seller' ? 'user' : currentRole;
  const selectedOption =
    ROLE_OPTIONS.find((opt) => opt.id === normalizedRole) || ROLE_OPTIONS[0];
  const SelectedIcon = selectedOption.Icon;

  useEffect(() => {
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const handleSelect = (role: UserRole) => {
    if (disabled || role === normalizedRole) {
      setIsOpen(false);
      return;
    }
    onChangeRole(role);
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative w-full">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full h-11 px-3.5 flex items-center justify-between bg-subtle border rounded-[12px] transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          isOpen
            ? 'border-[var(--select)] ring-2 ring-[var(--select-soft)]'
            : 'border-border hover:border-track-strong'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-[8px] bg-raised text-fg flex items-center justify-center shrink-0">
            <SelectedIcon className="w-3.5 h-3.5" />
          </div>
          <span className="text-[13px] font-medium text-fg truncate">
            {selectedOption.title}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Badge tone={selectedOption.id === 'admin' ? 'accent' : 'success'} variant="soft" size="sm">
            {selectedOption.id}
          </Badge>
          <ChevronDown
            className={`w-3.5 h-3.5 text-fg-muted transition-transform ${
              isOpen ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 rounded-[14px] bg-surface border border-border-soft shadow-[var(--shadow-overlay)] p-1.5 space-y-1">
          {ROLE_OPTIONS.map((opt) => {
            const Icon = opt.Icon;
            const active = opt.id === normalizedRole;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelect(opt.id)}
                className={`w-full p-2.5 rounded-[10px] text-left flex items-start gap-2.5 transition-colors cursor-pointer ${
                  active ? 'bg-raised' : 'hover:bg-raised/60'
                }`}
              >
                <div className="w-7 h-7 rounded-[8px] bg-subtle text-fg flex items-center justify-center shrink-0 mt-0.5">
                  <Icon className="w-3.5 h-3.5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-fg">{opt.title}</span>
                    {active && <Check className="w-3.5 h-3.5 text-success shrink-0" />}
                  </div>
                  <p className="text-[11.5px] text-fg-muted leading-snug mt-0.5">{opt.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
