# TÀI LIỆU KỸ THUẬT BẢO VỆ CHUYÊN ĐỀ TỐT NGHIỆP

**Đề tài:** Xây dựng Website Thương mại Điện tử tích hợp AI Chatbot hỗ trợ tư vấn khách hàng  
**Hệ thống:** TECHTWO – Hệ thống Siêu thị Điện máy và Gia dụng Trực tuyến  
**Website Production:** https://web-cdtn-five.vercel.app/  

---

## 1. Tổng quan đề tài
TECHTWO là nền tảng thương mại điện tử chuyên cung cấp các sản phẩm điện máy, điện tử, thiết bị nhà bếp và gia dụng (Máy lạnh, Tủ lạnh, Máy giặt, Máy sấy, Bếp từ, Bếp điện, Laptop, Tivi, Máy nước nóng...). Hệ thống kết hợp quy trình mua sắm trực tuyến chuẩn TMĐT với Trợ lý AI tư vấn theo ngân sách, nhu cầu và thông số kỹ thuật dựa trên dữ liệu thực tế từ cơ sở dữ liệu.

## 2. Lý do chọn đề tài
- Người mua thiết bị điện máy – gia dụng thường gặp khó khăn khi lựa chọn giữa nhiều model, công suất, dung tích và công nghệ tiết kiệm điện (Inverter).
- Các hệ thống TMĐT truyền thống chỉ hỗ trợ tìm kiếm theo từ khóa/bộ lọc tĩnh, chưa giải đáp ngữ cảnh hội thoại như nhân viên tư vấn.
- Việc tích hợp AI Chatbot kết nối trực tiếp dữ liệu tồn kho và giá bán giúp nâng cao tỷ lệ chuyển đổi và trải nghiệm khách hàng.

## 3. Mục tiêu đề tài
- Xây dựng website TMĐT hoàn chỉnh (tìm kiếm, lọc đa tiêu chí, giỏ hàng, đặt hàng nguyên tử, thanh toán COD/SePay VietQR, đánh giá, so sánh, yêu thích).
- Tích hợp Trợ lý AI sử dụng **Gemini API** kết hợp truy xuất dữ liệu có cấu trúc từ MySQL/TiDB.
- Xây dựng phân hệ Quản trị viên (Dashboard thống kê doanh thu thực tế, quản lý danh mục, sản phẩm, đơn hàng, phân quyền RBAC).
- Triển khai ổn định trên **Vercel** kết nối cơ sở dữ liệu cloud.

## 4. Phạm vi nghiên cứu
- **Đối tượng người dùng:** Khách vãng lai, Khách hàng đã đăng nhập, Nhân viên/Quản trị viên (`admin`, `staffs`).
- **Phạm vi kỹ thuật:** Node.js + Express.js + EJS + MySQL2 (tương thích TiDB Cloud) + Gemini REST API + SePay Webhook.

## 5. Yêu cầu chức năng
- **Khách hàng:** Đăng ký, đăng nhập (JWT HttpOnly cookie / Bearer token), tìm kiếm, lọc (giá, thương hiệu, giảm giá, sắp xếp), xem chi tiết, so sánh 2–4 sản phẩm, yêu thích, giỏ hàng, đặt hàng, thanh toán COD/VietQR, hủy đơn hoàn kho, đánh giá sản phẩm, chat AI tư vấn.
- **Quản trị viên:** Đăng nhập `/admin/login`, Dashboard thống kê (tổng doanh thu, đơn hàng, top 5 bán chạy, biểu đồ 7 ngày/12 tháng), CRUD danh mục & sản phẩm, duyệt/cập nhật trạng thái đơn hàng.

