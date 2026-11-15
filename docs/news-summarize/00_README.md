# AI DAILY NEWS AGENT — BỘ TÀI LIỆU THIẾT KẾ & TRIỂN KHAI

## 1. Giới thiệu tổng quan

**AI Daily News Agent** (Morning Briefing & Deep Analysis Pipeline) là tính năng cung cấp bản tin thế giới chọn lọc thông minh được xuất bản tự động vào **06:00 AM mỗi ngày** trên Meomeo Learning App. 

Tính năng tích hợp quy trình **Multi-Agent 2 tầng** kết hợp giữa hai mô hình:
- **Tầng 1 (Filter, Deduplication & Summarization):** Vận hành bởi mô hình `OPENAI_TRANSLATION_MODEL=deepseek-flash` nhằm tối ưu chi phí, xử lý khối lượng lớn tin tức thô từ các hãng thông tấn hàng đầu, khử trùng lặp và dịch/tóm tắt chuẩn xác sang tiếng Việt.
- **Tầng 2 (Expert Synthesis & Macro Strategic Analysis):** Vận hành bởi mô hình `OPENAI_DICTIONARY_MODEL=gpt-5.4-mini-2026-03-17` nhằm liên kết các sự kiện chéo (địa chính trị tác động kinh tế vĩ mô, công nghệ tác động chuỗi cung ứng...), đưa ra "Góc nhìn chuyên gia" (Expert Note) cho từng bài và viết bài nhận định "Bức tranh toàn cảnh" (Expert Overview).

---

## 2. Nguyên tắc tích hợp vào dự án Meomeo

* **Định vị sản phẩm:** Meomeo là ứng dụng học tiếng Anh qua YouTube Shadowing, Dictation, Reading & Ebook. Tính năng News Agent bổ sung nguồn học liệu thời sự quốc tế chất lượng cao hàng ngày, giúp học viên rèn luyện tư duy thực tế và từ vựng chuyên ngành.
* **Không bắt buộc học viên đăng nhập:** Người học xem toàn bộ bản tin Morning Briefing hoàn toàn công khai (Public Access), lưu trạng thái đã đọc vào LocalStorage/`sessionId`.
* **Quản trị viên (Admin) Inline Controls:** Admin không dùng Dashboard riêng biệt mà thao tác trực tiếp trên giao diện thông qua cờ `showAdminControls = user?.role === 'admin'` (Kích hoạt chạy lại pipeline, ẩn/hiện bài, sửa bản tóm tắt, quản lý RSS feed).
* **Tuân thủ UI Design System:** Không sử dụng shadcn/ui. Tận dụng tối đa các reusable primitives trong `client/src/components/ui/` kết hợp Tailwind CSS và icon từ `lucide-react`.
* **Tuân thủ Backend Architecture:** Triển khai theo cấu trúc module chuẩn của Meomeo: `server/src/modules/news/` (model, routes, controller, service, validation) kết hợp `node-cron` và Zod validation.

---

## 3. Cấu hình Model AI trọng tâm

Tính năng khai thác chính xác 2 biến môi trường đã được định nghĩa trong hệ thống:

| Tầng AI | Biến môi trường (`.env`) | Tên Model mục tiêu | Trách nhiệm chính |
| :--- | :--- | :--- | :--- |
| **Tầng 1: Lọc, Tóm tắt & Dịch** | `OPENAI_TRANSLATION_MODEL` | `deepseek-flash` | Đọc 50-100 tin thô RSS, gom cụm khử trùng lặp sự kiện, lọc 2-3 tin chất lượng nhất/chuyên mục, dịch & tóm tắt 3 bullet points tiếng Việt kèm link gốc. |
| **Tầng 2: Phân tích Chuyên gia** | `OPENAI_DICTIONARY_MODEL` | `gpt-5.4-mini-2026-03-17` | Tổng hợp đa ngành, kết nối chéo các lĩnh vực, viết nhận định tác động thực tế (Expert Note) cho từng tin và bài phân tích "Bức tranh toàn cảnh thế giới" (Expert Overview). |

---

## 4. Mục lục tài liệu chi tiết

Toàn bộ tài liệu được xây dựng bởi đội ngũ Agent chuyên trách (PM, BA, PSA, QA, DEV) theo quy chuẩn nghiêm ngặt:

| STT | Tài liệu | Agent phụ trách | Nội dung chính |
| :---: | :--- | :---: | :--- |
| 1 | [Product_Vision.md](file:///Users/nguyenlehuy/Downloads/meomeo/docs/news-summarize/Product_Vision.md) | **Senior PM** | Tầm nhìn sản phẩm, Elevator Pitch, User Personas, Ma trận MoSCoW, Chiến lược Retention và KPI thành công. |
| 2 | [PRD.md](file:///Users/nguyenlehuy/Downloads/meomeo/docs/news-summarize/PRD.md) | **Senior BA** | Đặc tả yêu cầu nghiệp vụ, User Flow Mermaid, UI Breakdown, User Stories & Given-When-Then AC, Edge Cases. |
| 3 | [Architecture.md](file:///Users/nguyenlehuy/Downloads/meomeo/docs/news-summarize/Architecture.md) | **Principal Architect (PSA)** | Thiết kế kiến trúc tổng thể, Pipeline Sequence Diagram, Mongoose Data Schema, Folder Structure, Chiến lược caching & cron. |
| 4 | [API_Spec.md](file:///Users/nguyenlehuy/Downloads/meomeo/docs/news-summarize/API_Spec.md) | **Principal Architect (PSA)** | Hợp đồng API RESTful đầy đủ: Request Body, Response JSON, Error Codes cho cả Public Client và Admin inline controls. |
| 5 | [Test_Cases.md](file:///Users/nguyenlehuy/Downloads/meomeo/docs/news-summarize/Test_Cases.md) | **Lead QA** | Bộ kịch bản kiểm thử chi tiết (Critical, High, Medium), Test Steps từng bước, dữ liệu mẫu, bẫy lỗi biên (RSS chết, LLM fail, XSS). |
| 6 | [DEV_GUIDE.md](file:///Users/nguyenlehuy/Downloads/meomeo/docs/news-summarize/DEV_GUIDE.md) | **Senior DEV (Antigravity)** | Hướng dẫn triển khai code chi tiết, cấu trúc module, Prompt Engineering 2 tầng, Cron job script, và đối chiếu checklist. |
