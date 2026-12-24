# Christmas Memory Wonderland — Photo Directory

Thư mục này dùng để lưu trữ toàn bộ ảnh kỷ niệm hiển thị trên **Quả Cầu Disco 3D (3D Photo Disco Sphere)**.

## Cách thêm ảnh mới

1. Copy các file ảnh kỷ niệm vào thư mục này (`public/christmas-memories/`).
   - Hỗ trợ định dạng: `.jpg`, `.jpeg`, `.png`, `.webp`.
   - Khuyến khích đặt tên gọn gàng: `photo-001.jpg`, `photo-002.jpg`, ...
2. Mở file `src/data/christmasMemories.ts` và thêm dòng mới vào mảng `CHRISTMAS_MEMORIES`:

```ts
{
  id: 'memory-009',
  src: '/christmas-memories/photo-009.jpg',
  thumbnail: '/christmas-memories/thumbs/photo-009.jpg', // Tùy chọn: giúp quả cầu tải siêu nhanh
  date: '2026-12-24',
  caption: 'Our cozy Christmas memory ✨',
}
```

## Mẹo tối ưu khi dùng 100–300 ảnh

- Quả cầu 3D tự động nén mỗi ảnh thành thumbnail `256x256` trên bộ nhớ GPU để giữ tốc độ 60fps mượt mà trên cả điện thoại.
- Khi người dùng bấm vào một tấm ảnh, ảnh gốc độ phân giải đầy đủ (`src`) mới được tải để hiển thị trong khung phóng to.
- Nếu một ảnh bị lỗi đường dẫn hoặc chưa kịp tải, quả cầu sẽ tự động hiển thị ô hoa tuyết vàng sang trọng thay vì ô đen bị vỡ.
