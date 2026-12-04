export type LangCode =
  | 'en'
  | 'es'
  | 'fr'
  | 'de'
  | 'pt'
  | 'ja'
  | 'ko'
  | 'it'
  | 'id'
  | 'vi'
  | 'nl'
  | 'ru';

export interface LanguageOption {
  code: LangCode;
  label: string;
}

export const LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
  { code: 'ja', label: '日本語' },
  { code: 'fr', label: 'Français' },
  { code: 'de', label: 'Deutsch' },
  { code: 'pt', label: 'Português' },
  { code: 'ko', label: '한국어' },
  { code: 'it', label: 'Italiano' },
  { code: 'id', label: 'Indonesia' },
  { code: 'vi', label: 'Tiếng Việt' },
  { code: 'nl', label: 'Nederlands' },
  { code: 'ru', label: 'русский' },
];

export interface UiCopy {
  navConverter: string;
  navHowTo: string;
  navFormats: string;
  navFaq: string;
  navContact: string;
  pasteLinkBtn: string;
  heroTitle: string;
  heroSubtitle: string;
  inputPlaceholder: string;
  searchAction: string;
  convertAction: string;
  mp3Label: string;
  mp4Label: string;
  previewBtn: string;
  closePreviewBtn: string;
  convertDownloadBtn: string;
  downloadFileBtn: string;
  convertMoreBtn: string;
  searchResultsHeading: string;
  howToHeading: string;
  bitratesHeading: string;
  faqHeading: string;
  contactHeading: string;
  footerCopyright: string;
  footerDisclaimer: string;
}

const EN_COPY: UiCopy = {
  navConverter: 'Converter',
  navHowTo: 'How It Works',
  navFormats: 'Bitrates',
  navFaq: 'FAQ',
  navContact: 'Contact',
  pasteLinkBtn: 'Paste Link',
  heroTitle: 'YouTube, FB, IG & Pinterest Downloader',
  heroSubtitle:
    'Paste a link from YouTube, Facebook, Instagram, or Pinterest—or search YouTube directly—to preview and download 320kbps MP3 audio or HD MP4 video.',
  inputPlaceholder: 'Paste YouTube, Facebook, Instagram, or Pinterest link — or search...',
  searchAction: 'Search',
  convertAction: 'Load Video',
  mp3Label: 'MP3 Audio',
  mp4Label: 'MP4 Video',
  previewBtn: 'Preview Video',
  closePreviewBtn: 'Hide Preview',
  convertDownloadBtn: 'Convert & Download',
  downloadFileBtn: 'Download File',
  convertMoreBtn: 'Convert More',
  searchResultsHeading: 'Search Results',
  howToHeading: 'How to Download & Convert Videos',
  bitratesHeading: 'Bitrate & Format Specifications',
  faqHeading: 'Frequently Asked Questions',
  contactHeading: 'Support & Feedback',
  footerCopyright: '© 2026 Y2MP3. All rights reserved.',
  footerDisclaimer: 'For personal offline educational and archival use only. Respect creators’ copyrights.',
};

