"""Public product copy. Menu names follow the BookingYou merchant app."""
from typing import NamedTuple


class Guide(NamedTuple):
    # Shared across the booking guide, the merchant link on the homepage and About.
    label: str
    title: str
    summary: str
    caption: str
    setup: str
    steps: tuple[str, str, str]
    formats: str
    uses: tuple[str, str, str]
    questions: tuple[tuple[str, str], ...]
    next_links: tuple[str, str, str, str]
    description: str = ""  # Short preview when the on-page introduction is longer.


COPY = {
    'zh': Guide(
        '掃碼預約教學', '點樣整一張俾客人掃碼預約嘅 QR Code 卡？',
        '店主可以用 BookingYou 產生預約卡，印出嚟放喺櫃枱。店舖開啟網頁預約後，客人掃碼就可以揀服務同時段，免下載 App。網頁預約要等店舖確認先成立。',
        '客人掃碼後見到嘅示範店舖預約頁，可以先睇服務時間同價錢。',
        '喺 App 製作預約卡',
        ('喺商戶版打開「預約連結 / QR Code」，揀「掃碼預約卡片」。核對店名、地區、服務分類同預約網址。',
         '揀 5 款風格其中一款，再揀版面比例。想加店舖相，可以用高對比款嘅封面。',
         '儲存或分享高清 PNG。大量印刷前，先印一張原尺寸樣本，用另一部手機試掃，核對店名、服務同可預約時段。'),
        '櫃枱同社交平台用咩比例？',
        ('櫃枱立牌。預留 QR Code 四邊嘅白位，避免膠架反光。','方形帖文。發佈前檢查平台有冇裁走邊位。','直向限時動態。加埋店舖預約連結，用同一部手機都可以撳入去。'),
        (('客人掃到碼，但揀唔到時間，點算？','先睇店舖有冇暫停網頁預約，或者設定咗只接受 App 預約。再核對服務時長、營業時間、休息日同剩餘名額。'),
         ('可以印客人收到嘅確認連結嗎？','只應該印商戶公開預約連結。提交後收到嘅私人連結可以查看或取消嗰次預約，請客人自行保存。'),
         ('製作預約卡同接單點收費？','預約頁同 QR 卡屬於 BookingYou 免費基本功能，預約零佣金。客人直接向店舖付款。')),
        ('客人網頁預約流程','行業預約指南','基本版收費','下載 BookingYou')),
    'en': Guide(
        'QR booking guide', 'How to create a QR code for appointments',
        'Use BookingYou to make a booking card for your counter. With web booking enabled, customers can scan the code, choose a service and request a time without an app. You confirm each web request.',
        'After scanning, customers see your services, prices and durations. This example shows a demo shop.',
        'Make the card in BookingYou',
        ('In the merchant app, open “Booking Link / QR Code” and select “QR booking cards”. Check the shop name, region, service category and booking URL.',
         'Choose one of five designs and a format. The high-contrast design lets you add a cover photo.',
         'Save or share the high-resolution PNG. Print one copy at its intended size and scan it with a second phone. Check the shop, services and available times before printing more.'),
        'Which format fits each location?',
        ('Counter sign. Leave the white margin around the code and check for glare from the stand.','Square post. Check the preview for cropped edges before publishing.','Vertical story. Add a tappable booking link for people viewing it on the same phone.'),
        (('Why can customers scan the code but not select a time?', 'Check whether web booking is paused or your shop only accepts in-app bookings. Then check the service duration, opening hours, days off and remaining capacity.'),
         ('Can I print a link from a customer’s confirmation?', 'Print the public shop link from your merchant account. Customers should keep their personal booking links private because those links allow them to view or cancel a specific booking.'),
         ('How much does QR booking cost?', 'The booking page and QR card are included in BookingYou’s free core features. Customers pay your shop directly and BookingYou charges no booking commission.')),
        ('See the customer journey','Explore industry guides','Check core pricing','Get BookingYou'),
        description='Create a BookingYou card with a QR code. Enable web booking so customers can scan to request a time without an app. You confirm each appointment.'),
    'ja': Guide(
        'QRコード予約の始め方', 'お店の予約用QRコードを作るには？',
        'BookingYouで予約用QRカードを作成し、店頭に置けます。ウェブ予約を有効にすると、お客様はアプリ不要でメニューと日時を選んで申し込めます。お店が承認すると予約が確定します。',
        '読み取り後に表示されるデモ店舗の予約ページです。所要時間と料金を確認できます。',
        'アプリで予約用QRカードを作る手順',
        ('店舗側の「予約リンク / QRコード」から「予約用QRカード」を開き、店舗名、地域、サービスの種類、予約用URLを確認します。',
         '5種類のデザインから選び、縦横比を決めます。ハイコントラストのデザインにはカバー写真を追加できます。',
         '高解像度のPNG画像を保存または共有します。まず実寸で1枚印刷し、別のスマートフォンで読み取って店舗名、メニュー、空き枠を確認しましょう。'),
        '店頭とSNSでのサイズの選び方',
        ('レジ横の卓上スタンドに。コードの白い余白を残し、光が反射しない向きに置きます。','正方形の投稿に。公開前に、画像の端が切れていないか確認します。','縦長のストーリーズに。同じスマートフォンから開けるよう、予約リンクも添えます。'),
        (('読み取れても時間を選べないときは？','ウェブ予約を一時停止していないか、アプリ限定の設定になっていないかを確認します。次に、メニューの所要時間、営業時間、休業日、残りの定員を確認してください。'),
         ('予約確認用のリンクを印刷してもいいですか？','印刷には店舗用の公開予約リンクを使います。お客様が申込後に受け取るリンクは、その予約の確認やキャンセルができるため、本人だけで保管してください。'),
         ('QRコードでの予約受付に費用はかかりますか？','予約ページとQRカードはBookingYouの無料基本機能です。代金はお客様からお店に直接お支払いいただくため、予約手数料はかかりません。')),
        ('お客様の予約手順','業種別の予約ガイド','基本機能と料金','BookingYouをダウンロード')),
    'zh-CN': Guide(
        '扫码预约指南', '如何为门店制作预约二维码？',
        '用 BookingYou 生成预约卡，打印后放在前台。开启网页预约后，顾客扫码即可选择服务和时间，无需下载 App。门店确认后，网页预约才会生效。',
        '扫码后显示的示例门店预约页，顾客可以查看服务时长和价格。',
        '在 App 内制作预约卡',
        ('在商户端打开「预约链接 / 二维码」，选择「扫码预约卡片」。核对店名、地区、服务分类和预约网址。',
         '从 5 款风格中选择一款，再选画面比例。高对比款支持添加封面图。',
         '保存或分享高清 PNG。先按实际尺寸打印一张，用另一部手机扫码，核对门店、服务和可预约时段后再批量打印。'),
        '前台和社交平台分别用什么比例？',
        ('前台立牌。保留二维码周围的白边，避免支架反光。','方形帖子。发布前检查边缘是否被裁切。','竖屏动态。附上可点击的预约链接，方便用同一部手机查看的顾客。'),
        (('为什么能扫码却无法选择时间？','先检查门店是否暂停网页预约，或设置为仅接受 App 内预约。再核对服务时长、营业时间、休息日和剩余名额。'),
         ('可以打印顾客的预约确认链接吗？','只打印商户端的公开预约链接。提交后收到的私人链接可以查看或取消该次预约，应由顾客本人保管。'),
         ('扫码预约怎么收费？','预约页和二维码卡片属于 BookingYou 的免费基本功能。顾客直接向门店付款，BookingYou 不收预约佣金。')),
        ('顾客网页预约流程','行业预约指南','基本版费用','下载 BookingYou')),
    'ko': Guide(
        'QR 예약 가이드', '매장 예약용 QR 코드는 어떻게 만드나요?',
        'BookingYou에서 QR 예약 카드를 만들어 카운터에 놓아 보세요. 웹 예약을 켜면 고객은 앱 설치 없이 코드를 스캔해 서비스와 시간을 선택할 수 있습니다. 매장이 승인하면 웹 예약이 확정됩니다.',
        '스캔 후 보이는 예시 매장입니다. 고객은 서비스 시간과 가격을 확인할 수 있습니다.',
        '앱에서 QR 예약 카드 만들기',
        ('매장 계정에서 ‘예약 링크 / QR코드’를 열고 ‘QR 예약 카드’를 선택하세요. 매장명, 지역, 서비스 분류, 예약 주소를 확인하세요.',
         '다섯 가지 디자인 중 하나를 고르고 화면 비율을 정하세요. 고대비 디자인에는 표지 사진을 넣을 수 있습니다.',
         '고해상도 PNG를 저장하거나 공유하세요. 실제 크기로 한 장 먼저 인쇄한 뒤 다른 휴대전화로 스캔해 매장명, 서비스, 예약 가능 시간을 확인하세요.'),
        '어떤 비율이 적합할까요?',
        ('탁상용 안내판에 적합합니다. 코드 주변의 흰 여백을 남기고 반사광을 피하세요.','정사각형 게시물에 적합합니다. 올리기 전에 가장자리가 잘리지 않았는지 확인하세요.','세로형 스토리에 적합합니다. 같은 기기에서 바로 열 수 있도록 예약 링크도 추가하세요.'),
        (('스캔은 되는데 시간을 선택할 수 없어요.','웹 예약을 중지했거나 앱 예약만 받도록 설정했는지 확인하세요. 서비스 소요 시간과 영업시간, 휴무일, 남은 정원도 확인하세요.'),
         ('고객의 예약 확인 링크를 인쇄해도 되나요?','매장의 공개 예약 링크만 사용하세요. 고객이 신청 후 받는 개인 링크로 해당 예약을 조회하거나 취소할 수 있으므로 고객 본인만 보관해야 합니다.'),
         ('QR 예약은 얼마인가요?','예약 페이지와 QR 카드는 BookingYou의 무료 기본 기능입니다. 고객은 매장에 직접 결제하며 예약 수수료는 없습니다.')),
        ('고객의 웹 예약 방법','업종별 가이드','기본 요금','BookingYou 다운로드')),
    'ms': Guide(
        'Panduan tempahan QR', 'Cara membuat kod QR untuk tempahan kedai',
        'Buat kad tempahan di BookingYou dan letakkannya di kaunter. Apabila tempahan web diaktifkan, pelanggan boleh mengimbas kod, memilih servis dan memohon slot tanpa aplikasi. Kedai perlu mengesahkan setiap permohonan web.',
        'Contoh halaman kedai selepas imbasan. Pelanggan boleh menyemak tempoh dan harga servis.',
        'Buat kad dalam aplikasi',
        ('Dalam akaun peniaga, buka “Pautan Tempahan / QR Code” dan pilih “Kad QR tempahan”. Semak nama kedai, kawasan, kategori servis dan URL tempahan.',
         'Pilih satu daripada lima reka bentuk dan tetapkan nisbah imej. Gaya kontras tinggi membolehkan anda menambah foto muka depan.',
         'Simpan atau kongsi PNG beresolusi tinggi. Cetak satu salinan pada saiz sebenar. Imbas dengan telefon lain untuk menyemak nama kedai, servis dan slot sebelum mencetak lebih banyak.'),
        'Nisbah yang sesuai mengikut kegunaan',
        ('Paparan di kaunter. Kekalkan ruang putih di sekeliling kod dan elakkan pantulan cahaya.','Hantaran segi empat sama. Semak pratonton supaya bahagian tepi tidak terpotong.','Story menegak. Sertakan pautan tempahan yang boleh dibuka pada telefon yang sama.'),
        (('Mengapa pelanggan tidak boleh memilih masa selepas mengimbas?', 'Semak sama ada tempahan web dijeda atau kedai hanya menerima tempahan melalui aplikasi. Semak juga tempoh servis, waktu operasi, hari tutup dan baki tempat.'),
         ('Bolehkah saya mencetak pautan pengesahan pelanggan?', 'Cetak pautan awam kedai sahaja. Pelanggan perlu menyimpan pautan peribadi mereka kerana pautan itu boleh digunakan untuk melihat atau membatalkan tempahan tersebut.'),
         ('Berapakah kos tempahan QR?', 'Halaman tempahan dan kad QR termasuk dalam ciri asas percuma BookingYou. Pelanggan membayar terus kepada kedai tanpa komisen tempahan.')),
        ('Langkah tempahan pelanggan','Panduan mengikut industri','Harga pelan asas','Muat turun BookingYou'),
        description='Buat kad QR dengan BookingYou. Aktifkan tempahan web supaya pelanggan boleh mengimbas kod dan memohon slot tanpa aplikasi. Kedai mengesahkan tempahan.'),
    'th': Guide(
        'คู่มือจองด้วย QR Code', 'วิธีทำ QR Code สำหรับจองคิวที่ร้าน',
        'สร้างการ์ดจองคิวใน BookingYou แล้ววางไว้ที่เคาน์เตอร์ เมื่อเปิดรับจองผ่านเว็บ ลูกค้าจะสแกน เลือกบริการ และขอจองเวลาได้โดยไม่ต้องติดตั้งแอป การจองผ่านเว็บจะสมบูรณ์เมื่อร้านยืนยัน',
        'ตัวอย่างหน้าร้านที่ลูกค้าเห็นหลังสแกน มีระยะเวลาและราคาของบริการให้ตรวจสอบ',
        'สร้างการ์ดในแอป',
        ('เปิด “ลิงก์การจอง / QR Code” ในบัญชีร้านค้า เลือก “การ์ด QR สำหรับจองคิว” แล้วตรวจสอบชื่อร้าน พื้นที่ ประเภทบริการ และลิงก์จอง',
         'เลือกจาก 5 รูปแบบแล้วกำหนดสัดส่วนภาพ รูปแบบคอนทราสต์สูงใส่ภาพปกได้',
         'บันทึกหรือแชร์ไฟล์ PNG ความละเอียดสูง ลองพิมพ์ขนาดจริงหนึ่งใบแล้วใช้โทรศัพท์อีกเครื่องสแกนเพื่อตรวจสอบชื่อร้าน บริการ และเวลาว่างก่อนพิมพ์เพิ่ม'),
        'เลือกสัดส่วนให้เหมาะกับการใช้งาน',
        ('ป้ายตั้งโต๊ะ เว้นขอบขาวรอบโค้ดและระวังแสงสะท้อนจากกรอบ','โพสต์สี่เหลี่ยมจัตุรัส ดูตัวอย่างก่อนโพสต์เพื่อให้แน่ใจว่าขอบไม่ถูกตัด','สตอรีแนวตั้ง เพิ่มลิงก์จองที่แตะได้สำหรับลูกค้าที่ดูจากโทรศัพท์เครื่องเดียวกัน'),
        (('ทำไมสแกนได้แต่เลือกเวลาไม่ได้', 'ตรวจสอบว่าร้านหยุดรับจองผ่านเว็บชั่วคราวหรือรับจองผ่านแอปเท่านั้น จากนั้นเช็กระยะเวลาบริการ เวลาเปิดร้าน วันหยุด และจำนวนที่ว่าง'),
         ('พิมพ์ลิงก์ยืนยันที่ลูกค้าได้รับได้ไหม', 'ใช้เฉพาะลิงก์จองสาธารณะของร้าน ลิงก์ที่ลูกค้าได้รับหลังส่งคำขอใช้ดูหรือยกเลิกการจองนั้นได้ จึงควรให้ลูกค้าเก็บไว้เป็นส่วนตัว'),
         ('จองด้วย QR Code มีค่าใช้จ่ายเท่าไร', 'หน้าจองและการ์ด QR อยู่ในฟีเจอร์พื้นฐานฟรีของ BookingYou ลูกค้าจ่ายเงินให้ร้านโดยตรงและไม่มีค่าคอมมิชชันการจอง')),
        ('วิธีจองสำหรับลูกค้า','คู่มือตามประเภทธุรกิจ','ราคาแพ็กเกจพื้นฐาน','ดาวน์โหลด BookingYou'),
        description='สร้างการ์ด QR Code ด้วย BookingYou แล้วเปิดรับจองผ่านเว็บ ลูกค้าสแกนเพื่อเลือกบริการและเวลาได้โดยไม่ต้องลงแอป การจองจะสมบูรณ์เมื่อร้านยืนยัน'),
    'vi': Guide(
        'Hướng dẫn đặt lịch bằng QR', 'Cách tạo mã QR đặt lịch cho cửa hàng',
        'Dùng BookingYou để tạo thẻ đặt lịch cho quầy tiếp khách. Khi bạn bật đặt lịch qua web, khách có thể quét mã, chọn dịch vụ và gửi yêu cầu mà không cần cài ứng dụng. Lịch chỉ được chốt sau khi cửa hàng xác nhận.',
        'Trang đặt lịch mẫu sau khi quét mã. Khách có thể xem thời lượng và giá dịch vụ.',
        'Tạo thẻ trong ứng dụng',
        ('Trong tài khoản cửa hàng, mở “Liên kết đặt chỗ / Mã QR” và chọn “Thẻ QR đặt lịch”. Kiểm tra tên cửa hàng, khu vực, loại dịch vụ và đường dẫn đặt lịch.',
         'Chọn một trong năm mẫu và chọn tỉ lệ ảnh. Mẫu tương phản cao cho phép thêm ảnh bìa.',
         'Lưu hoặc chia sẻ tệp PNG độ phân giải cao. In thử một thẻ theo kích thước thật và quét bằng điện thoại khác để kiểm tra cửa hàng, dịch vụ và khung giờ trống.'),
        'Chọn tỉ lệ ảnh theo nơi sử dụng',
        ('Bảng để bàn. Giữ viền trắng quanh mã và tránh ánh sáng phản chiếu từ khung.','Bài đăng vuông. Xem trước để bảo đảm các cạnh không bị cắt.','Tin dọc. Thêm đường dẫn để người xem có thể đặt lịch ngay trên cùng điện thoại.'),
        (('Vì sao khách quét được mã nhưng không chọn được giờ?', 'Kiểm tra xem cửa hàng có tạm dừng đặt lịch qua web hay chỉ nhận lịch trong ứng dụng. Sau đó xem thời lượng dịch vụ, giờ mở cửa, ngày nghỉ và số chỗ còn lại.'),
         ('Có thể in liên kết xác nhận của khách không?', 'Chỉ in đường dẫn đặt lịch công khai của cửa hàng. Khách nên giữ riêng liên kết nhận được sau khi gửi yêu cầu vì liên kết đó cho phép xem hoặc hủy lịch cụ thể.'),
         ('Đặt lịch bằng QR có mất phí không?', 'Trang đặt lịch và thẻ QR thuộc nhóm tính năng cơ bản miễn phí của BookingYou. Khách thanh toán trực tiếp cho cửa hàng và BookingYou không thu hoa hồng đặt lịch.')),
        ('Các bước đặt lịch của khách','Hướng dẫn theo ngành','Giá gói cơ bản','Tải BookingYou'),
        description='Tạo thẻ QR với BookingYou và bật đặt lịch qua web. Khách quét mã, chọn dịch vụ và giờ hẹn mà không cần cài ứng dụng. Cửa hàng xác nhận lịch hẹn.'),
}
