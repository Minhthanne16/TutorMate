/**
 * Hình minh họa tạm (SVG tự vẽ, đơn giản) cho empty state.
 * Khi ra mắt: tải tay từng hình từ https://undraw.co (đặt màu #0D9488), lưu vào
 * src/assets/illustrations/ rồi thay các component dưới đây bằng <img src=...>.
 * Lưu ý giấy phép unDraw (https://undraw.co/license): không tải hàng loạt, không dùng huấn luyện AI.
 */
import { cn } from '@/lib/utils'

export type IllustrationKind = 'classes' | 'students' | 'invoices' | 'calendar' | 'success'

const P = 'var(--color-primary)'
const S = 'var(--color-primary-soft)'
const M = 'var(--color-muted)'
const B = 'var(--color-border)'

export function EmptyIllustration({ kind, className }: { kind: IllustrationKind; className?: string }) {
  return (
    <svg viewBox="0 0 200 150" className={cn(className)} role="img" aria-hidden>
      <ellipse cx="100" cy="138" rx="78" ry="8" fill={M} />
      {kind === 'classes' && (
        <g>
          <rect x="38" y="30" width="124" height="84" rx="8" fill={S} />
          <rect x="48" y="40" width="104" height="56" rx="4" fill="#fff" stroke={B} />
          <path d="M60 58h50M60 70h70M60 82h36" stroke={P} strokeWidth="5" strokeLinecap="round" />
          <rect x="92" y="114" width="16" height="20" fill={P} opacity=".7" />
        </g>
      )}
      {kind === 'students' && (
        <g>
          <circle cx="70" cy="62" r="16" fill={S} />
          <rect x="48" y="84" width="44" height="44" rx="20" fill={S} />
          <circle cx="130" cy="56" r="18" fill={P} />
          <rect x="106" y="80" width="48" height="50" rx="22" fill={P} />
          <circle cx="152" cy="30" r="10" fill="#fff" stroke={P} strokeWidth="3" />
          <path d="M152 25v10M147 30h10" stroke={P} strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {kind === 'invoices' && (
        <g>
          <rect x="62" y="18" width="76" height="112" rx="6" fill="#fff" stroke={B} strokeWidth="2" />
          <path d="M76 40h48M76 54h32M76 68h40" stroke={M} strokeWidth="6" strokeLinecap="round" />
          <rect x="76" y="84" width="34" height="34" rx="3" fill={S} />
          <path d="M82 90h8v8h-8zM96 90h8v8h-8zM82 104h8v8h-8zM98 106h4v4h-4z" fill={P} />
          <circle cx="136" cy="112" r="16" fill={P} />
          <path d="M129 112l5 5 9-10" stroke="#fff" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        </g>
      )}
      {kind === 'calendar' && (
        <g>
          <rect x="50" y="28" width="100" height="98" rx="8" fill="#fff" stroke={B} strokeWidth="2" />
          <rect x="50" y="28" width="100" height="24" rx="8" fill={P} />
          <path d="M72 22v14M128 22v14" stroke={P} strokeWidth="5" strokeLinecap="round" />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={62 + c * 20}
                y={62 + r * 18}
                width="14"
                height="12"
                rx="2"
                fill={r === 1 && c === 2 ? P : S}
              />
            )),
          )}
        </g>
      )}
      {kind === 'success' && (
        <g>
          <circle cx="100" cy="72" r="46" fill={S} />
          <circle cx="100" cy="72" r="32" fill={P} />
          <path d="M86 72l10 10 18-20" stroke="#fff" strokeWidth="6" fill="none" strokeLinecap="round" />
        </g>
      )}
    </svg>
  )
}
