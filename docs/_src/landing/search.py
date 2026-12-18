"""Static homepage copy, schema and responsive previews for all public locales."""
from pathlib import Path
from typing import NamedTuple
import json

from lxml import etree
from PIL import Image

try:
    from booking_guide.copy import COPY
    from landing.localization import LOCALES
except ModuleNotFoundError:  # Allow direct execution of landing/build.py.
    import sys
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from booking_guide.copy import COPY
    from landing.localization import LOCALES

from merchant.build import COPY as MERCHANT, offer

BASE = 'https://bookingyou.app/'


class Home(NamedTuple):
    title: str
    description: str
    keyword: str
    hero: str
    note: str
    languages: str
    gallery: str
    gallery_note: str


HOME = {
    'zh': Home(
        '小店預約系統｜掃碼預約、零佣金、基本功能免費 | BookingYou',
        'BookingYou 係為小店而設嘅預約系統，基本功能免費，預約零佣金。客人掃 QR Code 或打開店舖連結，揀服務同時段，唔使下載 App。店主可以設定每項服務需時、營業時間同休息日，確認網上申請後，喺同一個日曆睇埋電話同即場預約。適合髮型屋、美甲店、私人教練、補習老師同寵物美容店。',
        '小店預約管理系統', '客人掃 QR Code 揀時間，你喺同一個日曆管理網上、電話同上門預約。',
        '網頁預約免下載 App，經店舖確認後成立。', '預約頁語言選項',
        '15 個語言選項', '網頁預約有 15 個語言選項，包括香港同台灣繁體中文。App 可用嘅語言請以安裝版本嘅設定為準。'),
    'ja': Home(
        '個人店の予約管理アプリ｜基本無料・予約手数料なし | BookingYou',
        'BookingYouは美容室やネイルサロン、教室などの個人店向け予約管理アプリです。基本機能は無料で、予約手数料もかかりません。お客様はQRコードやリンクからアプリ不要でメニューと日時を選び、お店の承認で予約が確定します。メニューごとに所要時間を設定でき、電話・店頭・ネットの予約をひとつのカレンダーで管理できます。',
        '個人店のための予約管理アプリ', 'お客様はQRコードから希望の日時を選択。お店では電話・店頭・ネットの予約をひとつのカレンダーで管理できます。',
        'ウェブ予約はアプリ不要。お店の承認で確定します。', '予約ページの表示言語',
        '15種類の言語設定', 'ウェブ予約は香港・台湾の繁体字を含む15種類の言語設定に対応しています。アプリの対応言語は、お使いのバージョンの設定画面でご確認ください。'),
    'en': Home(
        'Appointment Booking App for Small Businesses | BookingYou',
        'Let customers request appointments by QR code or link without an app. Manage phone, walk-in and online bookings in one calendar. Free core tools, no commission.',
        'Appointment booking for small businesses', 'Customers scan a QR code to request a time. Manage those requests alongside phone and walk-in bookings in one calendar.',
        'No app needed for web requests. Your shop confirms each one.', 'Booking page language options',
        '15 language options', 'The web booking page has 15 language options, including Traditional Chinese for Hong Kong and Taiwan. Check the language settings in your installed app for its available options.'),
    'zh-CN': Home(
        '小店预约系统｜扫码预约、零佣金、基本功能免费 | BookingYou',
        'BookingYou 是面向独立门店的预约管理系统，基本功能免费，预约零佣金。顾客扫码或打开门店链接，选择服务和时间，无需下载 App。店主可以设置每项服务的时长、营业时间和休息日，确认在线申请后，在同一个日历中查看电话、到店和网上预约。适合理发店、美甲店、私人教练、辅导老师和宠物美容店。',
        '小店预约管理系统', '顾客扫码选择时间，门店在同一日历管理网上、电话和到店预约。',
        '网页预约无需下载 App，门店确认后生效。', '预约页面语言选项',
        '15 个语言选项', '网页预约提供 15 个语言选项，包括中国香港和中国台湾的繁体中文。App 可用的语言请以已安装版本的设置为准。'),
    'ko': Home(
        '소규모 매장 예약 관리 앱 | 기본 기능 무료, 예약 수수료 없는 BookingYou',
        '고객은 앱 설치 없이 QR 코드나 링크로 예약을 요청하고 매장이 승인하면 확정됩니다. 전화, 방문, 온라인 예약을 하나의 캘린더에서 관리하세요. 기본 기능은 무료이며 예약 수수료가 없습니다.',
        '소규모 매장을 위한 예약 관리 앱', '고객이 QR 코드를 스캔해 원하는 시간을 선택하면 매장은 온라인 요청과 전화, 방문 예약을 한 캘린더에서 관리할 수 있습니다.',
        '웹 예약은 앱 설치 없이 신청하고 매장 승인 후 확정됩니다.', '예약 페이지 언어 설정',
        '15가지 언어 설정', '웹 예약 페이지에서 홍콩 및 대만용 번체 중국어를 포함한 15가지 언어 옵션을 선택할 수 있습니다. 앱에서 사용 가능한 언어는 설치된 버전의 설정에서 확인하세요.'),
    'ms': Home(
        'Aplikasi tempahan untuk perniagaan kecil | BookingYou',
        'Pelanggan boleh memohon slot melalui kod QR tanpa aplikasi. Urus tempahan web, telefon dan di kaunter dalam satu kalendar. Ciri asas percuma tanpa komisen.',
        'Aplikasi tempahan untuk kedai kecil', 'Pelanggan imbas kod QR untuk memilih masa. Urus permohonan dalam talian bersama tempahan telefon dan kaunter dalam satu kalendar.',
        'Tempahan web tidak memerlukan aplikasi dan perlu disahkan oleh kedai.', 'Pilihan bahasa halaman tempahan',
        '15 pilihan bahasa', 'Halaman tempahan web mempunyai 15 pilihan bahasa, termasuk bahasa Cina Tradisional untuk Hong Kong dan Taiwan. Semak tetapan aplikasi yang dipasang untuk pilihan bahasa yang tersedia.'),
    'th': Home(
        'แอปจัดการจองคิวสำหรับร้านเล็ก ไม่มีค่าคอมมิชชัน | BookingYou',
        'ลูกค้าสแกน QR Code เพื่อเลือกบริการและขอจองเวลาได้โดยไม่ต้องติดตั้งแอป ร้านยืนยันและจัดการคิวออนไลน์ โทรศัพท์ และหน้าร้านในปฏิทินเดียว ฟีเจอร์พื้นฐานฟรี',
        'แอปจัดการจองคิวสำหรับร้านเล็ก', 'ลูกค้าสแกน QR Code เพื่อเลือกเวลา ร้านจัดการคำขอออนไลน์พร้อมกับคิวทางโทรศัพท์และหน้าร้านได้ในปฏิทินเดียว',
        'จองผ่านเว็บได้โดยไม่ต้องติดตั้งแอป การจองจะสมบูรณ์เมื่อร้านยืนยัน', 'ตัวเลือกภาษาของหน้าจอง',
        'ตัวเลือกภาษา 15 แบบ', 'หน้าจองผ่านเว็บมีตัวเลือกภาษา 15 แบบ รวมภาษาจีนตัวเต็มสำหรับฮ่องกงและไต้หวัน ตรวจสอบภาษาที่ใช้ได้ในแอปจากการตั้งค่าของเวอร์ชันที่ติดตั้ง'),
    'vi': Home(
        'Ứng dụng quản lý đặt lịch cho tiệm nhỏ | BookingYou',
        'Khách quét mã QR để gửi yêu cầu mà không cần cài ứng dụng. Quản lý lịch qua web, điện thoại và tại quầy trên cùng một lịch. Miễn phí cơ bản, không hoa hồng.',
        'Ứng dụng đặt lịch cho tiệm nhỏ', 'Khách quét mã QR để chọn giờ. Bạn quản lý yêu cầu trực tuyến và lịch hẹn qua điện thoại hoặc tại quầy trên cùng một lịch.',
        'Khách đặt qua web không cần cài ứng dụng. Tiệm xác nhận để chốt lịch.', 'Tùy chọn ngôn ngữ trang đặt lịch',
        '15 tùy chọn ngôn ngữ', 'Trang đặt lịch trên web có 15 lựa chọn ngôn ngữ, bao gồm tiếng Trung phồn thể cho Hồng Kông và Đài Loan. Hãy xem các ngôn ngữ có sẵn trong phần cài đặt của phiên bản ứng dụng đã cài.'),
}

