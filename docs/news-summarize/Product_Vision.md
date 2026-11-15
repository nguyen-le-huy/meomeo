# TẦM NHÌN SẢN PHẨM (PRODUCT VISION)
## TÍNH NĂNG: AI DAILY NEWS AGENT (MORNING BRIEFING & EXPERT ANALYSIS)
**Dự án:** Meomeo Learning App  
**Phụ trách:** Senior Product Manager (PM)  
**Ngày phê duyệt:** 16/11/2026  
**Trạng thái:** Đã thống nhất cùng Ban điều hành (CEO)  

---

## 1. Tóm tắt sản phẩm (Elevator Pitch)

Dành cho **Học viên và Người đi làm hiện đại (Lifelong Learners & Professionals)** — những người muốn cập nhật tin tức thời sự toàn cầu đáng tin cậy nhưng bị quá tải thông tin bởi hàng trăm trang báo lá cải, thuật toán mạng xã hội gây phân tâm và rào cản thuật ngữ tiếng Anh phức tạp;

**AI Daily News Agent** là tính năng điểm tin sáng thông minh được xuất bản tự động vào đúng **06:00 AM mỗi ngày** ngay trên giao diện Meomeo Learning App, kết hợp sức mạnh phân tích đa tầng giữa **DeepSeek** (`OPENAI_TRANSLATION_MODEL=deepseek-flash`) và **OpenAI GPT** (`OPENAI_DICTIONARY_MODEL=gpt-5.4-mini-2026-03-17`):

1. **Lọc sạch & Tóm tắt tinh gọn:** Quét hơn 50-100 tin tức thô từ các hãng thông tấn uy tín toàn cầu (Reuters, AP, BBC, FT, Nature, TechCrunch...), tự động khử trùng lặp và chọn lọc 2-3 tin quan trọng nhất thuộc 6 chuyên mục cốt lõi (Kinh tế, Chính trị, Công nghệ, Khoa học, Sinh học, Động vật), dịch sang tiếng Việt súc tích với 3-4 bullet points kèm liên kết nguồn gốc.
2. **Góc nhìn chuyên gia liên ngành:** Cung cấp góc nhìn phân tích sâu sắc (Expert Note) dưới từng bản tin và bài tổng luận "Bức tranh toàn cảnh thế giới" (Expert Overview), giải thích mối quan hệ nhân quả liên ngành (ví dụ: biến động địa chính trị ảnh hưởng ra sao đến lạm phát năng lượng và chuỗi cung ứng linh kiện bán dẫn).

Khác với các ứng dụng đọc báo thông thường tốn từ 30-45 phút mỗi sáng để lướt qua nhiều trang web rời rạc, AI Daily News Agent giúp người dùng nắm bắt trọn vẹn toàn cảnh thế giới chỉ trong **5 phút đọc hoặc nghe tóm tắt**, đồng thời làm giàu vốn kiến thức học thuật và từ vựng chuyên ngành.

---

## 2. Chân dung người dùng & Nỗi đau (Target Persona & Pain Points)

### 2.1. Chân dung người dùng (User Personas)

* **Persona 1: Bạn Minh (24 tuổi) — Người học tiếng Anh & Chuẩn bị thi IELTS/TOEIC:**
  * **Hành vi:** Đang học Dictation và Shadowing trên Meomeo, cần bổ sung kiến thức xã hội (Task 2 Writing & Speaking Part 3) về các chủ đề môi trường, công nghệ, kinh tế vĩ mô.
  * **Thói quen:** Thích đọc tin ngắn vào đầu ngày (6h - 7h sáng) khi vừa thức dậy hoặc trên đường đi làm.
* **Persona 2: Anh Hoàng (31 tuổi) — Chuyên viên Quản lý & Nhà đầu tư:**
  * **Hành vi:** Cần nắm bắt nhanh chóng chuyển động kinh tế - chính trị và công nghệ quốc tế nhưng không có thời gian đọc các bài phân tích dài 3,000 từ trên Bloomberg hay Financial Times.
  * **Kỳ vọng:** Cần biết "Tin này có ý nghĩa gì đối với thị trường và xu hướng tương lai?", không chỉ dừng lại ở việc thuật lại sự kiện.
