-- MIGRATION: cho phép một chương trình khuyến mãi có nhiều loại (hóa đơn + voucher + giảm giá sách).
-- Chạy MỘT LẦN trên database đã tạo từ file mẫu cũ (còn cột PromotionType).
-- Dữ liệu cũ giữ nguyên: mỗi chương trình cũ vẫn có đúng một phần như trước.
-- Sau khi chạy, loại của chương trình được suy ra từ các bảng con:
--   có dòng BillBasedPromotion  -> có giảm giá hóa đơn
--   có dòng VoucherPromotion    -> có voucher
--   có dòng ProductPromotion    -> có giảm giá sách
-- Cách chạy: mysql -uroot BookShopManagement < docs/migrations/2026-12-22-promotion-multi-type.sql
-- Nên sao lưu trước: mysqldump -uroot BookShopManagement > backup.sql

START TRANSACTION;

-- 1. Bỏ khóa ngoại ghép (PromotionID, PromotionType) ở 3 bảng con.
ALTER TABLE BillBasedPromotion DROP FOREIGN KEY IF EXISTS FK_BillPromo_Promotions;
ALTER TABLE VoucherPromotion   DROP FOREIGN KEY IF EXISTS FK_VoucherPromo_Promotions;
ALTER TABLE ProductPromotion   DROP FOREIGN KEY IF EXISTS FK_ProductPromo_Promotions;

-- 2. Bỏ chỉ mục và ràng buộc CHECK gắn với cột PromotionType.
ALTER TABLE BillBasedPromotion DROP INDEX IF EXISTS FK_BillPromo_Promotions, DROP CONSTRAINT IF EXISTS CK_BillPromo_Type;
ALTER TABLE VoucherPromotion   DROP INDEX IF EXISTS FK_VoucherPromo_Promotions, DROP CONSTRAINT IF EXISTS CK_VoucherPromo_Type;
ALTER TABLE ProductPromotion   DROP INDEX IF EXISTS FK_ProductPromo_Promotions, DROP CONSTRAINT IF EXISTS CK_ProductPromo_Type;
ALTER TABLE Promotions         DROP INDEX IF EXISTS UQ_Promotions_ID_Type, DROP CONSTRAINT IF EXISTS CK_Promotions_Type;

-- 3. Bỏ cột PromotionType.
ALTER TABLE BillBasedPromotion DROP COLUMN IF EXISTS PromotionType;
ALTER TABLE VoucherPromotion   DROP COLUMN IF EXISTS PromotionType;
ALTER TABLE ProductPromotion   DROP COLUMN IF EXISTS PromotionType;
ALTER TABLE Promotions         DROP COLUMN IF EXISTS PromotionType;

-- 4. Tạo lại khóa ngoại đơn giản theo PromotionID (xóa chương trình thì xóa luôn các phần con).
ALTER TABLE BillBasedPromotion ADD CONSTRAINT FK_BillPromo_Promotions
    FOREIGN KEY (PromotionID) REFERENCES Promotions(PromotionID) ON DELETE CASCADE;
ALTER TABLE VoucherPromotion ADD CONSTRAINT FK_VoucherPromo_Promotions
    FOREIGN KEY (PromotionID) REFERENCES Promotions(PromotionID) ON DELETE CASCADE;
ALTER TABLE ProductPromotion ADD CONSTRAINT FK_ProductPromo_Promotions
    FOREIGN KEY (PromotionID) REFERENCES Promotions(PromotionID) ON DELETE CASCADE;

COMMIT;

-- Kiểm tra: mọi chương trình phải có ít nhất một phần (kết quả mong đợi: 0).
SELECT COUNT(*) AS PromotionWithoutPart FROM Promotions p
WHERE NOT EXISTS (SELECT 1 FROM BillBasedPromotion b WHERE b.PromotionID=p.PromotionID)
  AND NOT EXISTS (SELECT 1 FROM VoucherPromotion v WHERE v.PromotionID=p.PromotionID)
  AND NOT EXISTS (SELECT 1 FROM ProductPromotion d WHERE d.PromotionID=p.PromotionID);
