---
name: unity-ui-penpot
description: Design mobile game UI screens and popups in Penpot via the Penpot MCP from a sprite pack or demo image, following fixed game UI rules. Use for "thiết kế màn hình", "làm popup", "tạo UI game trong Penpot", "review UI Penpot".
---

# Penpot game UI

{{#claude}}
Dựng UI game mobile trong Penpot bằng `mcp__penpot__execute_code`. Phần khó không phải là vẽ mà là **giữ đúng luật và tự kiểm bằng ảnh**: mọi thay đổi đều phải xuất ảnh để xem trước khi báo xong.

Cần Penpot MCP server (tool `mcp__penpot__*`) đã kết nối với file Penpot qua Penpot MCP Plugin. Chỉ cần Unity Editor khi thực hiện **Quy trình D** (xuất & dựng Unity Component Prefab từ Penpot).
{{/claude}}
{{#antigravity}}
Dựng UI game mobile trong Penpot bằng Penpot MCP (gọi qua `call_mcp_tool(ServerName="penpot", ToolName="execute_code", ...)`). Phần khó không phải là vẽ mà là **giữ đúng luật và tự kiểm bằng ảnh**: mọi thay đổi đều phải xuất ảnh để xem trước khi báo xong.

Cần Penpot MCP server đã kết nối với file Penpot qua Penpot MCP Plugin. Chỉ cần Unity Editor khi thực hiện **Quy trình D** (xuất & dựng Unity Component Prefab từ Penpot).
{{/antigravity}}

Tài liệu đi kèm (đường dẫn tính từ thư mục chứa SKILL.md này):
- `references/ui-rules.md`: luật UI/UX bắt buộc của user. **Đọc trước khi dựng bất cứ thứ gì.**
- `references/unity-prefab.md`: quy tắc & thao tác chuẩn để tạo Unity Component Prefab từ Penpot (mapping, tọa độ, 3/9-slice, multi-state, nested prefab, TMP material). **Đọc trước khi làm Quy trình D.**
- `references/gotchas.md`: các lỗi Penpot MCP & Unity Prefab đã gặp. Đọc khi có gì chạy sai.
- `scripts/helpers.js`: thư viện hàm dựng UI (hỗ trợ cả Wireframe và High-Fi Screen), nạp vào `storage.ui`.
- `scripts/assets.js`: kiểm kê, đặt tên và tra asset đã upload (`ui.inventory`, `ui.asset`, `ui.assetSprite`), nạp sau `helpers.js`.
- `scripts/audit.js`: bộ kiểm luật `ui.audit`, nạp sau `assets.js`.

---

## Hai chế độ làm việc (Modes of Work)

1. **Chế độ Wireframe (Low-fi Grayscale - Khuyên dùng khi bắt đầu màn hình mới):**
   - Chỉ dùng khối xám, text placeholder, nút phẳng (không cần Design Tokens màu sắc, không dựng nút 3D, không làm background FX rườm rà).
   - Mục đích: Duyệt nhanh **bố cục, tỷ lệ không gian và luồng nút bấm** với user. Cực kỳ dễ chỉnh sửa và di dời.
2. **Chế độ High-Fi Screen (Hoàn thiện Visual):**
   - Áp dụng đầy đủ Design Tokens (bộ màu `Game UI`), Component nút bấm 3D (`UI Kit - Buttons`), background FX, viền vàng rim, và asset sprite thật.

---

## Bước 0: Kết nối và nạp thư viện
{{#claude}}
{{#qoder}}
1. Gọi `mcp__penpot__high_level_overview` một lần mỗi phiên. Qoder tự nạp MCP tool `mcp__penpot__*`, không cần ToolSearch; nếu tool chưa hiện, nhắc user bật Penpot MCP server.
{{/qoder}}
{{^qoder}}
1. Nạp tool bằng một lần ToolSearch: `select:mcp__penpot__high_level_overview,mcp__penpot__execute_code,mcp__penpot__export_shape,mcp__penpot__penpot_api_info`. Gọi `high_level_overview` một lần mỗi phiên.
{{/qoder}}
2. Kiểm tra kết nối: trả về `penpot.currentFile.name`, `penpotUtils.getPages()` và tên các board ở root. Không đọc `currentUser`, vì plugin không cấp quyền này.
3. Read `<skill dir>/scripts/helpers.js`, rồi truyền **nguyên văn** nội dung làm `code` cho `execute_code`; làm tiếp y hệt với `<skill dir>/scripts/assets.js` rồi `<skill dir>/scripts/audit.js`. Sau đó mọi lần gọi đều bắt đầu bằng `const ui = storage.ui;`. Nếu `storage.ui` là undefined (plugin reload) thì nạp lại cả hai, đúng thứ tự.
{{/claude}}
{{#antigravity}}
1. Kiểm tra Penpot MCP server bằng `call_mcp_tool(ServerName="penpot", ToolName="high_level_overview", Arguments={})`.
2. Kiểm tra kết nối: trả về `penpot.currentFile.name`, `penpotUtils.getPages()` và tên các board ở root. Không đọc `currentUser`, vì plugin không cấp quyền này.
3. Đọc `<skill dir>/scripts/helpers.js` bằng `view_file`, rồi truyền **nguyên văn** nội dung làm `code` cho `call_mcp_tool(ServerName="penpot", ToolName="execute_code", Arguments={"code": ...})`; làm tiếp y hệt với `<skill dir>/scripts/assets.js` rồi `<skill dir>/scripts/audit.js`. Sau đó mọi lần gọi đều bắt đầu bằng `const ui = storage.ui;`. Nếu `storage.ui` là undefined (plugin reload) thì nạp lại cả hai, đúng thứ tự.
{{/antigravity}}
4. Chạy `ui.inventory()` và đọc kết quả. `unnamed > 0` → làm **Quy trình N** trước khi dựng bất cứ thứ gì. `namedAssets = 0` → hỏi user asset ở đâu, không tự vẽ thay.

---

## Quy trình N: Nhập asset (đặt tên một lần, dùng mãi)

Skill chọn asset **theo tên layer**, không nhìn ảnh. Vì vậy asset mới upload phải được đặt tên đúng quy ước trước khi dùng.

Quy ước: `asset/<category>/<name>[/<variant>]`, chữ thường, kebab-case. Ví dụ: `asset/icon/coin`, `asset/reward/chest/gold`, `asset/tab/home/active`, `asset/bg/main`, `asset/btn/primary/green`. Category hợp lệ nằm trong `ui.ASSET_CATEGORIES`. Đặt tên trên **shape chứa ảnh** (shape có `fillImage`), không đặt trên card bao ngoài.

1. `ui.inventory().unnamedList`: mỗi mục có `id`, tên layer cũ, kích thước và `suggest` (đoán từ tên file).
2. `suggest.confidence = 'guess'` và khớp tên file → chấp nhận luôn, không cần xem ảnh. `'unknown'` hoặc tên mơ hồ → `export_shape` board pack hoặc từng shape để xem, rồi mới đặt tên.
3. `ui.nameAssets([{ id, key: 'icon/coin' }, ...])` đặt tên cả lô. Đọc `errors` (trùng tên, sai quy ước).
4. Chạy lại `ui.inventory()` → `unnamed` phải bằng 0. Báo user bảng `assets` đã chuẩn hoá.
5. Khi user upload thêm asset, chỉ cần lặp lại từ bước 1; asset đã đặt tên không bị đụng tới.

Tên layer chính là sổ đăng ký asset, không cần file manifest riêng.

Asset được tìm ưu tiên ở page có tên chứa `UI Assets` (nơi user upload, gồm các board `UI Pack - *`). `unnamedList` có thêm trường `pack` (tên board `UI Pack - …`) để làm ngữ cảnh khi đoán tên.

---

## Luật Asset-first (bắt buộc mọi chế độ)

- Icon, ảnh minh hoạ, nền, ribbon, khung, tab, nút vẽ sẵn: lấy bằng `ui.assetSprite(parent, 'icon/coin', x, y, w)`. Chỉ tự vẽ khi `ui.hasAsset(key)` là false, và phải nêu rõ mục thiếu cho user (`ui.assetGaps([...])`).
- Nút và component: gọi `ui.libComponent('<tên>')` (tìm cả thư viện local và thư viện đã kết nối) trước. Chỉ gọi `ui.button` khi không có.
- Token: `ui.ensureTokens()` chỉ tạo token còn thiếu, và `ui.tok` đọc cả token set sẵn có của user. Không đổi giá trị token user đã có.
- `ui.audit` báo lỗi khi màn không dùng asset nào đã upload hoặc tự vẽ thứ đã có asset.

---

## Quy trình A: Dựng Wireframe (Bố cục nhanh)

Sử dụng bộ helper `ui.wire*` trong `helpers.js`:
1. `const wf = ui.wireScreen('Home', x, y)`: Tạo board nền xám sáng trung tính `#F3F4F6`.
2. Dựng các khối chức năng:
   - Thanh trên cùng: `ui.wireTopBar(wf, ['COINS', 'GEMS', 'SETTINGS'])`
   - Thanh điều hướng đáy: `ui.wireBottomNav(wf, ['HOME', 'BATTLE', 'SHOP'])`
   - Vùng nội dung / Banner / Nhân vật: `ui.wirePlaceholder(wf, 'Hero Area', x, y, w, h, 'Main Character 3D View')`
   - Nút hành động chính: `await ui.wireButton(wf, 'Play Button', x, y, w, h, 'BẮT ĐẦU CHƠI', true)`
   - Popup: `await ui.wirePopup(wf, 'Popup Reward', 'PHẦN THƯỞNG HÔM NAY', 500, [{label: 'NHẬN NGAY', primary: true}])`
3. Xuất ảnh bằng `export_shape`, gửi ảnh cho user xem để chốt bố cục. Nếu user muốn dời vị trí hoặc đổi nút, sửa trực tiếp trên Wireframe (vì các khối độc lập nên sửa cực nhanh).

---

## Quy trình B: Chuyển đổi từ Wireframe sang High-Fi Screen (Handoff Contract)

> [!IMPORTANT]
> **RÀNG BUỘC CHUYỂN ĐỔI BẮT BUỘC (Conversion Contract):**
> Khi chuyển từ Wireframe đã duyệt sang Screen hoàn thiện, agent PHẢI tuân thủ 5 nguyên tắc sau:
> 1. **Bảo toàn Bố cục (Layout Fidelity 1:1):** Giữ nguyên tọa độ Y, chiều cao các khối, và khoảng cách tương đối giữa các phần tử từ Wireframe. Tuyệt đối không tự ý sắp xếp lại vị trí hoặc thay đổi kích thước tổng thể của Popup/Screen.
> 2. **Bảo toàn Nút & Hành động (CTA Mapping):**
>    - Nút Wireframe Primary → `Popup Button` (Variant: `Primary` - Xanh lá có viền rim).
>    - Nút Wireframe Secondary → `Popup Button` (Variant: `Secondary` - Xanh dương).
>    - Nút Wireframe Đóng/Hủy → `Popup Button` (Variant: `Negative` - Đỏ) hoặc nút X tròn nhỏ.
>    - Nút Wireframe Play to → `Play Button` (Component 3D với Difficulty variant).
>    - Nhãn chữ (Label) trên nút phải giữ nguyên vẹn.
> 3. **Thay thế Placeholder bằng Asset thật:**
>    - Mọi ô `wirePlaceholder` phải được thay thế chính xác bằng asset đã đặt tên (`ui.assetSprite(parent, 'icon/coin', x, y, w)`), lấy từ `ui.inventory()`.
>    - Áp dụng `ui.optical()` để đảm bảo icon và asset giữ đúng tỉ lệ quang học của placeholder.
> 4. **Không xóa đè Wireframe (Non-destructive):**
>    - Dựng Screen mới trên một board riêng kế bên: `Screen - <Tên màn>`, giữ nguyên board `Wireframe - <Tên màn>` để đối chiếu.
> 5. **Tự đối soát Side-by-side trước khi báo xong:**
>    - Xuất ảnh cả 2 board (Wireframe và Screen). So sánh trực tiếp: Có thành phần nào trong wireframe bị thiếu không? Có gì bị lệch vị trí quá 10px không? Chữ có bị tràn viền nút 3D không?

---

## Quy trình C: Dựng trực tiếp High-Fi Screen

Áp dụng khi user đã có sẵn mockup chi tiết hoặc yêu cầu dựng thẳng Screen hoàn chỉnh:
1. `ui.ensureTokens()`: Khởi tạo/cập nhật token set "Game UI".
2. Nút: `ui.libComponent('Popup Button')` hoặc `ui.variant(...)`; nếu chưa có component nào thì dựng board `UI Kit - Buttons` bằng `ui.button` + `ui.makeVariants` rồi mới dùng instance.
3. Dựng màn hình theo thứ tự lớp:
   - `ui.screen(name, x, y)` → nền: `asset/bg/*` nếu có, không thì `ui.backgroundFX(s)`
   - `Header Shade` → `Top Bar` (gradient sky → primary, pill currency, avatar)
   - Nội dung chính & CTA (dùng component instance từ `ui.variant()`)
   - `Nav Shade` → `Nav Shadow` → `Bottom Nav` (icon nổi, active tab nền vàng)
   - Popup: `Dim Overlay` → `Frame` (gradient, radius.panel) → `Title Ribbon` → `Content Frame` → CTA buttons.

---

## Quy trình D: Xuất & Dựng Unity Component Prefab từ Penpot

Áp dụng khi chuyển các component trên trang `Components` (`Section - <Tên>`) sang Unity uGUI Prefab trong `Assets/0 Projects/UIKit/Prefabs/<Section>/`. Đọc đầy đủ chi tiết, công thức và ví dụ tại `references/unity-prefab.md`.

1. **Ánh xạ cấu trúc & tọa độ:** Mỗi child cấp 1 (trừ text tiêu đề section) = 1 prefab. Quy đổi tọa độ Top-Left `(x, y)` trên board `(pw, ph)` sang Unity `anchor (0.5, 0.5)`, `pivot (0.5, 0.5)`.
2. **Gộp slice & tint:** Board 3-slice (`Left Cap / Mid / Right Cap`) hoặc 9-slice (`S0..S8`) gộp thành 1 `Image.Type.Sliced`. Tint Mask Group (`Mask + <Color> Tint`) gán thẳng vào `Image.color`.
3. **Multi-state & Nested Prefab:** Nhóm nhiều trạng thái đặt root kích thước 1 unit chuẩn, các state con đặt chung `(0, 0)`, bật state mặc định và tắt các state khác. Node con là `isComponentInstance()` của component khác thì lồng prefab bằng `PrefabUtility.InstantiatePrefab` trong scene (không dùng `LoadPrefabContents`).
4. **Sprite & TMP Material:** Export sprite thiếu bằng `export_shape` với `mode: "fill"` trên shape gốc (cấu hình `Sprite`, `Uncompressed`, `NPOTScale.None`, `spriteBorder`). Dùng Material Preset `LilitaOne_<Hex>_<Width>.mat` (`OUTLINE_ON` + `UNDERLAY_ON`) thay vì set `TMP_Text.outlineWidth` trực tiếp trên prefab offline.

---

## Bước kiểm tra chất lượng (Bắt buộc)
1. `export_shape` theo id board màn hình, rồi tự xem ảnh: lệch, tràn khung, chữ đè nhau, mảng tối lạ do shadow, chỗ nào chìm vào nền.
2. `await ui.audit(screen)` → `issues` phải rỗng. So `iconOpticalSizes` giữa các icon cùng cấp.
3. Rà theo checklist ở `references/ui-rules.md`.
4. Chỉ báo xong khi ảnh cuối cùng đã được kiểm tra cẩn thận.