JA_LABELS = {
    '主選單':'メインメニュー', '開啟選單':'メニューを開く', '畫面類別':'画面の種類',
    'BookingYou 吉祥物':'BookingYouのマスコット', 'BookingYou 預約時段畫面':'BookingYouの予約可能な時間帯',
    'BookingYou 商戶管理首頁':'BookingYouの店舗管理画面', '放大商戶管理首頁':'店舗の管理画面を拡大',
    '放大預約時段畫面':'予約できる時間帯を拡大', '圖片詳情':'画像の詳細', '關閉圖片':'画像を閉じる',
    '上一張':'前の画像', '下一張':'次の画像', '語言 / Languages':'言語 / Languages',
    'BookingYou App 與網站裝置展示':'BookingYouのアプリとウェブサイトの表示例',
    'BookingYou iPad App：瀏覽店舖及服務':'iPadでお店とメニューを見る',
    'BookingYou 網站：網頁預約教學':'BookingYouウェブサイトのウェブ予約ガイド',
    'BookingYou 手機 App：服務、時長同價錢':'スマートフォンでメニュー・所要時間・料金を確認',
    '切換電腦畫面':'ウェブサイトの画面を切り替える',
    '電話、iPad 同手提電腦放在明亮木桌上':'テーブルの上に並んだスマートフォンとiPad、ノートパソコン',
}


