import { describe, expect, it } from 'vitest'
import { buildQrUrl } from './vietqr'
import { parseStudentList } from '@/features/classes/api'
import { describeSchedule, periodRange, planSessions } from './date'

describe('buildQrUrl', () => {
  it('tạo URL ảnh VietQR với đầy đủ tham số', () => {
    const url = new URL(
      buildQrUrl({ bankShortName: 'Vietcombank', accountNo: '0123 456 789', amount: 800000, content: 'HP AN042 T12' }),
    )
    expect(url.origin).toBe('https://qr.sepay.vn')
    expect(url.searchParams.get('acc')).toBe('0123456789')
    expect(url.searchParams.get('bank')).toBe('Vietcombank')
    expect(url.searchParams.get('amount')).toBe('800000')
    expect(url.searchParams.get('des')).toBe('HP AN042 T12')
  })
})

describe('parseStudentList', () => {
  it('tách tên, phụ huynh, SĐT với nhiều kiểu phân cách', () => {
    const list = parseStudentList(
      [
        'Nguyễn Văn An - Chị Hoa - 0912345678',
        'Trần Thị Bình\tAnh Tuấn\t0987 654 321',
        '3. Lê Minh Châu',
        '',
        'Phạm Gia Huy, 0901.234.567',
      ].join('\n'),
    )
    expect(list).toEqual([
      { full_name: 'Nguyễn Văn An', parent_name: 'Chị Hoa', parent_phone: '0912345678' },
      { full_name: 'Trần Thị Bình', parent_name: 'Anh Tuấn', parent_phone: '0987654321' },
      { full_name: 'Lê Minh Châu', parent_name: null, parent_phone: null },
      { full_name: 'Phạm Gia Huy', parent_name: null, parent_phone: '0901234567' },
    ])
  })
})

describe('lịch học', () => {
  it('sinh buổi học theo thứ trong tuần', () => {
    // 2026-12-21 là Thứ Hai
    const sessions = planSessions(
      [
        { weekday: 1, start: '18:00', end: '19:30' },
        { weekday: 3, start: '18:00', end: '19:30' },
      ],
      new Date(2026, 11, 21),
      7,
    )
    expect(sessions).toEqual([
      { date: '2026-12-21', start: '18:00' },
      { date: '2026-12-23', start: '18:00' },
    ])
  })

  it('mô tả lịch ngắn gọn', () => {
    expect(
      describeSchedule([
        { weekday: 4, start: '18:00', end: '19:30' },
        { weekday: 2, start: '18:00', end: '19:30' },
      ]),
    ).toBe('T3, T5 · 18:00–19:30')
  })

  it('khoảng ngày của kỳ', () => {
    expect(periodRange('2026-02')).toEqual({ from: '2026-02-01', to: '2026-02-28' })
    expect(periodRange('2026-12')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })
})