const TRANSLATIONS: Partial<Record<LangCode, Partial<UiCopy>>> = {
  es: {
    navConverter: 'Convertidor',
    navHowTo: 'Cómo Funciona',
    navFormats: 'Calidad',
    navFaq: 'Preguntas',
    navContact: 'Contacto',
    pasteLinkBtn: 'Pegar Enlace',
    heroTitle: 'Descargador de YouTube, FB, IG y Pinterest',
    heroSubtitle:
      'Pega un enlace de YouTube, Facebook, Instagram o Pinterest, o busca videos para descargar en MP3 de 320kbps o MP4 HD.',
    inputPlaceholder: 'Pega enlace de YouTube, Facebook, Instagram o Pinterest...',
    searchAction: 'Buscar',
    convertAction: 'Cargar Video',
    mp3Label: 'Audio MP3',
    mp4Label: 'Video MP4',
    previewBtn: 'Vista Previa',
    closePreviewBtn: 'Ocultar Vista',
    convertDownloadBtn: 'Convertir y Descargar',
    downloadFileBtn: 'Descargar Archivo',
    convertMoreBtn: 'Convertir Más',
    searchResultsHeading: 'Resultados de Búsqueda',
    howToHeading: 'Cómo Descargar y Convertir Videos',
    bitratesHeading: 'Comparación de Bitrate y Formatos',
    faqHeading: 'Preguntas Frecuentes',
    contactHeading: 'Soporte y Comentarios',
  },
  fr: {
    navConverter: 'Convertisseur',
    navHowTo: 'Guide',
    navFormats: 'Formats',
    navFaq: 'FAQ',
    navContact: 'Contact',
    pasteLinkBtn: 'Coller le Lien',
    heroTitle: 'Téléchargeur YouTube, FB, IG & Pinterest',
    heroSubtitle:
      'Collez un lien YouTube, Facebook, Instagram ou Pinterest pour prévisualiser et télécharger en MP3 320kbps ou MP4 HD.',
    inputPlaceholder: 'Collez un lien YouTube, Facebook, Instagram ou Pinterest...',
    searchAction: 'Rechercher',
    convertAction: 'Charger',
    mp3Label: 'Audio MP3',
    mp4Label: 'Vidéo MP4',
    previewBtn: 'Aperçu Vidéo',
    closePreviewBtn: 'Masquer Aperçu',
    convertDownloadBtn: 'Convertir et Télécharger',
    downloadFileBtn: 'Télécharger le Fichier',
    convertMoreBtn: 'Nouvelle Conversion',
    searchResultsHeading: 'Résultats de Recherche',
    howToHeading: 'Comment Télécharger et Convertir',
    bitratesHeading: 'Spécifications de Débit et Formats',
    faqHeading: 'Questions Fréquentes',
    contactHeading: 'Assistance et Contact',
  },
  de: {
    navConverter: 'Konverter',
    navHowTo: 'Anleitung',
    navFormats: 'Bitraten',
    navFaq: 'FAQ',
    navContact: 'Kontakt',
    pasteLinkBtn: 'Link Einfügen',
    heroTitle: 'YouTube, FB, IG & Pinterest Downloader',
    heroSubtitle:
      'Link von YouTube, Facebook, Instagram oder Pinterest einfügen, vorhören und als 320kbps MP3 oder HD MP4 laden.',
    inputPlaceholder: 'YouTube-, Facebook-, Instagram- oder Pinterest-Link einfügen...',
    searchAction: 'Suchen',
    convertAction: 'Laden',
    mp3Label: 'MP3 Audio',
    mp4Label: 'MP4 Video',
    previewBtn: 'Vorschau',
    closePreviewBtn: 'Vorschau Ausblenden',
    convertDownloadBtn: 'Konvertieren & Laden',
    downloadFileBtn: 'Datei Herunterladen',
    convertMoreBtn: 'Weiteres Konvertieren',
    searchResultsHeading: 'Suchergebnisse',
    howToHeading: 'So funktioniert der Video Downloader',
    bitratesHeading: 'Bitraten & Format-Übersicht',
    faqHeading: 'Häufig Gestellte Fragen',
    contactHeading: 'Support & Feedback',
  },
  pt: {
    navConverter: 'Conversor',
    navHowTo: 'Como Funciona',
    navFormats: 'Qualidade',
    navFaq: 'FAQ',
    navContact: 'Contato',
    pasteLinkBtn: 'Colar Link',
    heroTitle: 'Baixar Vídeos do YouTube, FB, IG e Pinterest',
    heroSubtitle:
      'Cole um link do YouTube, Facebook, Instagram ou Pinterest para visualizar e baixar em MP3 320kbps ou MP4 HD.',
    inputPlaceholder: 'Cole link do YouTube, Facebook, Instagram ou Pinterest...',
    searchAction: 'Pesquisar',
    convertAction: 'Carregar',
    mp3Label: 'Áudio MP3',
    mp4Label: 'Vídeo MP4',
    previewBtn: 'Pré-visualizar',
    closePreviewBtn: 'Ocultar Prévia',
    convertDownloadBtn: 'Converter e Baixar',
    downloadFileBtn: 'Baixar Arquivo',
    convertMoreBtn: 'Converter Mais',
    searchResultsHeading: 'Resultados da Pesquisa',
    howToHeading: 'Como Baixar e Converter Vídeos',
    bitratesHeading: 'Comparação de Bitrate e Formatos',
    faqHeading: 'Perguntas Frequentes',
    contactHeading: 'Suporte e Contato',
  },
  ja: {
    navConverter: 'コンバーター',
    navHowTo: '使い方',
    navFormats: '音質・形式',
    navFaq: 'よくある質問',
    navContact: 'お問い合わせ',
    pasteLinkBtn: 'URLを貼り付け',
    heroTitle: 'YouTube・FB・IG・Pinterest 動画保存',
    heroSubtitle:
      'YouTube、Facebook、Instagram、PinterestのURLを貼り付けて、320kbpsのMP3音声やHD MP4動画に変換・保存できます。',
    inputPlaceholder: 'YouTube / Facebook / Instagram / Pinterest のURLを貼り付け...',
    searchAction: '検索',
    convertAction: '読み込む',
    mp3Label: 'MP3 音声',
    mp4Label: 'MP4 動画',
    previewBtn: 'プレビュー再生',
    closePreviewBtn: 'プレビューを閉じる',
    convertDownloadBtn: '変換してダウンロード',
    downloadFileBtn: 'ファイルを保存',
    convertMoreBtn: '別の動画を変換',
    searchResultsHeading: '検索結果',
    howToHeading: '動画を保存・変換する手順',
    bitratesHeading: 'ビットレート・形式の仕様',
    faqHeading: 'よくある質問',
    contactHeading: 'サポート・お問い合わせ',
  },
};

export function getUiCopy(lang: LangCode): UiCopy {
  const overrides = TRANSLATIONS[lang];
  if (!overrides) return EN_COPY;
  return { ...EN_COPY, ...overrides };
}
