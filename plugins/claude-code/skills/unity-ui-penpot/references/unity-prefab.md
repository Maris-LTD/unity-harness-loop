# Quy tắc & Thao tác chuẩn để tạo Unity Component Prefab từ Penpot

Áp dụng khi chuyển các component trên trang `Components` của Penpot (trong các `Section - <Tên>`) thành Unity uGUI Component Prefab trong `Assets/0 Projects/UIKit/Prefabs/<Section>/`.

---

## 1. Quy tắc đọc & ánh xạ cấu trúc từ Penpot

### Quy tắc Child Cấp 1 = 1 Prefab
- Trong mỗi `Section - <Tên>` trên trang `Components`, **bỏ qua text tiêu đề section**, mỗi **child cấp 1** là **1 prefab riêng biệt** lưu tại `Assets/0 Projects/UIKit/Prefabs/<Section>/`.
- Cây con bên dưới child cấp 1 được dựng thành cây `GameObject` tương ứng trong Unity.

### Quy đổi tọa độ Penpot → Unity RectTransform
- Penpot dùng gốc **Top-Left** `(x, y)` tương đối theo board cha `(pw, ph)`.
- Unity `RectTransform` dùng `anchor (0.5, 0.5)` / `pivot (0.5, 0.5)` quy đổi theo công thức:
  - `anchoredPosition.x = x + w * 0.5f - pw * 0.5f`
  - `anchoredPosition.y = -(y + h * 0.5f - ph * 0.5f)`
  - `sizeDelta = (w, h)`
- Lưu ý: `anchor (0.5, 0.5)` dùng cho control kích thước cố định (Button, Badge, Icon). Với component cần co giãn (Row, Progress Bar, Panel nền, hoặc background của prefab con dùng để lồng), dùng stretch `anchor (0,0)-(1,1)` hoặc neo cạnh tương ứng để không bị lệch khi resize.

### Nhận diện 3-slice / 9-slice & Tint Mask Group trên Penpot
- **3-slice / 9-slice**: Board có 9 child `Board/S0..S8` (9-slice) hoặc 3 child `Left Cap / Mid / Right Cap` (3-slice) → **gộp thành 1 `Image` duy nhất** với `Image.Type.Sliced` (không tạo 3 hay 9 GameObject con).
- **Tint Mask Group** (`Mask + <Color> Tint`): gán trực tiếp màu tint vào `Image.color` của sprite gốc (không tạo object mask thừa).

### Quy tắc Đa Trạng Thái (Multi-state Component)
Nếu child cấp 1 là một nhóm các trạng thái của cùng 1 control (như `Play Button` có 3 trạng thái, `Booster Button` có 4 trạng thái), **không dàn hàng ngang** theo layout showcase trên Penpot:
- **Root** đặt kích thước bằng **1 unit chuẩn** (vd: `540×220` cho `Play_Button`, `180×180` cho `Booster_Button`).
- **Tất cả object con trực tiếp** (mỗi trạng thái) đặt **chung gốc**, chung `pivot (0.5, 0.5)`, `anchor (0.5, 0.5)`, `anchoredPosition (0, 0)`.
- **Bật trạng thái mặc định** (ưu tiên state tên `Normal` / `Default`, nếu không có thì lấy state đầu tiên) và **tắt các trạng thái còn lại** (`SetActive(false)`).

### Quy tắc Nested Prefab (Liên kết Prefab lồng nhau)
- Kiểm tra thuộc tính `isComponentInstance()` trong Penpot và đối chiếu các component đã có trong UIKit.
- Nếu một node con là instance của một component prefab khác (vd: `Plus_Badge` trong `BoosterButton_Plus` dùng `Button_Icon_Plus`), **phải lồng prefab** (`PrefabUtility.InstantiatePrefab`) thay vì dựng tay lại node đó.
- Prefab con được dùng để lồng (như `Button_Icon_Plus`) nên để background stretch (`anchor (0,0)-(1,1)`) và icon tỉ lệ theo cha để khi override `sizeDelta` (vd: `96×98 → 68×70`) không bị lệch hoặc tràn.

---

## 2. Quy tắc Text, Outline & Drop Shadow (TMP)

- **Không gọi `TMP_Text.outlineWidth = ...` trực tiếp trên prefab offline** (dễ lỗi `NullReferenceException` hoặc sinh instance material rời).
- Tạo **Material Preset dùng chung** theo màu stroke/shadow tại:
  `Assets/0 Projects/UIKit/Fonts/Materials/LilitaOne_<Hex>_<Width>.mat`
  - Bật `OUTLINE_ON` (`_OutlineWidth`, `_OutlineColor`).
  - Bật `UNDERLAY_ON` (`_UnderlayColor`, `_UnderlayOffsetY`, `_UnderlayDilate`).
- **Text tối màu trên nền sáng** (như label trong setting row, task row) dùng **material gốc không outline**.
- **Raycast Target:** Các thành phần trang trí bên trong Button (Text, Icon, Badge) đặt `raycastTarget = false`, chỉ giữ `raycastTarget = true` trên vùng bấm chính (target graphic).

---

## 3. Thao tác kỹ thuật trong Unity Editor (C# / eval)

### Export sprite còn thiếu từ Penpot
- Dùng Penpot `export_shape` với `mode: "fill"` trên **shape gốc** bên trong board 3-slice/9-slice để lấy PNG nguyên bản không bị cắt/phóng.
- Lưu vào `UIKit/Sprites/...`.
- Cấu hình import: `TextureImporterType.Sprite`, `Uncompressed`, `NPOTScale.None`, và điền `spriteBorder` cho 3-slice/9-slice.

### Lưu ý quan trọng khi tạo Nested Prefab
- **Không dùng `PrefabUtility.LoadPrefabContents`** để `InstantiatePrefab` prefab con rồi `SaveAsPrefabAsset` — Unity có thể làm mất liên kết nested prefab (`IsAnyPrefabInstanceRoot == false`).
- **Cách đúng:**
  1. `PrefabUtility.InstantiatePrefab(parentAsset)` vào scene hiện tại.
  2. `PrefabUtility.InstantiatePrefab(childAsset, parentTransform)` để lồng prefab con.
  3. Chỉnh `RectTransform` (position/size override).
  4. `PrefabUtility.SaveAsPrefabAsset(root, path)`.
  5. `Object.DestroyImmediate(root)`.
  6. `AssetDatabase.SaveAssets()`.

---

## 4. Ví dụ minh họa từ `Section - Buttons`

- **Leaf button đơn giản:**
  `Button / Button / Primary - Green` (`390×140`) → `Button_Primary_Green.prefab` gồm `Button01_l_Green` (`Image.Type.Sliced`) + `Text` (`"CONTINUE"`, `fontSize = 52`, material `LilitaOne_1E7A1BFF_0.22`).
- **Multi-state:**
  `Play_Button.prefab` (`540×220`) chứa `PlayButton_Normal`, `PlayButton_Hard` (có `Difficulty_Tag` dùng `Title_Ribbon02_White1` tint `#2563EB`), `PlayButton_SuperHard` (có `Difficulty_Tag` dùng `Title_Ribbon02_Red`), cả 3 đều ở `(0, 0)` với `pivot (0.5, 0.5)`.
- **Nested prefab:**
  `Booster_Button.prefab` (`180×180`) chứa 4 trạng thái tại `(0, 0)`, trong đó `BoosterButton_Plus/Plus_Badge` là nested instance của `Button_Icon_Plus.prefab` với override `sizeDelta = (68, 70)`, `anchoredPosition = (64, -65)`.