* **Persona 3: Ban quản trị Meomeo (Admin / Content Creator):**
  * **Trách nhiệm:** Duy trì nội dung tươi mới hàng ngày trên nền tảng mà không phải tốn nhân sự trực ca đêm để tổng hợp tin thủ công.
  * **Kỳ vọng:** Toàn bộ quy trình diễn ra tự động 100% lúc 05:45 AM, đồng thời có bảng điều khiển inline trên trang web để can thiệp thủ công (chạy lại pipeline, chỉnh sửa văn phong, ẩn tin nhạy cảm) khi cần.

### 2.2. Nỗi đau thực tế (Pain Points)

1. **Information Overload & Rác thông tin:** Các nền tảng tin tức tràn ngập giật gân, quảng cáo và trùng lặp (1 vụ việc được hơn 20 báo đưa tin nhưng chỉ khác nhau ở tiêu đề).
2. **Thiếu tính kết nối đa ngành:** Tin tức thường bị xé lẻ theo sự kiện đơn lẻ. Người đọc thiếu một "bộ não phân tích" liên kết các mắt xích: Chính trị thúc đẩy Chính sách -> Ảnh hưởng Thị trường Tài chính -> Tác động Chuỗi cung ứng Công nghệ.
3. **Chi phí tiếp cận báo quốc tế cao:** Các trang như FT, The Economist, Nature đều có tường lửa thu phí (Paywall) đắt đỏ, trong khi API tin tức thương mại thu phí hàng trăm USD/tháng.
4. **Rào cản ngôn ngữ & Thuật ngữ:** Tin tức khoa học, sinh học hoặc tài chính quốc tế có nhiều thuật ngữ học thuật khó hiểu nếu không có bản dịch ngữ cảnh chuẩn xác.

---

## 3. Giá trị cốt lõi (Unique Value Proposition - UVP)

1. **Kiến trúc Multi-Agent 2 tầng tối ưu vượt trội:**
   * **Chi phí siêu tiết kiệm & Tốc độ cao:** Dùng `deepseek-flash` ở Tầng 1 để xử lý khối lượng lớn tin thô và dịch thuật mà không làm phình to chi phí API.
   * **Tư duy phân tích sắc bén:** Dùng `gpt-5.4-mini-2026-03-17` ở Tầng 2 để tổng hợp logic, xâu chuỗi sự kiện và dự báo xu hướng tương lai.
2. **Tự động hóa hoàn toàn (Zero Manual Effort):** Đúng 05:45 AM, hệ thống tự động kích hoạt Data Ingestion qua RSS Feeds, tổng hợp và lưu trữ vào Database để sẵn sàng hiển thị lúc 06:00 AM.
3. **Trải nghiệm đọc tinh gọn (5-Minute Morning Habit):** Giao diện chia 6 chuyên mục rõ ràng, bài viết có cấu trúc 3 ý cốt lõi + 1 ghi chú chuyên gia, đính kèm đường link báo gốc minh bạch.
4. **Hòa nhập hoàn hảo với hệ sinh thái Meomeo:** Không yêu cầu đăng nhập học viên phức tạp, admin inline controls trực quan ngay trên trang tin.

---

## 4. Danh sách tính năng phân loại theo MoSCoW (MVP Scope)

### 4.1. Must-have (Bắt buộc cho MVP)

* **RSS Data Ingestion Engine:** Tích hợp `rss-parser` tự động thu thập từ 12-15 nguồn RSS uy tín theo 6 chuyên mục:
  * *Kinh tế:* Reuters Business, Financial Times, Bloomberg RSS.
  * *Chính trị:* BBC World, AP News, Al Jazeera.
  * *Công nghệ:* TechCrunch, The Verge, Wired.
  * *Khoa học:* Nature News, Phys.org, New Scientist.
  * *Sinh học:* ScienceDaily Biology, Cell Press RSS.
  * *Động vật:* National Geographic Wildlife, ScienceDaily Animals.