## 6. Yêu cầu phi chức năng
- **Bảo mật:** Mã hóa mật khẩu `bcryptjs`, xác thực JWT `HS256`, phân quyền backend (`authMiddleware`, `adminMiddleware`, `requireApiAuth`, `requireAdminRole`), chống SQL Injection bằng parameterized queries, rate-limiting cho đăng nhập Admin và AI Chatbot, security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`).
- **Hiệu năng & Responsive:** Cache tĩnh tài nguyên `/imgs`, `/styles`, `/scripts`, tối ưu giao diện Desktop / Tablet / Mobile (Hamburger Menu Drawer + App-Bar).

## 7. Công nghệ sử dụng
- **Backend:** Node.js, Express.js (`4.18.2`), `jsonwebtoken`, `bcryptjs`, `mysql2`, `dotenv`, `cookie-parser`.
- **Frontend:** EJS (`3.1.9`), HTML5, CSS3, Vanilla JavaScript.
- **Database:** MySQL / TiDB Cloud (`ie104_group2`).
- **AI & Thanh toán:** Google Gemini API (`generativelanguage.googleapis.com`), SePay VietQR & Webhook.
- **Triển khai & Kiểm thử:** Vercel (`vercel.json`, `api/index.js`), `node --test`.

## 8. Kiến trúc hệ thống
```mermaid
flowchart LR
    Client["Trình duyệt / Mobile (EJS + JS)"] -->|"HTTPS"| Vercel["Vercel Serverless (api/index.js)"]
    Vercel --> Express["Express App (index.js)"]
    Express --> AuthMW["Auth & RBAC Middleware"]
    AuthMW --> Controllers["Controllers (Site, Search, Order, Account, Admin, API, Chatbot)"]
    Controllers --> Models["Models (MySQL2 Pool + Transactions)"]
    Models --> DB[("MySQL / TiDB Cloud (ie104_group2)")]
    Controllers -->|"Truy xuất sản phẩm + Prompt"| Gemini["Google Gemini API"]
    Controllers -->|"QR & Webhook"| SePay["SePay VietQR"]
```

## 9. Sơ đồ Use Case
```mermaid
flowchart TD
    Guest((Khách vãng lai)) --> UC1["Tìm kiếm & Lọc sản phẩm"]
    Guest --> UC2["Xem chi tiết & So sánh"]
    Guest --> UC3["Chat Tư vấn AI"]
    Guest --> UC4["Đăng ký / Đăng nhập"]
    Customer((Khách hàng)) --> UC5["Quản lý Giỏ hàng"]
    Customer --> UC6["Đặt hàng & Thanh toán COD/VietQR"]
    Customer --> UC7["Xem lịch sử & Hủy đơn"]
    Customer --> UC8["Đánh giá sản phẩm"]
    Admin((Quản trị viên)) --> UC9["Xem Dashboard thống kê"]
    Admin --> UC10["Quản lý Danh mục & Sản phẩm"]
    Admin --> UC11["Quản lý & Cập nhật Đơn hàng"]
```

## 10. Sơ đồ Activity – Quy trình Đặt hàng
```mermaid
flowchart TD
    Start([Bắt đầu]) --> Cart["Chọn sản phẩm từ Giỏ hàng / Mua ngay"]
    Cart --> Form["Nhập thông tin nhận hàng & Chọn COD / VietQR"]
    Form --> Validate{"Kiểm tra hợp lệ & Tồn kho?"}
    Validate -- "Không" --> Err["Báo lỗi rõ ràng cho khách"]
    Validate -- "Có" --> Tx["Bắt đầu Transaction (FOR UPDATE)"]
    Tx --> InsertOrder["Tạo Orders & Order_Details"]
    InsertOrder --> Deduct["Trừ tồn kho product_variant_available"]
    Deduct --> Commit["Commit Transaction"]
    Commit --> Method{"Phương thức VietQR?"}
    Method -- "Có" --> QR["Sinh mã QR SePay & Chờ thanh toán"]
    Method -- "COD" --> Done(["Hoàn tất đặt hàng"])
    QR --> Done
```

## 11. Sơ đồ Sequence – AI Chatbot Tư vấn
```mermaid
sequenceDiagram
    actor U as Khách hàng
    participant W as Chatbot Widget
    participant R as Chatbot Router (Rate Limit)
    participant C as Chatbot Controller
    participant M as Chatbot Model (DB)
    participant S as Chatbot Service (Gemini)

    U->>W: Nhập câu hỏi (ngân sách, nhu cầu)
    W->>R: POST /chatbot/chat (messages)
    R->>C: Chuyển tiếp sau kiểm tra 10 req/phút
    C->>M: Truy xuất sản phẩm thực tế theo danh mục/ngân sách
    M-->>C: Danh sách ứng viên + thông số + tồn kho
    C->>S: Gọi Gemini API với Structured Output Schema
    S-->>C: Trả JSON (reply + variantIds hợp lệ)
    C-->>W: Lọc lại theo catalog thực tế & trả thẻ sản phẩm
    W-->>U: Hiển thị câu trả lời + link /product/:id
