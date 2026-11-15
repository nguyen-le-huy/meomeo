# QUY CHUẨN GIAO TIẾP API (API_SPEC.MD)
## TÍNH NĂNG: AI DAILY NEWS AGENT (MORNING BRIEFING & EXPERT ANALYSIS)
**Dự án:** Meomeo Learning App  
**Tài liệu tham chiếu:** `docs/news-summarize/PRD.md`, `docs/news-summarize/Architecture.md`  
**Tác giả:** Principal System Architect & Tech Lead (PSA)  
**Phiên bản:** 1.0  
**Ngày lập:** 16/11/2026  

---

## 1. Danh sách Endpoints tổng quan

### 1.1. Public Endpoints (Khách & Học viên - Không yêu cầu đăng nhập)
| STT | Method | Endpoint | Mục đích |
| :---: | :---: | :--- | :--- |
| 1 | `GET` | `/api/news/today` | Lấy bản tin sáng của ngày hôm nay (mặc định cho trang `/news`) |
| 2 | `GET` | `/api/news/by-date/:date` | Lấy bản tin theo ngày cụ thể (`YYYY-MM-DD`) |
| 3 | `GET` | `/api/news/archive` | Lấy danh sách tóm tắt các ngày đã có bản tin (hỗ trợ phân trang) |
| 4 | `GET` | `/api/news/categories` | Lấy danh sách 6 chuyên mục chuẩn và số lượng bài theo ngày |

### 1.2. Admin Endpoints (Yêu cầu `requireAuth` + `requireRole('admin')`)
| STT | Method | Endpoint | Quyền hạn | Mục đích |
| :---: | :---: | :--- | :---: | :--- |
| 5 | `POST` | `/api/news/admin/trigger-pipeline` | Admin | Kích hoạt chạy pipeline thu thập và tạo tin tức thủ công ngay lập tức |
| 6 | `GET` | `/api/news/admin/jobs` | Admin | Xem lịch sử các lần chạy tự động hoặc thủ công và trạng thái |
| 7 | `PATCH` | `/api/news/admin/articles/:id` | Admin | Chỉnh sửa nội dung bài viết, tiêu đề, expert note, hoặc ẩn/hiện bài |
| 8 | `PATCH` | `/api/news/admin/briefings/:date` | Admin | Chỉnh sửa đoạn nhận định "Bức tranh toàn cảnh" của ngày |

---

## 2. Chi tiết từng Endpoint

### 2.1. GET `/api/news/today`
Lấy bản tin sáng của ngày hiện tại (theo múi giờ GMT+7). Nếu ngày hôm nay chưa có bản tin hoàn chỉnh, tự động fallback trả về ngày gần nhất đã hoàn tất.

#### Headers
```http
Content-Type: application/json
```

#### Query Parameters
| Tham số | Kiểu dữ liệu | Bắt buộc | Mô tả |
| :--- | :---: | :---: | :--- |
| `category` | String | Không | Lọc bài viết theo chuyên mục (`economy`, `politics`, `technology`, `science`, `biology`, `animals`). Bỏ trống = lấy tất cả |

#### Response Success (200 OK)
```json
{
  "success": true,
  "data": {
    "date": "2026-11-16",
    "title": "Bản tin sáng Meomeo",
    "expert_overview": "Bức tranh toàn cảnh thế giới hôm nay ghi nhận sự giao thoa mạnh mẽ giữa chính sách năng lượng và chuỗi cung ứng bán dẫn toàn cầu. Trong bối cảnh căng thẳng địa chính trị tiếp tục gây sức ép lên tuyến vận tải biển, các tập đoàn công nghệ lớn đang đẩy nhanh tốc độ nội địa hóa chuỗi cung ứng chip thế hệ mới. Đáng chú ý, các đột phá gần đây trong nghiên cứu sinh học tế bào mở ra triển vọng tích cực cho y học tái tạo trong vòng 2-3 năm tới.",
    "total_articles": 14,
    "categories_present": ["economy", "politics", "technology", "science", "biology", "animals"],
    "articles": [
      {
        "_id": "67389a0f4e19b80012345678",
        "category": "economy",
        "title_vi": "Các Ngân hàng Trung ương xem xét điều chỉnh lãi suất trước áp lực chi phí năng lượng",
        "title_en": "Central banks weigh interest rate policy amid rising energy costs",
        "summary_bullets": [
          "Báo cáo mới nhất cho thấy lạm phát lõi tại các nền kinh tế phát triển có dấu hiệu chững lại nhưng giá năng lượng biến động tạo rủi ro mới.",
          "Cục Dự trữ Liên bang Mỹ (Fed) và Ngân hàng Trung ương Châu Âu (ECB) phát tín hiệu duy trì lập trường thận trọng trước khi cắt giảm lãi suất.",
          "Thị trường tài chính phản ứng phân hóa, chỉ số USD biến động nhẹ trong khi lợi suất trái phiếu chính phủ kỳ hạn 10 năm tăng nhẹ."
        ],
        "expert_note": "Tác động trực tiếp đến dòng vốn đầu tư mạo hiểm và chi phí vay của các doanh nghiệp sản xuất. Doanh nghiệp cần dự phòng kịch bản lãi suất neo cao kéo dài hơn dự kiến đến giữa năm 2027.",
        "original_source": "Reuters",
        "original_url": "https://www.reuters.com/business/finance/central-banks-rate-outlook-2026",
        "published_at_source": "2026-11-15T22:30:00.000Z",
        "order": 1,
        "is_published": true
      },
      {
        "_id": "67389a0f4e19b80012345679",
        "category": "technology",
        "title_vi": "Kiến trúc chip suy luận AI mới đạt hiệu suất năng lượng gấp 4 lần",
        "title_en": "New AI inference chip architecture achieves 4x energy efficiency",
        "summary_bullets": [
          "Các nhà nghiên cứu công bố thiết kế bán dẫn chuyên dụng cho mô hình ngôn ngữ lớn giúp giảm tiêu thụ điện năng tại các trung tâm dữ liệu.",
          "Thử nghiệm ban đầu cho thấy tốc độ xử lý token tăng 300% với mức phát thải nhiệt giảm đáng kể.",
          "Hai tập đoàn sản xuất chip hàng đầu đã ký thỏa thuận thử nghiệm thương mại hóa từ quý 3/2027."
        ],
        "expert_note": "Đây là bước đột phá then chốt giải quyết nút thắt nghẽn điện lưới của các trung tâm dữ liệu AI toàn cầu, đồng thời tạo lợi thế cạnh tranh lớn cho chuỗi cung ứng thiết bị phần cứng thế hệ mới.",
        "original_source": "TechCrunch",
        "original_url": "https://techcrunch.com/2026/11/15/next-gen-ai-inference-chip",
        "published_at_source": "2026-11-15T21:15:00.000Z",
        "order": 2,
        "is_published": true
      }
    ]
  }
}
```

