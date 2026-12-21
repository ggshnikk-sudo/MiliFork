// Translations for the network-request panel added by MiliFork. The upstream tag has no such
// strings; applying them here keeps every public locale complete on a clean rebuild.

const KEYS = [
  'Сетевые запросы',
  'Локальный журнал запросов: адрес, назначение, статус, размер. Токены и Cookie не сохраняются.',
  'Показать',
  'Журнал пуст',
  'Журнал скопирован',
  'Не удалось скопировать',
  'Журнал очищен',
  'Очистить',
  'Пока запросов нет.',
]

const TRANSLATIONS = {
  en: ['Network requests', 'Local request log: address, purpose, status, size. Tokens and cookies are not stored.', 'Show', 'Log is empty', 'Log copied', 'Could not copy', 'Log cleared', 'Clear', 'No requests yet.'],
  zh: ['网络请求', '本地请求日志：地址、用途、状态、大小。不会保存令牌和 Cookie。', '显示', '日志为空', '日志已复制', '复制失败', '日志已清除', '清除', '暂无请求。'],
  hi: ['नेटवर्क अनुरोध', 'स्थानीय अनुरोध लॉग: पता, उद्देश्य, स्थिति, आकार। टोकन और कुकीज़ सहेजी नहीं जातीं।', 'दिखाएँ', 'लॉग खाली है', 'लॉग कॉपी हो गया', 'कॉपी नहीं हो सका', 'लॉग साफ़ हो गया', 'साफ़ करें', 'अभी कोई अनुरोध नहीं है।'],
  es: ['Solicitudes de red', 'Registro local de solicitudes: dirección, propósito, estado, tamaño. No se guardan tokens ni cookies.', 'Mostrar', 'El registro está vacío', 'Registro copiado', 'No se pudo copiar', 'Registro borrado', 'Borrar', 'Aún no hay solicitudes.'],
  ar: ['طلبات الشبكة', 'سجل الطلبات المحلي: العنوان، الغرض، الحالة، الحجم. لا يتم حفظ الرموز أو ملفات تعريف الارتباط.', 'إظهار', 'السجل فارغ', 'تم نسخ السجل', 'تعذّر النسخ', 'تم مسح السجل', 'مسح', 'لا توجد طلبات بعد.'],
  fr: ['Requêtes réseau', 'Journal local des requêtes : adresse, objectif, statut, taille. Les jetons et les cookies ne sont pas enregistrés.', 'Afficher', 'Le journal est vide', 'Journal copié', 'Impossible de copier', 'Journal effacé', 'Effacer', 'Aucune requête pour l’instant.'],
  bn: ['নেটওয়ার্ক অনুরোধ', 'স্থানীয় অনুরোধ লগ: ঠিকানা, উদ্দেশ্য, অবস্থা, আকার। টোকেন এবং কুকি সংরক্ষণ করা হয় না।', 'দেখান', 'লগ খালি', 'লগ কপি করা হয়েছে', 'কপি করা যায়নি', 'লগ মুছে ফেলা হয়েছে', 'মুছুন', 'এখনো কোনো অনুরোধ নেই।'],
  'pt-BR': ['Solicitações de rede', 'Registro local de solicitações: endereço, finalidade, status, tamanho. Tokens e cookies não são salvos.', 'Mostrar', 'O registro está vazio', 'Registro copiado', 'Não foi possível copiar', 'Registro limpo', 'Limpar', 'Ainda não há solicitações.'],
  id: ['Permintaan jaringan', 'Log permintaan lokal: alamat, tujuan, status, ukuran. Token dan cookie tidak disimpan.', 'Tampilkan', 'Log kosong', 'Log disalin', 'Gagal menyalin', 'Log dihapus', 'Hapus', 'Belum ada permintaan.'],
  ur: ['نیٹ ورک کی درخواستیں', 'مقامی درخواست لاگ: پتہ، مقصد، حالت، سائز۔ ٹوکن اور کوکیز محفوظ نہیں کی جاتیں۔', 'دکھائیں', 'لاگ خالی ہے', 'لاگ کاپی ہو گیا', 'کاپی نہیں ہو سکی', 'لاگ صاف ہو گیا', 'صاف کریں', 'ابھی کوئی درخواست نہیں ہے۔'],
  de: ['Netzwerk-Anfragen', 'Lokales Anfrageprotokoll: Adresse, Zweck, Status, Größe. Token und Cookies werden nicht gespeichert.', 'Anzeigen', 'Protokoll ist leer', 'Protokoll kopiert', 'Kopieren fehlgeschlagen', 'Protokoll gelöscht', 'Löschen', 'Noch keine Anfragen.'],
  ja: ['ネットワーク要求', 'ローカル要求ログ: アドレス、目的、ステータス、サイズ。トークンと Cookie は保存されません。', '表示', 'ログは空です', 'ログをコピーしました', 'コピーできませんでした', 'ログをクリアしました', 'クリア', '要求はまだありません。'],
  vi: ['Yêu cầu mạng', 'Nhật ký yêu cầu cục bộ: địa chỉ, mục đích, trạng thái, kích thước. Không lưu token và cookie.', 'Hiện', 'Nhật ký trống', 'Đã sao chép nhật ký', 'Không thể sao chép', 'Đã xóa nhật ký', 'Xóa', 'Chưa có yêu cầu nào.'],
  te: ['నెట్‍వర్క్ అభ్యర్థనలు', 'స్థానిక అభ్యర్థన లాగ్: చిరునామా, ఉద్దేశ్యం, స్థితి, పరిమాణం. టోకెన్లు మరియు కుకీలు భద్రపరచబడవు.', 'చూపించు', 'లాగ్ ఖాలీగా ఉంది', 'లాగ్ కాపీ చేయబడింది', 'కాపీ చేయలేకపోయింది', 'లాగ్ తుడిచివేయబడింది', 'తుడిచివేయి', 'ఇంకా అభ్యర్థనలు లేవు.'],
  tr: ['Ağ istekleri', 'Yerel istek günlüğü: adres, amaç, durum, boyut. Token’lar ve çerezler kaydedilmez.', 'Göster', 'Günlük boş', 'Günlük kopyalandı', 'Kopyalanamadı', 'Günlük temizlendi', 'Temizle', 'Henüz istek yok.'],
  ko: ['네트워크 요청', '로컬 요청 로그: 주소, 목적, 상태, 크기. 토큰과 쿠키는 저장되지 않습니다.', '표시', '로그가 비어 있습니다', '로그 복사됨', '복사하지 못했습니다', '로그 지워짐', '지우기', '아직 요청이 없습니다.'],
  pl: ['Żądania sieciowe', 'Lokalny dziennik żądań: adres, cel, status, rozmiar. Tokeny i ciasteczka nie są zapisywane.', 'Pokaż', 'Dziennik jest pusty', 'Dziennik skopiowany', 'Nie udało się skopiować', 'Dziennik wyczyszczony', 'Wyczyść', 'Jeszcze nie ma żądań.'],
  uk: ['Мережеві запити', 'Локальний журнал запитів: адреса, призначення, статус, розмір. Токени та файли cookie не зберігаються.', 'Показати', 'Журнал порожній', 'Журнал скопійовано', 'Не вдалося скопіювати', 'Журнал очищено', 'Очистити', 'Запитів ще немає.'],
  sr: ['Мрежни захтеви', 'Локални дневник захтева: адреса, сврха, статус, величина. Токени и колачићи се не чувају.', 'Прикажи', 'Дневник је празан', 'Дневник је копиран', 'Копирање није успело', 'Дневник је обрисан', 'Обриши', 'Још нема захтева.'],
  sk: ['Sieťové požiadavky', 'Miestny denník požiadaviek: adresa, účel, stav, veľkosť. Tokeny a cookies sa neukladajú.', 'Zobraziť', 'Denník je prázdny', 'Denník skopírovaný', 'Nepodarilo sa skopírovať', 'Denník vyčistený', 'Vymazať', 'Zatiaľ žiadne požiadavky.'],
}

