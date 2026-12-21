/**
 * VietQR: danh sách ngân hàng + URL ảnh QR.
 * - Danh sách ngân hàng: GET https://api.vietqr.io/v1/banks
 *   (https://github.com/vietqr-io/vietqr-api)
 * - Ảnh QR: https://qr.sepay.vn/img?acc=&bank=&amount=&des=
 *   (https://developer.sepay.vn/en/tien-ich-khac/tao-qr-code)
 * Muốn đổi nhà cung cấp ảnh QR thì chỉ sửa buildQrUrl().
 * TODO trước khi ra mắt: quét thử bằng app ngân hàng thật cho vài ngân hàng phổ biến.
 */

export interface Bank {
  bin: string
  code: string
  shortName: string
  name: string
  logo: string
}

interface VietQrBankDto {
  bin: string
  code: string
  short_name?: string
  shortName?: string
  name: string
  logo: string
  transferSupported?: number
}

/** Dự phòng khi không gọi được API (mạng chập chờn). */
export const FALLBACK_BANKS: Bank[] = [
  { bin: '970436', code: 'VCB', shortName: 'Vietcombank', name: 'Ngân hàng TMCP Ngoại Thương Việt Nam', logo: '' },
  { bin: '970415', code: 'ICB', shortName: 'VietinBank', name: 'Ngân hàng TMCP Công thương Việt Nam', logo: '' },
  { bin: '970418', code: 'BIDV', shortName: 'BIDV', name: 'Ngân hàng TMCP Đầu tư và Phát triển Việt Nam', logo: '' },
  { bin: '970405', code: 'VBA', shortName: 'Agribank', name: 'Ngân hàng Nông nghiệp và Phát triển Nông thôn Việt Nam', logo: '' },
  { bin: '970407', code: 'TCB', shortName: 'Techcombank', name: 'Ngân hàng TMCP Kỹ thương Việt Nam', logo: '' },
  { bin: '970422', code: 'MB', shortName: 'MBBank', name: 'Ngân hàng TMCP Quân đội', logo: '' },
  { bin: '970416', code: 'ACB', shortName: 'ACB', name: 'Ngân hàng TMCP Á Châu', logo: '' },
  { bin: '970432', code: 'VPB', shortName: 'VPBank', name: 'Ngân hàng TMCP Việt Nam Thịnh Vượng', logo: '' },
  { bin: '970423', code: 'TPB', shortName: 'TPBank', name: 'Ngân hàng TMCP Tiên Phong', logo: '' },
  { bin: '970403', code: 'STB', shortName: 'Sacombank', name: 'Ngân hàng TMCP Sài Gòn Thương Tín', logo: '' },
]

export async function fetchBanks(signal?: AbortSignal): Promise<Bank[]> {
  try {
    const res = await fetch('https://api.vietqr.io/v1/banks', { signal })
    if (!res.ok) return FALLBACK_BANKS
    const json = (await res.json()) as { data?: VietQrBankDto[] }
    const banks = (json.data ?? []).map((b) => ({
      bin: b.bin,
      code: b.code,
      shortName: b.short_name ?? b.shortName ?? b.code,
      name: b.name,
      logo: b.logo,
    }))
    return banks.length > 0 ? banks : FALLBACK_BANKS
  } catch {
    return FALLBACK_BANKS
  }
}

export interface QrParams {
  bankShortName: string
  accountNo: string
  amount: number
  content: string
}

export function buildQrUrl({ bankShortName, accountNo, amount, content }: QrParams): string {
  const params = new URLSearchParams({
    acc: accountNo.replace(/\s/g, ''),
    bank: bankShortName,
    amount: String(Math.round(amount)),
    des: content,
  })
  return `https://qr.sepay.vn/img?${params.toString()}`
}