---

### 2.2. GET `/api/news/by-date/:date`
Lấy bản tin chi tiết của một ngày cụ thể trong lịch sử.

#### Request Parameters
* Path Param: `date` (Chuỗi định dạng `YYYY-MM-DD`, ví dụ: `2026-11-15`).

#### Error Responses
* **400 Bad Request:** Ngày không đúng định dạng `YYYY-MM-DD`.
```json
{
  "success": false,
  "message": "Invalid date format. Expected YYYY-MM-DD"
}
```
* **404 Not Found:** Chưa có bản tin cho ngày yêu cầu.
```json
{
  "success": false,
  "message": "No news briefing found for the specified date"
}
```

---

### 2.3. POST `/api/news/admin/trigger-pipeline`
Kích hoạt thủ công quy trình chạy AI Daily News Agent (RSS Fetching -> DeepSeek Tầng 1 -> GPT Tầng 2 -> Lưu MongoDB).

#### Headers
```http
Authorization: Bearer <ADMIN_JWT_TOKEN>
Content-Type: application/json
```

#### Request Body (JSON)
```json
{
  "target_date": "2026-11-16",
  "force_regenerate": true,
  "categories": ["economy", "politics", "technology", "science", "biology", "animals"]
}
```

#### Response Success (200 OK)
```json
{
  "success": true,
  "message": "Daily news pipeline executed successfully",
  "data": {
    "job_id": "67389c8a4e19b80012349999",
    "target_date": "2026-11-16",
    "total_raw_feeds": 78,
    "total_articles_selected": 15,
    "duration_ms": 38450,
    "models": {
      "tier1": "deepseek-flash",
      "tier2": "gpt-5.4-mini-2026-03-17"
    }
  }
}
```

#### Error Responses
* **401 Unauthorized:** Thiếu token hoặc token hết hạn.
* **403 Forbidden:** Người dùng không có quyền admin (`role !== 'admin'`).
* **409 Conflict:** Pipeline đang trong quá trình chạy cho ngày này (tránh spam nhiều request cùng lúc).
```json
{
  "success": false,
  "message": "A pipeline job is already in progress for this date"
}
```
* **500 Internal Server Error:** Lỗi kết nối RSS hoặc LLM Provider.
```json
{
  "success": false,
  "message": "Failed to complete AI News Pipeline: Tier 1 DeepSeek API timeout"
}
```

---

### 2.4. PATCH `/api/news/admin/articles/:id`
Chỉnh sửa nhanh nội dung một bài viết hoặc bật/tắt hiển thị.

#### Headers
```http
Authorization: Bearer <ADMIN_JWT_TOKEN>
Content-Type: application/json
```

#### Request Body (JSON)
```json
{
  "title_vi": "Tiêu đề tiếng Việt đã được biên tập lại",
  "summary_bullets": [
    "Ý chính số 1 đã chỉnh sửa chuẩn xác hơn",
    "Ý chính số 2 bổ sung số liệu cụ thể",
    "Ý chính số 3 làm rõ tác động"
  ],
  "expert_note": "Góc nhìn chuyên gia được bổ sung chiều sâu nhận định thực tiễn.",
  "is_published": true
}
```

#### Response Success (200 OK)
```json
{
  "success": true,
  "message": "Article updated successfully",
  "data": {
    "_id": "67389a0f4e19b80012345678",
    "title_vi": "Tiêu đề tiếng Việt đã được biên tập lại",
    "is_published": true,
    "updatedAt": "2026-11-16T00:15:20.123Z"
  }
}
```

---

### 2.5. GET `/api/news/admin/jobs`
Lấy danh sách các lần thực thi pipeline tự động và thủ công để giám sát sức khỏe hệ thống.

#### Headers
```http
Authorization: Bearer <ADMIN_JWT_TOKEN>
```

#### Response Success (200 OK)
```json
{
  "success": true,
  "data": [
    {
      "_id": "67389c8a4e19b80012349999",
      "job_type": "cron_daily",
      "target_date": "2026-11-16",
      "status": "success",
      "total_raw_feeds": 82,
      "total_articles_selected": 14,
      "duration_ms": 41200,
      "createdAt": "2026-11-15T22:45:00.000Z"
    }
  ]
}
```