export function netLogTranslationKeys() {
  return KEYS
}

/** Add the panel strings to every public locale. Returns the number of files changed. */
export function applyNetLogTranslations(fs, path, root, log) {
  let changed = 0
  for (const [code, values] of Object.entries(TRANSLATIONS)) {
    if (values.length !== KEYS.length) throw new Error(`translation count mismatch for ${code}`)
    const p = path.join(root, 'src/i18n/locales', code + '.json')
    if (!fs.existsSync(p)) throw new Error(`missing locale: ${p}`)
    const raw = fs.readFileSync(p, 'utf8')
    const crlf = raw.includes('\r\n')
    const normalized = crlf ? raw.replaceAll('\r\n', '\n') : raw
    const table = JSON.parse(normalized)
    const additions = []
    for (let i = 0; i < KEYS.length; i++) {
      if (table[KEYS[i]]) continue
      additions.push('  ' + JSON.stringify(KEYS[i]) + ': ' + JSON.stringify(values[i]))
    }
    if (!additions.length) continue
    const end = normalized.lastIndexOf('\n}')
    if (end < 0) throw new Error(`unexpected JSON layout in ${p}`)
    const next = normalized.slice(0, end) + ',\n' + additions.join(',\n') + normalized.slice(end)
    JSON.parse(next)
    fs.writeFileSync(p, crlf ? next.replaceAll('\n', '\r\n') : next)
    log(`localized ${code} (${additions.length})`)
    changed++
  }
  return changed
}