```

## 12. Sơ đồ ERD (Thực thể kết hợp chính)
```mermaid
erDiagram
    USERS ||--o| CUSTOMERS : "has"
    USERS ||--o| STAFFS : "has"
    CATEGORIES ||--o{ PRODUCTS : "contains"
    SUPPLIERS ||--o{ PRODUCTS : "supplies"
    PRODUCTS ||--o{ PRODUCT_VARIANTS : "has"
    PRODUCTS ||--o{ PRODUCT_DETAILS : "has_specs"
    DISCOUNTS ||--o{ PRODUCT_VARIANTS : "applies"
    CUSTOMERS ||--o{ CARTS : "owns"
    PRODUCT_VARIANTS ||--o{ CARTS : "in"
    CUSTOMERS ||--o{ ORDERS : "places"
    PAYING_METHODS ||--o{ ORDERS : "via"
    ORDERS ||--o{ ORDER_DETAILS : "includes"
    PRODUCT_VARIANTS ||--o{ ORDER_DETAILS : "ordered"
    CUSTOMERS ||--o{ FEEDBACKS : "writes"
    ORDERS ||--o{ FEEDBACKS : "for"
```

## 13. Mô tả cơ sở dữ liệu
- `users`: Lưu thông tin đăng nhập (`user_id`, `user_login_name`, `user_password` hash bcrypt, `user_name`, `user_email`, `user_phone`, `user_address`, `user_active`).
- `customers` / `staffs` / `admin`: Tách vai trò khách hàng, nhân viên và quản trị viên.
- `categories` & `suppliers`: Danh mục sản phẩm (24 danh mục) và thương hiệu/nhà cung cấp.
- `products`, `product_variants`, `product_details`, `product_imgs`: Sản phẩm, biến thể giá/tồn kho, thông số kỹ thuật và hình ảnh.
- `orders`, `order_details`, `paying_methods`: Đơn hàng, chi tiết đơn hàng tại thời điểm mua và phương thức thanh toán (1: Tại cửa hàng, 2: SePay QR, 3: COD).
- `feedbacks`: Đánh giá 1–5 sao và nhận xét sản phẩm.

## 14. Danh sách API chính
| Method | Endpoint | Mô tả | Phân quyền |
|---|---|---|---|
| POST | `/api/auth/register` | Đăng ký tài khoản & trả JWT | Công khai |
| POST | `/api/auth/login` | Đăng nhập & trả JWT | Công khai |
| GET | `/api/auth/me` | Lấy thông tin người dùng hiện tại | Đã đăng nhập |
| GET | `/api/categories` | Danh sách danh mục kèm số sản phẩm | Công khai |
| GET | `/api/products` | Tìm kiếm, lọc giá/hãng, phân trang, sắp xếp | Công khai |
| GET | `/api/products/compare` | So sánh 2–4 sản phẩm kèm thông số | Công khai |
| GET | `/api/products/:id` | Chi tiết sản phẩm, biến thể, thông số, đánh giá | Công khai |
| POST | `/api/products/:id/reviews` | Gửi đánh giá & cập nhật `rating_avg` | Khách hàng |
| GET | `/api/orders` | Danh sách đơn hàng của khách | Khách hàng / Admin |
| GET | `/api/orders/:id` | Chi tiết đơn hàng (kiểm tra sở hữu) | Chủ đơn / Admin |
| POST | `/api/orders` | Đặt hàng nguyên tử + trừ kho + sinh VietQR | Khách hàng |
| POST | `/api/orders/:id/cancel` | Hủy đơn & hoàn lại tồn kho | Chủ đơn / Admin |
| GET/POST/PATCH/DELETE | `/api/admin/*` | Quản trị danh mục, sản phẩm, đơn hàng, `/stats` | Admin |
| POST | `/chatbot/chat`, `/api/ai-chat` | Trợ lý Tư vấn AI (rate-limited) | Công khai |

## 15. Thiết kế giao diện
- Tông màu chủ đạo xanh dương (`#2a7ee4`) – trắng, đồng bộ nhận diện TECHTWO.
- Trang chủ: Header cố định, Slider banner tiếng Việt, Danh mục sản phẩm 2 dòng căn giữa, Carousel sản phẩm HOT/Mới/Giảm giá, Chatbot nổi góc phải.
- Mobile: Menu ngang tự động chuyển thành **Hamburger Menu Drawer** kèm thanh điều hướng nhanh `app-bar`.

## 16. Quy trình nghiệp vụ thương mại điện tử
- **Tìm kiếm & Lọc:** Hỗ trợ lọc theo khoảng giá, thương hiệu, giảm giá, sắp xếp nổi bật/bán chạy/giá tăng-giảm/đánh giá.
- **Giỏ hàng & Đặt hàng:** Kiểm tra tồn kho `FOR UPDATE`, tính tổng tiền ở backend, sinh mã `order_id` an toàn không phụ thuộc `AUTO_INCREMENT`/trigger, trừ kho ngay khi đặt và hoàn kho khi hủy.

## 17. Kiến trúc và quy trình hoạt động AI Chatbot
- Phân loại tự động câu hỏi **tư vấn sản phẩm** vs **hỏi đáp chung/cửa hàng** (`isProductRequest`).
- Chế độ tư vấn sản phẩm chỉ truyền danh sách sản phẩm thật từ `chatbot.model.js` (tối đa 15 ứng viên) vào `systemInstruction` của Gemini kèm `responseSchema` JSON bắt buộc; sau đó `validateRecommendations` lọc lại một lần nữa để loại bỏ mọi `variantId` không có trong catalog.
- Khi chưa cấu hình `GEMINI_API_KEY` hoặc API lỗi, hệ thống tự động fallback về bộ tư vấn catalog cục bộ (`buildLocalProductAdvice`).

## 18. Cơ chế truy xuất dữ liệu sản phẩm cho AI
- Không sử dụng dữ liệu giả hoặc vector DB rời rạc; `chatbot.model.js` truy vấn trực tiếp bảng `products`, `product_variants`, `categories`, `product_details`, `view_discounts` dựa trên ngân sách (`parseBudget`) và danh mục nhận diện từ ngữ cảnh hội thoại gần nhất.

## 19. Kết quả triển khai
- Ứng dụng Express đóng gói qua `api/index.js` và `vercel.json`, triển khai trực tiếp từ nhánh `main` GitHub lên Vercel (`https://web-cdtn-five.vercel.app/`).
- Biến môi trường cấu hình mẫu tại `.env.example` (không commit `.env` chứa secret).

## 20. Kết quả kiểm thử (25/25 Unit & Integration Tests PASS)
| Mã TC | Chức năng | Kết quả thực tế | Trạng thái |
|---|---|---|---|
| TC-01 | Middleware xử lý lỗi async/sync | Chuyển lỗi về Express error handler | PASS |
| TC-02 | Xác thực & phân quyền Customer/Admin | Từ chối token sai, xóa cookie, chặn non-admin (`403`) | PASS |
| TC-03 | AI Chatbot định tuyến & ngân sách | Phân biệt câu hỏi mua sắm, hiểu follow-up, parse ngân sách VN | PASS |
| TC-04 | AI Chatbot chống bịa dữ liệu (Gemini mock) | Chỉ trả về sản phẩm có trong catalog DB | PASS |
| TC-05 | Validate giỏ hàng & đặt hàng | Chặn số lượng/thông tin không hợp lệ trước khi mở transaction | PASS |
| TC-06 | Biên dịch EJS & kiểm tra giao diện | 9 template EJS chính biên dịch sạch, không link chết `#` | PASS |
| TC-07 | API Router & Seed Dataset | Đủ endpoint `/api/*`, seed 35 sản phẩm thuộc 7 danh mục | PASS |
| TC-08 | Đăng ký đồng bộ `customers` | `auth.model.js` tự tạo bản ghi `customers` không phụ thuộc trigger | PASS |

## 21. Hạn chế của hệ thống
- Trong môi trường sandbox offline không kết nối trực tiếp tới TiDB Cloud/MySQL nên các test chạy trên mock/unit test; kiểm thử end-to-end với DB thật thực hiện trực tiếp trên môi trường production Vercel.
- Tính năng Yêu thích và So sánh lưu danh sách ID ở `localStorage` phía trình duyệt (lấy thông số thật từ `/api/products/compare`).
- Một số mục nâng cao của Admin như nhật ký hoạt động chi tiết hoặc quản lý kiểm duyệt bình luận nâng cao chưa triển khai UI riêng.

## 22. Hướng phát triển
- Lưu danh sách Yêu thích vào bảng database riêng theo `customer_id` để đồng bộ đa thiết bị.
- Bổ sung trang Admin quản lý đánh giá/bình luận và nhật ký thao tác quản trị viên.
- Tích hợp thêm thanh toán ví điện tử và theo dõi vận chuyển thời gian thực.