* **Tầng 1 AI Agent (`deepseek-flash`):** Gom cụm tin tức trong 24h, khử trùng lặp, chọn 2-3 tin đắt giá nhất mỗi chuyên mục, dịch và tóm tắt thành 3-4 bullet points tiếng Việt kèm trích dẫn nguồn.
* **Tầng 2 AI Agent (`gpt-5.4-mini-2026-03-17`):** Đọc output Tầng 1, viết "Góc nhìn chuyên gia" (Expert Note: tác động thực tiễn, nguyên nhân sâu xa) cho từng bài và viết bài phân tích "Bức tranh toàn cảnh thế giới" (Expert Overview).
* **Scheduled Cron Job:** Cấu hình `node-cron` chạy tự động vào 05:45 AM mỗi ngày (giờ Việt Nam, tức 22:45 UTC).
* **Database Storage:** Lưu trữ cấu trúc ngày (`DailyNewsBriefing`) và danh sách bài viết (`NewsArticle`) trong MongoDB.
* **Public Daily Briefing UI:** Giao diện xem bản tin sáng theo ngày với bộ lọc Tab 6 chuyên mục, khung tổng quan vĩ mô, card tin tức với icon nguồn và nút mở bài báo gốc.
* **Admin Inline Controls:** Nút kích hoạt pipeline thủ công (`Run Pipeline Now`), công tắc ẩn/hiện bài viết, và dialog sửa nhanh nội dung tóm tắt khi admin đăng nhập.

### 4.2. Should-have (Giai đoạn tiếp theo)

* **Text-to-Speech (TTS Audio Briefing):** Cho phép người dùng bấm nút nghe phát thanh tóm tắt toàn bộ bản tin sáng bằng giọng đọc tự nhiên (OpenAI TTS).
* **Bilingual Switcher:** Nút bật/tắt hiển thị song ngữ Anh - Việt cho từng đoạn tóm tắt để phục vụ việc học từ vựng.
* **Archive Calendar:** Bộ chọn ngày lịch (Datepicker) để xem lại bản tin các ngày trong quá khứ.

### 4.3. Could-have (Cân nhắc tương lai)

* **Vocabulary Extractor:** Tự động gạch chân và tạo popup giải nghĩa 5-10 từ vựng thời sự đắt giá trong ngày (kết nối module Dictionary hiện có của Meomeo).
* **Email Morning Digest:** Gửi email tóm tắt lúc 6h sáng cho người dùng đăng ký nhận bản tin.
* **Tích hợp API dự phòng:** Bổ sung Tavily API / NewsAPI khi RSS feed của một số đầu báo bị gián đoạn.

### 4.4. Won't-have (Không làm trong MVP)

* Tài khoản học viên riêng hoặc bắt buộc đăng nhập để xem tin.
* Hệ thống bình luận / thảo luận mạng xã hội.
* Hệ thống cá nhân hóa tin tức bằng thuật toán recommendation phức tạp.
* Trang Admin Dashboard tách biệt với giao diện chính.

---

## 5. Chỉ số đo lường thành công (Success Metrics & KPIs)

| Chỉ số (Metric) | Định nghĩa & Phương pháp đo | Mục tiêu MVP (30 ngày đầu) |
| :--- | :--- | :--- |
| **Pipeline Success Rate** | Tỷ lệ số ngày bản tin sáng được tạo thành công trước 06:00 AM | **$\ge 98\%$** (Không trễ quá 1 lần/tháng) |
| **Cost Per Briefing** | Chi phí token LLM trung bình cho 1 bản tin sáng hàng ngày | **$\le \$0.08$ / ngày** (Nhờ dùng DeepSeek Tầng 1) |
| **Daily Active Learners (DAL)** | Số lượt truy cập xem Daily Briefing hàng ngày trên Meomeo | **$\ge 500$ lượt đọc/ngày** |
| **Average Read Time** | Thời gian dừng lại đọc bản tin trên trang | **$\ge 3.5$ phút / phiên** |
| **Click-through to Original Source** | Tỷ lệ bấm vào link bài báo gốc quốc tế | **$\ge 15\%$** (Minh chứng tin tức gợi mở sự tò mò học hỏi) |
| **Zero Duplicate Incident** | Không có 2 bài báo cùng nói về 1 sự kiện trong cùng 1 ngày | **$100\%$ khử trùng lặp thành công** |