# The three existing campaign posters contain Japanese text. Supply the
# information conveyed by each image, in addition to its short local caption.
POSTER_ALT = {
    'zh': ('日文海報展示搵服務、睇空檔同管理預約嘅 App 畫面。', '日文海報示範點樣搵服務、比較選項同揀預約日期。', '日文海報展示店舖 QR 卡，亦可以經 Instagram、LINE 同 WhatsApp 分享預約連結。'),
    'ja': ('お店の検索、空き時間の確認、予約管理ができるアプリの画面。', 'サービスを探し、条件を比較して、予約日を選ぶ手順。', '店頭に置くQRカードと、Instagram、LINE、WhatsAppで予約リンクを共有する方法。'),
    'en': ('Japanese poster showing how to find services, check availability and manage bookings in the app.', 'Japanese poster showing how to find a service, compare options and choose a date.', 'Japanese poster with a shop QR card and ways to share the booking link via Instagram, LINE or WhatsApp.'),
    'zh-CN': ('日文海报展示查找服务、查看空闲时段和管理预约的应用界面。', '日文海报展示查找服务、比较选项和选择预约日期的步骤。', '日文海报展示门店二维码卡片，以及通过 Instagram、LINE 和 WhatsApp 分享预约链接的方法。'),
    'ko': ('서비스 검색, 빈 시간 확인, 예약 관리 화면을 보여 주는 일본어 포스터.', '서비스를 찾고 조건을 비교한 뒤 예약 날짜를 고르는 과정을 보여 주는 일본어 포스터.', '매장용 QR 카드와 Instagram, LINE, WhatsApp으로 예약 링크를 공유하는 방법을 소개하는 일본어 포스터.'),
    'ms': ('Poster bahasa Jepun memaparkan cara mencari perkhidmatan, menyemak waktu kosong dan mengurus tempahan dalam aplikasi.', 'Poster bahasa Jepun menunjukkan cara mencari perkhidmatan, membandingkan pilihan dan memilih tarikh.', 'Poster bahasa Jepun memaparkan kad QR kedai dan cara berkongsi pautan tempahan melalui Instagram, LINE dan WhatsApp.'),
    'th': ('โปสเตอร์ภาษาญี่ปุ่นแสดงหน้าจอค้นหาบริการ เช็กเวลาว่าง และจัดการการจองในแอป', 'โปสเตอร์ภาษาญี่ปุ่นแสดงวิธีค้นหาบริการ เปรียบเทียบตัวเลือก และเลือกวันที่จอง', 'โปสเตอร์ภาษาญี่ปุ่นแสดงบัตร QR หน้าร้านและวิธีแชร์ลิงก์จองผ่าน Instagram, LINE และ WhatsApp'),
    'vi': ('Áp phích tiếng Nhật minh họa cách tìm dịch vụ, xem giờ trống và quản lý lịch hẹn trong ứng dụng.', 'Áp phích tiếng Nhật minh họa cách tìm dịch vụ, so sánh các lựa chọn và chọn ngày hẹn.', 'Áp phích tiếng Nhật giới thiệu thẻ QR tại cửa hàng và cách chia sẻ liên kết đặt lịch qua Instagram, LINE và WhatsApp.'),
}


def previews(root):
    """Keep original assets intact for the lightbox and crawlers."""
    for stem in ('deck-phone-slots', 'deck-dashboard', 'deck-hours'):
        with Image.open(root / 'assets' / (stem + '.png')) as source:
            for width in (380, 760):
                size = (width, round(width * source.height / source.width))
                name = f'{stem}-{width}.webp'
                source.resize(size, Image.Resampling.LANCZOS).save(
                    root / 'assets' / name, format='WEBP', quality=90, method=6)


