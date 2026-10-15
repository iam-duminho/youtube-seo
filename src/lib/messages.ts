import type { Language } from "./types";

const en = {
  badUrl: "Enter a public http or https product link.",
  privateUrl: "That link is not a public product page.",
  fetch: "The product page could not be loaded.",
  notPage: "The link did not return a product page.",
  tooLarge: "The product page is too large to read.",
  empty: "The page did not include a figure name. Open a figure detail page and try again.",
  duration: "Use a video length like 8:00, 90s, or 12m. It must be at least 30 seconds.",
  time: (line: string) =>
    `Could not read the time point "${line}". Use 0:00 or 1:02:03, then an optional chapter name.`,
  addedStart: "A 0:00 chapter was added because YouTube starts the first chapter at the beginning.",
  spaced: "Chapter times were moved so each chapter starts at least 10 seconds after the previous one.",
  bridgeUrl: "The AI base URL must be a public https address. For a model running on this machine, set AI_BASE_URL in the server environment.",
  bridgeFailed: (reason: string) =>
    `The cursor bridge could not complete the AI call (${reason}). This draft uses the built-in template.`,
};

const vi: typeof en = {
  badUrl: "Nhập link http hoặc https công khai của trang sản phẩm.",
  privateUrl: "Link này không phải trang sản phẩm công khai.",
  fetch: "Không tải được trang sản phẩm.",
  notPage: "Link không trả về trang sản phẩm.",
  tooLarge: "Trang sản phẩm quá lớn để đọc.",
  empty: "Trang không có tên figure. Hãy mở đúng trang chi tiết sản phẩm rồi thử lại.",
  duration: "Nhập thời lượng như 8:00, 90s hoặc 12m. Video cần ít nhất 30 giây.",
  time: (line: string) =>
    `Không đọc được mốc "${line}". Dùng 0:00 hoặc 1:02:03, rồi tên chapter nếu có.`,
  addedStart: "Đã thêm chapter 0:00 vì YouTube yêu cầu chapter đầu ở đầu video.",
  spaced: "Đã dời mốc thời gian để mỗi chapter cách chapter trước ít nhất 10 giây.",
  bridgeUrl:
    "Địa chỉ AI phải là https công khai. Model chạy trên máy này thì đặt AI_BASE_URL trong môi trường server.",
  bridgeFailed: (reason: string) =>
    `Cầu nối cursor không gọi được công cụ AI (${reason}). Bản này dùng mẫu có sẵn.`,
};

export function messages(language: Language) {
  return language === "vi" ? vi : en;
}