def apply(doc, code):
    """Run after translation so static UI, shared links and page identities agree."""
    home, locale, guide = HOME[code], LOCALES[code], COPY[code]
    path = '/' + locale['path']
    url = BASE + locale['path']
    doc.find('head/title').text = home.title
    for meta in doc.xpath('//head/meta'):
        key = meta.get('name') or meta.get('property')
        if key in ('og:title', 'twitter:title'):
            meta.set('content', home.title)
        if key in ('description', 'og:description', 'twitter:description'):
            meta.set('content', home.description)

    for key, value in [('heroDesc', home.hero), ('heroNote', home.note),
                       ('seoKeyword', home.keyword), ('fact3', home.languages)]:
        # The switcher navigates to another static URL. Exclude these reviewed
        # strings from legacy runtime dictionaries and prevent hydration drift.
        node, = doc.xpath('//*[@data-i18n=$key or @data-home-copy=$key]', key=key)
        node.attrib.pop('data-i18n', None)
        node.set('data-home-copy', key)
        node.text = value
    doc.xpath('//h1/span')[0].tail = ' '
    doc.xpath('//*[@data-i18n="factUnit3"]/..')[0].text = '15 '
    box, = doc.xpath('//*[@id="web-booking"]//*[@class="wb-box shop"]')
    link = box.find('a[@data-qr-guide]')
    if link is None:
        link = etree.SubElement(box, 'a', {'data-qr-guide': '', 'class': 'qr-guide-link'})
    link.set('href', path + 'qr-booking/')
    link.text = guide.label + ' →'
    contact = doc.xpath('//*[@id="web-booking"]//*[@class="wb-steps"]//div[b and span]')[3]
    contact.find('b').text = MERCHANT[code]['contactLabel']
    contact.find('span').text = MERCHANT[code]['contactBody']
    status, = doc.xpath('//*[@id="plans"]//*[@class="pro-status"]')
    prices = status.getparent().xpath('./a[@data-price-guide]')
    price = prices[0] if prices else etree.SubElement(status.getparent(), 'a', {'data-price-guide': ''})
    price.set('href', path + 'pricing/')
    price.text = MERCHANT[code]['heading'] + ' →'
    if code == 'ja':
        for element in doc.xpath('//*[@alt or @aria-label]'):
            for key in ('alt', 'aria-label'):
                if element.get(key) in JA_LABELS:
                    element.set(key, JA_LABELS[element.get(key)])
    for i, alt in enumerate(POSTER_ALT[code], 1):
        poster, = doc.xpath('//img[contains(@src, $name)]', name=f'assets/deck-poster-{i}.jpg')
        poster.set('alt', alt)
    doc.xpath('//*[@id="hero-industry-photos"]/img')[0].set('fetchpriority', 'high')
    for img in doc.xpath('//img[@data-asset="slots" or @data-asset="dashboard" or @data-asset="hours"]'):
        stem = img.get('src').removesuffix('.png')
        img.set('srcset', f'{stem}-380.webp 380w, {stem}-760.webp 760w')
        img.set('sizes', '(max-width: 650px) 36vw, 250px')
    ld, = doc.xpath('//script[@type="application/ld+json"]')
    data = json.loads(ld.text)
    for node in data['@graph']:
        if node['@type'] == 'WebPage':
            node.update(name=home.title, description=home.description,
                        relatedLink=[url + 'industries/', url + 'qr-booking/', url + 'pricing/'])
        if node['@type'] == 'SoftwareApplication':
            node.update(description=home.description, offers=offer(code), image=BASE + 'apps/assets/bookingyou-icon.png',
                        featureList=[h.text_content().strip() for h in doc.xpath('//*[@class="core-card"]/h3')],
                        screenshot=[BASE + src for src in doc.xpath('//*[@id="screen-gallery"]//img/@src')])
    ld.text = json.dumps(data, ensure_ascii=False).replace('<', '\\u003c')


def product_summary(template):
    """Share the URLs and plan amounts with the pages readers can inspect."""
    from app_suite.content import LANGUAGES, PAGES, PLANS
    qr = [f"- [{COPY[key].label}]({BASE}{loc['path']}qr-booking/)" for key, loc in LOCALES.items()]
    suite = [f'- [{name}]({BASE.rstrip("/")}{PAGES[code]})' for code, name in LANGUAGES]
    pricing = ['| BOOKING-POS | USD per month | USD per year |', '| --- | ---: | ---: |']
    pricing.extend(f'| {plan} | {monthly} | {yearly} |' for plan, monthly, yearly, *_ in PLANS)
    fees = [f"- [{MERCHANT[key]['heading']}]({BASE}{loc['path']}pricing/)" for key, loc in LOCALES.items()]
    return (template.replace('{{pricing_guides}}', '\n'.join(fees))
            .replace('{{qr_guides}}', '\n'.join(qr))
            .replace('{{suite_pages}}', '\n'.join(suite))
            .replace('{{pos_plans}}', '\n'.join(pricing)))
