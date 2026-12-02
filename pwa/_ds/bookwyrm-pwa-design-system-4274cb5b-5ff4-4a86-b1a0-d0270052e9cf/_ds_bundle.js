/* @ds-bundle: {"format":3,"namespace":"BookwyrmPWADesignSystem_4274cb","components":[],"sourceHashes":{"ui_kits/pwa/BookDetail.jsx":"ce9599f469e7","ui_kits/pwa/Chrome.jsx":"e4821083d85f","ui_kits/pwa/Composer.jsx":"6964a0fb24bf","ui_kits/pwa/HashtagFeed.jsx":"f9017f407088","ui_kits/pwa/HomeScreen.jsx":"b9ed5ad84b2b","ui_kits/pwa/Moderation.jsx":"57a754098b3f","ui_kits/pwa/ModerationSettings.jsx":"56d7bcf8d7ab","ui_kits/pwa/PostThread.jsx":"50a36322ef01","ui_kits/pwa/Primitives.jsx":"da50b4237255","ui_kits/pwa/Profile.jsx":"e16ca955ba62","ui_kits/pwa/Reader.jsx":"038126824a01","ui_kits/pwa/SearchExplore.jsx":"31160bc4c042","ui_kits/pwa/Settings.jsx":"d3d28dfffe61","ui_kits/pwa/Shelves.jsx":"f6c0b2b9d910","ui_kits/pwa/ios-frame.jsx":"d67eb3ffe562","ui_kits/social/PostActions.jsx":"9b59d8bac837","ui_kits/social/PostMedia.jsx":"720bd3169684","ui_kits/social/PostMediaRouter.jsx":"0f8d7c5d0794","ui_kits/social/RichText.jsx":"3045eb1cde76","ui_kits/social/SocialAside.jsx":"88c8a8f61fa4","ui_kits/social/SocialCompose.jsx":"3d2243d85715","ui_kits/social/SocialFeedSwitcher.jsx":"5955793c491f","ui_kits/social/SocialPrimitives.jsx":"2e8587184c3d","ui_kits/social/SocialSidebar.jsx":"240320e9cd09","ui_kits/social/SocialTimeline.jsx":"e273b060aa1e","ui_kits/social/Thread.jsx":"ef8be905ac46"},"inlinedExternals":[],"unexposedExports":[]} */

(() => {

const __ds_ns = (window.BookwyrmPWADesignSystem_4274cb = window.BookwyrmPWADesignSystem_4274cb || {});

const __ds_scope = {};

(__ds_ns.__errors = __ds_ns.__errors || []);

// ui_kits/pwa/BookDetail.jsx
try { (() => {
// BookDetail.jsx — Oku-inspired book page. Format-aware (novel · manga · comic …),
// credits author + illustrator, supports upcoming/pre-order releases, opens the reader.

const SAMPLE_NOVEL = {
  type: 'novel',
  title: 'The Left Hand of Darkness',
  author: 'Ursula K. Le Guin',
  cover: '../../assets/cover-sage.svg',
  pages: 304,
  page: 184,
  percent: 60,
  released: 'March 1969',
  language: 'English',
  isbn: '978-0-441-47812-5',
  publisher: 'Ace Books',
  blurb: "A lone human envoy is sent to Gethen, an icebound world whose inhabitants change sex monthly. He must overcome his ignorance and stubborn personal pride if he is to carry out his mission and survive.",
  avg: 4.2,
  reviewCount: 1284,
  google: 4.4,
  goodreads: 4.06,
  onShelves: 12_487,
  status: 'reading'
};
const SAMPLE_MANGA = {
  type: 'manga',
  title: 'Tidewrack',
  author: 'Rei Sasaki',
  illustrator: 'Kanae Mori',
  cover: '../../assets/manga-04.svg',
  volumes: 8,
  chapters: 64,
  chapter: 47,
  percent: 73,
  released: 'Vol. 1 · 2021',
  ongoing: true,
  language: 'Japanese',
  translation: 'English · Vol. 1–8',
  demographic: 'Seinen',
  direction: 'rtl',
  isbn: '978-4-08-883201-9',
  publisher: 'Hakuyō Comics',
  blurb: "On a coast where the tide takes more than it gives, a salvager who can hear the drowned is hired to raise a sunken city — and everything it was meant to keep buried.",
  avg: 4.6,
  reviewCount: 3120,
  google: 4.7,
  goodreads: 4.41,
  onShelves: 28_904,
  status: 'reading'
};
const SAMPLE_UPCOMING = {
  type: 'graphic-novel',
  title: 'The Glass Hours',
  author: 'Noa Brandt',
  illustrator: 'Émile Roux',
  cover: '../../assets/cover-paper.svg',
  pages: 248,
  releaseDate: 'September 3, 2026',
  releaseIn: 'in 11 weeks',
  language: 'English',
  publisher: 'Pillar & Vane',
  blurb: "A clockmaker's apprentice discovers her city runs on borrowed time — and that the debt is nearly due. A wordless prologue opens a story told as much in glass as in ink.",
  avg: null,
  reviewCount: 0,
  onShelves: 2_140,
  status: 'upcoming'
};
function BookDetail({
  onBack,
  book: bookProp,
  onRead,
  onMoreBook,
  onOpenReview
}) {
  const book = bookProp || SAMPLE_NOVEL;
  const fmt = (window.BOOK_FORMATS || {})[book.type] || {};
  const upcoming = book.status === 'upcoming';
  const [status, setStatus] = React.useState(book.status === 'upcoming' ? null : book.status || 'reading');
  const reviewsRef = React.useRef(null);
  const scrollToReviews = () => reviewsRef.current && reviewsRef.current.scrollIntoView({
    behavior: 'smooth',
    block: 'start'
  });
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'sticky',
      top: 0,
      zIndex: 5,
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '8px 12px',
      minHeight: 44,
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      borderBottom: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement(IconBtn, {
    icon: "ph-caret-left",
    onClick: onBack
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500,
      color: 'var(--fg2)',
      maxWidth: 190,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement(IconBtn, {
    icon: "ph-share-network"
  }), /*#__PURE__*/React.createElement(IconBtn, {
    icon: "ph-dots-three",
    onClick: onMoreBook
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '28px 20px 22px',
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'inline-block',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement(BookCover, {
    src: book.cover,
    w: 156
  }), upcoming && /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 8,
      left: -6,
      padding: '4px 10px',
      borderRadius: 999,
      background: 'var(--accent-500)',
      color: 'var(--fg-on-accent)',
      font: '600 10px/1 var(--font-sans)',
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      boxShadow: 'var(--shadow-2)'
    }
  }, "Pre-order")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'center',
      marginTop: 18,
      marginBottom: 6
    }
  }, /*#__PURE__*/React.createElement(FormatBadge, {
    type: book.type
  })), /*#__PURE__*/React.createElement("h1", {
    className: "title-book",
    style: {
      margin: '0 0 8px',
      fontSize: 26,
      lineHeight: 1.15,
      letterSpacing: '-0.005em'
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement(Byline, {
    author: book.author,
    illustrator: book.illustrator,
    type: book.type,
    size: 15,
    wrap: true
  })), upcoming ? /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 7,
      color: 'var(--accent-700)',
      fontSize: 13,
      fontWeight: 500
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-calendar-dots"
  }), "Releases ", book.releaseDate, " \xB7 ", book.releaseIn) : /*#__PURE__*/React.createElement("button", {
    onClick: scrollToReviews,
    style: {
      marginTop: 12,
      padding: '6px 12px',
      background: 'transparent',
      border: 'none',
      cursor: 'pointer',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      color: 'var(--fg2)'
    }
  }, /*#__PURE__*/React.createElement(Stars, {
    value: Math.round(book.avg),
    size: 15
  }), /*#__PURE__*/React.createElement("span", {
    className: "meta",
    style: {
      fontSize: 13,
      color: 'var(--fg2)'
    }
  }, book.avg.toFixed(1), " \xB7 ", book.reviewCount.toLocaleString(), " reviews"), /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-right",
    style: {
      fontSize: 12,
      color: 'var(--fg4)'
    }
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 20px 24px'
    }
  }, upcoming ? /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "accent",
    size: "lg",
    full: true,
    icon: "ph-bookmark-simple"
  }, "Pre-order"), /*#__PURE__*/React.createElement(Btn, {
    variant: "secondary",
    size: "lg",
    full: true,
    icon: "ph-bell"
  }, "Remind me")) : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(StateButton, {
    id: "read",
    label: "Read",
    icon: "ph-check-circle",
    active: status === 'read',
    onClick: () => setStatus('read'),
    color: "var(--sage-500)"
  }), /*#__PURE__*/React.createElement(StateButton, {
    id: "reading",
    label: "Reading",
    icon: "ph-book-open",
    active: status === 'reading',
    onClick: () => setStatus('reading'),
    color: "var(--spine-500)"
  }), /*#__PURE__*/React.createElement(StateButton, {
    id: "want",
    label: "Want",
    icon: "ph-bookmark-simple",
    active: status === 'want',
    onClick: () => setStatus('want'),
    color: "var(--accent-500)"
  })), status === 'reading' && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      padding: 14,
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      borderRadius: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 500
    }
  }, fmt.visual ? `Ch. ${book.chapter} of ${book.chapters}` : `p. ${book.page} of ${book.pages}`), /*#__PURE__*/React.createElement("span", {
    className: "meta",
    style: {
      fontSize: 11
    }
  }, book.percent, "%")), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 3,
      background: 'var(--paper-300)',
      borderRadius: 999,
      overflow: 'hidden',
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      background: 'var(--spine-500)',
      width: `${book.percent}%`
    }
  })), /*#__PURE__*/React.createElement(Btn, {
    variant: "primary",
    size: "md",
    full: true,
    icon: fmt.visual ? 'ph-book-open-text' : 'ph-book-open',
    onClick: () => onRead && onRead(book)
  }, "Continue reading")), status !== 'reading' && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "secondary",
    size: "md",
    full: true,
    icon: fmt.visual ? 'ph-book-open-text' : 'ph-book-open',
    onClick: () => onRead && onRead(book)
  }, fmt.visual ? 'Open reader' : 'Start reading')))), /*#__PURE__*/React.createElement(Section, {
    title: "About"
  }, /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      margin: 0,
      color: 'var(--fg1)'
    }
  }, book.blurb)), /*#__PURE__*/React.createElement(Section, {
    title: "Details"
  }, /*#__PURE__*/React.createElement("dl", {
    style: {
      margin: 0,
      padding: 0,
      display: 'grid',
      gridTemplateColumns: 'auto 1fr',
      columnGap: 24,
      rowGap: 0
    }
  }, fmt.visual ? /*#__PURE__*/React.createElement(React.Fragment, null, book.volumes != null && /*#__PURE__*/React.createElement(Detail, {
    term: "Volumes",
    def: book.ongoing ? `${book.volumes} · ongoing` : book.volumes
  }), book.chapters != null && /*#__PURE__*/React.createElement(Detail, {
    term: "Chapters",
    def: book.chapters
  }), /*#__PURE__*/React.createElement(Detail, {
    term: "First published",
    def: book.released
  }), book.demographic && /*#__PURE__*/React.createElement(Detail, {
    term: "Demographic",
    def: book.demographic
  }), book.direction && /*#__PURE__*/React.createElement(Detail, {
    term: "Reading direction",
    def: book.direction === 'rtl' ? 'Right to left' : book.direction === 'webtoon' ? 'Vertical scroll' : 'Left to right'
  }), /*#__PURE__*/React.createElement(Detail, {
    term: "Original language",
    def: book.language
  }), book.translation && /*#__PURE__*/React.createElement(Detail, {
    term: "Translation",
    def: book.translation
  }), /*#__PURE__*/React.createElement(Detail, {
    term: "Publisher",
    def: book.publisher
  }), /*#__PURE__*/React.createElement(Detail, {
    term: "ISBN",
    def: book.isbn,
    mono: true,
    last: true
  })) : /*#__PURE__*/React.createElement(React.Fragment, null, book.pages != null && /*#__PURE__*/React.createElement(Detail, {
    term: "Pages",
    def: book.pages
  }), /*#__PURE__*/React.createElement(Detail, {
    term: upcoming ? 'Releases' : 'Published',
    def: book.releaseDate || book.released
  }), /*#__PURE__*/React.createElement(Detail, {
    term: "Publisher",
    def: book.publisher
  }), /*#__PURE__*/React.createElement(Detail, {
    term: "Language",
    def: book.language
  }), book.isbn && /*#__PURE__*/React.createElement(Detail, {
    term: "ISBN",
    def: book.isbn,
    mono: true,
    last: true
  })))), !upcoming && /*#__PURE__*/React.createElement(Section, {
    title: "Ratings"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      borderRadius: 14,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement(RatingCell, {
    label: "RYU.",
    value: book.avg.toFixed(1),
    sub: `${book.reviewCount.toLocaleString()} ratings`
  }), /*#__PURE__*/React.createElement(RatingCell, {
    label: "Goodreads",
    value: book.goodreads.toFixed(2),
    sub: "247k ratings",
    divider: true
  }), /*#__PURE__*/React.createElement(RatingCell, {
    label: "Google",
    value: book.google.toFixed(1),
    sub: "1.2k ratings",
    divider: true
  }))), /*#__PURE__*/React.createElement(Section, {
    title: "Community"
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '14px 16px',
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      borderRadius: 14
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 36,
      height: 36,
      borderRadius: 10,
      background: 'var(--paper-200)',
      color: 'var(--fg2)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-books",
    style: {
      fontSize: 20
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 500
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontVariantNumeric: 'tabular-nums'
    }
  }, book.onShelves.toLocaleString()), " ", upcoming ? 'want to read' : 'bookshelves'), /*#__PURE__*/React.createElement("div", {
    className: "meta",
    style: {
      fontSize: 12
    }
  }, "across the fediverse")), /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-right",
    style: {
      color: 'var(--fg4)'
    }
  }))), !upcoming && /*#__PURE__*/React.createElement("div", {
    ref: reviewsRef
  }, /*#__PURE__*/React.createElement(Section, {
    title: "Reviews",
    action: `All ${book.reviewCount.toLocaleString()}`
  }, /*#__PURE__*/React.createElement(Review, {
    author: "Inez Bramble",
    handle: "@inez@bookwyrm.social",
    color: "var(--accent-300)",
    rating: 5,
    time: "finished Apr 02",
    body: "A book that takes the long way around to its single, perfect thought. I'll be thinking about it all year.",
    onMore: onMoreBook,
    onOpen: onOpenReview
  }), /*#__PURE__*/React.createElement(Review, {
    author: "Petros K.",
    handle: "@petros@mastodon.online",
    color: "var(--sage-500)",
    rating: 4,
    time: "finished Mar 18",
    body: "One of the great patient stories \u2014 the kind that earns its quiet ending paragraph by paragraph.",
    onMore: onMoreBook,
    onOpen: onOpenReview
  }), /*#__PURE__*/React.createElement(Review, {
    author: "Theo Marlow",
    handle: "@theo@bookwyrm.social",
    color: "var(--paper-300)",
    rating: 4,
    time: "finished Feb 11",
    body: "A generous narrator. The closer you read it, the bigger it gets.",
    onMore: onMoreBook,
    onOpen: onOpenReview
  }))));
}

// ──── Sub-components ─────────────────────────────────────────

function Section({
  title,
  action,
  children
}) {
  return /*#__PURE__*/React.createElement("section", {
    style: {
      padding: '24px 20px',
      borderTop: '1px solid var(--hairline)',
      marginTop: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      fontSize: 17,
      fontWeight: 600,
      letterSpacing: '-0.006em'
    }
  }, title), action && /*#__PURE__*/React.createElement("a", {
    href: "#",
    style: {
      fontSize: 13,
      color: 'var(--fg-link)',
      textDecoration: 'none',
      fontWeight: 500
    }
  }, action)), children);
}
function StateButton({
  label,
  icon,
  active,
  onClick,
  color
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      gap: 6,
      padding: '14px 8px',
      borderRadius: 14,
      cursor: 'pointer',
      background: active ? color : 'var(--bg-card)',
      border: `1px solid ${active ? 'transparent' : 'var(--hairline)'}`,
      color: active ? '#F5F4F1' : 'var(--fg2)',
      transition: 'background var(--dur-base) var(--ease-standard), color var(--dur-base) var(--ease-standard)',
      boxShadow: active ? 'var(--shadow-2)' : 'none'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${active ? 'ph-fill' : ''} ${icon}`,
    style: {
      fontSize: 22
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      font: '500 13px/1 var(--font-sans)'
    }
  }, label));
}
function Detail({
  term,
  def,
  mono,
  last
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("dt", {
    style: {
      padding: '10px 0',
      borderBottom: last ? 'none' : '1px solid var(--hairline)',
      fontSize: 13,
      color: 'var(--fg3)',
      fontWeight: 500,
      letterSpacing: '0.01em'
    }
  }, term), /*#__PURE__*/React.createElement("dd", {
    style: {
      padding: '10px 0',
      borderBottom: last ? 'none' : '1px solid var(--hairline)',
      margin: 0,
      fontSize: 14,
      color: 'var(--fg1)',
      textAlign: 'right',
      fontFamily: mono ? 'var(--font-mono)' : 'var(--font-sans)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, def));
}
function RatingCell({
  label,
  value,
  sub,
  divider
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '16px 12px',
      textAlign: 'center',
      borderLeft: divider ? '1px solid var(--hairline)' : 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
      color: 'var(--fg3)',
      fontWeight: 500
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'var(--font-display)',
      fontWeight: 900,
      fontSize: 28,
      letterSpacing: '-0.02em',
      color: 'var(--fg1)',
      lineHeight: 1,
      marginTop: 6,
      fontVariantNumeric: 'tabular-nums'
    }
  }, value), /*#__PURE__*/React.createElement("div", {
    className: "meta",
    style: {
      marginTop: 4,
      fontSize: 10
    }
  }, sub));
}
function Review({
  author,
  handle,
  rating,
  time,
  body,
  color,
  onMore,
  onOpen
}) {
  return /*#__PURE__*/React.createElement("div", {
    onClick: () => onOpen && onOpen({
      author,
      handle,
      body,
      rating,
      avatarColor: color
    }),
    style: {
      padding: '14px 0',
      borderTop: '1px solid var(--hairline)',
      cursor: onOpen ? 'pointer' : 'default'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 10,
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: author,
    size: 28,
    color: color,
    src: avatarFor(handle || author)
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 600,
      fontSize: 14
    }
  }, author), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, handle)), /*#__PURE__*/React.createElement(Stars, {
    value: rating,
    size: 13
  }), /*#__PURE__*/React.createElement("button", {
    onClick: e => {
      e.stopPropagation();
      onMore && onMore();
    },
    "aria-label": "Review actions",
    style: {
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      color: 'var(--fg4)',
      padding: 4,
      marginLeft: 2
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-dots-three",
    style: {
      fontSize: 18
    }
  }))), /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      fontSize: 14,
      margin: '10px 0 6px'
    }
  }, "\"", body, "\""), /*#__PURE__*/React.createElement("div", {
    className: "meta"
  }, time));
}
Object.assign(window, {
  BookDetail,
  StateButton,
  RatingCell,
  Review,
  SAMPLE_NOVEL,
  SAMPLE_MANGA,
  SAMPLE_UPCOMING
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/BookDetail.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/Chrome.jsx
try { (() => {
// Chrome.jsx — top nav (large-title with scroll-collapse), bottom tab bar.

function TopNav({
  title = 'Home',
  large = true,
  trailing,
  leading,
  eyebrow,
  scrollRef
}) {
  // Large title collapses to inline as the page scrolls past it.
  const [collapsed, setCollapsed] = React.useState(false);
  React.useEffect(() => {
    if (!large) return;
    const el = scrollRef && scrollRef.current;
    if (!el) return;
    const onScroll = () => setCollapsed(el.scrollTop > 28);
    el.addEventListener('scroll', onScroll, {
      passive: true
    });
    onScroll();
    return () => el.removeEventListener('scroll', onScroll);
  }, [large, scrollRef]);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'sticky',
      top: 0,
      zIndex: 5,
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      borderBottom: collapsed || !large ? '1px solid var(--hairline)' : '1px solid transparent',
      transition: 'border-color var(--dur-base) var(--ease-standard)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr auto 1fr',
      alignItems: 'center',
      padding: '4px 12px',
      minHeight: 44
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6
    }
  }, leading || null), /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 600,
      fontSize: 17,
      letterSpacing: '-0.005em',
      textAlign: 'center',
      opacity: large ? collapsed ? 1 : 0 : 1,
      transform: large && !collapsed ? 'translateY(4px)' : 'translateY(0)',
      transition: 'opacity var(--dur-base) var(--ease-standard), transform var(--dur-base) var(--ease-standard)',
      whiteSpace: 'nowrap',
      overflow: 'hidden',
      textOverflow: 'ellipsis'
    }
  }, title), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 6
    }
  }, trailing || null)), large && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 20px',
      maxHeight: collapsed ? 0 : 96,
      overflow: 'hidden',
      opacity: collapsed ? 0 : 1,
      transform: collapsed ? 'translateY(-8px)' : 'translateY(0)',
      transition: 'max-height var(--dur-base) var(--ease-emphasized), opacity var(--dur-base) var(--ease-standard), transform var(--dur-base) var(--ease-standard)',
      paddingBottom: collapsed ? 0 : 16
    }
  }, eyebrow && /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 4,
      paddingTop: 8
    }
  }, eyebrow), /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 34,
      fontWeight: 700,
      letterSpacing: '-0.022em',
      lineHeight: 1.05
    }
  }, title)));
}
function IconBtn({
  icon,
  onClick,
  accent,
  onScrim
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      width: 32,
      height: 32,
      borderRadius: 999,
      border: 'none',
      background: accent ? 'var(--accent-500)' : onScrim ? 'rgba(245,244,241,0.78)' : 'transparent',
      backdropFilter: onScrim ? 'blur(12px) saturate(180%)' : 'none',
      WebkitBackdropFilter: onScrim ? 'blur(12px) saturate(180%)' : 'none',
      color: accent ? '#F5F4F1' : 'var(--fg1)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
      boxShadow: onScrim ? '0 1px 3px rgba(20,20,26,0.10)' : 'none'
    },
    "aria-label": "action"
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`,
    style: {
      fontSize: 18
    }
  }));
}
function TabBar({
  active = 'home',
  onChange = () => {}
}) {
  const items = [{
    id: 'home',
    icon: 'ph-house',
    fill: 'ph-fill ph-house',
    label: 'Home'
  }, {
    id: 'search',
    icon: 'ph-magnifying-glass',
    fill: 'ph-fill ph-magnifying-glass',
    label: 'Search'
  }, {
    id: 'compose',
    icon: 'ph-pencil-simple',
    fill: 'ph-fill ph-pencil-simple',
    label: 'Compose',
    center: true
  }, {
    id: 'shelves',
    icon: 'ph-books',
    fill: 'ph-fill ph-books',
    label: 'Shelves'
  }, {
    id: 'you',
    icon: 'ph-user-circle',
    fill: 'ph-fill ph-user-circle',
    label: 'You'
  }];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'sticky',
      bottom: 0,
      marginTop: 'auto',
      paddingBottom: 18,
      paddingTop: 6,
      background: 'var(--material-regular)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      borderTop: '1px solid var(--hairline)',
      display: 'flex',
      justifyContent: 'space-around',
      alignItems: 'flex-start',
      zIndex: 5
    }
  }, items.map(it => {
    const isActive = active === it.id;
    if (it.center) {
      return /*#__PURE__*/React.createElement("button", {
        key: it.id,
        onClick: () => onChange(it.id),
        style: {
          border: 'none',
          background: 'transparent',
          cursor: 'pointer',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          padding: '0 8px'
        }
      }, /*#__PURE__*/React.createElement("div", {
        style: {
          width: 48,
          height: 32,
          borderRadius: 10,
          background: 'var(--fg1)',
          color: 'var(--bg)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: 'var(--shadow-2)',
          marginTop: -2,
          marginBottom: 4
        }
      }, /*#__PURE__*/React.createElement("i", {
        className: `ph ${it.icon}`,
        style: {
          fontSize: 20
        }
      })), /*#__PURE__*/React.createElement("span", {
        style: {
          fontSize: 10,
          color: 'var(--fg3)',
          fontWeight: 500,
          letterSpacing: 0.1
        }
      }, it.label));
    }
    return /*#__PURE__*/React.createElement("button", {
      key: it.id,
      onClick: () => onChange(it.id),
      style: {
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 3,
        padding: '6px 8px',
        color: isActive ? 'var(--fg1)' : 'var(--fg3)',
        minWidth: 54
      }
    }, /*#__PURE__*/React.createElement("i", {
      className: `ph ${isActive ? it.fill : it.icon}`,
      style: {
        fontSize: 24
      }
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 10,
        fontWeight: 500,
        letterSpacing: 0.1
      }
    }, it.label));
  }));
}
Object.assign(window, {
  TopNav,
  IconBtn,
  TabBar
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/Chrome.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/Composer.jsx
try { (() => {
// Composer.jsx — the universal composer (note / review / quote). Posts to your
// federated account; drag-to-dismiss. (No cross-posting — one identity, one post.)

function Composer({
  onClose,
  book
}) {
  const [mode, setMode] = React.useState('note');
  const [vis, setVis] = React.useState('public');
  const [text, setText] = React.useState("p. 184 — \"I'm a man,\" said Estraven. The whole novel held in seven words.");
  const limit = 500;
  const left = limit - text.length;

  // Drag-to-dismiss (iOS-style sheet pull-down)
  const sheetRef = React.useRef(null);
  const [dragY, setDragY] = React.useState(0);
  const dragRef = React.useRef({
    startY: 0,
    dragging: false
  });
  function pointerDown(e) {
    dragRef.current = {
      startY: e.clientY ?? e.touches?.[0]?.clientY ?? 0,
      dragging: true
    };
  }
  function pointerMove(e) {
    if (!dragRef.current.dragging) return;
    const y = e.clientY ?? e.touches?.[0]?.clientY ?? 0;
    const delta = Math.max(0, y - dragRef.current.startY);
    setDragY(delta);
  }
  function pointerUp() {
    if (!dragRef.current.dragging) return;
    dragRef.current.dragging = false;
    if (dragY > 100) {
      setDragY(600);
      setTimeout(onClose, 220);
    } else {
      setDragY(0);
    }
  }
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      background: `rgba(20,20,26,${Math.max(0, 0.45 - dragY / 1200)})`,
      display: 'flex',
      alignItems: 'flex-end',
      transition: dragRef.current.dragging ? 'none' : 'background var(--dur-base) var(--ease-standard)'
    },
    onMouseMove: pointerMove,
    onMouseUp: pointerUp,
    onMouseLeave: pointerUp,
    onTouchMove: pointerMove,
    onTouchEnd: pointerUp
  }, /*#__PURE__*/React.createElement("div", {
    ref: sheetRef,
    style: {
      width: '100%',
      borderRadius: '22px 22px 0 0',
      background: 'var(--bg-elevated)',
      boxShadow: 'var(--shadow-4)',
      paddingBottom: 12,
      maxHeight: '92%',
      display: 'flex',
      flexDirection: 'column',
      transform: `translateY(${dragY}px)`,
      transition: dragRef.current.dragging ? 'none' : 'transform var(--dur-base) var(--ease-emphasized)',
      touchAction: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    onMouseDown: pointerDown,
    onTouchStart: pointerDown,
    style: {
      padding: '8px 0 6px',
      cursor: 'grab',
      userSelect: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 5,
      borderRadius: 999,
      background: 'var(--paper-300)',
      margin: '0 auto'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '4px 14px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: {
      border: 'none',
      background: 'transparent',
      color: 'var(--fg-link)',
      font: '500 15px/1 var(--font-sans)',
      cursor: 'pointer',
      padding: 8
    }
  }, "Cancel"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 600,
      fontSize: 15
    }
  }, "New ", mode), /*#__PURE__*/React.createElement(Btn, {
    size: "sm",
    variant: "primary"
  }, "Post")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr 1fr',
      margin: '12px 14px 8px',
      padding: 2,
      background: 'var(--paper-200)',
      borderRadius: 10,
      fontSize: 13
    }
  }, ['note', 'review', 'quote'].map(m => /*#__PURE__*/React.createElement("button", {
    key: m,
    onClick: () => setMode(m),
    style: {
      border: 'none',
      background: mode === m ? 'var(--bg-elevated)' : 'transparent',
      padding: '8px 0',
      borderRadius: 8,
      fontWeight: 500,
      cursor: 'pointer',
      color: 'var(--fg1)',
      boxShadow: mode === m ? 'var(--shadow-1)' : 'none',
      textTransform: 'capitalize'
    }
  }, m))), book && /*#__PURE__*/React.createElement("div", {
    style: {
      margin: '4px 14px 8px',
      padding: '8px 10px',
      borderRadius: 10,
      background: 'var(--paper-100)',
      display: 'flex',
      gap: 10,
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(BookCover, {
    src: book.cover,
    w: 28
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: 14,
      lineHeight: 1.2
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--fg3)'
    }
  }, book.author)), /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-right",
    style: {
      color: 'var(--fg4)'
    }
  })), /*#__PURE__*/React.createElement("textarea", {
    value: text,
    onChange: e => setText(e.target.value),
    placeholder: mode === 'review' ? 'Write a review…' : mode === 'quote' ? 'A line worth saving…' : 'A short note…',
    style: {
      margin: '0 14px',
      flex: 1,
      minHeight: 140,
      border: 'none',
      resize: 'none',
      outline: 'none',
      background: 'transparent',
      color: 'var(--fg1)',
      font: '400 16px/1.45 var(--font-body)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '10px 14px 4px',
      borderTop: '1px solid var(--hairline)',
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("button", {
    style: iconBtnStyle,
    "aria-label": "page-number"
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-bookmark-simple"
  })), /*#__PURE__*/React.createElement("button", {
    style: iconBtnStyle,
    "aria-label": "quote-block"
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-quotes"
  })), /*#__PURE__*/React.createElement("button", {
    style: iconBtnStyle,
    "aria-label": "content-warning"
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-warning-circle"
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      fontSize: 13,
      color: left < 50 ? 'var(--sys-orange)' : 'var(--fg3)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, left)), /*#__PURE__*/React.createElement("div", {
    style: {
      margin: '8px 14px 12px',
      padding: '11px 14px',
      borderRadius: 12,
      background: 'var(--paper-100)',
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: "Morgan Halloran",
    size: 28,
    color: "var(--accent-300)",
    src: avatarFor('@morgan@bookwyrm.social')
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500
    }
  }, "Posting to your shelf"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, "@morgan@bookwyrm.social")), /*#__PURE__*/React.createElement("button", {
    onClick: () => setVis(v => v === 'public' ? 'followers' : 'public'),
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 11px',
      borderRadius: 999,
      border: '1px solid var(--line)',
      background: 'transparent',
      color: 'var(--fg2)',
      font: '500 12px/1 var(--font-sans)',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${vis === 'public' ? 'ph-globe-simple' : 'ph-users-three'}`
  }), vis === 'public' ? 'Public' : 'Followers'))));
}
const iconBtnStyle = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  width: 36,
  height: 36,
  borderRadius: 999,
  color: 'var(--fg2)',
  fontSize: 18
};
function Switch({
  on,
  onChange
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: () => onChange(!on),
    "aria-checked": on,
    role: "switch",
    style: {
      width: 44,
      height: 26,
      borderRadius: 999,
      border: 'none',
      cursor: 'pointer',
      background: on ? 'var(--sage-500)' : 'var(--paper-300)',
      position: 'relative',
      transition: 'background var(--dur-base) var(--ease-standard)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 2,
      left: 2,
      width: 22,
      height: 22,
      borderRadius: 999,
      background: '#fff',
      boxShadow: '0 2px 4px rgba(0,0,0,0.15)',
      transition: 'transform var(--dur-base) var(--ease-emphasized)',
      transform: on ? 'translateX(18px)' : 'translateX(0)'
    }
  }));
}
Object.assign(window, {
  Composer,
  Switch
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/Composer.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/HashtagFeed.jsx
try { (() => {
// HashtagFeed.jsx — public timeline for a single hashtag (Mastodon GET /timelines/tag/:tag).
// Two modes:
//   • Global: public posts across the fediverse using #tag.
//   • Scoped: posts by ONE account that use #tag — opened from a tag in their bio.
//     (scopeAccount set → header shows "from @user", list filtered to them.)

function HashtagFeed({
  tag,
  scopeAccount,
  onBack,
  onOpenPost,
  onOpenProfile,
  onTag
}) {
  const [following, setFollowing] = React.useState(false);
  const scoped = !!scopeAccount;
  const POSTS = [{
    author: 'Inez Bramble',
    handle: '@inez@bookwyrm.social',
    color: 'var(--accent-300)',
    rel: 'mutual',
    time: '2h',
    body: `Re-reading the whole #${tag} list this winter. Started with The Left Hand of Darkness and I'm already undone.`,
    book: 'The Left Hand of Darkness',
    replies: 6,
    boosts: 9,
    likes: 41
  }, {
    author: 'Theo Marlow',
    handle: '@theo@bookwyrm.social',
    color: 'var(--sage-500)',
    rel: 'mutual',
    time: '5h',
    body: `Hot take for #${tag}: the short stories are the secret door into everything else she wrote.`,
    replies: 12,
    boosts: 4,
    likes: 33
  }, {
    author: 'Saoirse C.',
    handle: '@saoirse@mastodon.online',
    color: 'var(--paper-300)',
    rel: 'following',
    time: '8h',
    body: `Anyone in #${tag} have a good reading order for the Hainish novels? Asking for a very behind friend (me).`,
    replies: 21,
    boosts: 2,
    likes: 18
  }, {
    author: 'Petros K.',
    handle: '@petros@mastodon.online',
    color: 'var(--spine-500)',
    rel: null,
    time: '1d',
    body: `The patience of her prose is the whole argument. #${tag} #slowbooks`,
    replies: 3,
    boosts: 7,
    likes: 52
  }];
  const posts = scoped ? POSTS.filter(p => p.handle === scopeAccount.handle) : POSTS;
  // Ensure the scoped view always has a couple of that user's posts.
  const scopedPosts = scoped && posts.length < 2 ? [{
    author: scopeAccount.name,
    handle: scopeAccount.handle,
    color: scopeAccount.color || 'var(--accent-300)',
    time: '2h',
    body: `Re-reading the whole #${tag} list this winter. Started with The Left Hand of Darkness and I'm already undone.`,
    book: 'The Left Hand of Darkness',
    replies: 6,
    boosts: 9,
    likes: 41
  }, {
    author: scopeAccount.name,
    handle: scopeAccount.handle,
    color: scopeAccount.color || 'var(--accent-300)',
    time: '3d',
    body: `Monthly #${tag} meet is back on — bring a passage that changed how you read her.`,
    replies: 14,
    boosts: 11,
    likes: 63
  }] : posts;
  const list = scoped ? scopedPosts : POSTS;
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'sticky',
      top: 0,
      zIndex: 5,
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      padding: '8px 12px',
      minHeight: 44,
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      borderBottom: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement(IconBtn, {
    icon: "ph-caret-left",
    onClick: onBack
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600,
      display: 'flex',
      alignItems: 'center',
      gap: 5
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-hash",
    style: {
      fontSize: 15,
      color: 'var(--fg3)'
    }
  }), tag), scoped && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, "from ", scopeAccount.handle)), !scoped && /*#__PURE__*/React.createElement("button", {
    onClick: () => setFollowing(f => !f),
    style: following ? {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      cursor: 'pointer',
      padding: '7px 13px',
      borderRadius: 999,
      border: '1px solid var(--line)',
      background: 'transparent',
      color: 'var(--fg1)',
      font: '500 13px/1 var(--font-sans)'
    } : {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      cursor: 'pointer',
      padding: '7px 13px',
      borderRadius: 999,
      border: '1px solid var(--fg1)',
      background: 'var(--fg1)',
      color: 'var(--bg)',
      font: '500 13px/1 var(--font-sans)'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${following ? 'ph-check' : 'ph-plus'}`
  }), following ? 'Following' : 'Follow')), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '18px 20px',
      borderBottom: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 26,
      fontWeight: 700,
      letterSpacing: '-0.01em',
      display: 'flex',
      alignItems: 'baseline',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--fg3)',
      fontWeight: 500
    }
  }, "#"), tag), /*#__PURE__*/React.createElement("p", {
    className: "meta",
    style: {
      marginTop: 6
    }
  }, scoped ? /*#__PURE__*/React.createElement("span", null, "Posts by ", scopeAccount.name, " tagged #", tag) : /*#__PURE__*/React.createElement("span", null, "1,204 posts \xB7 318 people \xB7 trending in books")), !scoped && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      display: 'flex',
      alignItems: 'flex-end',
      gap: 3,
      height: 30
    }
  }, [5, 7, 6, 9, 8, 12, 10, 14, 11, 13].map((h, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      flex: 1,
      height: `${h * 2}px`,
      borderRadius: 2,
      background: i > 6 ? 'var(--accent-500)' : 'var(--paper-300)'
    }
  })), /*#__PURE__*/React.createElement("span", {
    className: "meta",
    style: {
      marginLeft: 8,
      fontSize: 11,
      alignSelf: 'center'
    }
  }, "past 7 days"))), /*#__PURE__*/React.createElement("div", null, list.map((p, i) => /*#__PURE__*/React.createElement(TagPost, {
    key: i,
    post: p,
    onOpenPost: onOpenPost,
    onOpenProfile: onOpenProfile,
    onTag: onTag
  }))));
}
function TagPost({
  post,
  onOpenPost,
  onOpenProfile,
  onTag
}) {
  return /*#__PURE__*/React.createElement("div", {
    onClick: () => onOpenPost && onOpenPost(post),
    style: {
      padding: '16px 20px',
      borderBottom: '1px solid var(--hairline)',
      display: 'flex',
      gap: 12,
      cursor: onOpenPost ? 'pointer' : 'default'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: e => {
      e.stopPropagation();
      onOpenProfile && onOpenProfile(post);
    },
    style: {
      border: 'none',
      background: 'transparent',
      padding: 0,
      cursor: 'pointer',
      flexShrink: 0
    },
    "aria-label": `Open ${post.author}`
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: post.author,
    size: 40,
    color: post.color,
    src: avatarFor(post.handle || post.author),
    ring: post.rel === 'mutual' || post.rel === 'following' ? post.rel : null
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: e => {
      e.stopPropagation();
      onOpenProfile && onOpenProfile(post);
    },
    style: {
      border: 'none',
      background: 'transparent',
      padding: 0,
      cursor: 'pointer',
      fontWeight: 600,
      fontSize: 14,
      color: 'var(--fg1)'
    }
  }, post.author), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, post.handle), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--fg4)'
    }
  }, "\xB7 ", post.time)), post.book && /*#__PURE__*/React.createElement("div", {
    style: {
      margin: '8px 0 0',
      padding: '7px 11px',
      borderRadius: 10,
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      display: 'inline-flex'
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "title-book",
    style: {
      fontSize: 13
    }
  }, post.book)), /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      fontSize: 14,
      margin: '8px 0 0',
      color: 'var(--fg1)'
    }
  }, /*#__PURE__*/React.createElement(Linkify, {
    text: post.body,
    onTag: onTag,
    onMention: () => onOpenProfile && onOpenProfile(post)
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 26,
      marginTop: 10,
      color: 'var(--fg3)',
      font: '500 12px/1 var(--font-sans)'
    }
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-chat-circle"
  }), " ", post.replies), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-repeat"
  }), " ", post.boosts), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-heart"
  }), " ", post.likes))));
}
Object.assign(window, {
  HashtagFeed,
  TagPost
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/HashtagFeed.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/HomeScreen.jsx
try { (() => {
// HomeScreen.jsx — landing view: currently reading hero, recent activity feed.

function CurrentlyReadingHero({
  book,
  onOpen
}) {
  return /*#__PURE__*/React.createElement("div", {
    onClick: onOpen,
    style: {
      margin: '4px 20px 0',
      padding: 20,
      borderRadius: 18,
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      boxShadow: 'var(--shadow-2)',
      display: 'flex',
      gap: 16,
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement(BookCover, {
    src: book.cover,
    w: 90
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      display: 'flex',
      flexDirection: 'column'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      color: 'var(--spine-500)',
      marginBottom: 6
    }
  }, "Currently reading"), /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: 22,
      lineHeight: 1.15,
      marginBottom: 4
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      color: 'var(--fg2)',
      marginBottom: 10
    }
  }, book.author), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      fontVariantNumeric: 'tabular-nums',
      marginBottom: 6
    }
  }, "p. ", book.page, " of ", book.pages, " \xB7 ", book.percent, "%"), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 3,
      background: 'var(--paper-300)',
      borderRadius: 999,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      background: 'var(--spine-500)',
      width: `${book.percent}%`
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    size: "sm",
    variant: "primary",
    icon: "ph-book-open"
  }, "Update progress"), /*#__PURE__*/React.createElement(Btn, {
    size: "sm",
    variant: "secondary",
    icon: "ph-quotes"
  }, "Note"))));
}
function ActivityItem({
  post,
  onMore,
  onOpen,
  onOpenProfile,
  onTag
}) {
  return /*#__PURE__*/React.createElement("div", {
    onClick: () => onOpen && onOpen(post),
    style: {
      padding: '18px 20px',
      borderBottom: '1px solid var(--hairline)',
      display: 'flex',
      gap: 12,
      cursor: onOpen ? 'pointer' : 'default'
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: post.author,
    color: post.avatarColor,
    size: 36,
    src: avatarFor(post.handle || post.author),
    ring: post.rel === 'mutual' || post.rel === 'following' ? post.rel : null
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-start',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      color: 'var(--fg2)',
      display: 'flex',
      flexWrap: 'wrap',
      gap: 4,
      alignItems: 'baseline'
    }
  }, /*#__PURE__*/React.createElement("b", {
    onClick: e => {
      e.stopPropagation();
      onOpenProfile && onOpenProfile(post);
    },
    style: {
      color: 'var(--fg1)',
      fontWeight: 600,
      cursor: onOpenProfile ? 'pointer' : 'inherit'
    }
  }, post.author), /*#__PURE__*/React.createElement("span", null, post.verb), post.book && /*#__PURE__*/React.createElement("span", {
    className: "title-book",
    style: {
      fontSize: 14
    }
  }, post.book)), /*#__PURE__*/React.createElement("div", {
    onClick: e => {
      e.stopPropagation();
      onOpenProfile && onOpenProfile(post);
    },
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)',
      marginTop: 2,
      cursor: onOpenProfile ? 'pointer' : 'inherit'
    }
  }, post.handle, " \xB7 ", post.time)), /*#__PURE__*/React.createElement("button", {
    onClick: e => {
      e.stopPropagation();
      onMore && onMore(post);
    },
    "aria-label": "Post actions",
    style: {
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      color: 'var(--fg4)',
      padding: 4,
      marginRight: -4,
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-dots-three",
    style: {
      fontSize: 18
    }
  }))), post.illustrator && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement(Byline, {
    author: post.author2 || post.bookAuthor,
    illustrator: post.illustrator,
    type: post.bookType,
    size: 12,
    color: "var(--fg3)"
  })), post.body && /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      fontSize: 14,
      margin: '10px 0 0',
      color: 'var(--fg1)'
    }
  }, /*#__PURE__*/React.createElement(Linkify, {
    text: post.body,
    onTag: onTag,
    onMention: h => {
      onOpenProfile && onOpenProfile({
        ...post,
        handle: '@' + h
      });
    }
  })), post.rating != null && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 8
    }
  }, /*#__PURE__*/React.createElement(Stars, {
    value: post.rating,
    size: 13
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      display: 'flex',
      gap: 18,
      color: 'var(--fg3)',
      fontSize: 13,
      fontVariantNumeric: 'tabular-nums'
    }
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-chat-circle",
    style: {
      marginRight: 4
    }
  }), post.replies), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-repeat",
    style: {
      marginRight: 4
    }
  }), post.boosts), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-heart",
    style: {
      marginRight: 4
    }
  }), post.likes))));
}
function HomeScreen({
  scrollRef,
  onOpenBook,
  onCompose,
  onMorePost,
  onOpenPost,
  onOpenProfile,
  onTag
}) {
  const [feed, setFeed] = React.useState('home');
  const book = {
    title: 'The Left Hand of Darkness',
    author: 'Ursula K. Le Guin',
    cover: '../../assets/cover-sage.svg',
    page: 184,
    pages: 304,
    percent: 60
  };
  const activity = [{
    author: 'Inez Bramble',
    avatarColor: 'var(--accent-300)',
    handle: '@inez@bookwyrm.social',
    time: '2h',
    rel: 'mutual',
    verb: 'finished',
    book: 'Piranesi',
    body: "A book that takes the long way around to its single, perfect thought. I'll be thinking about the Halls all week. #leguinclub",
    rating: 5,
    replies: 4,
    boosts: 1,
    likes: 12
  }, {
    author: 'Saoirse C.',
    avatarColor: 'var(--paper-300)',
    handle: '@saoirse@mastodon.online',
    time: '6h',
    rel: 'following',
    verb: 'started reading',
    book: 'Tidewrack',
    bookAuthor: 'Rei Sasaki',
    illustrator: 'Kanae Mori',
    bookType: 'manga',
    body: "Can't believe it took me this long to find #Tidewrack. Anyone else reading along? cc @theo",
    replies: 0,
    boosts: 0,
    likes: 3
  }, {
    author: 'Theo Marlow',
    avatarColor: 'var(--sage-500)',
    handle: '@theo@bookwyrm.social',
    time: '1d',
    rel: 'mutual',
    verb: 'noted',
    book: 'The Left Hand of Darkness',
    body: "p. 184 — \"I'm a man,\" said Estraven. The whole novel held in seven words. #slowbooks",
    replies: 2,
    boosts: 5,
    likes: 28
  }];
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(TopNav, {
    title: "Home",
    eyebrow: "Saturday, May 16",
    scrollRef: scrollRef,
    leading: /*#__PURE__*/React.createElement("img", {
      src: "../../assets/mark.svg",
      style: {
        height: 24
      },
      alt: "RYU."
    }),
    trailing: /*#__PURE__*/React.createElement(IconBtn, {
      icon: "ph-bell"
    })
  }), /*#__PURE__*/React.createElement(FeedTabs, {
    feed: feed,
    onChange: setFeed
  }), /*#__PURE__*/React.createElement(CurrentlyReadingHero, {
    book: book,
    onOpen: onOpenBook
  }), /*#__PURE__*/React.createElement(SectionHeader, {
    title: feed === 'home' ? 'From people you follow' : 'Tuned to your reading',
    action: "See all"
  }), /*#__PURE__*/React.createElement("div", null, activity.map((p, i) => /*#__PURE__*/React.createElement(ActivityItem, {
    key: i,
    post: p,
    onMore: onMorePost,
    onOpen: onOpenPost,
    onOpenProfile: onOpenProfile,
    onTag: onTag
  }))));
}
function FeedTabs({
  feed,
  onChange
}) {
  const tabs = [{
    id: 'home',
    label: 'Home',
    icon: 'ph-house'
  }, {
    id: 'foryou',
    label: 'For You',
    icon: 'ph-sparkle'
  }];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      margin: '4px 20px 12px',
      padding: 3,
      background: 'var(--paper-200)',
      borderRadius: 12,
      fontSize: 13
    }
  }, tabs.map(t => {
    const active = feed === t.id;
    return /*#__PURE__*/React.createElement("button", {
      key: t.id,
      onClick: () => onChange(t.id),
      style: {
        border: 'none',
        cursor: 'pointer',
        background: active ? 'var(--bg-elevated)' : 'transparent',
        color: active ? 'var(--fg1)' : 'var(--fg3)',
        font: `${active ? 600 : 500} 13px/1 var(--font-sans)`,
        boxShadow: active ? 'var(--shadow-1)' : 'none',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        transition: 'background var(--dur-base) var(--ease-standard)'
      }
    }, /*#__PURE__*/React.createElement("i", {
      className: `ph ${t.icon}`,
      style: {
        fontSize: 14
      }
    }), t.label);
  }));
}
Object.assign(window, {
  HomeScreen,
  ActivityItem,
  CurrentlyReadingHero,
  FeedTabs
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/HomeScreen.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/Moderation.jsx
try { (() => {
// Moderation.jsx — Mastodon-API-aligned moderation surfaces:
//   PostModerationSheet  — status (post) overflow menu
//   ProfileModerationSheet — account overflow menu
//   MuteSheet            — mute config (notifications + duration)  → POST /accounts/:id/mute
//   ReportSheet          — report flow (category + rules + forward) → POST /reports
// All actions map to real Mastodon endpoints, noted inline.

// ── A taller bottom-sheet shell for multi-step forms ─────────
function FormSheet({
  title,
  onClose,
  onSubmit,
  submitLabel = 'Submit',
  submitDanger,
  submitDisabled,
  children
}) {
  const [out, setOut] = React.useState(false);
  const close = cb => {
    setOut(true);
    setTimeout(() => {
      onClose && onClose();
      cb && cb();
    }, 220);
  };
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      zIndex: 45,
      background: out ? 'rgba(20,20,26,0)' : 'var(--bg-overlay)',
      display: 'flex',
      alignItems: 'flex-end',
      transition: 'background var(--dur-base) var(--ease-standard)'
    },
    onClick: () => close()
  }, /*#__PURE__*/React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      width: '100%',
      maxHeight: '92%',
      display: 'flex',
      flexDirection: 'column',
      background: 'var(--bg-elevated)',
      borderRadius: '22px 22px 0 0',
      boxShadow: 'var(--shadow-4)',
      transform: out ? 'translateY(110%)' : 'translateY(0)',
      transition: 'transform var(--dur-base) var(--ease-emphasized)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 0 4px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 5,
      borderRadius: 999,
      background: 'var(--paper-300)',
      margin: '0 auto'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '4px 14px 10px',
      borderBottom: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => close(),
    style: {
      border: 'none',
      background: 'transparent',
      color: 'var(--fg-link)',
      font: '500 15px/1 var(--font-sans)',
      cursor: 'pointer',
      padding: 8
    }
  }, "Cancel"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 600,
      fontSize: 15
    }
  }, title), /*#__PURE__*/React.createElement("button", {
    disabled: submitDisabled,
    onClick: () => close(onSubmit),
    style: {
      border: 'none',
      background: 'transparent',
      cursor: submitDisabled ? 'default' : 'pointer',
      padding: 8,
      font: '600 15px/1 var(--font-sans)',
      color: submitDisabled ? 'var(--fg4)' : submitDanger ? 'var(--sys-red)' : 'var(--fg-link)'
    }
  }, submitLabel)), /*#__PURE__*/React.createElement("div", {
    style: {
      overflowY: 'auto',
      padding: '4px 0 24px'
    }
  }, children)));
}
function AccountStrip({
  account
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '16px 18px'
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: account.name,
    size: 44,
    color: account.color || 'var(--accent-300)'
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 600,
      fontSize: 16
    }
  }, account.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, account.handle)));
}

// ── Post (status) overflow menu ──────────────────────────────
function PostModerationSheet({
  post = {},
  onClose,
  onReport,
  onMute,
  onFilter
}) {
  const handle = post.handle || '@user@server';
  const at = handle.replace(/^@/, '').split('@');
  const user = '@' + at[0],
    domain = at[1] || 'server';
  const [muted, setMuted] = React.useState(false);
  return /*#__PURE__*/React.createElement(ActionSheet, {
    onClose: onClose,
    groups: [[{
      icon: 'ph-link-simple',
      label: 'Copy link to post'
    },
    // share API
    {
      icon: 'ph-arrow-square-out',
      label: 'Open original page',
      sub: domain
    }, {
      icon: 'ph-code',
      label: 'Embed post'
    }], [{
      icon: muted ? 'ph-chats' : 'ph-chats-circle',
      label: muted ? 'Unmute this conversation' : 'Mute this conversation',
      sub: 'Stop notifications from this thread',
      onClick: () => setMuted(m => !m)
    },
    // PUT /statuses/:id/(un)mute
    {
      icon: 'ph-funnel',
      label: 'Filter posts like this',
      sub: 'Add words to your filters',
      onClick: () => onFilter && onFilter(post)
    } // POST /filters
    ], [{
      icon: 'ph-speaker-slash',
      label: `Mute ${user}`,
      onClick: () => onMute && onMute(post)
    },
    // POST /accounts/:id/mute
    {
      icon: 'ph-prohibit',
      label: `Block ${user}`,
      danger: true
    },
    // POST /accounts/:id/block
    {
      icon: 'ph-flag',
      label: 'Report post',
      danger: true,
      sub: 'Send to your moderators',
      onClick: () => onReport && onReport({
        name: post.author,
        handle,
        color: post.avatarColor,
        kind: 'post',
        post
      })
    } // POST /reports
    ]]
  });
}

// ── Account (profile) overflow menu ──────────────────────────
function ProfileModerationSheet({
  account = {},
  onClose,
  onReport,
  onMute,
  following,
  onHideBoosts
}) {
  const handle = account.handle || '@user@server';
  const at = handle.replace(/^@/, '').split('@');
  const user = '@' + at[0],
    domain = at[1] || 'server';
  const [hideBoosts, setHideBoosts] = React.useState(false);
  return /*#__PURE__*/React.createElement(ActionSheet, {
    onClose: onClose,
    title: account.name,
    message: handle,
    groups: [[{
      icon: 'ph-at',
      label: `Mention ${user}`
    }, {
      icon: 'ph-envelope-simple',
      label: 'Direct message'
    }, {
      icon: 'ph-list-plus',
      label: 'Add or remove from lists'
    } // /lists
    ], [{
      icon: hideBoosts ? 'ph-repeat' : 'ph-repeat-once',
      label: hideBoosts ? `Show boosts from ${user}` : `Hide boosts from ${user}`,
      onClick: () => setHideBoosts(b => !b)
    },
    // POST /accounts/:id/follow {reblogs}
    {
      icon: 'ph-speaker-slash',
      label: `Mute ${user}`,
      sub: 'Hide their posts and notifications',
      onClick: () => onMute && onMute(account)
    } // POST /accounts/:id/mute
    ], [{
      icon: 'ph-prohibit',
      label: `Block ${user}`,
      danger: true
    },
    // POST /accounts/:id/block
    {
      icon: 'ph-globe-simple',
      label: `Block everyone on ${domain}`,
      danger: true,
      // POST /domain_blocks
      sub: 'Hide the whole instance'
    }, {
      icon: 'ph-flag',
      label: `Report ${user}`,
      danger: true,
      onClick: () => onReport && onReport({
        ...account,
        kind: 'account'
      })
    } // POST /reports
    ]]
  });
}

// ── Mute configuration ───────────────────────────────────────
function MuteSheet({
  account = {},
  onClose
}) {
  const [hideNotifs, setHideNotifs] = React.useState(true);
  const durations = ['Indefinite', '5 minutes', '30 minutes', '1 hour', '6 hours', '1 day', '3 days', '7 days'];
  const [dur, setDur] = React.useState('Indefinite');
  const user = '@' + (account.handle || '@user@s').replace(/^@/, '').split('@')[0];
  return /*#__PURE__*/React.createElement(FormSheet, {
    title: `Mute ${user}`,
    onClose: onClose,
    submitLabel: "Mute",
    submitDanger: true
  }, /*#__PURE__*/React.createElement(AccountStrip, {
    account: account
  }), /*#__PURE__*/React.createElement("p", {
    className: "callout",
    style: {
      padding: '0 18px 6px',
      margin: 0,
      color: 'var(--fg2)'
    }
  }, "You won't see their posts or boosts in your home feed. They won't know they've been muted, and they can still follow you."), /*#__PURE__*/React.createElement(ListGroup, null, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-bell-slash",
    iconBg: "var(--ink-500)",
    label: "Hide notifications",
    sub: "Also mute notifications from this person",
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: hideNotifs,
      onChange: setHideNotifs
    })
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Mute duration"
  }, durations.map(d => /*#__PURE__*/React.createElement(Row, {
    key: d,
    label: d,
    accessory: "none",
    onClick: () => setDur(d),
    control: dur === d ? /*#__PURE__*/React.createElement("i", {
      className: "ph ph-check",
      style: {
        color: 'var(--fg-link)',
        fontSize: 18
      }
    }) : null
  }))));
}

// ── Report flow (Mastodon categories) ────────────────────────
function ReportSheet({
  target = {},
  onClose
}) {
  const remote = (target.handle || '').includes('@') && (target.handle || '').split('@').length > 2;
  const domain = (target.handle || '@u@server').replace(/^@/, '').split('@')[1] || 'server';
  const isPost = target.kind === 'post';
  const categories = [{
    id: 'dislike',
    icon: 'ph-thumbs-down',
    label: "I just don't like it",
    sub: 'It is not something you want to see — this is not reported'
  }, {
    id: 'spam',
    icon: 'ph-trash',
    label: "It's spam",
    sub: 'Malicious links, fake engagement, or repetitive replies'
  }, {
    id: 'rules',
    icon: 'ph-gavel',
    label: 'It violates server rules',
    sub: 'You are aware that it breaks specific rules'
  }, {
    id: 'legal',
    icon: 'ph-scales',
    label: "It's illegal",
    sub: 'You believe it breaks the law of your or the server\u2019s country'
  }, {
    id: 'other',
    icon: 'ph-dots-three-circle',
    label: "It's something else",
    sub: 'The issue does not fit the other categories'
  }];
  const rules = ['No racism, sexism, or hate speech', 'No harassment or targeted abuse', 'No spam or advertising', 'Content warnings required for spoilers'];
  const [cat, setCat] = React.useState(null);
  const [picked, setPicked] = React.useState([]);
  const [forward, setForward] = React.useState(remote);
  const [note, setNote] = React.useState('');
  const toggleRule = r => setPicked(p => p.includes(r) ? p.filter(x => x !== r) : [...p, r]);
  return /*#__PURE__*/React.createElement(FormSheet, {
    title: `Report ${isPost ? 'post' : '@' + (target.handle || '@u').replace(/^@/, '').split('@')[0]}`,
    onClose: onClose,
    submitLabel: "Submit",
    submitDanger: true,
    submitDisabled: !cat
  }, /*#__PURE__*/React.createElement(AccountStrip, {
    account: target
  }), isPost && target.post && target.post.body && /*#__PURE__*/React.createElement("div", {
    style: {
      margin: '0 18px 6px',
      padding: '10px 14px',
      borderRadius: 12,
      background: 'var(--paper-100)'
    }
  }, /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      margin: 0,
      fontSize: 13,
      color: 'var(--fg2)',
      display: '-webkit-box',
      WebkitLineClamp: 3,
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden'
    }
  }, "\"", target.post.body, "\"")), /*#__PURE__*/React.createElement("p", {
    className: "callout",
    style: {
      padding: '14px 18px 4px',
      margin: 0,
      fontWeight: 600,
      color: 'var(--fg1)'
    }
  }, "Why are you reporting this ", isPost ? 'post' : 'account', "?"), /*#__PURE__*/React.createElement("p", {
    className: "caption",
    style: {
      padding: '0 18px 4px',
      margin: 0,
      color: 'var(--fg3)'
    }
  }, "Your report is sent to the moderators of ", domain, ". You can add detail below."), /*#__PURE__*/React.createElement(ListGroup, null, categories.map(c => /*#__PURE__*/React.createElement(Row, {
    key: c.id,
    icon: c.icon,
    label: c.label,
    sub: c.sub,
    accessory: "none",
    onClick: () => setCat(c.id),
    control: cat === c.id ? /*#__PURE__*/React.createElement("i", {
      className: "ph-fill ph-check-circle",
      style: {
        color: 'var(--fg-link)',
        fontSize: 22
      }
    }) : /*#__PURE__*/React.createElement("span", {
      style: {
        width: 20,
        height: 20,
        borderRadius: 999,
        border: '1.5px solid var(--line-strong)'
      }
    })
  }))), cat === 'rules' && /*#__PURE__*/React.createElement(ListGroup, {
    header: `Which rules are being violated? · ${domain}`
  }, rules.map(r => /*#__PURE__*/React.createElement(Row, {
    key: r,
    label: r,
    accessory: "none",
    onClick: () => toggleRule(r),
    control: picked.includes(r) ? /*#__PURE__*/React.createElement("i", {
      className: "ph-fill ph-check-square",
      style: {
        color: 'var(--fg-link)',
        fontSize: 22
      }
    }) : /*#__PURE__*/React.createElement("i", {
      className: "ph ph-square",
      style: {
        color: 'var(--fg4)',
        fontSize: 22
      }
    })
  }))), cat && cat !== 'dislike' && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 22
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '0 6px 8px'
    }
  }, "Anything else?"), /*#__PURE__*/React.createElement("textarea", {
    value: note,
    onChange: e => setNote(e.target.value),
    placeholder: "Add context for the moderators (optional)",
    style: {
      width: '100%',
      boxSizing: 'border-box',
      minHeight: 84,
      resize: 'none',
      padding: 14,
      borderRadius: 14,
      border: '1px solid var(--hairline)',
      background: 'var(--bg-card)',
      color: 'var(--fg1)',
      outline: 'none',
      font: '400 15px/1.5 var(--font-body)'
    }
  })), remote && /*#__PURE__*/React.createElement(ListGroup, {
    footer: `${target.name || 'This account'} lives on ${domain}. A copy of your report will be sent there anonymously.`
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-paper-plane-tilt",
    iconBg: "var(--accent-500)",
    label: `Forward report to ${domain}`,
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: forward,
      onChange: setForward
    })
  }))), cat === 'dislike' && /*#__PURE__*/React.createElement(ListGroup, {
    header: "You might prefer to",
    footer: "These actions don't notify the moderators."
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-user-minus",
    label: "Unfollow"
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-speaker-slash",
    label: "Mute"
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-prohibit",
    label: "Block",
    danger: true
  })));
}
Object.assign(window, {
  PostModerationSheet,
  ProfileModerationSheet,
  MuteSheet,
  ReportSheet,
  FormSheet
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/Moderation.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/ModerationSettings.jsx
try { (() => {
// ModerationSettings.jsx — content & moderation preferences.
// Centerpiece: semantic keyword filters (match meaning, not just exact words).
// Maps to Mastodon /filters (v2) extended with a `semantic` match mode.

const DEFAULT_FILTERS = [{
  id: 'f1',
  name: 'Spoilers',
  semantic: true,
  action: 'warn',
  expiry: 'Never',
  keywords: ['spoiler', 'ending', 'who dies', 'plot twist', 'the reveal'],
  contexts: ['Home', 'Public', 'Threads'],
  related: ['the part where', 'I cried when', 'the final chapter', 'didn\u2019t see it coming', 'the twist at']
}, {
  id: 'f2',
  name: 'Slump discourse',
  semantic: true,
  action: 'hide',
  expiry: 'Never',
  keywords: ['reading slump', 'DNF guilt', 'behind on my goal'],
  contexts: ['Home', 'Public'],
  related: ['haven\u2019t read in weeks', 'failing my challenge', 'can\u2019t finish anything']
}, {
  id: 'f3',
  name: 'BookTok drama',
  semantic: false,
  action: 'hide',
  expiry: '30 days',
  keywords: ['#booktokdrama', 'callout'],
  contexts: ['Home'],
  related: []
}];
const ALL_CONTEXTS = ['Home', 'Notifications', 'Public', 'Profiles', 'Threads'];
const EXPIRIES = ['Never', '30 minutes', '1 hour', '6 hours', '12 hours', '1 day', '7 days', '30 days'];
function MatchBadge({
  semantic
}) {
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      padding: '3px 8px',
      borderRadius: 999,
      font: '600 10px/1 var(--font-sans)',
      letterSpacing: '0.04em',
      textTransform: 'uppercase',
      background: semantic ? 'var(--accent-500)' : 'var(--paper-200)',
      color: semantic ? 'var(--fg-on-accent)' : 'var(--fg2)'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${semantic ? 'ph-sparkle' : 'ph-text-aa'}`,
    style: {
      fontSize: 12
    }
  }), semantic ? 'Semantic' : 'Exact');
}
function FilterCard({
  filter,
  onEdit
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: () => onEdit(filter),
    style: {
      width: '100%',
      textAlign: 'left',
      cursor: 'pointer',
      border: '1px solid var(--hairline)',
      borderRadius: 14,
      background: 'var(--bg-card)',
      padding: 14,
      display: 'block'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      fontSize: 15
    }
  }, filter.name), /*#__PURE__*/React.createElement(MatchBadge, {
    semantic: filter.semantic
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      fontSize: 12,
      color: 'var(--fg3)'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${filter.action === 'hide' ? 'ph-eye-slash' : 'ph-warning'}`
  }), filter.action === 'hide' ? 'Hide' : 'Warn')), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6
    }
  }, filter.keywords.slice(0, 4).map(k => /*#__PURE__*/React.createElement("span", {
    key: k,
    style: {
      padding: '3px 9px',
      borderRadius: 999,
      background: 'var(--paper-200)',
      fontSize: 12,
      color: 'var(--fg2)',
      fontFamily: k[0] === '#' ? 'var(--font-mono)' : 'var(--font-sans)'
    }
  }, k)), filter.keywords.length > 4 && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--fg4)',
      alignSelf: 'center'
    }
  }, "+", filter.keywords.length - 4)), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "meta",
    style: {
      fontSize: 11
    }
  }, filter.contexts.join(' · ')), /*#__PURE__*/React.createElement("span", {
    className: "meta",
    style: {
      fontSize: 11,
      marginLeft: 'auto',
      color: 'var(--fg4)'
    }
  }, filter.expiry === 'Never' ? 'No expiry' : `Expires in ${filter.expiry}`)));
}

// ── The filter editor — where the semantic feature lives ─────
function FilterEditor({
  filter,
  onClose,
  onSave,
  onDelete
}) {
  const isNew = !filter.name;
  const [name, setName] = React.useState(filter.name || '');
  const [keywords, setKeywords] = React.useState(filter.keywords || []);
  const [draft, setDraft] = React.useState('');
  const [semantic, setSemantic] = React.useState(filter.semantic ?? true);
  const [contexts, setContexts] = React.useState(filter.contexts || ['Home', 'Public']);
  const [action, setAction] = React.useState(filter.action || 'warn');
  const [expiry, setExpiry] = React.useState(filter.expiry || 'Never');
  const addKeyword = () => {
    const v = draft.trim();
    if (v && !keywords.includes(v)) setKeywords(k => [...k, v]);
    setDraft('');
  };
  const toggleContext = c => setContexts(cs => cs.includes(c) ? cs.filter(x => x !== c) : [...cs, c]);
  const related = filter.related && filter.related.length ? filter.related : ['related phrasing', 'paraphrases', 'similar wording'];
  return /*#__PURE__*/React.createElement(FormSheet, {
    title: isNew ? 'New filter' : 'Edit filter',
    onClose: onClose,
    submitLabel: "Save",
    submitDisabled: !name.trim() || keywords.length === 0,
    onSubmit: () => onSave && onSave({
      id: filter.id || 'f' + Date.now(),
      name: name.trim(),
      keywords,
      semantic,
      contexts,
      action,
      expiry,
      related: filter.related || []
    })
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 16
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '0 6px 8px'
    }
  }, "Filter name"), /*#__PURE__*/React.createElement("input", {
    value: name,
    onChange: e => setName(e.target.value),
    placeholder: "e.g. Spoilers",
    style: {
      width: '100%',
      boxSizing: 'border-box',
      padding: '12px 14px',
      borderRadius: 12,
      border: '1px solid var(--hairline)',
      background: 'var(--bg-card)',
      color: 'var(--fg1)',
      outline: 'none',
      font: '500 15px/1 var(--font-sans)'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 22
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '0 6px 8px'
    }
  }, "Keywords & phrases"), /*#__PURE__*/React.createElement("div", {
    style: {
      border: '1px solid var(--hairline)',
      background: 'var(--bg-card)',
      borderRadius: 12,
      padding: 10,
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6,
      alignItems: 'center'
    }
  }, keywords.map(k => /*#__PURE__*/React.createElement("span", {
    key: k,
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      padding: '5px 6px 5px 11px',
      borderRadius: 999,
      background: 'var(--paper-200)',
      fontSize: 13,
      color: 'var(--fg1)'
    }
  }, k, /*#__PURE__*/React.createElement("button", {
    onClick: () => setKeywords(ks => ks.filter(x => x !== k)),
    "aria-label": `Remove ${k}`,
    style: {
      border: 'none',
      background: 'var(--paper-300)',
      cursor: 'pointer',
      color: 'var(--fg2)',
      width: 18,
      height: 18,
      borderRadius: 999,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-x",
    style: {
      fontSize: 11
    }
  })))), /*#__PURE__*/React.createElement("input", {
    value: draft,
    onChange: e => setDraft(e.target.value),
    onKeyDown: e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        addKeyword();
      }
    },
    placeholder: keywords.length ? 'Add another…' : 'Type a word and press enter',
    style: {
      flex: 1,
      minWidth: 120,
      border: 'none',
      outline: 'none',
      background: 'transparent',
      color: 'var(--fg1)',
      font: '400 14px/1 var(--font-sans)',
      padding: '6px 4px'
    }
  }))), /*#__PURE__*/React.createElement(ListGroup, null, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-sparkle",
    iconBg: "var(--accent-500)",
    label: "Semantic matching",
    sub: "Match meaning, not just the exact words",
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: semantic,
      onChange: setSemantic,
      color: "var(--accent-500)"
    })
  })), semantic && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      border: '1px solid var(--accent-100)',
      background: 'var(--accent-50)',
      borderRadius: 12,
      padding: 14
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 8
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-brain",
    style: {
      color: 'var(--accent-500)',
      fontSize: 17
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: 'var(--accent-700)'
    }
  }, "Also catches related phrasing")), /*#__PURE__*/React.createElement("p", {
    className: "caption",
    style: {
      margin: '0 0 10px',
      color: 'var(--accent-700)',
      opacity: 0.85,
      textWrap: 'pretty'
    }
  }, "On-device. Posts that mean the same thing are filtered even when they avoid your exact keywords \u2014 paraphrases, euphemisms, and synonyms."), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexWrap: 'wrap',
      gap: 6
    }
  }, related.map(r => /*#__PURE__*/React.createElement("span", {
    key: r,
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 5,
      padding: '4px 10px',
      borderRadius: 999,
      background: 'var(--bg-elevated)',
      border: '1px dashed var(--accent-100)',
      fontSize: 12,
      color: 'var(--accent-700)',
      fontStyle: 'italic'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-magic-wand",
    style: {
      fontSize: 11
    }
  }), "\u201C", r, "\u201D"))))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 22
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '0 6px 8px'
    }
  }, "When a post matches"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(ActionPick, {
    active: action === 'warn',
    onClick: () => setAction('warn'),
    icon: "ph-warning",
    title: "Warn",
    sub: "Hide behind a tap-to-show notice"
  }), /*#__PURE__*/React.createElement(ActionPick, {
    active: action === 'hide',
    onClick: () => setAction('hide'),
    icon: "ph-eye-slash",
    title: "Hide",
    sub: "Remove from the feed entirely"
  }))), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Filter in these places"
  }, ALL_CONTEXTS.map(c => /*#__PURE__*/React.createElement(Row, {
    key: c,
    label: c,
    accessory: "none",
    onClick: () => toggleContext(c),
    control: contexts.includes(c) ? /*#__PURE__*/React.createElement("i", {
      className: "ph-fill ph-check-circle",
      style: {
        color: 'var(--sage-500)',
        fontSize: 22
      }
    }) : /*#__PURE__*/React.createElement("span", {
      style: {
        width: 20,
        height: 20,
        borderRadius: 999,
        border: '1.5px solid var(--line-strong)'
      }
    })
  }))), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Expire after"
  }, EXPIRIES.map(e => /*#__PURE__*/React.createElement(Row, {
    key: e,
    label: e,
    accessory: "none",
    onClick: () => setExpiry(e),
    control: expiry === e ? /*#__PURE__*/React.createElement("i", {
      className: "ph ph-check",
      style: {
        color: 'var(--fg-link)',
        fontSize: 18
      }
    }) : null
  }))), !isNew && /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '22px 16px 0'
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "destructive",
    size: "md",
    full: true,
    icon: "ph-trash",
    onClick: () => onDelete && onDelete(filter.id)
  }, "Delete filter")));
}
function ActionPick({
  active,
  onClick,
  icon,
  title,
  sub
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      textAlign: 'left',
      cursor: 'pointer',
      padding: 14,
      borderRadius: 14,
      background: active ? 'var(--bg-elevated)' : 'var(--bg-card)',
      border: `1.5px solid ${active ? 'var(--fg1)' : 'var(--hairline)'}`,
      boxShadow: active ? 'var(--shadow-2)' : 'none'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`,
    style: {
      fontSize: 20,
      color: active ? 'var(--fg1)' : 'var(--fg3)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      marginTop: 8,
      color: 'var(--fg1)'
    }
  }, title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--fg3)',
      marginTop: 2,
      textWrap: 'pretty'
    }
  }, sub));
}
function ModerationSettings({
  onBack,
  scrollRef
}) {
  const [filters, setFilters] = React.useState(DEFAULT_FILTERS);
  const [editing, setEditing] = React.useState(null); // filter object or null
  const [autoExpandCW, setAutoExpandCW] = React.useState(false);
  const [hideSensitive, setHideSensitive] = React.useState(true);
  const saveFilter = f => {
    setFilters(fs => fs.some(x => x.id === f.id) ? fs.map(x => x.id === f.id ? f : x) : [...fs, f]);
  };
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(TopNav, {
    title: "Content & moderation",
    large: false,
    scrollRef: scrollRef,
    leading: /*#__PURE__*/React.createElement("button", {
      onClick: onBack,
      style: {
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        color: 'var(--fg-link)',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 2,
        font: '400 16px/1 var(--font-sans)',
        padding: 4
      }
    }, /*#__PURE__*/React.createElement("i", {
      className: "ph ph-caret-left",
      style: {
        fontSize: 20
      }
    }), "Settings")
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      paddingBottom: 28
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 22
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      padding: '0 6px 8px'
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "eyebrow"
  }, "Filtered keywords"), /*#__PURE__*/React.createElement("button", {
    onClick: () => setEditing({}),
    style: {
      marginLeft: 'auto',
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      color: 'var(--fg-link)',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      font: '500 13px/1 var(--font-sans)'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-plus"
  }), "New filter")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10
    }
  }, filters.map(f => /*#__PURE__*/React.createElement(FilterCard, {
    key: f.id,
    filter: f,
    onEdit: setEditing
  }))), /*#__PURE__*/React.createElement("p", {
    className: "caption",
    style: {
      padding: '10px 6px 0',
      color: 'var(--fg3)',
      textWrap: 'pretty'
    }
  }, "Filters run on this device across your federated feeds. Semantic filters also catch posts that mean the same thing without using your exact words.")), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Muted & blocked"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-speaker-slash",
    iconBg: "var(--ink-500)",
    label: "Muted accounts",
    value: "8",
    onClick: () => {}
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-prohibit",
    iconBg: "var(--spine-500)",
    label: "Blocked accounts",
    value: "3",
    onClick: () => {}
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-globe-simple",
    iconBg: "var(--ink-700)",
    label: "Blocked servers",
    value: "2",
    onClick: () => {}
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-chats-circle",
    iconBg: "var(--ink-500)",
    label: "Muted conversations",
    value: "5",
    onClick: () => {}
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Sensitive content",
    footer: "Content warnings are written by the people you follow. These control how RYU. shows flagged posts."
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-eye",
    iconBg: "var(--sage-500)",
    label: "Always expand warnings",
    sub: "Show content behind CWs by default",
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: autoExpandCW,
      onChange: setAutoExpandCW
    })
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-image-square",
    iconBg: "var(--accent-500)",
    label: "Hide media marked sensitive",
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: hideSensitive,
      onChange: setHideSensitive
    })
  }))), editing && /*#__PURE__*/React.createElement(FilterEditor, {
    filter: editing,
    onClose: () => setEditing(null),
    onSave: saveFilter,
    onDelete: id => setFilters(fs => fs.filter(x => x.id !== id))
  }));
}
Object.assign(window, {
  ModerationSettings,
  FilterCard,
  FilterEditor,
  MatchBadge
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/ModerationSettings.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/PostThread.jsx
try { (() => {
// PostThread.jsx — the post (status) detail view. A focused post with its
// reply context above, a threaded reply tree below, and an inline reply bar.
// Inspired by Phanpy's clear thread rails; rebuilt for the RYU. design system.

// ── Reply generation ─────────────────────────────────────────
// A pool of fediverse readers. `rel` is THIS person's relationship to the
// thread author: 'mutual' (you both follow) or 'following' (author follows them)
// earns a subtle green avatar ring; null means no relationship.
const REPLY_PERSONAS = [{
  author: 'Theo Marlow',
  handle: '@theo@bookwyrm.social',
  color: 'var(--sage-500)',
  rel: 'mutual'
}, {
  author: 'Saoirse C.',
  handle: '@saoirse@mastodon.online',
  color: 'var(--paper-300)',
  rel: 'following'
}, {
  author: 'Petros K.',
  handle: '@petros@mastodon.online',
  color: 'var(--spine-500)',
  rel: null
}, {
  author: 'Mara Velez',
  handle: '@mara@bookwyrm.social',
  color: 'var(--ink-500)',
  rel: 'mutual'
}, {
  author: 'Noor Haddad',
  handle: '@noor@bookwyrm.social',
  color: 'var(--accent-500)',
  rel: null
}, {
  author: 'Dami Okonkwo',
  handle: '@dami@mastodon.social',
  color: 'var(--sage-500)',
  rel: 'following'
}, {
  author: 'Jonah Reyes',
  handle: '@jonah@bookwyrm.social',
  color: 'var(--spine-500)',
  rel: null
}, {
  author: 'Lina Frost',
  handle: '@lina@mastodon.online',
  color: 'var(--accent-300)',
  rel: 'mutual'
}];
const REPLY_LINES = ['Yes — and it lands in the middle, not the end. You can feel the author trusting the reader to carry it the rest of the way.', 'Adding it to the want-shelf this second.', 'The thaw chapter alone is worth the whole walk to get there.', 'I reread the last page twice. Worth it.', 'This is the comment that finally convinces me to start it tonight.', 'Funny, I bounced off it the first time and now I think that was the point.', 'The restraint is the whole argument, honestly.', 'Came for the prose, stayed for the silences between the lines.', 'Saving this thread for when I finish — no spoilers please!', 'Exactly how I felt but couldn’t put into words. Thank you.', 'Hard agree. The pacing is a feature, not a bug.', 'Read it on a train across two countries and it ruined every other book that month.', 'My book club nearly came to blows over the ending. Loved it.', 'The translation matters so much here — which edition did you read?', 'Three chapters a night for three weeks. Could have kept going.'];
function timeAgo(i) {
  const mins = 22 + i * 37;
  if (mins < 60) return mins + 'm';
  const h = Math.round(mins / 60);
  if (h < 24) return h + 'h';
  return Math.round(h / 24) + 'd';
}
// Produce a tree whose TOTAL node count equals root.stats.replies.
function buildReplies(root) {
  const total = Math.max(0, root.stats.replies | 0);
  const nodes = [];
  let made = 0,
    pi = 0,
    li = 0;
  // seed pool index off the author handle so it's stable but varied per-thread
  const seed = (root.handle || '').length;
  while (made < total) {
    const persona = REPLY_PERSONAS[(pi + seed) % REPLY_PERSONAS.length];
    const node = {
      ...persona,
      time: timeAgo(made),
      body: REPLY_LINES[(li + seed) % REPLY_LINES.length],
      likes: (made * 7 + seed * 3) % 40,
      boosts: (made * 3 + seed) % 6,
      children: []
    };
    made++;
    pi++;
    li++;
    // Occasionally nest the author's own follow-up as a child (counts toward total).
    if (made < total && pi % 3 === 0) {
      node.children.push({
        author: root.author,
        handle: root.handle,
        color: root.color,
        rel: 'self',
        time: timeAgo(made),
        body: REPLY_LINES[(li + 4 + seed) % REPLY_LINES.length],
        likes: made * 5 % 20,
        boosts: 0,
        children: []
      });
      made++;
      li++;
    }
    nodes.push(node);
  }
  return nodes;
}
function PostThread({
  post,
  onBack,
  onMore,
  onOpenProfile,
  onTag
}) {
  const p = post || {};
  const root = {
    author: p.author || 'Inez Bramble',
    handle: p.handle || '@inez@bookwyrm.social',
    color: p.avatarColor || p.color || 'var(--accent-300)',
    body: p.body || 'A book that takes the long way around to its single, perfect thought. I\u2019ll be thinking about the Halls all year.',
    book: p.book,
    rating: p.rating != null ? p.rating : 5,
    when: 'May 16, 2026 · 9:24',
    client: 'RYU. for iOS',
    stats: {
      replies: p.replies ?? (p.stats && p.stats.replies) ?? 8,
      boosts: p.boosts ?? (p.stats && p.stats.boosts) ?? 12,
      likes: p.likes ?? (p.stats && p.stats.likes) ?? 47
    }
  };
  const replies = React.useMemo(() => buildReplies(root), [root.handle, root.stats.replies]);
  const [replyText, setReplyText] = React.useState('');
  const [open, setOpen] = React.useState(false);
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'sticky',
      top: 0,
      zIndex: 5,
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '8px 12px',
      minHeight: 44,
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      borderBottom: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement(IconBtn, {
    icon: "ph-caret-left",
    onClick: onBack
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600
    }
  }, "Thread"), /*#__PURE__*/React.createElement(IconBtn, {
    icon: "ph-dots-three",
    onClick: () => onMore && onMore(p)
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '16px 20px 0'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => onOpenProfile && onOpenProfile(root),
    style: {
      display: 'flex',
      gap: 12,
      alignItems: 'center',
      width: '100%',
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      padding: 0,
      textAlign: 'left'
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: root.author,
    size: 44,
    color: root.color,
    src: avatarFor(root.handle || root.author)
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 600,
      fontSize: 16
    }
  }, root.author), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, root.handle))), root.book && /*#__PURE__*/React.createElement("div", {
    style: {
      margin: '14px 0 0',
      padding: '10px 12px',
      borderRadius: 12,
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    className: "title-book",
    style: {
      fontSize: 15
    }
  }, root.book), root.rating != null && /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto'
    }
  }, /*#__PURE__*/React.createElement(Stars, {
    value: root.rating,
    size: 13
  }))), /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      fontSize: 19,
      lineHeight: 1.5,
      color: 'var(--fg1)',
      margin: '14px 0 14px'
    }
  }, /*#__PURE__*/React.createElement(Linkify, {
    text: root.body,
    onTag: onTag,
    onMention: h => onOpenProfile && onOpenProfile({
      handle: '@' + h
    })
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--fg3)',
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("span", null, root.when), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--fg4)'
    }
  }, "\xB7"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-mono)',
      fontSize: 12
    }
  }, root.client), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--fg4)'
    }
  }, "\xB7"), /*#__PURE__*/React.createElement("i", {
    className: "ph ph-globe-simple",
    style: {
      fontSize: 14
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 20,
      padding: '14px 0',
      margin: '14px 0 0',
      borderTop: '1px solid var(--hairline)',
      borderBottom: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement(Tally, {
    value: root.stats.boosts,
    label: "Boosts"
  }), /*#__PURE__*/React.createElement(Tally, {
    value: root.stats.likes,
    label: "Likes"
  }), /*#__PURE__*/React.createElement(Tally, {
    value: root.stats.replies,
    label: "Replies"
  })), /*#__PURE__*/React.createElement(ThreadActions, {
    stats: root.stats,
    large: true,
    onReply: () => setOpen(true)
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '4px 0 0'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '18px 20px 4px'
    }
  }, root.stats.replies, " ", root.stats.replies === 1 ? 'Reply' : 'Replies'), replies.map((r, i) => /*#__PURE__*/React.createElement(ReplyNode, {
    key: i,
    r: r,
    depth: 0,
    onOpenProfile: onOpenProfile,
    onMore: onMore,
    onTag: onTag
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'sticky',
      bottom: 0,
      zIndex: 5,
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      borderTop: '1px solid var(--hairline)',
      padding: open ? '12px 14px 16px' : '10px 14px 16px'
    }
  }, open && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 6,
      marginBottom: 8,
      color: 'var(--fg3)',
      fontSize: 12
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-arrow-bend-up-left"
  }), "Replying to ", /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-mono)'
    }
  }, root.handle.split('@').slice(0, 2).join('@'))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: "Morgan Halloran",
    size: 32,
    color: "var(--accent-300)",
    src: avatarFor('@morgan@bookwyrm.social')
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      display: 'flex',
      alignItems: 'flex-end',
      gap: 8,
      background: 'var(--paper-200)',
      borderRadius: 20,
      padding: '4px 4px 4px 14px'
    }
  }, /*#__PURE__*/React.createElement("textarea", {
    value: replyText,
    onFocusCapture: () => setOpen(true),
    onClick: () => setOpen(true),
    onChange: e => setReplyText(e.target.value),
    rows: 1,
    placeholder: "Add a reply\u2026",
    style: {
      flex: 1,
      border: 'none',
      outline: 'none',
      resize: 'none',
      background: 'transparent',
      color: 'var(--fg1)',
      font: '400 15px/1.4 var(--font-body)',
      padding: '7px 0',
      maxHeight: 90
    }
  }), /*#__PURE__*/React.createElement("button", {
    disabled: !replyText.trim(),
    onClick: () => setReplyText(''),
    "aria-label": "Post reply",
    style: {
      width: 34,
      height: 34,
      borderRadius: 999,
      border: 'none',
      flexShrink: 0,
      cursor: replyText.trim() ? 'pointer' : 'default',
      background: replyText.trim() ? 'var(--fg1)' : 'var(--paper-300)',
      color: replyText.trim() ? 'var(--bg)' : 'var(--fg4)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-arrow-up",
    style: {
      fontSize: 17
    }
  }))))));
}
function Tally({
  value,
  label
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 5
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      fontSize: 15,
      fontVariantNumeric: 'tabular-nums'
    }
  }, value), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--fg3)'
    }
  }, label));
}

// Recursive reply, with a thread rail connecting nested replies.
function ReplyNode({
  r,
  depth,
  onOpenProfile,
  onMore,
  onTag
}) {
  const hasChildren = r.children && r.children.length;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: depth === 0 ? '14px 20px' : '14px 0 0',
      borderTop: depth === 0 ? '1px solid var(--hairline)' : 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => onOpenProfile && onOpenProfile(r),
    "aria-label": `Open ${r.author}`,
    style: {
      border: 'none',
      background: 'transparent',
      padding: 0,
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: r.author,
    size: 32,
    color: r.color,
    src: avatarFor(r.handle || r.author),
    ring: r.rel === 'mutual' || r.rel === 'following' ? r.rel : null
  })), hasChildren && /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      width: 2,
      background: 'var(--hairline)',
      marginTop: 6,
      borderRadius: 2
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => onOpenProfile && onOpenProfile(r),
    style: {
      border: 'none',
      background: 'transparent',
      padding: 0,
      cursor: 'pointer',
      textAlign: 'left',
      display: 'flex',
      alignItems: 'baseline',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      fontSize: 14,
      color: 'var(--fg1)'
    }
  }, r.author), (r.rel === 'mutual' || r.rel === 'following') && /*#__PURE__*/React.createElement("span", {
    title: r.rel === 'mutual' ? 'You both follow each other' : 'Follows you',
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 3,
      padding: '1px 6px',
      borderRadius: 999,
      background: 'color-mix(in srgb, var(--sage-500) 14%, transparent)',
      color: 'var(--sage-500)',
      font: '600 9px/1.4 var(--font-sans)',
      letterSpacing: '0.03em',
      textTransform: 'uppercase'
    }
  }, r.rel === 'mutual' ? 'Mutuals' : 'Follows'), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, r.handle), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--fg4)'
    }
  }, "\xB7 ", r.time)), /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      fontSize: 14,
      margin: '6px 0 0',
      color: 'var(--fg1)'
    }
  }, /*#__PURE__*/React.createElement(Linkify, {
    text: r.body,
    onTag: onTag,
    onMention: h => onOpenProfile && onOpenProfile({
      handle: '@' + h
    })
  })), /*#__PURE__*/React.createElement(ThreadActions, {
    stats: {
      replies: r.replies || 0,
      boosts: r.boosts || 0,
      likes: r.likes || 0
    },
    compact: true,
    onReply: () => {}
  }), hasChildren && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 4
    }
  }, r.children.map((c, i) => /*#__PURE__*/React.createElement(ReplyNode, {
    key: i,
    r: c,
    depth: depth + 1,
    onOpenProfile: onOpenProfile,
    onMore: onMore,
    onTag: onTag
  }))))));
}

// Action bar — reply / boost / like / bookmark / share. Interactive toggles.
function ThreadActions({
  stats = {},
  large,
  compact,
  onReply
}) {
  const [liked, setLiked] = React.useState(false);
  const [boosted, setBoosted] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const size = large ? 21 : 17;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: compact ? 0 : 8,
      justifyContent: compact ? 'flex-start' : 'space-between',
      padding: large ? '12px 0 4px' : '8px 0 0',
      color: 'var(--fg3)'
    }
  }, /*#__PURE__*/React.createElement(TAct, {
    icon: "ph-chat-circle",
    count: stats.replies,
    size: size,
    gap: compact ? 28 : 0,
    onClick: onReply
  }), /*#__PURE__*/React.createElement(TAct, {
    icon: boosted ? 'ph-fill ph-repeat' : 'ph-repeat',
    count: (stats.boosts || 0) + (boosted ? 1 : 0),
    size: size,
    gap: compact ? 28 : 0,
    active: boosted,
    color: "var(--sage-500)",
    onClick: () => setBoosted(b => !b)
  }), /*#__PURE__*/React.createElement(TAct, {
    icon: liked ? 'ph-fill ph-heart' : 'ph-heart',
    count: (stats.likes || 0) + (liked ? 1 : 0),
    size: size,
    gap: compact ? 28 : 0,
    active: liked,
    color: "var(--spine-500)",
    onClick: () => setLiked(l => !l)
  }), !compact && /*#__PURE__*/React.createElement(TAct, {
    icon: saved ? 'ph-fill ph-bookmark-simple' : 'ph-bookmark-simple',
    size: size,
    active: saved,
    color: "var(--accent-500)",
    onClick: () => setSaved(s => !s)
  }), !compact && /*#__PURE__*/React.createElement(TAct, {
    icon: "ph-share-network",
    size: size,
    onClick: () => {}
  }));
}
function TAct({
  icon,
  count,
  active,
  color,
  size = 17,
  gap,
  onClick
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      marginRight: gap || 0,
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      padding: 0,
      color: active ? color : 'var(--fg3)',
      font: '500 13px/1 var(--font-sans)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`,
    style: {
      fontSize: size
    }
  }), count != null && count > 0 ? count : null);
}
Object.assign(window, {
  PostThread,
  ThreadActions,
  ReplyNode
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/PostThread.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/Primitives.jsx
try { (() => {
// Primitives.jsx — shared building blocks for the RYU. PWA UI kit.
// Read colors_and_type.css for tokens; everything here is composed from them.

const M_COVERS = ['../../assets/cover-sage.svg', '../../assets/cover-paper.svg', '../../assets/cover-ink.svg', '../../assets/cover-placeholder.svg'];

// ── BookCover ────────────────────────────────────────────────
function BookCover({
  src,
  w = 72,
  h,
  alt = '',
  tilt = 0,
  style = {}
}) {
  const height = h || Math.round(w * 1.5);
  return /*#__PURE__*/React.createElement("div", {
    role: "img",
    "aria-label": alt,
    style: {
      width: w,
      height,
      backgroundImage: `url("${src}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      borderRadius: 4,
      boxShadow: 'var(--shadow-book)',
      flexShrink: 0,
      transform: tilt ? `rotate(${tilt}deg)` : undefined,
      ...style
    }
  });
}

// ── Avatar ───────────────────────────────────────────────────
// Portrait registry — resolves a handle or name to a mock portrait.
const AVATARS = {
  '@inez@bookwyrm.social': '../../assets/avatar-inez.svg',
  '@theo@bookwyrm.social': '../../assets/avatar-theo.svg',
  '@saoirse@mastodon.online': '../../assets/avatar-saoirse.svg',
  '@petros@mastodon.online': '../../assets/avatar-petros.svg',
  '@morgan@bookwyrm.social': '../../assets/avatar-morgan.svg',
  'Inez Bramble': '../../assets/avatar-inez.svg',
  'Theo Marlow': '../../assets/avatar-theo.svg',
  'Saoirse C.': '../../assets/avatar-saoirse.svg',
  'Petros K.': '../../assets/avatar-petros.svg',
  'Morgan Halloran': '../../assets/avatar-morgan.svg'
};
const AVATAR_POOL = ['../../assets/avatar-mara.svg', '../../assets/avatar-noor.svg', '../../assets/avatar-dami.svg', '../../assets/avatar-jonah.svg', '../../assets/avatar-lina.svg'];
function avatarFor(key, fallbackIndex = 0) {
  if (!key) return AVATAR_POOL[fallbackIndex % AVATAR_POOL.length];
  return AVATARS[key] || AVATAR_POOL[fallbackIndex % AVATAR_POOL.length];
}

// ring: 'mutual' | 'following' | null — a subtle green border meaning a follow relationship.
function Avatar({
  name = 'M',
  size = 32,
  color = 'var(--accent-300)',
  src,
  ring
}) {
  const initials = name.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase();
  const inner = src ? /*#__PURE__*/React.createElement("div", {
    style: {
      width: size,
      height: size,
      borderRadius: 999,
      flexShrink: 0,
      backgroundImage: `url("${src}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundColor: color
    },
    role: "img",
    "aria-label": name
  }) : /*#__PURE__*/React.createElement("div", {
    style: {
      width: size,
      height: size,
      borderRadius: 999,
      background: color,
      color: '#14141A',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontWeight: 600,
      fontSize: size * 0.42,
      flexShrink: 0,
      fontFamily: 'var(--font-sans)'
    }
  }, initials);
  if (!ring) return inner;
  // Subtle green ring with a gap, for following / mutual relationships.
  return /*#__PURE__*/React.createElement("div", {
    style: {
      flexShrink: 0,
      alignSelf: 'flex-start',
      boxSizing: 'border-box',
      width: size + 7,
      height: size + 7,
      borderRadius: 999,
      padding: 2,
      background: 'var(--bg)',
      boxShadow: `0 0 0 1.5px var(--sage-500)`,
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, inner);
}

// ── Chip ─────────────────────────────────────────────────────
function Chip({
  children,
  tone = 'neutral',
  icon,
  onClick,
  style = {}
}) {
  const tones = {
    neutral: {
      bg: 'var(--bg-elevated)',
      fg: 'var(--fg1)',
      bd: 'var(--line)'
    },
    tag: {
      bg: 'var(--paper-200)',
      fg: 'var(--fg2)',
      bd: 'transparent'
    },
    reading: {
      bg: 'var(--spine-500)',
      fg: '#FBF8F3',
      bd: 'transparent'
    },
    finished: {
      bg: 'var(--sage-500)',
      fg: '#FBF8F3',
      bd: 'transparent'
    },
    want: {
      bg: 'var(--accent-500)',
      fg: '#FBF8F3',
      bd: 'transparent'
    },
    ghost: {
      bg: 'transparent',
      fg: 'var(--fg2)',
      bd: 'var(--line)'
    }
  };
  const t = tones[tone] || tones.neutral;
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 12px',
      borderRadius: 999,
      background: t.bg,
      color: t.fg,
      border: `1px solid ${t.bd}`,
      font: '500 13px/1 var(--font-sans)',
      letterSpacing: '-0.001em',
      cursor: onClick ? 'pointer' : 'default',
      ...style
    }
  }, icon ? /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`,
    style: {
      fontSize: 14
    }
  }) : null, children);
}

// ── Button ───────────────────────────────────────────────────
function Btn({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  onClick,
  full,
  style = {}
}) {
  const variants = {
    primary: {
      bg: 'var(--fg1)',
      fg: 'var(--bg)'
    },
    accent: {
      bg: 'var(--accent-500)',
      fg: '#FBF8F3'
    },
    secondary: {
      bg: 'var(--paper-200)',
      fg: 'var(--fg1)'
    },
    ghost: {
      bg: 'transparent',
      fg: 'var(--fg1)'
    },
    destructive: {
      bg: 'transparent',
      fg: 'var(--sys-red)',
      bd: '1px solid rgba(255,69,58,0.3)'
    }
  };
  const sizes = {
    sm: {
      pad: '6px 12px',
      fs: 13,
      r: 10
    },
    md: {
      pad: '10px 16px',
      fs: 15,
      r: 12
    },
    lg: {
      pad: '14px 22px',
      fs: 17,
      r: 14
    }
  };
  const v = variants[variant],
    s = sizes[size];
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      padding: s.pad,
      borderRadius: s.r,
      background: v.bg,
      color: v.fg,
      border: v.bd || 'none',
      font: `500 ${s.fs}px/1 var(--font-sans)`,
      letterSpacing: '-0.003em',
      cursor: 'pointer',
      width: full ? '100%' : undefined,
      transition: 'opacity var(--dur-quick) var(--ease-standard), transform var(--dur-quick)',
      ...style
    }
  }, icon ? /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`,
    style: {
      fontSize: s.fs + 3
    }
  }) : null, children);
}

// ── Stars (rating) ───────────────────────────────────────────
function Stars({
  value = 0,
  size = 14
}) {
  return /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--accent-500)',
      fontSize: size,
      letterSpacing: 1,
      fontVariantNumeric: 'tabular-nums'
    }
  }, '★★★★★'.slice(0, Math.round(value)), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--paper-300)'
    }
  }, '★★★★★'.slice(Math.round(value))));
}

// ── Book format taxonomy ─────────────────────────────────────
// Supports prose + visual formats. Visual formats count in volumes/chapters,
// credit an illustrator equally, and can carry a reading direction.
const BOOK_FORMATS = {
  novel: {
    label: 'Novel',
    icon: 'ph-book',
    visual: false
  },
  nonfiction: {
    label: 'Nonfiction',
    icon: 'ph-notebook',
    visual: false
  },
  'light-novel': {
    label: 'Light novel',
    icon: 'ph-book-bookmark',
    visual: false,
    illus: true
  },
  manga: {
    label: 'Manga',
    icon: 'ph-book-open-text',
    visual: true,
    rtl: true
  },
  manhwa: {
    label: 'Manhwa',
    icon: 'ph-scroll',
    visual: true,
    webtoon: true
  },
  comic: {
    label: 'Comic',
    icon: 'ph-book-open',
    visual: true
  },
  'graphic-novel': {
    label: 'Graphic novel',
    icon: 'ph-images',
    visual: true
  },
  'picture-book': {
    label: 'Picture book',
    icon: 'ph-image',
    visual: true,
    illus: true
  },
  audiobook: {
    label: 'Audiobook',
    icon: 'ph-headphones',
    visual: false
  }
};
function FormatBadge({
  type,
  size = 'md',
  style = {}
}) {
  const f = BOOK_FORMATS[type];
  if (!f) return null;
  const sm = size === 'sm';
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: sm ? 4 : 5,
      padding: sm ? '2px 7px' : '3px 9px',
      borderRadius: 999,
      background: 'var(--paper-200)',
      color: 'var(--fg2)',
      font: `600 ${sm ? 10 : 11}px/1 var(--font-sans)`,
      letterSpacing: '0.04em',
      textTransform: 'uppercase',
      whiteSpace: 'nowrap',
      ...style
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${f.icon}`,
    style: {
      fontSize: sm ? 12 : 13
    }
  }), f.label);
}

// ── Byline — credits author and, for works that equally credit them,
//    the illustrator. Connective adapts to format. ──────────────
function Byline({
  author,
  illustrator,
  type = 'novel',
  size = 14,
  color = 'var(--fg2)',
  wrap,
  style = {}
}) {
  const same = illustrator && illustrator === author;
  const labelMap = {
    manga: ['Story', 'Art'],
    manhwa: ['Story', 'Art'],
    comic: ['Written', 'Art'],
    'graphic-novel': ['Written', 'Art'],
    'picture-book': ['By', 'Illustrated'],
    'light-novel': ['By', 'Illustrated']
  };
  const credits = [];
  if (!illustrator || same) {
    credits.push({
      name: author
    });
  } else {
    const [a, b] = labelMap[type] || ['By', 'Illustrated'];
    credits.push({
      k: a,
      name: author
    });
    credits.push({
      k: b,
      name: illustrator
    });
  }
  return /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'baseline',
      flexWrap: wrap ? 'wrap' : 'nowrap',
      gap: 0,
      color,
      font: `400 ${size}px/1.3 var(--font-sans)`,
      ...style
    }
  }, credits.length === 1 ? /*#__PURE__*/React.createElement("span", null, "by ", /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--fg1)'
    }
  }, author)) : credits.map((c, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    style: {
      whiteSpace: 'nowrap'
    }
  }, i > 0 && /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--fg4)',
      margin: '0 7px'
    }
  }, "\xB7"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: size - 2,
      color: 'var(--fg3)',
      letterSpacing: '0.02em'
    }
  }, c.k, " "), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--fg1)'
    }
  }, c.name))));
}

// ── Toggle (iOS switch) ──────────────────────────────────────
function Toggle({
  on,
  onChange,
  color = 'var(--sage-500)',
  size = 'md'
}) {
  const W = size === 'sm' ? 38 : 46,
    H = size === 'sm' ? 23 : 28,
    K = H - 4;
  return /*#__PURE__*/React.createElement("button", {
    onClick: () => onChange && onChange(!on),
    role: "switch",
    "aria-checked": on,
    style: {
      width: W,
      height: H,
      borderRadius: 999,
      border: 'none',
      cursor: 'pointer',
      flexShrink: 0,
      background: on ? color : 'var(--paper-300)',
      position: 'relative',
      padding: 0,
      transition: 'background var(--dur-base) var(--ease-standard)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 2,
      left: 2,
      width: K,
      height: K,
      borderRadius: 999,
      background: '#fff',
      boxShadow: '0 2px 5px rgba(0,0,0,0.18)',
      transition: 'transform var(--dur-base) var(--ease-emphasized)',
      transform: on ? `translateX(${W - K - 4}px)` : 'translateX(0)'
    }
  }));
}

// ── iOS grouped list ─────────────────────────────────────────
function ListGroup({
  header,
  footer,
  children,
  style = {}
}) {
  const kids = React.Children.toArray(children).filter(Boolean);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 22,
      ...style
    }
  }, header && /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '0 6px 8px'
    }
  }, header), /*#__PURE__*/React.createElement("div", {
    style: {
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      borderRadius: 14,
      overflow: 'hidden'
    }
  }, kids.map((c, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      borderTop: i ? '1px solid var(--hairline)' : 'none'
    }
  }, c))), footer && /*#__PURE__*/React.createElement("div", {
    className: "caption",
    style: {
      padding: '8px 6px 0',
      color: 'var(--fg3)'
    }
  }, footer));
}
function Row({
  icon,
  iconBg,
  label,
  sub,
  value,
  accessory = 'chevron',
  danger,
  onClick,
  control
}) {
  const fg = danger ? 'var(--sys-red)' : 'var(--fg1)';
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '11px 14px',
      cursor: onClick ? 'pointer' : 'default',
      minHeight: 44
    }
  }, icon && /*#__PURE__*/React.createElement("span", {
    style: {
      width: 29,
      height: 29,
      borderRadius: 7,
      flexShrink: 0,
      background: iconBg || 'var(--paper-200)',
      color: iconBg ? '#F5F4F1' : 'var(--fg2)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`,
    style: {
      fontSize: 17
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 450,
      color: fg,
      letterSpacing: '-0.003em'
    }
  }, label), sub && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      marginTop: 1
    }
  }, sub)), value != null && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      color: 'var(--fg3)',
      fontVariantNumeric: 'tabular-nums',
      maxWidth: 150,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, value), control, accessory === 'chevron' && onClick && /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-right",
    style: {
      color: 'var(--fg4)',
      fontSize: 15
    }
  }));
}

// ── iOS action sheet ─────────────────────────────────────────
// groups: array of arrays of { icon, label, sub, danger, color, onClick }
function ActionSheet({
  title,
  message,
  groups = [],
  cancelLabel = 'Cancel',
  onClose
}) {
  const [out, setOut] = React.useState(false);
  const dismiss = cb => {
    setOut(true);
    setTimeout(() => {
      onClose && onClose();
      cb && cb();
    }, 200);
  };
  return /*#__PURE__*/React.createElement("div", {
    onClick: () => dismiss(),
    style: {
      position: 'absolute',
      inset: 0,
      zIndex: 40,
      background: out ? 'rgba(20,20,26,0)' : 'var(--bg-overlay)',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'flex-end',
      padding: 8,
      transition: 'background var(--dur-base) var(--ease-standard)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      transform: out ? 'translateY(110%)' : 'translateY(0)',
      transition: 'transform var(--dur-base) var(--ease-emphasized)'
    }
  }, (title || message) && /*#__PURE__*/React.createElement("div", {
    style: {
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      borderRadius: '14px 14px 0 0',
      padding: '16px 18px 14px',
      textAlign: 'center',
      borderBottom: '1px solid var(--hairline)'
    }
  }, title && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 600,
      color: 'var(--fg1)'
    }
  }, title), message && /*#__PURE__*/React.createElement("div", {
    className: "caption",
    style: {
      marginTop: 4,
      color: 'var(--fg3)',
      textWrap: 'pretty'
    }
  }, message)), groups.map((group, gi) => /*#__PURE__*/React.createElement("div", {
    key: gi,
    style: {
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      borderRadius: gi === 0 && !title && !message ? '14px 14px 0 0' : 0,
      marginBottom: gi === groups.length - 1 ? 8 : 0,
      overflow: 'hidden',
      borderBottomLeftRadius: gi === groups.length - 1 ? 14 : 0,
      borderBottomRightRadius: gi === groups.length - 1 ? 14 : 0
    }
  }, group.map((a, ai) => /*#__PURE__*/React.createElement("button", {
    key: ai,
    onClick: () => dismiss(a.onClick),
    style: {
      width: '100%',
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      padding: '14px 18px',
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      textAlign: 'left',
      borderTop: ai ? '1px solid var(--hairline)' : 'none',
      color: a.danger ? 'var(--sys-red)' : a.color || 'var(--fg1)'
    }
  }, a.icon && /*#__PURE__*/React.createElement("i", {
    className: `ph ${a.icon}`,
    style: {
      fontSize: 21,
      flexShrink: 0
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      fontSize: 16,
      fontWeight: 500
    }
  }, a.label), a.sub && /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'block',
      fontSize: 12,
      color: 'var(--fg3)',
      marginTop: 2,
      fontWeight: 400
    }
  }, a.sub)))))), /*#__PURE__*/React.createElement("button", {
    onClick: () => dismiss(),
    style: {
      width: '100%',
      border: 'none',
      cursor: 'pointer',
      background: 'var(--bg-elevated)',
      borderRadius: 14,
      marginBottom: 8,
      padding: '15px 0',
      fontSize: 17,
      fontWeight: 600,
      color: 'var(--fg-link)',
      boxShadow: 'var(--shadow-1)'
    }
  }, cancelLabel)));
}

// ── Linkify — turn #hashtags and @mentions in post text into taps ──
// onTag(tag) and onMention(handle) receive the bare token (no leading # / @).
function Linkify({
  text,
  onTag,
  onMention,
  linkColor = 'var(--fg-link)'
}) {
  if (!text) return null;
  // Split on hashtags (#word) and mentions (@user or @user@domain)
  const re = /(#[\p{L}\p{N}_]+|@[\p{L}\p{N}_]+(?:@[\p{L}\p{N}_.-]+)?)/gu;
  const parts = String(text).split(re);
  return /*#__PURE__*/React.createElement(React.Fragment, null, parts.map((part, i) => {
    if (part && part[0] === '#') {
      const tag = part.slice(1);
      return /*#__PURE__*/React.createElement("span", {
        key: i,
        onClick: e => {
          e.stopPropagation();
          onTag && onTag(tag);
        },
        style: {
          color: linkColor,
          fontWeight: 500,
          cursor: 'pointer'
        }
      }, part);
    }
    if (part && part[0] === '@') {
      const handle = part.slice(1);
      return /*#__PURE__*/React.createElement("span", {
        key: i,
        onClick: e => {
          e.stopPropagation();
          onMention && onMention(handle);
        },
        style: {
          color: linkColor,
          fontWeight: 500,
          cursor: 'pointer'
        }
      }, part);
    }
    return part;
  }));
}

// ── Section header ───────────────────────────────────────────
function SectionHeader({
  eyebrow,
  title,
  action
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      padding: '24px 20px 8px'
    }
  }, /*#__PURE__*/React.createElement("div", null, eyebrow && /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 4
    }
  }, eyebrow), /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      fontSize: 22,
      fontWeight: 600,
      letterSpacing: '-0.014em'
    }
  }, title)), action && /*#__PURE__*/React.createElement("button", {
    style: {
      background: 'none',
      border: 'none',
      color: 'var(--fg-link)',
      font: '500 14px/1 var(--font-sans)',
      cursor: 'pointer'
    }
  }, action));
}
Object.assign(window, {
  BookCover,
  Avatar,
  Chip,
  Btn,
  Stars,
  SectionHeader,
  M_COVERS,
  BOOK_FORMATS,
  FormatBadge,
  Byline,
  Toggle,
  ListGroup,
  Row,
  ActionSheet,
  Linkify,
  AVATARS,
  AVATAR_POOL,
  avatarFor
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/Primitives.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/Profile.jsx
try { (() => {
// Profile.jsx — full profile with banner, avatar, bio, tabs (Activity, Reviews, Bookshelves, Reading Goals, Groups).

function ProfileBanner() {
  // A subtle gradient banner with the wordmark watermark. Real product would use a user image.
  return /*#__PURE__*/React.createElement("div", {
    style: {
      height: 132,
      position: 'relative',
      overflow: 'hidden',
      background: `linear-gradient(135deg, #2E2E36 0%, #4A4A55 45%, #6B5A48 100%)`
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      backgroundImage: 'radial-gradient(circle at 20% 30%, rgba(194,151,103,0.18), transparent 40%), radial-gradient(circle at 80% 70%, rgba(86,112,91,0.18), transparent 50%)'
    }
  }));
}
function FollowStat({
  value,
  label
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      fontVariantNumeric: 'tabular-nums',
      fontSize: 14
    }
  }, value), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)'
    }
  }, label));
}
function ProfileHeader({
  variant = 'me',
  account,
  onMore,
  onEdit,
  onTag
}) {
  const a = account || {
    name: 'Morgan Halloran',
    handle: '@morgan@bookwyrm.social',
    initials: 'MH',
    color: 'var(--accent-300)',
    bio: 'Reader of slow books and short fiction. Working through Le Guin chronologically. Mostly here for the marginalia.',
    tags: ['leguinclub', 'slowbooks', 'spinepoetry'],
    stats: {
      books: 27,
      followers: 184,
      following: 92
    },
    joined: 'Mar 2024'
  };
  const [following, setFollowing] = React.useState(a.youFollow ?? variant !== 'me');
  const mutual = variant !== 'me' && a.followsYou && following;
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(ProfileBanner, null), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 20px',
      marginTop: -42,
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 84,
      height: 84,
      borderRadius: 999,
      border: '3px solid var(--bg)',
      backgroundColor: a.color || 'var(--accent-300)',
      backgroundImage: `url("${(window.avatarFor || (() => null))(a.handle || a.name)}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      color: '#14141A',
      font: '600 30px/1 var(--font-sans)',
      boxShadow: 'var(--shadow-2)'
    }
  }, window.avatarFor && window.avatarFor(a.handle || a.name) ? '' : a.initials), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      position: 'absolute',
      right: 20,
      top: 12,
      alignItems: 'center'
    }
  }, variant === 'me' ? /*#__PURE__*/React.createElement("button", {
    onClick: onEdit,
    style: profileActionPill
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-pencil-simple",
    style: {
      fontSize: 15
    }
  }), "Edit profile") : /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    "aria-label": "Message",
    style: profileRoundBtn
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-envelope-simple",
    style: {
      fontSize: 17
    }
  })), /*#__PURE__*/React.createElement("button", {
    onClick: () => setFollowing(f => !f),
    style: following ? {
      ...profileActionPill,
      paddingRight: 13
    } : {
      ...profileActionPill,
      background: 'var(--fg1)',
      color: 'var(--bg)',
      border: '1px solid var(--fg1)'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${following ? 'ph-check' : 'ph-plus'}`,
    style: {
      fontSize: 15
    }
  }), following ? 'Following' : 'Follow'), /*#__PURE__*/React.createElement("button", {
    "aria-label": "More",
    onClick: onMore,
    style: profileRoundBtn
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-dots-three",
    style: {
      fontSize: 17
    }
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement("h1", {
    style: {
      margin: 0,
      fontSize: 22,
      fontWeight: 600,
      letterSpacing: '-0.014em'
    }
  }, a.name), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginTop: 3,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, a.handle), variant !== 'me' && a.followsYou && /*#__PURE__*/React.createElement("span", {
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      padding: '2px 8px',
      borderRadius: 999,
      background: 'var(--paper-200)',
      color: 'var(--fg2)',
      font: '500 11px/1 var(--font-sans)'
    }
  }, mutual && /*#__PURE__*/React.createElement("i", {
    className: "ph ph-arrows-left-right",
    style: {
      fontSize: 11,
      color: 'var(--sage-500)'
    }
  }), mutual ? 'Mutuals' : 'Follows you'))), /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      fontSize: 15,
      margin: '12px 0 0'
    }
  }, a.bio), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      flexWrap: 'wrap',
      marginTop: 10
    }
  }, (a.tags || []).map(tg => /*#__PURE__*/React.createElement("button", {
    key: tg,
    onClick: () => onTag && onTag(tg, a),
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4,
      cursor: 'pointer',
      padding: '5px 11px',
      borderRadius: 999,
      border: '1px solid var(--line)',
      background: 'transparent',
      color: 'var(--fg-link)',
      font: '500 12px/1 var(--font-sans)'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-hash",
    style: {
      fontSize: 12
    }
  }), tg))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 18,
      marginTop: 14,
      alignItems: 'center',
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement(FollowStat, {
    value: a.stats.books,
    label: "Books"
  }), /*#__PURE__*/React.createElement(FollowStat, {
    value: a.stats.followers,
    label: "Followers"
  }), /*#__PURE__*/React.createElement(FollowStat, {
    value: a.stats.following,
    label: "Following"
  }), /*#__PURE__*/React.createElement("span", {
    className: "meta",
    style: {
      marginLeft: 'auto'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-calendar-blank",
    style: {
      marginRight: 4
    }
  }), "Joined ", a.joined))));
}
const OTHER_ACCOUNT = {
  name: 'Inez Bramble',
  handle: '@inez@bookwyrm.social',
  initials: 'IB',
  color: 'var(--accent-300)',
  bio: 'Translations, mostly. Currently re-reading Le Guin and posting more than I should about it.',
  tags: ['translatedfiction', 'leguinclub'],
  stats: {
    books: 142,
    followers: 2304,
    following: 311
  },
  joined: 'Jan 2023',
  followsYou: true,
  youFollow: true,
  relationship: 'mutual'
};
const profileActionPill = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  cursor: 'pointer',
  padding: '8px 15px',
  borderRadius: 999,
  background: 'transparent',
  color: 'var(--fg1)',
  border: '1px solid var(--line)',
  font: '500 13px/1 var(--font-sans)',
  letterSpacing: '-0.003em'
};
const profileRoundBtn = {
  width: 34,
  height: 34,
  borderRadius: 999,
  cursor: 'pointer',
  flexShrink: 0,
  background: 'transparent',
  color: 'var(--fg1)',
  border: '1px solid var(--line)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center'
};
function ProfileTabs({
  tab,
  onChange,
  only
}) {
  let tabs = [{
    id: 'activity',
    label: 'Activity'
  }, {
    id: 'reviews',
    label: 'Reviews'
  }, {
    id: 'shelves',
    label: 'Bookshelves'
  }, {
    id: 'goals',
    label: 'Goals'
  }, {
    id: 'groups',
    label: 'Groups'
  }];
  if (only) tabs = tabs.filter(t => only.includes(t.id));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'sticky',
      top: 44,
      zIndex: 3,
      borderTop: '1px solid var(--hairline)',
      borderBottom: '1px solid var(--hairline)',
      marginTop: 20,
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      display: 'flex',
      overflow: 'auto',
      scrollSnapType: 'x mandatory'
    }
  }, tabs.map(t => {
    const active = tab === t.id;
    return /*#__PURE__*/React.createElement("button", {
      key: t.id,
      onClick: () => onChange(t.id),
      style: {
        flexShrink: 0,
        padding: '14px 18px',
        border: 'none',
        background: 'transparent',
        font: `${active ? 600 : 500} 14px/1 var(--font-sans)`,
        color: active ? 'var(--fg1)' : 'var(--fg3)',
        cursor: 'pointer',
        borderBottom: active ? '2px solid var(--fg1)' : '2px solid transparent',
        scrollSnapAlign: 'start'
      }
    }, t.label);
  }));
}

// ──── Tab content panels ────────────────────────────────────────

function ActivityPanel({
  onOpenPost
}) {
  const items = [{
    kind: 'review',
    icon: 'ph-quotes',
    color: 'var(--accent-700)',
    title: 'Reviewed',
    body: '"The Left Hand of Darkness" — A book that walks toward its single, perfect thought.',
    meta: '★★★★★ · 3 days ago',
    post: {
      author: 'Morgan Halloran',
      handle: '@morgan@bookwyrm.social',
      avatarColor: 'var(--accent-300)',
      book: 'The Left Hand of Darkness',
      rating: 5,
      body: 'A book that walks toward its single, perfect thought, and trusts you to carry it the rest of the way.'
    }
  }, {
    kind: 'finished',
    icon: 'ph-check-circle',
    color: 'var(--sage-500)',
    title: 'Finished',
    body: '"Piranesi" by Susanna Clarke',
    meta: 'Apr 02 · 9 days, 245 pp'
  }, {
    kind: 'status',
    icon: 'ph-bookmark-simple',
    color: 'var(--spine-500)',
    title: 'Status update',
    body: 'p. 184 of 304 — "I\'m a man," said Estraven.',
    meta: '1 week ago',
    post: {
      author: 'Morgan Halloran',
      handle: '@morgan@bookwyrm.social',
      avatarColor: 'var(--accent-300)',
      book: 'The Left Hand of Darkness',
      body: 'p. 184 of 304 — "I\'m a man," said Estraven. The whole novel held in seven words.',
      replies: 2,
      boosts: 5,
      likes: 28
    }
  }, {
    kind: 'comment',
    icon: 'ph-chat-circle',
    color: 'var(--ink-500)',
    title: 'Commented on @inez',
    body: '"Yes — the Halls feel less like setting and more like weather."',
    meta: '2 weeks ago',
    post: {
      author: 'Morgan Halloran',
      handle: '@morgan@bookwyrm.social',
      avatarColor: 'var(--accent-300)',
      body: 'Yes — the Halls feel less like setting and more like weather.',
      replies: 1,
      boosts: 0,
      likes: 9
    }
  }];
  return /*#__PURE__*/React.createElement("div", null, items.map((it, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    onClick: () => it.post && onOpenPost && onOpenPost(it.post),
    style: {
      padding: '14px 20px',
      borderBottom: '1px solid var(--hairline)',
      display: 'flex',
      gap: 12,
      cursor: it.post && onOpenPost ? 'pointer' : 'default'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 32,
      height: 32,
      borderRadius: 8,
      background: it.color,
      color: '#F5F4F1',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${it.icon}`,
    style: {
      fontSize: 16
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0,
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500
    }
  }, it.title), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: '4px 0',
      fontSize: 14,
      color: 'var(--fg1)'
    }
  }, it.body), /*#__PURE__*/React.createElement("div", {
    className: "meta"
  }, it.meta)))));
}
function ReviewsPanel() {
  const reviews = [{
    title: 'Piranesi',
    author: 'Susanna Clarke',
    cover: '../../assets/cover-placeholder.svg',
    rating: 5,
    body: "A book that takes the long way around to its single, perfect thought. I'll be thinking about the Halls all year."
  }, {
    title: 'All the Bright Mornings',
    author: 'M. Davenport',
    cover: '../../assets/cover-paper.svg',
    rating: 4,
    body: "An autumn novel disguised as a spring one — quiet and self-assured. The middle stretches; the ending earns it."
  }, {
    title: 'The Quiet Library',
    author: 'A. Callow',
    cover: '../../assets/cover-sage.svg',
    rating: 4,
    body: "Patient prose and a generous narrator. I read three chapters a night for three weeks and could have kept going."
  }];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 0'
    }
  }, reviews.map((r, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      padding: '14px 20px',
      borderBottom: '1px solid var(--hairline)',
      display: 'flex',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(BookCover, {
    src: r.cover,
    w: 56
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: 16,
      lineHeight: 1.2,
      marginBottom: 2
    }
  }, r.title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)'
    }
  }, r.author), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 6
    }
  }, /*#__PURE__*/React.createElement(Stars, {
    value: r.rating,
    size: 13
  })), /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      fontSize: 14,
      margin: '8px 0 0'
    }
  }, "\"", r.body, "\"")))));
}
function ShelvesPanel() {
  const shelves = [{
    name: 'Currently reading',
    count: 2,
    color: 'var(--spine-500)',
    covers: ['../../assets/cover-sage.svg', '../../assets/cover-ink.svg']
  }, {
    name: 'Finished',
    count: 14,
    color: 'var(--sage-500)',
    covers: ['../../assets/cover-paper.svg', '../../assets/cover-placeholder.svg', '../../assets/cover-ink.svg', '../../assets/cover-sage.svg']
  }, {
    name: 'Want to read',
    count: 11,
    color: 'var(--accent-500)',
    covers: ['../../assets/cover-ink.svg', '../../assets/cover-sage.svg', '../../assets/cover-paper.svg']
  }, {
    name: 'Le Guin chronological',
    count: 8,
    color: 'var(--ink-700)',
    covers: ['../../assets/cover-sage.svg', '../../assets/cover-ink.svg', '../../assets/cover-paper.svg', '../../assets/cover-placeholder.svg']
  }];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 20px 20px'
    }
  }, shelves.map((s, i) => /*#__PURE__*/React.createElement("a", {
    key: i,
    href: "#",
    style: {
      display: 'block',
      padding: '14px 16px',
      marginTop: 10,
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      borderRadius: 14,
      textDecoration: 'none',
      color: 'inherit'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 6,
      height: 6,
      borderRadius: 999,
      background: s.color
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 500,
      fontSize: 14
    }
  }, s.name), /*#__PURE__*/React.createElement("span", {
    className: "meta",
    style: {
      marginLeft: 'auto'
    }
  }, s.count), /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-right",
    style: {
      color: 'var(--fg4)',
      fontSize: 14
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6
    }
  }, s.covers.slice(0, 5).map((c, ci) => /*#__PURE__*/React.createElement(BookCover, {
    key: ci,
    src: c,
    w: 42
  }))))));
}
function GoalsPanel() {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '16px 20px 24px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 18,
      borderRadius: 14,
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 8
    }
  }, "2026 reading goal"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 8,
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-display)',
      fontSize: 44,
      fontWeight: 900,
      letterSpacing: '-0.02em',
      lineHeight: 1
    }
  }, "14"), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--fg3)',
      fontSize: 14,
      fontVariantNumeric: 'tabular-nums'
    }
  }, "of 24 books \xB7 58%")), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 6,
      background: 'var(--paper-300)',
      borderRadius: 999,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      background: 'var(--sage-500)',
      width: '58%'
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "meta",
    style: {
      marginTop: 10
    }
  }, "On track \xB7 4 books ahead of pace")), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      margin: '24px 0 10px'
    }
  }, "Pace by month"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(12, 1fr)',
      gap: 4,
      alignItems: 'end',
      height: 80
    }
  }, [2, 1, 3, 2, 4, 2, 0, 0, 0, 0, 0, 0].map((n, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      background: n > 0 ? 'var(--sage-500)' : 'var(--paper-200)',
      height: `${Math.max(8, n * 18)}px`,
      borderRadius: 4,
      opacity: i > 4 ? 0.45 : 1
    }
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'grid',
      gridTemplateColumns: 'repeat(12, 1fr)',
      gap: 4,
      marginTop: 4,
      fontSize: 9,
      color: 'var(--fg3)',
      textAlign: 'center',
      letterSpacing: '.04em'
    }
  }, 'JFMAMJJASOND'.split('').map((c, i) => /*#__PURE__*/React.createElement("span", {
    key: i
  }, c))), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      margin: '24px 0 10px'
    }
  }, "Other goals"), /*#__PURE__*/React.createElement("ul", {
    style: {
      listStyle: 'none',
      padding: 0,
      margin: 0,
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(GoalRow, {
    icon: "ph-globe-simple",
    title: "One translated book per month",
    progress: "5 / 5",
    done: true
  }), /*#__PURE__*/React.createElement(GoalRow, {
    icon: "ph-feather",
    title: "Read all of Le Guin chronologically",
    progress: "8 / 23"
  }), /*#__PURE__*/React.createElement(GoalRow, {
    icon: "ph-clock",
    title: "No DNFs this quarter",
    progress: "14 / 24"
  })));
}
function GoalRow({
  icon,
  title,
  progress,
  done
}) {
  return /*#__PURE__*/React.createElement("li", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: 14,
      borderRadius: 12,
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 28,
      height: 28,
      borderRadius: 8,
      background: done ? 'var(--sage-500)' : 'var(--paper-200)',
      color: done ? '#F5F4F1' : 'var(--fg2)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1,
      fontSize: 14
    }
  }, title), /*#__PURE__*/React.createElement("span", {
    className: "meta"
  }, progress));
}
function GroupsPanel() {
  const groups = [{
    name: 'Le Guin Reading Group',
    members: 412,
    color: 'var(--sage-500)',
    letter: 'L',
    note: '2 new posts · reading "The Dispossessed"'
  }, {
    name: 'Slow Books Society',
    members: 1284,
    color: 'var(--accent-500)',
    letter: 'S',
    note: 'Monthly: one short book per fortnight'
  }, {
    name: 'Translated Fiction Club',
    members: 318,
    color: 'var(--spine-500)',
    letter: 'T',
    note: 'Currently: anything by Clarice Lispector'
  }, {
    name: 'Fediverse Read-Alongs',
    members: 2103,
    color: 'var(--ink-700)',
    letter: 'F',
    note: 'Cross-instance book club'
  }];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 20px 24px'
    }
  }, groups.map((g, i) => /*#__PURE__*/React.createElement("a", {
    key: i,
    href: "#",
    style: {
      display: 'flex',
      gap: 14,
      alignItems: 'center',
      padding: '14px 16px',
      marginTop: 10,
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      borderRadius: 14,
      textDecoration: 'none',
      color: 'inherit'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 44,
      height: 44,
      borderRadius: 12,
      background: g.color,
      color: '#F5F4F1',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      font: '500 18px/1 var(--font-serif)',
      fontStyle: 'italic'
    }
  }, g.letter), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 15,
      fontWeight: 500
    }
  }, g.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)'
    }
  }, g.note), /*#__PURE__*/React.createElement("div", {
    className: "meta",
    style: {
      marginTop: 2
    }
  }, g.members.toLocaleString(), " members")), /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-right",
    style: {
      color: 'var(--fg4)'
    }
  }))));
}

// ──── Composed profile ────────────────────────────────────────

function Profile({
  variant = 'me',
  account,
  onOpenSettings,
  onMore,
  onOpenPost,
  onEdit,
  onTag,
  onBack
}) {
  const [tab, setTab] = React.useState('activity');
  const panel = {
    activity: /*#__PURE__*/React.createElement(ActivityPanel, {
      onOpenPost: onOpenPost
    }),
    reviews: /*#__PURE__*/React.createElement(ReviewsPanel, null),
    shelves: /*#__PURE__*/React.createElement(ShelvesPanel, null),
    goals: /*#__PURE__*/React.createElement(GoalsPanel, null),
    groups: /*#__PURE__*/React.createElement(GroupsPanel, null)
  }[tab];
  const tabs = variant === 'me' ? ['activity', 'reviews', 'shelves', 'goals', 'groups'] : ['activity', 'reviews', 'shelves', 'groups'];
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'sticky',
      top: 0,
      zIndex: 5,
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '8px 12px',
      minHeight: 44,
      background: 'transparent'
    }
  }, /*#__PURE__*/React.createElement(IconBtn, {
    icon: "ph-caret-left",
    onScrim: true,
    onClick: onBack
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6
    }
  }, variant === 'me' ? /*#__PURE__*/React.createElement(IconBtn, {
    icon: "ph-gear-six",
    onScrim: true,
    onClick: onOpenSettings
  }) : /*#__PURE__*/React.createElement(IconBtn, {
    icon: "ph-bell-simple",
    onScrim: true
  }), /*#__PURE__*/React.createElement(IconBtn, {
    icon: "ph-dots-three",
    onScrim: true,
    onClick: variant === 'me' ? onOpenSettings : onMore
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: -44
    }
  }, /*#__PURE__*/React.createElement(ProfileHeader, {
    variant: variant,
    account: account,
    onMore: onMore,
    onEdit: onEdit,
    onTag: onTag
  })), /*#__PURE__*/React.createElement(ProfileTabs, {
    tab: tab,
    onChange: setTab,
    only: tabs
  }), /*#__PURE__*/React.createElement("div", null, panel));
}
Object.assign(window, {
  Profile,
  ProfileHeader,
  ProfileTabs,
  ActivityPanel,
  ReviewsPanel,
  ShelvesPanel,
  GoalsPanel,
  GroupsPanel,
  OTHER_ACCOUNT
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/Profile.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/Reader.jsx
try { (() => {
// Reader.jsx — the reading surface. Two engines, one chrome:
//   • Visual reader (manga / comic / graphic novel): page-faithful, RTL aware,
//     single · spread · webtoon, letterboxed on true black so no panel is ever cropped.
//   • Prose reader: themed paper, adjustable type, running heads, drop cap, progress.
// Reading position persists per-book in localStorage.

const MANGA_PAGES = ['../../assets/manga-01.svg', '../../assets/manga-02.svg', '../../assets/manga-03.svg', '../../assets/manga-04.svg', '../../assets/manga-05.svg', '../../assets/manga-06.svg'];
const PROSE_CHAPTERS = [{
  n: 'Chapter Eleven',
  t: 'The Long Thaw',
  paras: ["The snow came down the way it always did on Gethen — not falling so much as arriving, as if it had been there all along and was only now consenting to be seen. Estraven walked ahead, and I followed in the broken trail, and for a long time neither of us spoke.", "There is a kind of silence that two people make together when they have stopped needing to fill it. We had reached it somewhere on the ice, past the last of the small talk, past the careful courtesies of strangers from different worlds. What remained was the cold, and the work of moving through it, and the slow accumulation of trust that no language we shared could have named.", "I thought, not for the first time, that I had been sent to the wrong planet for a man like me — a man who wanted certainty, who wanted to be told plainly what a thing was and to have it stay that way. Here nothing stayed. The land shifted under its own weather. The people shifted under their own months. Even Estraven, walking three paces ahead with the sledge harness biting into both our shoulders, was not one thing but the possibility of many.", "“You are cold,” he said, without turning. It was not a question, and I did not answer it. The cold was a fact between us now, like the ice and the distance and the thing we were carrying back toward the warm countries — a fragile understanding that might not survive its own arrival.", "We made camp in the lee of a pressure ridge. The light went out of the sky in the unhurried way it has at that latitude, and the tent glowed for a while like a small held breath, and then we slept."]
}];
function Reader({
  book = {},
  onClose
}) {
  const fmt = (window.BOOK_FORMATS || {})[book.type] || {};
  const visual = fmt.visual || book.readerType === 'manga';
  return visual ? /*#__PURE__*/React.createElement(MangaReader, {
    book: book,
    onClose: onClose
  }) : /*#__PURE__*/React.createElement(ProseReader, {
    book: book,
    onClose: onClose
  });
}

// ════════════════════════ VISUAL READER ════════════════════════
function MangaReader({
  book,
  onClose
}) {
  const pages = book.pageImages || MANGA_PAGES;
  const total = pages.length;
  const key = 'reader:' + (book.title || 'manga');
  const fmt = (window.BOOK_FORMATS || {})[book.type] || {};
  const [page, setPage] = React.useState(() => {
    const v = parseInt(localStorage.getItem(key) || '0', 10);
    return isNaN(v) ? 0 : Math.min(v, total - 1);
  });
  const [rtl, setRtl] = React.useState(book.direction ? book.direction === 'rtl' : !!fmt.rtl);
  const [mode, setMode] = React.useState(fmt.webtoon ? 'webtoon' : 'single'); // single | spread | webtoon
  const [fit, setFit] = React.useState('screen'); // screen | width
  const [chrome, setChrome] = React.useState(true);
  const [panel, setPanel] = React.useState(false);
  const webRef = React.useRef(null);
  React.useEffect(() => {
    localStorage.setItem(key, String(page));
  }, [page, key]);
  const step = mode === 'spread' ? 2 : 1;
  const go = dir => setPage(p => Math.max(0, Math.min(total - 1, p + dir * step)));
  const next = () => go(1),
    prev = () => go(-1);

  // tap zones (direction-aware). center toggles chrome.
  const onTap = e => {
    if (mode === 'webtoon') {
      setChrome(c => !c);
      return;
    }
    const x = e.nativeEvent.offsetX,
      w = e.currentTarget.clientWidth;
    if (x < w * 0.32) {
      rtl ? next() : prev();
    } else if (x > w * 0.68) {
      rtl ? prev() : next();
    } else setChrome(c => !c);
  };
  const pageImg = (i, extra = {}) => /*#__PURE__*/React.createElement("div", {
    style: {
      flex: mode === 'spread' ? '1 1 50%' : '1 1 100%',
      height: '100%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 0,
      ...extra
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: pages[i],
    alt: `Page ${i + 1}`,
    style: {
      maxWidth: '100%',
      maxHeight: '100%',
      width: fit === 'width' ? '100%' : 'auto',
      height: 'auto',
      objectFit: 'contain',
      display: 'block',
      userSelect: 'none',
      boxShadow: '0 0 0 1px rgba(255,255,255,0.04)'
    }
  }));
  const spreadStart = page % 2 === 0 ? page : page - 1;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      background: '#0A0A0B',
      zIndex: 30,
      overflow: 'hidden',
      display: 'flex',
      flexDirection: 'column'
    }
  }, mode === 'webtoon' ? /*#__PURE__*/React.createElement("div", {
    ref: webRef,
    onClick: () => setChrome(c => !c),
    style: {
      position: 'absolute',
      inset: 0,
      overflowY: 'auto',
      overflowX: 'hidden',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      WebkitOverflowScrolling: 'touch'
    }
  }, pages.map((p, i) => /*#__PURE__*/React.createElement("img", {
    key: i,
    src: p,
    alt: `Page ${i + 1}`,
    style: {
      width: '100%',
      maxWidth: 520,
      display: 'block'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      color: '#5A5A60',
      font: '500 12px/1 var(--font-mono)',
      padding: '24px 0 40px'
    }
  }, "\u2014 end of chapter \u2014")) : /*#__PURE__*/React.createElement("div", {
    onClick: onTap,
    style: {
      position: 'absolute',
      inset: 0,
      display: 'flex',
      flexDirection: mode === 'spread' && rtl ? 'row-reverse' : 'row',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 0,
      cursor: 'pointer'
    }
  }, mode === 'spread' ? /*#__PURE__*/React.createElement(React.Fragment, null, pageImg(spreadStart), spreadStart + 1 < total && pageImg(spreadStart + 1)) : pageImg(page)), mode !== 'webtoon' && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      pointerEvents: 'none',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '0 10px',
      opacity: chrome ? 0.5 : 0,
      transition: 'opacity var(--dur-base)'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ph-caret-${rtl ? 'right' : 'left'}`,
    style: {
      color: '#fff',
      fontSize: 22
    }
  }), /*#__PURE__*/React.createElement("i", {
    className: `ph ph-caret-${rtl ? 'left' : 'right'}`,
    style: {
      color: '#fff',
      fontSize: 22
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 6,
      padding: '40px 12px 12px',
      background: 'linear-gradient(to bottom, rgba(0,0,0,0.72), rgba(0,0,0,0))',
      display: 'flex',
      alignItems: 'flex-start',
      gap: 10,
      transform: chrome ? 'translateY(0)' : 'translateY(-100%)',
      opacity: chrome ? 1 : 0,
      transition: 'transform var(--dur-base) var(--ease-emphasized), opacity var(--dur-base)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: readerIconBtn
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-x",
    style: {
      fontSize: 20
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      color: '#fff',
      paddingTop: 2
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: 16,
      color: '#fff',
      lineHeight: 1.15,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'rgba(255,255,255,0.6)',
      fontFamily: 'var(--font-mono)'
    }
  }, fmt.label || 'Chapter', " \xB7 ", book.chapterLabel || (book.chapter ? `Ch. ${book.chapter}` : 'Ch. 1'))), /*#__PURE__*/React.createElement("button", {
    onClick: () => setPanel(p => !p),
    style: {
      ...readerIconBtn,
      background: panel ? 'rgba(255,255,255,0.22)' : readerIconBtn.background
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-sliders-horizontal",
    style: {
      fontSize: 19
    }
  }))), panel && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 84,
      right: 12,
      zIndex: 8,
      width: 230,
      background: 'rgba(28,28,32,0.96)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      border: '1px solid rgba(255,255,255,0.1)',
      borderRadius: 16,
      padding: 14,
      color: '#fff',
      boxShadow: '0 18px 50px rgba(0,0,0,0.5)'
    },
    onClick: e => e.stopPropagation()
  }, /*#__PURE__*/React.createElement(ReaderSeg, {
    label: "Layout",
    value: mode,
    onChange: setMode,
    options: [{
      v: 'single',
      i: 'ph-square'
    }, {
      v: 'spread',
      i: 'ph-columns'
    }, {
      v: 'webtoon',
      i: 'ph-rows'
    }]
  }), mode !== 'webtoon' && /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(ReaderSeg, {
    label: "Direction",
    value: rtl ? 'rtl' : 'ltr',
    onChange: v => setRtl(v === 'rtl'),
    options: [{
      v: 'rtl',
      t: 'RTL'
    }, {
      v: 'ltr',
      t: 'LTR'
    }]
  }), /*#__PURE__*/React.createElement(ReaderSeg, {
    label: "Fit",
    value: fit,
    onChange: setFit,
    options: [{
      v: 'screen',
      t: 'Whole page'
    }, {
      v: 'width',
      t: 'Fit width'
    }]
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'rgba(255,255,255,0.5)',
      marginTop: 6,
      lineHeight: 1.4
    }
  }, "Pages are shown whole and uncropped \u2014 art stays exactly as drawn.")), mode !== 'webtoon' && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      zIndex: 6,
      padding: '16px 18px 26px',
      background: 'linear-gradient(to top, rgba(0,0,0,0.74), rgba(0,0,0,0))',
      transform: chrome ? 'translateY(0)' : 'translateY(100%)',
      opacity: chrome ? 1 : 0,
      transition: 'transform var(--dur-base) var(--ease-emphasized), opacity var(--dur-base)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      color: '#fff',
      font: '600 13px/1 var(--font-sans)',
      fontVariantNumeric: 'tabular-nums',
      minWidth: 54,
      textAlign: rtl ? 'right' : 'left'
    }
  }, page + 1, " / ", total), /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: 0,
    max: total - 1,
    value: page,
    onChange: e => setPage(parseInt(e.target.value, 10)),
    dir: rtl ? 'rtl' : 'ltr',
    style: {
      flex: 1,
      accentColor: '#fff',
      height: 3
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'rgba(255,255,255,0.55)',
      fontSize: 11,
      fontFamily: 'var(--font-mono)'
    }
  }, rtl ? 'RTL' : 'LTR'))));
}
function ReaderSeg({
  label,
  value,
  onChange,
  options
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 12
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'rgba(255,255,255,0.55)',
      marginBottom: 6,
      letterSpacing: '0.04em',
      textTransform: 'uppercase',
      fontWeight: 600
    }
  }, label), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 4,
      background: 'rgba(255,255,255,0.08)',
      borderRadius: 9,
      padding: 3
    }
  }, options.map(o => {
    const active = value === o.v;
    return /*#__PURE__*/React.createElement("button", {
      key: o.v,
      onClick: () => onChange(o.v),
      style: {
        flex: 1,
        border: 'none',
        cursor: 'pointer',
        borderRadius: 7,
        padding: '7px 0',
        background: active ? 'rgba(255,255,255,0.92)' : 'transparent',
        color: active ? '#15151A' : 'rgba(255,255,255,0.8)',
        font: '600 12px/1 var(--font-sans)',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5
      }
    }, o.i && /*#__PURE__*/React.createElement("i", {
      className: `ph ${o.i}`,
      style: {
        fontSize: 15
      }
    }), o.t);
  })));
}
const readerIconBtn = {
  width: 38,
  height: 38,
  borderRadius: 999,
  border: 'none',
  cursor: 'pointer',
  flexShrink: 0,
  background: 'rgba(255,255,255,0.14)',
  color: '#fff',
  backdropFilter: 'blur(10px)',
  WebkitBackdropFilter: 'blur(10px)',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center'
};

// ════════════════════════ PROSE READER ════════════════════════
const PROSE_THEMES = {
  paper: {
    bg: '#F3ECDD',
    fg: '#241F18',
    faint: '#9A8F79',
    name: 'Paper'
  },
  sepia: {
    bg: '#E7D3B3',
    fg: '#3A2C18',
    faint: '#A88B5E',
    name: 'Sepia'
  },
  night: {
    bg: '#0E0F12',
    fg: '#C9C7C1',
    faint: '#5C5C64',
    name: 'Night'
  }
};
function ProseReader({
  book,
  onClose
}) {
  const key = 'reader-prose:' + (book.title || 'prose');
  const [theme, setTheme] = React.useState(() => localStorage.getItem(key + ':theme') || 'paper');
  const [size, setSize] = React.useState(() => parseInt(localStorage.getItem(key + ':size') || '19', 10));
  const [spacing, setSpacing] = React.useState(() => parseFloat(localStorage.getItem(key + ':lh') || '1.7'));
  const [serif, setSerif] = React.useState(() => (localStorage.getItem(key + ':serif') ?? 'true') === 'true');
  const [chrome, setChrome] = React.useState(true);
  const [panel, setPanel] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const scRef = React.useRef(null);
  const t = PROSE_THEMES[theme];
  React.useEffect(() => {
    localStorage.setItem(key + ':theme', theme);
    localStorage.setItem(key + ':size', String(size));
    localStorage.setItem(key + ':lh', String(spacing));
    localStorage.setItem(key + ':serif', String(serif));
  }, [theme, size, spacing, serif, key]);

  // restore + track scroll progress
  React.useEffect(() => {
    const el = scRef.current;
    if (!el) return;
    const saved = parseFloat(localStorage.getItem(key + ':pos') || '0');
    if (saved) el.scrollTop = saved * (el.scrollHeight - el.clientHeight);
    const onScroll = () => {
      const max = el.scrollHeight - el.clientHeight;
      const p = max > 0 ? el.scrollTop / max : 0;
      setProgress(p);
      localStorage.setItem(key + ':pos', String(p));
    };
    el.addEventListener('scroll', onScroll, {
      passive: true
    });
    onScroll();
    return () => el.removeEventListener('scroll', onScroll);
  }, [key]);
  const chap = PROSE_CHAPTERS[0];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      background: t.bg,
      zIndex: 30,
      overflow: 'hidden',
      transition: 'background var(--dur-base) var(--ease-standard)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 2,
      zIndex: 7,
      background: 'transparent'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      width: `${progress * 100}%`,
      background: t.fg,
      opacity: 0.5,
      transition: 'width 80ms linear'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 6,
      padding: '38px 18px 8px',
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      background: `linear-gradient(to bottom, ${t.bg} 55%, transparent)`,
      transform: chrome ? 'translateY(0)' : 'translateY(-100%)',
      opacity: chrome ? 1 : 0,
      transition: 'transform var(--dur-base) var(--ease-emphasized), opacity var(--dur-base)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onClose,
    style: {
      ...proseIconBtn(t)
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-left",
    style: {
      fontSize: 20
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      letterSpacing: '0.08em',
      textTransform: 'uppercase',
      color: t.faint,
      fontWeight: 600,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, book.title)), /*#__PURE__*/React.createElement("button", {
    onClick: () => setPanel(p => !p),
    style: {
      ...proseIconBtn(t),
      background: panel ? t.fg : proseIconBtn(t).background,
      color: panel ? t.bg : t.fg
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      fontSize: 17
    }
  }, "A"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      fontSize: 12,
      marginLeft: -1
    }
  }, "a"))), panel && /*#__PURE__*/React.createElement("div", {
    onClick: e => e.stopPropagation(),
    style: {
      position: 'absolute',
      top: 80,
      right: 14,
      left: 14,
      zIndex: 8,
      maxWidth: 320,
      marginLeft: 'auto',
      background: theme === 'night' ? 'rgba(30,31,36,0.97)' : 'rgba(255,255,255,0.97)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      border: `1px solid ${theme === 'night' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.06)'}`,
      borderRadius: 18,
      padding: 16,
      boxShadow: '0 18px 50px rgba(0,0,0,0.25)',
      color: theme === 'night' ? '#E5E5EA' : '#1A1A1F'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      marginBottom: 14
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setSize(s => Math.max(15, s - 1)),
    style: proseStepBtn(theme)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 14,
      fontWeight: 600
    }
  }, "A")), /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: 15,
    max: 26,
    value: size,
    onChange: e => setSize(parseInt(e.target.value, 10)),
    style: {
      flex: 1,
      accentColor: theme === 'night' ? '#E5E5EA' : '#1A1A1F'
    }
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => setSize(s => Math.min(26, s + 1)),
    style: proseStepBtn(theme)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 21,
      fontWeight: 600
    }
  }, "A"))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginBottom: 12
    }
  }, Object.entries(PROSE_THEMES).map(([id, pt]) => /*#__PURE__*/React.createElement("button", {
    key: id,
    onClick: () => setTheme(id),
    style: {
      flex: 1,
      cursor: 'pointer',
      padding: '10px 0',
      borderRadius: 11,
      background: pt.bg,
      border: `2px solid ${theme === id ? theme === 'night' ? '#fff' : '#1A1A1F' : 'transparent'}`,
      color: pt.fg,
      font: '600 13px/1 var(--font-serif)',
      fontStyle: 'italic'
    }
  }, pt.name))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => setSerif(true),
    style: proseToggle(theme, serif)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-serif)',
      fontStyle: 'italic',
      fontSize: 16
    }
  }, "Serif")), /*#__PURE__*/React.createElement("button", {
    onClick: () => setSerif(false),
    style: proseToggle(theme, !serif)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-sans)',
      fontSize: 14,
      fontWeight: 600
    }
  }, "Sans"))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginTop: 8
    }
  }, [['Tight', 1.5], ['Cozy', 1.7], ['Airy', 1.95]].map(([lbl, v]) => /*#__PURE__*/React.createElement("button", {
    key: lbl,
    onClick: () => setSpacing(v),
    style: proseToggle(theme, Math.abs(spacing - v) < 0.01)
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      fontWeight: 600
    }
  }, lbl))))), /*#__PURE__*/React.createElement("div", {
    ref: scRef,
    onClick: () => {
      if (panel) setPanel(false);else setChrome(c => !c);
    },
    style: {
      position: 'absolute',
      inset: 0,
      overflowY: 'auto',
      WebkitOverflowScrolling: 'touch'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      maxWidth: 600,
      margin: '0 auto',
      padding: '92px 30px 120px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'center',
      marginBottom: 36
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      letterSpacing: '0.16em',
      textTransform: 'uppercase',
      color: t.faint,
      fontWeight: 600
    }
  }, chap.n), /*#__PURE__*/React.createElement("h1", {
    className: "title-book",
    style: {
      color: t.fg,
      fontSize: 30,
      margin: '12px 0 0'
    }
  }, chap.t), /*#__PURE__*/React.createElement("div", {
    style: {
      width: 40,
      height: 1,
      background: t.faint,
      margin: '22px auto 0',
      opacity: 0.6
    }
  })), chap.paras.map((p, i) => /*#__PURE__*/React.createElement("p", {
    key: i,
    style: {
      color: t.fg,
      margin: '0 0 1.1em',
      fontFamily: serif ? 'var(--font-serif)' : 'var(--font-body)',
      fontSize: size,
      lineHeight: spacing,
      textWrap: 'pretty',
      textAlign: 'justify',
      hyphens: 'auto',
      fontStyle: 'normal'
    }
  }, i === 0 ? /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("span", {
    style: {
      float: 'left',
      fontFamily: 'var(--font-serif)',
      fontStyle: 'italic',
      fontSize: size * 3.1,
      lineHeight: 0.82,
      paddingRight: 10,
      paddingTop: 4,
      color: t.fg
    }
  }, p[0]), p.slice(1)) : p)), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'center',
      color: t.faint,
      marginTop: 40,
      fontFamily: 'var(--font-mono)',
      fontSize: 12
    }
  }, Math.round(progress * 100), "% \xB7 about ", Math.max(1, Math.round((1 - progress) * 6)), " min left in chapter"))));
}
const proseIconBtn = t => ({
  width: 38,
  height: 38,
  borderRadius: 999,
  border: 'none',
  cursor: 'pointer',
  flexShrink: 0,
  background: t.faint + '33',
  color: t.fg,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center'
});
const proseStepBtn = theme => ({
  width: 38,
  height: 38,
  borderRadius: 10,
  border: 'none',
  cursor: 'pointer',
  background: theme === 'night' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
  color: theme === 'night' ? '#E5E5EA' : '#1A1A1F',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0
});
const proseToggle = (theme, active) => ({
  flex: 1,
  cursor: 'pointer',
  padding: '9px 0',
  borderRadius: 10,
  border: 'none',
  background: active ? theme === 'night' ? '#E5E5EA' : '#1A1A1F' : theme === 'night' ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.05)',
  color: active ? theme === 'night' ? '#15151A' : '#F5F4F1' : theme === 'night' ? '#E5E5EA' : '#1A1A1F',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center'
});
Object.assign(window, {
  Reader,
  MangaReader,
  ProseReader
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/Reader.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/SearchExplore.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
// SearchExplore.jsx — discovery screen with trending posts, topics, BookTok, NYT bestsellers.

function SearchBar({
  placeholder = 'Search books, people, posts…'
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '8px 20px 12px',
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-magnifying-glass",
    style: {
      position: 'absolute',
      left: 32,
      top: 18,
      color: 'var(--fg3)',
      fontSize: 17
    }
  }), /*#__PURE__*/React.createElement("input", {
    placeholder: placeholder,
    style: {
      width: '100%',
      boxSizing: 'border-box',
      padding: '10px 14px 10px 38px',
      background: 'var(--paper-200)',
      border: 'none',
      borderRadius: 12,
      font: '400 15px/1 var(--font-sans)',
      color: 'var(--fg1)',
      outline: 'none'
    }
  }));
}
function TrendingTopics({
  topics,
  onTag
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      overflow: 'auto',
      padding: '0 20px 16px',
      scrollPaddingLeft: 20
    }
  }, topics.map(t => /*#__PURE__*/React.createElement("button", {
    key: t.tag,
    onClick: () => onTag && onTag(t.tag),
    style: {
      display: 'inline-flex',
      flexDirection: 'column',
      gap: 2,
      alignItems: 'flex-start',
      padding: '10px 14px',
      borderRadius: 14,
      cursor: 'pointer',
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      flexShrink: 0,
      textAlign: 'left'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: 'var(--font-mono)',
      fontSize: 11,
      color: 'var(--fg-link)',
      letterSpacing: '.02em',
      fontWeight: 500
    }
  }, "#", t.tag), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--fg2)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, t.count, " posts"))));
}
function TrendingPostCard({
  post,
  onOpen,
  onTag
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: () => onOpen && onOpen(post),
    style: {
      flexShrink: 0,
      width: 220,
      textAlign: 'left',
      cursor: 'pointer',
      padding: 14,
      borderRadius: 14,
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      display: 'flex',
      flexDirection: 'column',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: post.author,
    size: 24,
    color: post.color,
    src: avatarFor(post.handle || post.author)
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0,
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 600,
      color: 'var(--fg1)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, post.author), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, post.handle))), /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      fontSize: 13,
      margin: 0,
      color: 'var(--fg1)',
      display: '-webkit-box',
      WebkitLineClamp: 3,
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement(Linkify, {
    text: post.body,
    onTag: onTag
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 12,
      color: 'var(--fg3)',
      fontSize: 11,
      fontVariantNumeric: 'tabular-nums',
      marginTop: 'auto'
    }
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-heart"
  }), " ", post.likes), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-repeat"
  }), " ", post.boosts), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-chat-circle"
  }), " ", post.replies)));
}
function BookTokCard({
  book,
  rank
}) {
  return /*#__PURE__*/React.createElement("a", {
    href: "#",
    style: {
      flexShrink: 0,
      width: 120,
      textDecoration: 'none',
      display: 'flex',
      flexDirection: 'column',
      gap: 6
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement(BookCover, {
    src: book.cover,
    w: 120
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 6,
      left: 6,
      width: 22,
      height: 22,
      borderRadius: 6,
      background: 'rgba(20,20,26,0.78)',
      color: '#F5F4F1',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      font: '600 12px/1 var(--font-sans)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, rank)), /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: 14,
      lineHeight: 1.2,
      color: 'var(--fg1)',
      display: '-webkit-box',
      WebkitLineClamp: 2,
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden'
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--fg3)'
    }
  }, book.author), /*#__PURE__*/React.createElement("div", {
    className: "meta",
    style: {
      fontSize: 11
    }
  }, book.tag));
}
function NewReleaseCard({
  book
}) {
  const upcoming = !!book.releaseDate;
  return /*#__PURE__*/React.createElement("a", {
    href: "#",
    style: {
      flexShrink: 0,
      width: 136,
      textDecoration: 'none',
      display: 'flex',
      flexDirection: 'column',
      gap: 7
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative'
    }
  }, /*#__PURE__*/React.createElement(BookCover, {
    src: book.cover,
    w: 136
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 7,
      left: 7,
      padding: '3px 8px',
      borderRadius: 999,
      background: upcoming ? 'rgba(20,20,26,0.78)' : 'var(--accent-500)',
      color: '#F5F4F1',
      font: '600 9px/1 var(--font-sans)',
      letterSpacing: '0.06em',
      textTransform: 'uppercase',
      backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)'
    }
  }, upcoming ? book.releaseDate : 'New'), book.type && (window.BOOK_FORMATS[book.type] || {}).visual && /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      bottom: 7,
      right: 7
    }
  }, /*#__PURE__*/React.createElement(FormatBadge, {
    type: book.type,
    size: "sm"
  }))), /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: 14,
      lineHeight: 1.2,
      color: 'var(--fg1)',
      display: '-webkit-box',
      WebkitLineClamp: 2,
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden'
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement(Byline, {
    author: book.author,
    illustrator: book.illustrator,
    type: book.type,
    size: 11,
    color: "var(--fg3)"
  })), upcoming ? /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--accent-700)',
      fontWeight: 500,
      display: 'inline-flex',
      alignItems: 'center',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-bell"
  }), book.releaseIn) : /*#__PURE__*/React.createElement("div", {
    className: "meta",
    style: {
      fontSize: 11
    }
  }, book.tag));
}
function NYTRow({
  book,
  rank,
  change
}) {
  const changeStyle = {
    new: {
      bg: 'var(--accent-500)',
      fg: '#F5F4F1',
      label: 'New'
    },
    up: {
      bg: 'var(--sage-500)',
      fg: '#F5F4F1',
      label: '↑'
    },
    same: {
      bg: 'var(--paper-300)',
      fg: 'var(--fg2)',
      label: '–'
    },
    down: {
      bg: 'var(--paper-200)',
      fg: 'var(--fg3)',
      label: '↓'
    }
  }[change] || {
    bg: 'var(--paper-300)',
    fg: 'var(--fg3)',
    label: '–'
  };
  return /*#__PURE__*/React.createElement("a", {
    href: "#",
    style: {
      display: 'flex',
      gap: 12,
      padding: '12px 20px',
      borderBottom: '1px solid var(--hairline)',
      textDecoration: 'none',
      color: 'inherit',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 28,
      fontFamily: 'var(--font-display)',
      fontWeight: 900,
      fontSize: 24,
      color: 'var(--ink-300)',
      textAlign: 'center',
      fontVariantNumeric: 'tabular-nums'
    }
  }, rank), /*#__PURE__*/React.createElement(BookCover, {
    src: book.cover,
    w: 44
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: 15,
      lineHeight: 1.2
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)'
    }
  }, book.author), /*#__PURE__*/React.createElement("div", {
    className: "meta",
    style: {
      fontSize: 11,
      marginTop: 2
    }
  }, book.weeks, " weeks on list")), /*#__PURE__*/React.createElement("span", {
    style: {
      padding: '4px 8px',
      borderRadius: 999,
      fontSize: 11,
      fontWeight: 600,
      background: changeStyle.bg,
      color: changeStyle.fg,
      fontVariantNumeric: 'tabular-nums'
    }
  }, changeStyle.label));
}
function SearchExplore({
  scrollRef,
  onOpenPost,
  onTag
}) {
  const topics = [{
    tag: 'currentlyreading',
    count: '12.4k'
  }, {
    tag: 'leguinclub',
    count: '3.1k'
  }, {
    tag: 'booktok',
    count: '184k'
  }, {
    tag: 'slowbooks',
    count: '2.7k'
  }, {
    tag: 'spinepoetry',
    count: '892'
  }, {
    tag: 'fediverseread',
    count: '5.4k'
  }];
  const trendingPosts = [{
    author: 'Inez Bramble',
    handle: '@inez@bookwyrm.social',
    color: 'var(--accent-300)',
    avatarColor: 'var(--accent-300)',
    body: 'A book that takes the long way around to its single, perfect thought. #leguinclub',
    likes: 312,
    boosts: 48,
    replies: 22
  }, {
    author: 'Petros K.',
    handle: '@petros@mastodon.online',
    color: 'var(--spine-500)',
    avatarColor: 'var(--spine-500)',
    body: 'The thaw scene is one of the great paragraphs in 20th century SF. The rest is the long, patient walk that earns it. #leguinclub',
    likes: 198,
    boosts: 31,
    replies: 14
  }, {
    author: 'Saoirse C.',
    handle: '@saoirse@mastodon.online',
    color: 'var(--sage-500)',
    avatarColor: 'var(--sage-500)',
    body: 'Reading slow this year. Twelve books, twelve weeks each. So far it has been the better trade. #slowbooks',
    likes: 156,
    boosts: 22,
    replies: 38
  }, {
    author: 'Theo Marlow',
    handle: '@theo@bookwyrm.social',
    color: 'var(--paper-300)',
    avatarColor: 'var(--paper-300)',
    body: 'A small thread of underrated translations from the Spanish — starting with anything Lispector touched. #translatedfiction',
    likes: 124,
    boosts: 28,
    replies: 9
  }];
  const booktok = [{
    title: 'Fourth Wing',
    author: 'Yarros',
    cover: '../../assets/cover-paper.svg',
    tag: '2.1M views'
  }, {
    title: 'A Court of Mist and Fury',
    author: 'Maas',
    cover: '../../assets/cover-ink.svg',
    tag: '1.8M views'
  }, {
    title: 'It Ends with Us',
    author: 'Hoover',
    cover: '../../assets/cover-placeholder.svg',
    tag: '1.4M views'
  }, {
    title: 'The Seven Husbands of Evelyn',
    author: 'Reid',
    cover: '../../assets/cover-sage.svg',
    tag: '980k views'
  }, {
    title: 'Tomorrow, and Tomorrow',
    author: 'Zevin',
    cover: '../../assets/cover-paper.svg',
    tag: '742k views'
  }];
  const nyt = [{
    rank: 1,
    change: 'same',
    book: {
      title: 'James',
      author: 'Percival Everett',
      cover: '../../assets/cover-ink.svg',
      weeks: 14
    }
  }, {
    rank: 2,
    change: 'up',
    book: {
      title: 'The Women',
      author: 'Kristin Hannah',
      cover: '../../assets/cover-paper.svg',
      weeks: 28
    }
  }, {
    rank: 3,
    change: 'new',
    book: {
      title: 'Martyr!',
      author: 'Kaveh Akbar',
      cover: '../../assets/cover-placeholder.svg',
      weeks: 1
    }
  }, {
    rank: 4,
    change: 'down',
    book: {
      title: 'The Heaven & Earth Grocery Store',
      author: 'James McBride',
      cover: '../../assets/cover-sage.svg',
      weeks: 42
    }
  }, {
    rank: 5,
    change: 'same',
    book: {
      title: 'The Frozen River',
      author: 'Ariel Lawhon',
      cover: '../../assets/cover-ink.svg',
      weeks: 18
    }
  }];
  const newReleases = [{
    title: 'Tidewrack, Vol. 8',
    author: 'Rei Sasaki',
    illustrator: 'Kanae Mori',
    type: 'manga',
    cover: '../../assets/manga-01.svg',
    tag: 'out this week'
  }, {
    title: 'The Glass Hours',
    author: 'Noa Brandt',
    illustrator: 'Émile Roux',
    type: 'graphic-novel',
    cover: '../../assets/cover-paper.svg',
    releaseDate: 'Sep 3',
    releaseIn: 'in 11 weeks'
  }, {
    title: 'Concentric',
    author: 'R. Åhlberg',
    type: 'novel',
    cover: '../../assets/cover-ink.svg',
    tag: 'out now'
  }, {
    title: 'Saltmarsh',
    author: 'D. Okafor',
    illustrator: 'D. Okafor',
    type: 'comic',
    cover: '../../assets/cover-placeholder.svg',
    releaseDate: 'Jul 22',
    releaseIn: 'in 5 weeks'
  }, {
    title: 'The Quiet at the End',
    author: 'M. Davenport',
    illustrator: 'L. Okonkwo',
    type: 'graphic-novel',
    cover: '../../assets/cover-sage.svg',
    tag: 'out now'
  }];
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(TopNav, {
    title: "Search",
    eyebrow: "Today's reading",
    scrollRef: scrollRef,
    trailing: /*#__PURE__*/React.createElement(IconBtn, {
      icon: "ph-funnel"
    })
  }), /*#__PURE__*/React.createElement(SearchBar, null), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '12px 20px 8px'
    }
  }, "Trending topics"), /*#__PURE__*/React.createElement(TrendingTopics, {
    topics: topics,
    onTag: onTag
  }), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '12px 20px 10px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("span", null, "New & upcoming"), /*#__PURE__*/React.createElement("a", {
    href: "#",
    style: {
      color: 'var(--fg-link)',
      textDecoration: 'none',
      fontSize: 11
    }
  }, "See all")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 14,
      overflow: 'auto',
      padding: '0 20px 18px',
      scrollPaddingLeft: 20
    }
  }, newReleases.map((b, i) => /*#__PURE__*/React.createElement(NewReleaseCard, {
    key: i,
    book: b
  }))), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '12px 20px 10px'
    }
  }, "Trending posts"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 10,
      overflow: 'auto',
      padding: '0 20px 18px',
      scrollPaddingLeft: 20
    }
  }, trendingPosts.map((p, i) => /*#__PURE__*/React.createElement(TrendingPostCard, {
    key: i,
    post: p,
    onOpen: onOpenPost,
    onTag: onTag
  }))), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '12px 20px 10px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("span", null, "BookTok trending"), /*#__PURE__*/React.createElement("a", {
    href: "#",
    style: {
      color: 'var(--fg-link)',
      textDecoration: 'none',
      fontSize: 11
    }
  }, "See all")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 14,
      overflow: 'auto',
      padding: '0 20px 18px',
      scrollPaddingLeft: 20
    }
  }, booktok.map((b, i) => /*#__PURE__*/React.createElement(BookTokCard, {
    key: i,
    book: b,
    rank: i + 1
  }))), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '20px 20px 0',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, /*#__PURE__*/React.createElement("span", null, "NYT bestsellers \xB7 fiction"), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 10,
      color: 'var(--fg4)'
    }
  }, "week of May 11")), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 8
    }
  }, nyt.map(row => /*#__PURE__*/React.createElement(NYTRow, _extends({
    key: row.rank
  }, row)))));
}
Object.assign(window, {
  SearchExplore,
  SearchBar,
  TrendingTopics,
  TrendingPostCard,
  BookTokCard,
  NewReleaseCard,
  NYTRow
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/SearchExplore.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/Settings.jsx
try { (() => {
// Settings.jsx — a true settings experience: a push/pop navigator with live
// theme, working toggles, steppers, pickers, confirm sheets, and detail pages.
// Composes the shared primitives (Row, ListGroup, Toggle, TopNav, ActionSheet, FormSheet).

// ── shared bits ──────────────────────────────────────────────
const backBtnStyle = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: 'var(--fg-link)',
  display: 'inline-flex',
  alignItems: 'center',
  gap: 2,
  font: '400 16px/1 var(--font-sans)',
  padding: 4
};
const doneBtnStyle = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: 'var(--fg-link)',
  font: '600 16px/1 var(--font-sans)',
  padding: 4
};
function BackBtn({
  onBack,
  label = 'Settings'
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: onBack,
    style: backBtnStyle
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-left",
    style: {
      fontSize: 20
    }
  }), label);
}

// A pushed sub-page shell (inline title, back button).
function SubNav({
  title,
  onBack,
  backLabel = 'Settings',
  trailing,
  scrollRef
}) {
  return /*#__PURE__*/React.createElement(TopNav, {
    title: title,
    large: false,
    scrollRef: scrollRef,
    leading: /*#__PURE__*/React.createElement(BackBtn, {
      onBack: onBack,
      label: backLabel
    }),
    trailing: trailing
  });
}

// Single-select list, iOS style (check on the chosen row).
function RadioGroup({
  header,
  footer,
  options,
  value,
  onChange
}) {
  return /*#__PURE__*/React.createElement(ListGroup, {
    header: header,
    footer: footer
  }, options.map(o => {
    const val = o.value ?? o;
    return /*#__PURE__*/React.createElement(Row, {
      key: val,
      label: o.label ?? o,
      sub: o.sub,
      accessory: "none",
      onClick: () => onChange(val),
      control: value === val ? /*#__PURE__*/React.createElement("i", {
        className: "ph ph-check",
        style: {
          color: 'var(--fg-link)',
          fontSize: 18
        }
      }) : /*#__PURE__*/React.createElement("span", {
        style: {
          width: 18
        }
      })
    });
  }));
}

// A small transient toast.
function Toast({
  msg
}) {
  if (!msg) return null;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 26,
      display: 'flex',
      justifyContent: 'center',
      zIndex: 60,
      pointerEvents: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: 'var(--ink-900)',
      color: 'var(--paper-50)',
      padding: '11px 18px',
      borderRadius: 999,
      font: '500 14px/1 var(--font-sans)',
      boxShadow: 'var(--shadow-3)',
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      maxWidth: '86%'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-check-circle",
    style: {
      fontSize: 17
    }
  }), msg));
}

// ── profile row (root) ───────────────────────────────────────
function SettingsProfileRow({
  profile,
  onClick
}) {
  return /*#__PURE__*/React.createElement("div", {
    onClick: onClick,
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '14px 16px',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 56,
      height: 56,
      borderRadius: 999,
      backgroundColor: 'var(--accent-300)',
      backgroundImage: 'url("../../assets/avatar-morgan.svg")',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      flexShrink: 0
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 18,
      fontWeight: 600,
      letterSpacing: '-0.01em'
    }
  }, profile.name), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, profile.handle)), /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-right",
    style: {
      color: 'var(--fg4)',
      fontSize: 16
    }
  }));
}

// ── appearance: theme picker (applies live to the whole phone) ─
function ThemePicker({
  value,
  onPick
}) {
  const opts = [{
    id: 'system',
    label: 'System',
    icon: 'ph-circle-half'
  }, {
    id: 'light',
    label: 'Light',
    icon: 'ph-sun'
  }, {
    id: 'dim',
    label: 'Dim',
    icon: 'ph-cloud-moon'
  }, {
    id: 'dark',
    label: 'Dark',
    icon: 'ph-moon'
  }];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '12px 14px',
      display: 'grid',
      gridTemplateColumns: 'repeat(4,1fr)',
      gap: 8
    }
  }, opts.map(o => {
    const active = value === o.id;
    return /*#__PURE__*/React.createElement("button", {
      key: o.id,
      onClick: () => onPick(o.id),
      style: {
        cursor: 'pointer',
        padding: '12px 4px',
        borderRadius: 12,
        background: active ? 'var(--bg-elevated)' : 'var(--bg-recess)',
        border: `1.5px solid ${active ? 'var(--fg1)' : 'transparent'}`,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 6,
        boxShadow: active ? 'var(--shadow-1)' : 'none'
      }
    }, /*#__PURE__*/React.createElement("i", {
      className: `ph ${o.icon}`,
      style: {
        fontSize: 20,
        color: active ? 'var(--fg1)' : 'var(--fg3)'
      }
    }), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        fontWeight: 500,
        color: active ? 'var(--fg1)' : 'var(--fg3)'
      }
    }, o.label));
  }));
}

// ── ROOT ─────────────────────────────────────────────────────
const SIZE_LABELS = ['Smaller', 'Small', 'Default', 'Large', 'Larger'];
function SettingsRoot({
  profile,
  prefs,
  setPref,
  onPickTheme,
  nav,
  onClose,
  scrollRef,
  onSignOut
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(TopNav, {
    title: "Settings",
    scrollRef: scrollRef,
    leading: /*#__PURE__*/React.createElement("button", {
      onClick: onClose,
      style: backBtnStyle
    }, /*#__PURE__*/React.createElement("i", {
      className: "ph ph-caret-left",
      style: {
        fontSize: 20
      }
    }), "You")
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      paddingBottom: 28
    }
  }, /*#__PURE__*/React.createElement(ListGroup, null, /*#__PURE__*/React.createElement(SettingsProfileRow, {
    profile: profile,
    onClick: () => nav('editProfile')
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Appearance",
    footer: "Dim is a warm charcoal; Dark is true black for OLED reading at night."
  }, /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement(ThemePicker, {
    value: prefs.theme,
    onPick: onPickTheme
  })), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-text-aa",
    iconBg: "var(--ink-700)",
    label: "Text size",
    value: SIZE_LABELS[prefs.textSize - 1],
    onClick: () => nav('textSize')
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Reading"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-book-open",
    iconBg: "var(--spine-500)",
    label: "Reader theme",
    value: prefs.readerTheme,
    onClick: () => nav('readerTheme')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-arrows-left-right",
    iconBg: "var(--accent-500)",
    label: "Default page direction",
    value: prefs.pageDirection,
    onClick: () => nav('pageDirection')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-bookmark-simple",
    iconBg: "var(--sage-500)",
    label: "Sync reading position",
    sub: "Pick up where you left off on any device",
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: prefs.syncPosition,
      onChange: v => setPref('syncPosition', v)
    })
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-target",
    iconBg: "var(--ink-500)",
    label: "Yearly reading goal",
    value: `${prefs.yearlyGoal} books`,
    onClick: () => nav('goal')
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Account"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-user",
    iconBg: "var(--accent-500)",
    label: "Edit profile",
    onClick: () => nav('editProfile')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-bell",
    iconBg: "var(--spine-500)",
    label: "Notifications",
    onClick: () => nav('notifications')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-lock-simple",
    iconBg: "var(--ink-700)",
    label: "Privacy & visibility",
    value: prefs.defaultVisibility,
    onClick: () => nav('privacy')
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Safety"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-shield-check",
    iconBg: "var(--sage-500)",
    label: "Content & moderation",
    sub: "Filters, muted & blocked, sensitive content",
    onClick: () => nav('moderation')
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Federation",
    footer: "Your home server federates with the wider Bookwyrm and Mastodon network."
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-globe-simple",
    iconBg: "var(--ink-700)",
    label: "Home server",
    value: prefs.homeServer,
    onClick: () => nav('homeServer')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-arrows-clockwise",
    iconBg: "var(--accent-500)",
    label: "Import / export data",
    onClick: () => nav('dataExport')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-plug",
    iconBg: "var(--ink-500)",
    label: "Connected apps",
    value: String(prefs.apps.length),
    onClick: () => nav('connectedApps')
  })), /*#__PURE__*/React.createElement(ListGroup, null, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-info",
    iconBg: "var(--ink-500)",
    label: "About RYU.",
    onClick: () => nav('about')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-question",
    iconBg: "var(--ink-500)",
    label: "Help & support",
    onClick: () => nav('help')
  })), /*#__PURE__*/React.createElement(ListGroup, null, /*#__PURE__*/React.createElement(Row, {
    label: "Sign out",
    danger: true,
    accessory: "none",
    onClick: onSignOut
  })), /*#__PURE__*/React.createElement("div", {
    className: "caption",
    style: {
      textAlign: 'center',
      color: 'var(--fg4)',
      padding: '18px 0 0'
    }
  }, "RYU. \xB7 2.4.0 (118)")));
}

// ── EDIT PROFILE ─────────────────────────────────────────────
function EditProfilePage({
  profile,
  onSave,
  onBack,
  scrollRef
}) {
  const [name, setName] = React.useState(profile.name);
  const [bio, setBio] = React.useState(profile.bio);
  const [pronouns, setPronouns] = React.useState(profile.pronouns);
  const dirty = name !== profile.name || bio !== profile.bio || pronouns !== profile.pronouns;
  const inputStyle = {
    width: '100%',
    boxSizing: 'border-box',
    padding: '12px 14px',
    borderRadius: 12,
    border: '1px solid var(--hairline)',
    background: 'var(--bg-card)',
    color: 'var(--fg1)',
    outline: 'none',
    font: '400 15px/1.4 var(--font-sans)'
  };
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Edit profile",
    onBack: onBack,
    scrollRef: scrollRef,
    trailing: /*#__PURE__*/React.createElement("button", {
      disabled: !dirty,
      onClick: () => onSave({
        name: name.trim() || profile.name,
        bio,
        pronouns
      }),
      style: {
        ...doneBtnStyle,
        color: dirty ? 'var(--fg-link)' : 'var(--fg4)',
        cursor: dirty ? 'pointer' : 'default'
      }
    }, "Done")
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      padding: '18px 0 4px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 84,
      height: 84,
      borderRadius: 999,
      position: 'relative',
      backgroundImage: 'url("../../assets/avatar-morgan.svg")',
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      boxShadow: 'var(--shadow-2)'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      right: -2,
      bottom: -2,
      width: 30,
      height: 30,
      borderRadius: 999,
      background: 'var(--fg1)',
      color: 'var(--bg)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      border: '2px solid var(--bg)',
      cursor: 'pointer'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-camera",
    style: {
      fontSize: 15
    }
  }))), /*#__PURE__*/React.createElement("button", {
    style: {
      marginTop: 12,
      border: 'none',
      background: 'transparent',
      color: 'var(--fg-link)',
      font: '500 14px/1 var(--font-sans)',
      cursor: 'pointer'
    }
  }, "Change photo")), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '0 6px 8px'
    }
  }, "Display name"), /*#__PURE__*/React.createElement("input", {
    value: name,
    onChange: e => setName(e.target.value),
    style: inputStyle
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '0 6px 8px'
    }
  }, "Handle"), /*#__PURE__*/React.createElement("div", {
    style: {
      ...inputStyle,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between'
    }
  }, profile.handle, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-lock-simple",
    style: {
      fontSize: 15,
      color: 'var(--fg4)'
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "caption",
    style: {
      padding: '8px 6px 0',
      color: 'var(--fg3)'
    }
  }, "Your handle is set by your home server and can't be changed here.")), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '0 6px 8px'
    }
  }, "Pronouns"), /*#__PURE__*/React.createElement("input", {
    value: pronouns,
    onChange: e => setPronouns(e.target.value),
    placeholder: "they/them",
    style: inputStyle
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 20
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '0 6px 8px'
    }
  }, "Bio"), /*#__PURE__*/React.createElement("textarea", {
    value: bio,
    onChange: e => setBio(e.target.value),
    rows: 4,
    maxLength: 280,
    style: {
      ...inputStyle,
      resize: 'none',
      lineHeight: 1.5
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "caption",
    style: {
      padding: '8px 6px 0',
      color: 'var(--fg4)',
      textAlign: 'right',
      fontVariantNumeric: 'tabular-nums'
    }
  }, 280 - bio.length)));
}

// ── TEXT SIZE ────────────────────────────────────────────────
const SIZE_PX = [14, 15.5, 17, 19, 21];
function TextSizePage({
  prefs,
  setPref,
  onBack,
  scrollRef
}) {
  const v = prefs.textSize;
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Text size",
    onBack: onBack,
    scrollRef: scrollRef
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 22
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      borderRadius: 14,
      padding: '18px 18px 20px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 10
    }
  }, "Preview"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: 'var(--font-serif)',
      fontStyle: 'italic',
      fontSize: SIZE_PX[v - 1] + 4,
      lineHeight: 1.2,
      marginBottom: 6
    }
  }, "The Left Hand of Darkness"), /*#__PURE__*/React.createElement("p", {
    style: {
      margin: 0,
      fontFamily: 'var(--font-body)',
      fontSize: SIZE_PX[v - 1],
      lineHeight: 1.55,
      color: 'var(--fg2)'
    }
  }, "\u201CI'll make my report as if I told a story, for I was taught as a child on my homeworld that Truth is a matter of the imagination.\u201D"))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      marginTop: 24
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      background: 'var(--bg-card)',
      border: '1px solid var(--hairline)',
      borderRadius: 14,
      padding: '18px 16px 14px'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 14
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      fontSize: 15,
      color: 'var(--fg3)'
    }
  }, "A"), /*#__PURE__*/React.createElement("input", {
    type: "range",
    min: 1,
    max: 5,
    step: 1,
    value: v,
    onChange: e => setPref('textSize', Number(e.target.value)),
    style: {
      flex: 1,
      accentColor: 'var(--accent-500)',
      cursor: 'pointer'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      fontWeight: 600,
      fontSize: 24,
      color: 'var(--fg3)'
    }
  }, "A")), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      marginTop: 8,
      padding: '0 2px'
    }
  }, SIZE_LABELS.map((l, i) => /*#__PURE__*/React.createElement("span", {
    key: l,
    onClick: () => setPref('textSize', i + 1),
    style: {
      fontSize: 10,
      fontWeight: 500,
      cursor: 'pointer',
      color: v === i + 1 ? 'var(--fg1)' : 'var(--fg4)'
    }
  }, l)))), /*#__PURE__*/React.createElement("p", {
    className: "caption",
    style: {
      padding: '12px 6px 0',
      color: 'var(--fg3)',
      textWrap: 'pretty'
    }
  }, "Affects reading and timeline text. The reader can be tuned separately under Reader theme.")));
}

// ── READER THEME ─────────────────────────────────────────────
const READER_THEMES = [{
  id: 'Paper',
  bg: '#F5F4F1',
  fg: '#1A1A20',
  sub: 'Warm grey, daytime'
}, {
  id: 'Sepia',
  bg: '#F1E5CC',
  fg: '#3A2E1C',
  sub: 'Soft cream, easy on eyes'
}, {
  id: 'Dusk',
  bg: '#2C313B',
  fg: '#E6E8EC',
  sub: 'Warm charcoal'
}, {
  id: 'Night',
  bg: '#0C0C0F',
  fg: '#E8E8EC',
  sub: 'True black, OLED'
}];
function ReaderThemePage({
  prefs,
  setPref,
  onBack,
  scrollRef
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Reader theme",
    onBack: onBack,
    scrollRef: scrollRef
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '22px 16px 0',
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      gap: 12
    }
  }, READER_THEMES.map(t => {
    const active = prefs.readerTheme === t.id;
    return /*#__PURE__*/React.createElement("button", {
      key: t.id,
      onClick: () => setPref('readerTheme', t.id),
      style: {
        textAlign: 'left',
        cursor: 'pointer',
        padding: 0,
        borderRadius: 14,
        overflow: 'hidden',
        border: 'none',
        background: 'transparent',
        boxShadow: active ? '0 0 0 2px var(--accent-500)' : '0 0 0 1px var(--hairline)'
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        background: t.bg,
        padding: '16px 14px',
        height: 96
      }
    }, /*#__PURE__*/React.createElement("div", {
      style: {
        fontFamily: 'var(--font-serif)',
        fontStyle: 'italic',
        fontSize: 15,
        color: t.fg,
        marginBottom: 6
      }
    }, "Chapter One"), /*#__PURE__*/React.createElement("div", {
      style: {
        fontFamily: 'var(--font-body)',
        fontSize: 11.5,
        lineHeight: 1.5,
        color: t.fg,
        opacity: 0.85
      }
    }, "The snow began before dawn, and by the time the gates opened it lay deep across the road.")), /*#__PURE__*/React.createElement("div", {
      style: {
        padding: '10px 12px',
        background: 'var(--bg-card)',
        display: 'flex',
        alignItems: 'center',
        gap: 6
      }
    }, /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 14,
        fontWeight: 600,
        color: 'var(--fg1)'
      }
    }, t.id), active && /*#__PURE__*/React.createElement("i", {
      className: "ph-fill ph-check-circle",
      style: {
        marginLeft: 'auto',
        color: 'var(--accent-500)',
        fontSize: 18
      }
    }), !active && /*#__PURE__*/React.createElement("span", {
      style: {
        marginLeft: 'auto',
        fontSize: 11,
        color: 'var(--fg4)'
      }
    }, t.sub)));
  })), /*#__PURE__*/React.createElement("p", {
    className: "caption",
    style: {
      padding: '14px 22px 0',
      color: 'var(--fg3)',
      textWrap: 'pretty'
    }
  }, "Applies inside the book reader. Picture books and manga always show on their own paper."));
}

// ── PAGE DIRECTION ───────────────────────────────────────────
function PageDirectionPage({
  prefs,
  setPref,
  onBack,
  scrollRef
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Page direction",
    onBack: onBack,
    scrollRef: scrollRef
  }), /*#__PURE__*/React.createElement(RadioGroup, {
    header: "Default for new books",
    footer: "Manga defaults to right-to-left and webtoons to vertical unless you override here. Each book remembers its own setting.",
    value: prefs.pageDirection,
    onChange: v => setPref('pageDirection', v),
    options: [{
      value: 'Follow each book',
      sub: 'Match each format automatically'
    }, {
      value: 'Left to right',
      sub: 'Western comics, prose'
    }, {
      value: 'Right to left',
      sub: 'Manga'
    }, {
      value: 'Vertical',
      sub: 'Webtoons, scrolling'
    }]
  }));
}

// ── READING GOAL ─────────────────────────────────────────────
function GoalPage({
  prefs,
  setPref,
  onBack,
  scrollRef
}) {
  const g = prefs.yearlyGoal;
  const set = n => setPref('yearlyGoal', Math.max(1, Math.min(366, n)));
  const perMonth = (g / 12).toFixed(1).replace(/\.0$/, '');
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Reading goal",
    onBack: onBack,
    scrollRef: scrollRef
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '28px 16px 0',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 14
    }
  }, "Books in 2026"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 22
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: () => set(g - 1),
    style: stepBtnStyle
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-minus",
    style: {
      fontSize: 20
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      font: '700 64px/1 var(--font-display)',
      letterSpacing: '-0.03em',
      fontVariantNumeric: 'tabular-nums',
      minWidth: 110,
      textAlign: 'center'
    }
  }, g), /*#__PURE__*/React.createElement("button", {
    onClick: () => set(g + 1),
    style: stepBtnStyle
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-plus",
    style: {
      fontSize: 20
    }
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      fontSize: 14,
      color: 'var(--fg3)'
    }
  }, "About ", perMonth, " a month \xB7 ", Math.max(1, Math.round(52 / g)), " week", Math.round(52 / g) === 1 ? '' : 's', " per book"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8,
      marginTop: 24
    }
  }, [12, 24, 36, 52].map(n => /*#__PURE__*/React.createElement("button", {
    key: n,
    onClick: () => set(n),
    style: {
      padding: '8px 16px',
      borderRadius: 999,
      cursor: 'pointer',
      border: `1px solid ${g === n ? 'var(--fg1)' : 'var(--line)'}`,
      background: g === n ? 'var(--fg1)' : 'var(--bg-card)',
      color: g === n ? 'var(--bg)' : 'var(--fg2)',
      font: '500 14px/1 var(--font-sans)'
    }
  }, n)))), /*#__PURE__*/React.createElement(ListGroup, {
    header: "On your profile",
    style: {
      marginTop: 28
    }
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-chart-line-up",
    iconBg: "var(--sage-500)",
    label: "Show goal progress",
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: prefs.showGoal,
      onChange: v => setPref('showGoal', v)
    })
  })));
}
const stepBtnStyle = {
  width: 52,
  height: 52,
  borderRadius: 999,
  border: '1px solid var(--line)',
  background: 'var(--bg-card)',
  color: 'var(--fg1)',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  boxShadow: 'var(--shadow-1)'
};

// ── NOTIFICATIONS ────────────────────────────────────────────
function NotificationsPage({
  prefs,
  setNotif,
  onBack,
  scrollRef
}) {
  const n = prefs.notif;
  const T = k => /*#__PURE__*/React.createElement(Toggle, {
    on: n[k],
    onChange: v => setNotif(k, v)
  });
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Notifications",
    onBack: onBack,
    scrollRef: scrollRef
  }), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Social",
    footer: "Notifications respect quiet hours below."
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-at",
    iconBg: "var(--accent-500)",
    label: "Mentions & replies",
    accessory: "none",
    control: T('mentions')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-repeat",
    iconBg: "var(--sage-500)",
    label: "Boosts",
    accessory: "none",
    control: T('boosts')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-heart",
    iconBg: "var(--spine-500)",
    label: "Favourites",
    accessory: "none",
    control: T('favorites')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-user-plus",
    iconBg: "var(--ink-700)",
    label: "New followers",
    accessory: "none",
    control: T('follows')
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Reading"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-star",
    iconBg: "var(--accent-500)",
    label: "Reviews from people you follow",
    accessory: "none",
    control: T('reviews')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-users-three",
    iconBg: "var(--sage-500)",
    label: "Book club activity",
    accessory: "none",
    control: T('clubs')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-sparkle",
    iconBg: "var(--ink-500)",
    label: "New releases on your shelves",
    accessory: "none",
    control: T('releases')
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Quiet hours",
    footer: "Mutes push notifications overnight. Everything still arrives in your inbox."
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-moon-stars",
    iconBg: "var(--ink-700)",
    label: "Quiet hours",
    accessory: "none",
    control: T('quiet')
  }), n.quiet && /*#__PURE__*/React.createElement(Row, {
    label: "From",
    value: "10:00 PM",
    onClick: () => {},
    accessory: "none"
  }), n.quiet && /*#__PURE__*/React.createElement(Row, {
    label: "To",
    value: "7:00 AM",
    onClick: () => {},
    accessory: "none"
  })));
}

// ── PRIVACY ──────────────────────────────────────────────────
function PrivacyPage({
  prefs,
  setPref,
  onBack,
  scrollRef
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Privacy & visibility",
    onBack: onBack,
    scrollRef: scrollRef
  }), /*#__PURE__*/React.createElement(RadioGroup, {
    header: "Default post visibility",
    footer: "You can still change visibility on any individual note or review.",
    value: prefs.defaultVisibility,
    onChange: v => setPref('defaultVisibility', v),
    options: [{
      value: 'Public',
      sub: 'Anyone, on and off RYU.'
    }, {
      value: 'Unlisted',
      sub: 'Public, but not in feeds'
    }, {
      value: 'Followers',
      sub: 'Only people who follow you'
    }, {
      value: 'Private',
      sub: 'Only you'
    }]
  }), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Discoverability"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-user-check",
    iconBg: "var(--accent-500)",
    label: "Require follow approval",
    sub: "Approve who can follow you",
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: prefs.followApproval,
      onChange: v => setPref('followApproval', v)
    })
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-magnifying-glass",
    iconBg: "var(--ink-700)",
    label: "Suggest my account to others",
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: prefs.discoverable,
      onChange: v => setPref('discoverable', v)
    })
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "On your profile"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-book-open",
    iconBg: "var(--spine-500)",
    label: "Show currently reading",
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: prefs.showReading,
      onChange: v => setPref('showReading', v)
    })
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-clock-counter-clockwise",
    iconBg: "var(--sage-500)",
    label: "Show reading history",
    accessory: "none",
    control: /*#__PURE__*/React.createElement(Toggle, {
      on: prefs.showHistory,
      onChange: v => setPref('showHistory', v)
    })
  })));
}

// ── HOME SERVER ──────────────────────────────────────────────
function HomeServerPage({
  prefs,
  onBack,
  scrollRef,
  notify
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Home server",
    onBack: onBack,
    scrollRef: scrollRef
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '24px 16px 0',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 56,
      height: 56,
      borderRadius: 14,
      background: 'var(--spine-500)',
      color: '#fff',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      font: '600 24px/1 var(--font-sans)',
      boxShadow: 'var(--shadow-2)'
    }
  }, "b"), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      fontFamily: 'var(--font-mono)',
      fontSize: 17,
      fontWeight: 500
    }
  }, prefs.homeServer), /*#__PURE__*/React.createElement("div", {
    className: "caption",
    style: {
      marginTop: 4,
      color: 'var(--fg3)'
    }
  }, "The flagship reading commune \xB7 48.2k members")), /*#__PURE__*/React.createElement(ListGroup, {
    header: "This server"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-identification-card",
    iconBg: "var(--accent-500)",
    label: "Your handle",
    value: "@morgan",
    accessory: "none"
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-scroll",
    iconBg: "var(--ink-700)",
    label: "Server rules",
    onClick: () => notify('Opening server rules…')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-chart-pie-slice",
    iconBg: "var(--sage-500)",
    label: "About this instance",
    onClick: () => notify('Opening instance info…')
  })), /*#__PURE__*/React.createElement(ListGroup, {
    footer: "Moving servers migrates your follows and shelves. Your posts stay on the old server."
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-arrow-bend-up-right",
    iconBg: "var(--ink-500)",
    label: "Move to another server",
    onClick: () => notify('Account migration is a guided flow.')
  })));
}

// ── CONNECTED APPS ───────────────────────────────────────────
function ConnectedAppsPage({
  prefs,
  onRevoke,
  onBack,
  scrollRef
}) {
  const [confirm, setConfirm] = React.useState(null);
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Connected apps",
    onBack: onBack,
    scrollRef: scrollRef
  }), prefs.apps.length > 0 ? /*#__PURE__*/React.createElement(ListGroup, {
    header: "Apps with access",
    footer: "Revoking an app signs it out immediately. You can reconnect any time."
  }, prefs.apps.map(a => /*#__PURE__*/React.createElement(Row, {
    key: a.id,
    icon: a.icon,
    iconBg: a.color,
    label: a.name,
    sub: a.scope,
    accessory: "none",
    control: /*#__PURE__*/React.createElement("button", {
      onClick: () => setConfirm(a),
      style: {
        border: '1px solid rgba(255,69,58,0.3)',
        background: 'transparent',
        color: 'var(--sys-red)',
        font: '500 13px/1 var(--font-sans)',
        padding: '6px 12px',
        borderRadius: 999,
        cursor: 'pointer'
      }
    }, "Revoke")
  }))) : /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '60px 32px',
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-plugs",
    style: {
      fontSize: 36,
      color: 'var(--fg4)'
    }
  }), /*#__PURE__*/React.createElement("p", {
    style: {
      marginTop: 12,
      color: 'var(--fg3)',
      fontSize: 15
    }
  }, "No apps are connected to your account.")), confirm && /*#__PURE__*/React.createElement(ActionSheet, {
    title: `Revoke ${confirm.name}?`,
    message: "It will lose access to your account and reading data right away.",
    groups: [[{
      icon: 'ph-plugs',
      label: `Revoke ${confirm.name}`,
      danger: true,
      onClick: () => onRevoke(confirm.id)
    }]],
    onClose: () => setConfirm(null)
  }));
}

// ── DATA EXPORT ──────────────────────────────────────────────
function DataExportPage({
  onBack,
  scrollRef,
  notify
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Import / export",
    onBack: onBack,
    scrollRef: scrollRef
  }), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Export",
    footer: "Exports are generated on your server and emailed to you when ready."
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-export",
    iconBg: "var(--accent-500)",
    label: "Export shelves & reviews",
    sub: "CSV \xB7 works with most readers",
    onClick: () => notify('Preparing your export…')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-archive",
    iconBg: "var(--ink-700)",
    label: "Export full archive",
    sub: "Everything, as JSON",
    onClick: () => notify('Building your archive…')
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Import"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-file-csv",
    iconBg: "var(--sage-500)",
    label: "Import from Goodreads",
    sub: "Upload a Goodreads CSV",
    onClick: () => notify('Choose a CSV to import.')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-book-bookmark",
    iconBg: "var(--spine-500)",
    label: "Import from StoryGraph",
    onClick: () => notify('Choose a CSV to import.')
  })));
}

// ── ABOUT ────────────────────────────────────────────────────
function AboutPage({
  onBack,
  scrollRef,
  notify
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "About",
    onBack: onBack,
    scrollRef: scrollRef
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '28px 16px 4px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      textAlign: 'center'
    }
  }, /*#__PURE__*/React.createElement("svg", {
    viewBox: "0 0 64 64",
    style: {
      width: 56,
      height: 56
    },
    "aria-hidden": "true"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "6",
    y: "10",
    width: "22",
    height: "44",
    rx: "2",
    fill: "var(--fg1)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "30",
    y: "14",
    width: "28",
    height: "40",
    rx: "2",
    fill: "var(--accent-500)"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "28",
    y: "10",
    width: "4",
    height: "44",
    fill: "var(--fg1)"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 14,
      fontSize: 22,
      fontWeight: 600
    }
  }, "RYU."), /*#__PURE__*/React.createElement("div", {
    className: "caption",
    style: {
      marginTop: 2,
      color: 'var(--fg3)'
    }
  }, "Version 2.4.0 (118)"), /*#__PURE__*/React.createElement("p", {
    className: "body-reading",
    style: {
      marginTop: 14,
      maxWidth: 300,
      fontSize: 14,
      color: 'var(--fg2)',
      textWrap: 'pretty'
    }
  }, "A quiet reading companion for the fediverse \u2014 your shelves on Bookwyrm, your circle on Mastodon, one calm app for both.")), /*#__PURE__*/React.createElement(ListGroup, null, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-shield",
    iconBg: "var(--ink-700)",
    label: "Privacy policy",
    onClick: () => notify('Opening privacy policy…')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-file-text",
    iconBg: "var(--ink-700)",
    label: "Terms of use",
    onClick: () => notify('Opening terms…')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-heart",
    iconBg: "var(--spine-500)",
    label: "Acknowledgements",
    onClick: () => notify('Built on open source. Thank you.')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-git-branch",
    iconBg: "var(--ink-500)",
    label: "Source & licences",
    onClick: () => notify('Opening repository…')
  })), /*#__PURE__*/React.createElement(ListGroup, null, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-star",
    iconBg: "var(--accent-500)",
    label: "Rate RYU.",
    onClick: () => notify('Thanks for the love.')
  })));
}

// ── HELP ─────────────────────────────────────────────────────
function HelpPage({
  onBack,
  scrollRef,
  notify
}) {
  const [feedback, setFeedback] = React.useState(false);
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(SubNav, {
    title: "Help & support",
    onBack: onBack,
    scrollRef: scrollRef
  }), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Get help"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-lifebuoy",
    iconBg: "var(--accent-500)",
    label: "Help centre",
    onClick: () => notify('Opening help centre…')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-book-open-text",
    iconBg: "var(--ink-700)",
    label: "Getting started guide",
    onClick: () => notify('Opening guide…')
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-keyboard",
    iconBg: "var(--ink-500)",
    label: "Keyboard & gestures",
    onClick: () => notify('Opening shortcuts…')
  })), /*#__PURE__*/React.createElement(ListGroup, {
    header: "Contact"
  }, /*#__PURE__*/React.createElement(Row, {
    icon: "ph-chat-teardrop-text",
    iconBg: "var(--sage-500)",
    label: "Send feedback",
    onClick: () => setFeedback(true)
  }), /*#__PURE__*/React.createElement(Row, {
    icon: "ph-bug",
    iconBg: "var(--spine-500)",
    label: "Report a problem",
    onClick: () => setFeedback(true)
  })), feedback && /*#__PURE__*/React.createElement(FeedbackSheet, {
    onClose: () => setFeedback(false),
    onSent: () => {
      setFeedback(false);
      notify('Thanks — your note is on its way.');
    }
  }));
}
function FeedbackSheet({
  onClose,
  onSent
}) {
  const [text, setText] = React.useState('');
  return /*#__PURE__*/React.createElement(FormSheet, {
    title: "Send feedback",
    onClose: onClose,
    submitLabel: "Send",
    submitDisabled: !text.trim(),
    onSubmit: onSent
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '6px 16px 0'
    }
  }, /*#__PURE__*/React.createElement("p", {
    className: "caption",
    style: {
      margin: '0 0 12px',
      color: 'var(--fg3)',
      textWrap: 'pretty'
    }
  }, "Tell us what's working, what isn't, or what you wish RYU. could do."), /*#__PURE__*/React.createElement("textarea", {
    autoFocus: true,
    value: text,
    onChange: e => setText(e.target.value),
    rows: 6,
    placeholder: "Your note\u2026",
    style: {
      width: '100%',
      boxSizing: 'border-box',
      padding: '14px',
      borderRadius: 12,
      border: '1px solid var(--hairline)',
      background: 'var(--bg-card)',
      color: 'var(--fg1)',
      outline: 'none',
      font: '400 15px/1.5 var(--font-body)',
      resize: 'none'
    }
  })));
}

// ── NAVIGATOR ────────────────────────────────────────────────
const DEFAULT_PROFILE = {
  name: 'Morgan Halloran',
  handle: '@morgan@bookwyrm.social',
  pronouns: 'they/them',
  bio: 'Reader of slow books and short fiction. Working through Le Guin chronologically. Mostly here for the marginalia.'
};
const DEFAULT_PREFS = {
  theme: 'system',
  textSize: 3,
  readerTheme: 'Paper',
  pageDirection: 'Follow each book',
  syncPosition: true,
  yearlyGoal: 24,
  showGoal: true,
  defaultVisibility: 'Public',
  followApproval: false,
  discoverable: true,
  showReading: true,
  showHistory: false,
  homeServer: 'bookwyrm.social',
  notif: {
    mentions: true,
    boosts: true,
    favorites: true,
    follows: true,
    reviews: true,
    clubs: true,
    releases: false,
    quiet: false
  },
  apps: [{
    id: 'a1',
    name: 'Calibre Companion',
    icon: 'ph-books',
    color: 'var(--accent-500)',
    scope: 'Read & write shelves'
  }, {
    id: 'a2',
    name: 'IFTTT',
    icon: 'ph-lightning',
    color: 'var(--ink-700)',
    scope: 'Read activity'
  }]
};
function Settings({
  onClose,
  initial = 'root',
  scrollRef
}) {
  const [stack, setStack] = React.useState(initial === 'moderation' ? ['root', 'moderation'] : ['root']);
  const [profile, setProfile] = React.useState(DEFAULT_PROFILE);
  const [prefs, setPrefs] = React.useState(DEFAULT_PREFS);
  const [signOut, setSignOut] = React.useState(false);
  const [toast, setToast] = React.useState(null);
  const hostRef = React.useRef(null);
  const toastTimer = React.useRef(null);
  const page = stack[stack.length - 1];
  const nav = name => {
    if (scrollRef && scrollRef.current) scrollRef.current.scrollTop = 0;
    setStack(s => [...s, name]);
  };
  const back = () => {
    if (scrollRef && scrollRef.current) scrollRef.current.scrollTop = 0;
    setStack(s => s.slice(0, -1));
  };
  const setPref = (k, v) => setPrefs(p => ({
    ...p,
    [k]: v
  }));
  const setNotif = (k, v) => setPrefs(p => ({
    ...p,
    notif: {
      ...p.notif,
      [k]: v
    }
  }));
  const notify = msg => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  // Apply the chosen theme live to the whole phone shell.
  const onPickTheme = id => {
    setPref('theme', id);
    const host = hostRef.current && hostRef.current.closest('[data-theme]');
    if (host) {
      let t = id;
      if (id === 'system') t = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      host.setAttribute('data-theme', t);
    }
  };
  let body;
  if (page === 'moderation') {
    body = /*#__PURE__*/React.createElement(ModerationSettings, {
      onBack: back,
      scrollRef: scrollRef
    });
  } else if (page === 'editProfile') {
    body = /*#__PURE__*/React.createElement(EditProfilePage, {
      profile: profile,
      onBack: back,
      onSave: p => {
        setProfile(pr => ({
          ...pr,
          ...p
        }));
        back();
        notify('Profile updated.');
      },
      scrollRef: scrollRef
    });
  } else if (page === 'textSize') {
    body = /*#__PURE__*/React.createElement(TextSizePage, {
      prefs: prefs,
      setPref: setPref,
      onBack: back,
      scrollRef: scrollRef
    });
  } else if (page === 'readerTheme') {
    body = /*#__PURE__*/React.createElement(ReaderThemePage, {
      prefs: prefs,
      setPref: setPref,
      onBack: back,
      scrollRef: scrollRef
    });
  } else if (page === 'pageDirection') {
    body = /*#__PURE__*/React.createElement(PageDirectionPage, {
      prefs: prefs,
      setPref: setPref,
      onBack: back,
      scrollRef: scrollRef
    });
  } else if (page === 'goal') {
    body = /*#__PURE__*/React.createElement(GoalPage, {
      prefs: prefs,
      setPref: setPref,
      onBack: back,
      scrollRef: scrollRef
    });
  } else if (page === 'notifications') {
    body = /*#__PURE__*/React.createElement(NotificationsPage, {
      prefs: prefs,
      setNotif: setNotif,
      onBack: back,
      scrollRef: scrollRef
    });
  } else if (page === 'privacy') {
    body = /*#__PURE__*/React.createElement(PrivacyPage, {
      prefs: prefs,
      setPref: setPref,
      onBack: back,
      scrollRef: scrollRef
    });
  } else if (page === 'homeServer') {
    body = /*#__PURE__*/React.createElement(HomeServerPage, {
      prefs: prefs,
      onBack: back,
      scrollRef: scrollRef,
      notify: notify
    });
  } else if (page === 'connectedApps') {
    body = /*#__PURE__*/React.createElement(ConnectedAppsPage, {
      prefs: prefs,
      onBack: back,
      scrollRef: scrollRef,
      onRevoke: id => {
        setPrefs(p => ({
          ...p,
          apps: p.apps.filter(a => a.id !== id)
        }));
        notify('App revoked.');
      }
    });
  } else if (page === 'dataExport') {
    body = /*#__PURE__*/React.createElement(DataExportPage, {
      onBack: back,
      scrollRef: scrollRef,
      notify: notify
    });
  } else if (page === 'about') {
    body = /*#__PURE__*/React.createElement(AboutPage, {
      onBack: back,
      scrollRef: scrollRef,
      notify: notify
    });
  } else if (page === 'help') {
    body = /*#__PURE__*/React.createElement(HelpPage, {
      onBack: back,
      scrollRef: scrollRef,
      notify: notify
    });
  } else {
    body = /*#__PURE__*/React.createElement(SettingsRoot, {
      profile: profile,
      prefs: prefs,
      setPref: setPref,
      onPickTheme: onPickTheme,
      nav: nav,
      onClose: onClose,
      scrollRef: scrollRef,
      onSignOut: () => setSignOut(true)
    });
  }
  return /*#__PURE__*/React.createElement("div", {
    ref: hostRef,
    style: {
      minHeight: '100%'
    }
  }, body, signOut && /*#__PURE__*/React.createElement(ActionSheet, {
    title: "Sign out of RYU.?",
    message: "Your shelves stay safe on bookwyrm.social. You'll need your instance to sign back in.",
    groups: [[{
      icon: 'ph-sign-out',
      label: 'Sign out',
      danger: true,
      onClick: onClose
    }]],
    onClose: () => setSignOut(false)
  }), /*#__PURE__*/React.createElement(Toast, {
    msg: toast
  }));
}
Object.assign(window, {
  Settings,
  SettingsRoot,
  ThemePicker
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/Settings.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/Shelves.jsx
try { (() => {
// Shelves.jsx — the user's library, grouped by status, with a section header per shelf.

function ShelfRow({
  book,
  onOpen
}) {
  return /*#__PURE__*/React.createElement("div", {
    onClick: onOpen,
    style: {
      display: 'flex',
      gap: 12,
      padding: '12px 20px',
      borderBottom: '1px solid var(--hairline)',
      cursor: 'pointer',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(BookCover, {
    src: book.cover,
    w: 44
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: 16,
      lineHeight: 1.2,
      marginBottom: 2,
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 7,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement(Byline, {
    author: book.author,
    illustrator: book.illustrator,
    type: book.type,
    size: 12,
    color: "var(--fg3)",
    style: {
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap',
      display: 'block'
    }
  }), book.type && (window.BOOK_FORMATS[book.type] || {}).visual && /*#__PURE__*/React.createElement(FormatBadge, {
    type: book.type,
    size: "sm"
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      textAlign: 'right'
    }
  }, book.progress != null ? /*#__PURE__*/React.createElement("div", {
    className: "meta",
    style: {
      color: 'var(--spine-500)'
    }
  }, book.progress, "%") : book.rating != null ? /*#__PURE__*/React.createElement(Stars, {
    value: book.rating,
    size: 12
  }) : null, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--fg4)',
      marginTop: 2,
      fontVariantNumeric: 'tabular-nums'
    }
  }, book.meta)));
}
function ShelfGroup({
  icon,
  color,
  title,
  count,
  children
}) {
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '20px 20px 8px',
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 24,
      height: 24,
      borderRadius: 6,
      background: color,
      color: '#FBF8F3',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 14
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`
  })), /*#__PURE__*/React.createElement("h3", {
    style: {
      margin: 0,
      fontSize: 17,
      fontWeight: 600
    }
  }, title), /*#__PURE__*/React.createElement("span", {
    className: "meta",
    style: {
      marginLeft: 'auto'
    }
  }, count)), /*#__PURE__*/React.createElement("div", null, children));
}
function Shelves({
  scrollRef,
  onOpenBook
}) {
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement(TopNav, {
    title: "Shelves",
    eyebrow: "32 books \xB7 4 shelves",
    scrollRef: scrollRef,
    trailing: /*#__PURE__*/React.createElement(IconBtn, {
      icon: "ph-plus"
    })
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      margin: '0 20px 8px',
      display: 'flex',
      gap: 8,
      overflow: 'auto',
      paddingBottom: 4
    }
  }, /*#__PURE__*/React.createElement(Chip, {
    tone: "ghost",
    style: {
      borderColor: 'var(--fg1)',
      color: 'var(--fg1)'
    }
  }, "All"), /*#__PURE__*/React.createElement(Chip, {
    tone: "ghost"
  }, "Reading"), /*#__PURE__*/React.createElement(Chip, {
    tone: "ghost"
  }, "Finished"), /*#__PURE__*/React.createElement(Chip, {
    tone: "ghost"
  }, "Want"), /*#__PURE__*/React.createElement(Chip, {
    tone: "ghost"
  }, "Set down")), /*#__PURE__*/React.createElement(ShelfGroup, {
    icon: "ph-bookmark-simple-fill",
    color: "var(--spine-500)",
    title: "Currently reading",
    count: "2"
  }, /*#__PURE__*/React.createElement(ShelfRow, {
    onOpen: onOpenBook,
    book: {
      title: 'The Left Hand of Darkness',
      author: 'Ursula K. Le Guin',
      type: 'novel',
      cover: '../../assets/cover-sage.svg',
      progress: 60,
      meta: 'p. 184'
    }
  }), /*#__PURE__*/React.createElement(ShelfRow, {
    book: {
      title: 'Tidewrack',
      author: 'Rei Sasaki',
      illustrator: 'Kanae Mori',
      type: 'manga',
      cover: '../../assets/manga-04.svg',
      progress: 73,
      meta: 'ch. 47'
    }
  })), /*#__PURE__*/React.createElement(ShelfGroup, {
    icon: "ph-check",
    color: "var(--sage-500)",
    title: "Finished",
    count: "14"
  }, /*#__PURE__*/React.createElement(ShelfRow, {
    book: {
      title: 'Piranesi',
      author: 'Susanna Clarke',
      type: 'novel',
      cover: '../../assets/cover-placeholder.svg',
      rating: 5,
      meta: 'Apr 02'
    }
  }), /*#__PURE__*/React.createElement(ShelfRow, {
    book: {
      title: 'The Quiet at the End',
      author: 'M. Davenport',
      illustrator: 'L. Okonkwo',
      type: 'graphic-novel',
      cover: '../../assets/cover-paper.svg',
      rating: 4,
      meta: 'Mar 18'
    }
  }), /*#__PURE__*/React.createElement(ShelfRow, {
    book: {
      title: 'The Quiet Library',
      author: 'A. Callow',
      type: 'novel',
      cover: '../../assets/cover-sage.svg',
      rating: 4,
      meta: 'Feb 24'
    }
  })), /*#__PURE__*/React.createElement(ShelfGroup, {
    icon: "ph-bell",
    color: "var(--accent-500)",
    title: "Coming soon",
    count: "1"
  }, /*#__PURE__*/React.createElement(ShelfRow, {
    book: {
      title: 'The Glass Hours',
      author: 'Noa Brandt',
      illustrator: 'Émile Roux',
      type: 'graphic-novel',
      cover: '../../assets/cover-paper.svg',
      meta: 'Sept 3'
    }
  })), /*#__PURE__*/React.createElement(ShelfGroup, {
    icon: "ph-plus",
    color: "var(--accent-500)",
    title: "Want to read",
    count: "11"
  }, /*#__PURE__*/React.createElement(ShelfRow, {
    book: {
      title: 'Concentric',
      author: 'R. Åhlberg',
      type: 'novel',
      cover: '../../assets/cover-ink.svg',
      meta: 'added Apr 30'
    }
  }), /*#__PURE__*/React.createElement(ShelfRow, {
    book: {
      title: 'Tidewrack',
      author: 'Rei Sasaki',
      illustrator: 'Kanae Mori',
      type: 'manga',
      cover: '../../assets/manga-01.svg',
      meta: 'added Apr 12'
    }
  })));
}
Object.assign(window, {
  Shelves,
  ShelfRow,
  ShelfGroup
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/Shelves.jsx", error: String((e && e.message) || e) }); }

// ui_kits/pwa/ios-frame.jsx
try { (() => {
// iOS.jsx — Simplified iOS 26 (Liquid Glass) device frame
// Based on the iOS 26 UI Kit + Figma status bar spec. No assets, no deps.
// Exports: IOSDevice, IOSStatusBar, IOSNavBar, IOSGlassPill, IOSList, IOSListRow, IOSKeyboard

// ─────────────────────────────────────────────────────────────
// Status bar
// ─────────────────────────────────────────────────────────────
function IOSStatusBar({
  dark = false,
  time = '9:41'
}) {
  const c = dark ? '#fff' : '#000';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 154,
      alignItems: 'center',
      justifyContent: 'center',
      padding: '21px 24px 19px',
      boxSizing: 'border-box',
      position: 'relative',
      zIndex: 20,
      width: '100%'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      height: 22,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: 1.5
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      fontFamily: '-apple-system, "SF Pro", system-ui',
      fontWeight: 590,
      fontSize: 17,
      lineHeight: '22px',
      color: c
    }
  }, time)), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      height: 22,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      paddingTop: 1,
      paddingRight: 1
    }
  }, /*#__PURE__*/React.createElement("svg", {
    width: "19",
    height: "12",
    viewBox: "0 0 19 12"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "0",
    y: "7.5",
    width: "3.2",
    height: "4.5",
    rx: "0.7",
    fill: c
  }), /*#__PURE__*/React.createElement("rect", {
    x: "4.8",
    y: "5",
    width: "3.2",
    height: "7",
    rx: "0.7",
    fill: c
  }), /*#__PURE__*/React.createElement("rect", {
    x: "9.6",
    y: "2.5",
    width: "3.2",
    height: "9.5",
    rx: "0.7",
    fill: c
  }), /*#__PURE__*/React.createElement("rect", {
    x: "14.4",
    y: "0",
    width: "3.2",
    height: "12",
    rx: "0.7",
    fill: c
  })), /*#__PURE__*/React.createElement("svg", {
    width: "17",
    height: "12",
    viewBox: "0 0 17 12"
  }, /*#__PURE__*/React.createElement("path", {
    d: "M8.5 3.2C10.8 3.2 12.9 4.1 14.4 5.6L15.5 4.5C13.7 2.7 11.2 1.5 8.5 1.5C5.8 1.5 3.3 2.7 1.5 4.5L2.6 5.6C4.1 4.1 6.2 3.2 8.5 3.2Z",
    fill: c
  }), /*#__PURE__*/React.createElement("path", {
    d: "M8.5 6.8C9.9 6.8 11.1 7.3 12 8.2L13.1 7.1C11.8 5.9 10.2 5.1 8.5 5.1C6.8 5.1 5.2 5.9 3.9 7.1L5 8.2C5.9 7.3 7.1 6.8 8.5 6.8Z",
    fill: c
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "8.5",
    cy: "10.5",
    r: "1.5",
    fill: c
  })), /*#__PURE__*/React.createElement("svg", {
    width: "27",
    height: "13",
    viewBox: "0 0 27 13"
  }, /*#__PURE__*/React.createElement("rect", {
    x: "0.5",
    y: "0.5",
    width: "23",
    height: "12",
    rx: "3.5",
    stroke: c,
    strokeOpacity: "0.35",
    fill: "none"
  }), /*#__PURE__*/React.createElement("rect", {
    x: "2",
    y: "2",
    width: "20",
    height: "9",
    rx: "2",
    fill: c
  }), /*#__PURE__*/React.createElement("path", {
    d: "M25 4.5V8.5C25.8 8.2 26.5 7.2 26.5 6.5C26.5 5.8 25.8 4.8 25 4.5Z",
    fill: c,
    fillOpacity: "0.4"
  }))));
}

// ─────────────────────────────────────────────────────────────
// Liquid glass pill — blur + tint + shine
// ─────────────────────────────────────────────────────────────
function IOSGlassPill({
  children,
  dark = false,
  style = {}
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      height: 44,
      minWidth: 44,
      borderRadius: 9999,
      position: 'relative',
      overflow: 'hidden',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxShadow: dark ? '0 2px 6px rgba(0,0,0,0.35), 0 6px 16px rgba(0,0,0,0.2)' : '0 1px 3px rgba(0,0,0,0.07), 0 3px 10px rgba(0,0,0,0.06)',
      ...style
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      borderRadius: 9999,
      backdropFilter: 'blur(12px) saturate(180%)',
      WebkitBackdropFilter: 'blur(12px) saturate(180%)',
      background: dark ? 'rgba(120,120,128,0.28)' : 'rgba(255,255,255,0.5)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      borderRadius: 9999,
      boxShadow: dark ? 'inset 1.5px 1.5px 1px rgba(255,255,255,0.15), inset -1px -1px 1px rgba(255,255,255,0.08)' : 'inset 1.5px 1.5px 1px rgba(255,255,255,0.7), inset -1px -1px 1px rgba(255,255,255,0.4)',
      border: dark ? '0.5px solid rgba(255,255,255,0.15)' : '0.5px solid rgba(0,0,0,0.06)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      zIndex: 1,
      display: 'flex',
      alignItems: 'center',
      padding: '0 4px'
    }
  }, children));
}

// ─────────────────────────────────────────────────────────────
// Navigation bar — glass pills + large title
// ─────────────────────────────────────────────────────────────
function IOSNavBar({
  title = 'Title',
  dark = false,
  trailingIcon = true
}) {
  const muted = dark ? 'rgba(255,255,255,0.6)' : '#404040';
  const text = dark ? '#fff' : '#000';
  const pillIcon = content => /*#__PURE__*/React.createElement(IOSGlassPill, {
    dark: dark
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 36,
      height: 36,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center'
    }
  }, content));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 10,
      paddingTop: 62,
      paddingBottom: 10,
      position: 'relative',
      zIndex: 5
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 16px'
    }
  }, pillIcon(/*#__PURE__*/React.createElement("svg", {
    width: "12",
    height: "20",
    viewBox: "0 0 12 20",
    fill: "none",
    style: {
      marginLeft: -1
    }
  }, /*#__PURE__*/React.createElement("path", {
    d: "M10 2L2 10l8 8",
    stroke: muted,
    strokeWidth: "2.5",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  }))), trailingIcon && pillIcon(/*#__PURE__*/React.createElement("svg", {
    width: "22",
    height: "6",
    viewBox: "0 0 22 6"
  }, /*#__PURE__*/React.createElement("circle", {
    cx: "3",
    cy: "3",
    r: "2.5",
    fill: muted
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "11",
    cy: "3",
    r: "2.5",
    fill: muted
  }), /*#__PURE__*/React.createElement("circle", {
    cx: "19",
    cy: "3",
    r: "2.5",
    fill: muted
  })))), /*#__PURE__*/React.createElement("div", {
    style: {
      padding: '0 16px',
      fontFamily: '-apple-system, system-ui',
      fontSize: 34,
      fontWeight: 700,
      lineHeight: '41px',
      color: text,
      letterSpacing: 0.4
    }
  }, title));
}

// ─────────────────────────────────────────────────────────────
// Grouped list (inset card, r:26) + row (52px)
// ─────────────────────────────────────────────────────────────
function IOSListRow({
  title,
  detail,
  icon,
  chevron = true,
  isLast = false,
  dark = false
}) {
  const text = dark ? '#fff' : '#000';
  const sec = dark ? 'rgba(235,235,245,0.6)' : 'rgba(60,60,67,0.6)';
  const ter = dark ? 'rgba(235,235,245,0.3)' : 'rgba(60,60,67,0.3)';
  const sep = dark ? 'rgba(84,84,88,0.65)' : 'rgba(60,60,67,0.12)';
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      minHeight: 52,
      padding: '0 16px',
      position: 'relative',
      fontFamily: '-apple-system, system-ui',
      fontSize: 17,
      letterSpacing: -0.43
    }
  }, icon && /*#__PURE__*/React.createElement("div", {
    style: {
      width: 30,
      height: 30,
      borderRadius: 7,
      background: icon,
      marginRight: 12,
      flexShrink: 0
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      color: text
    }
  }, title), detail && /*#__PURE__*/React.createElement("span", {
    style: {
      color: sec,
      marginRight: 6
    }
  }, detail), chevron && /*#__PURE__*/React.createElement("svg", {
    width: "8",
    height: "14",
    viewBox: "0 0 8 14",
    style: {
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("path", {
    d: "M1 1l6 6-6 6",
    stroke: ter,
    strokeWidth: "2",
    fill: "none",
    strokeLinecap: "round",
    strokeLinejoin: "round"
  })), !isLast && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      bottom: 0,
      right: 0,
      left: icon ? 58 : 16,
      height: 0.5,
      background: sep
    }
  }));
}
function IOSList({
  header,
  children,
  dark = false
}) {
  const hc = dark ? 'rgba(235,235,245,0.6)' : 'rgba(60,60,67,0.6)';
  const bg = dark ? '#1C1C1E' : '#fff';
  return /*#__PURE__*/React.createElement("div", null, header && /*#__PURE__*/React.createElement("div", {
    style: {
      fontFamily: '-apple-system, system-ui',
      fontSize: 13,
      color: hc,
      textTransform: 'uppercase',
      padding: '8px 36px 6px',
      letterSpacing: -0.08
    }
  }, header), /*#__PURE__*/React.createElement("div", {
    style: {
      background: bg,
      borderRadius: 26,
      margin: '0 16px',
      overflow: 'hidden'
    }
  }, children));
}

// ─────────────────────────────────────────────────────────────
// Device frame
// ─────────────────────────────────────────────────────────────
function IOSDevice({
  children,
  width = 402,
  height = 874,
  dark = false,
  title,
  keyboard = false
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width,
      height,
      borderRadius: 48,
      overflow: 'hidden',
      position: 'relative',
      background: dark ? '#000' : '#F2F2F7',
      boxShadow: '0 40px 80px rgba(0,0,0,0.18), 0 0 0 1px rgba(0,0,0,0.12)',
      fontFamily: '-apple-system, system-ui, sans-serif',
      WebkitFontSmoothing: 'antialiased'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 11,
      left: '50%',
      transform: 'translateX(-50%)',
      width: 126,
      height: 37,
      borderRadius: 24,
      background: '#000',
      zIndex: 50
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      zIndex: 10
    }
  }, /*#__PURE__*/React.createElement(IOSStatusBar, {
    dark: dark
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      display: 'flex',
      flexDirection: 'column'
    }
  }, title !== undefined && /*#__PURE__*/React.createElement(IOSNavBar, {
    title: title,
    dark: dark
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      overflow: 'auto'
    }
  }, children), keyboard && /*#__PURE__*/React.createElement(IOSKeyboard, {
    dark: dark
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      zIndex: 60,
      height: 34,
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'flex-end',
      paddingBottom: 8,
      pointerEvents: 'none'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      width: 139,
      height: 5,
      borderRadius: 100,
      background: dark ? 'rgba(255,255,255,0.7)' : 'rgba(0,0,0,0.25)'
    }
  })));
}

// ─────────────────────────────────────────────────────────────
// Keyboard — iOS 26 liquid glass
// ─────────────────────────────────────────────────────────────
function IOSKeyboard({
  dark = false
}) {
  const glyph = dark ? 'rgba(255,255,255,0.7)' : '#595959';
  const sugg = dark ? 'rgba(255,255,255,0.6)' : '#333';
  const keyBg = dark ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.85)';

  // special-key icons
  const icons = {
    shift: /*#__PURE__*/React.createElement("svg", {
      width: "19",
      height: "17",
      viewBox: "0 0 19 17"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M9.5 1L1 9.5h4.5V16h8V9.5H18L9.5 1z",
      fill: glyph
    })),
    del: /*#__PURE__*/React.createElement("svg", {
      width: "23",
      height: "17",
      viewBox: "0 0 23 17"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M7 1h13a2 2 0 012 2v11a2 2 0 01-2 2H7l-6-7.5L7 1z",
      fill: "none",
      stroke: glyph,
      strokeWidth: "1.6",
      strokeLinejoin: "round"
    }), /*#__PURE__*/React.createElement("path", {
      d: "M10 5l7 7M17 5l-7 7",
      stroke: glyph,
      strokeWidth: "1.6",
      strokeLinecap: "round"
    })),
    ret: /*#__PURE__*/React.createElement("svg", {
      width: "20",
      height: "14",
      viewBox: "0 0 20 14"
    }, /*#__PURE__*/React.createElement("path", {
      d: "M18 1v6H4m0 0l4-4M4 7l4 4",
      fill: "none",
      stroke: "#fff",
      strokeWidth: "1.8",
      strokeLinecap: "round",
      strokeLinejoin: "round"
    }))
  };
  const key = (content, {
    w,
    flex,
    ret,
    fs = 25,
    k
  } = {}) => /*#__PURE__*/React.createElement("div", {
    key: k,
    style: {
      height: 42,
      borderRadius: 8.5,
      flex: flex ? 1 : undefined,
      width: w,
      minWidth: 0,
      background: ret ? '#08f' : keyBg,
      boxShadow: '0 1px 0 rgba(0,0,0,0.075)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontFamily: '-apple-system, "SF Compact", system-ui',
      fontSize: fs,
      fontWeight: 458,
      color: ret ? '#fff' : glyph
    }
  }, content);
  const row = (keys, pad = 0) => /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6.5,
      justifyContent: 'center',
      padding: `0 ${pad}px`
    }
  }, keys.map(l => key(l, {
    flex: true,
    k: l
  })));
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      zIndex: 15,
      borderRadius: 27,
      overflow: 'hidden',
      padding: '11px 0 2px',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      boxShadow: dark ? '0 -2px 20px rgba(0,0,0,0.09)' : '0 -1px 6px rgba(0,0,0,0.018), 0 -3px 20px rgba(0,0,0,0.012)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      borderRadius: 27,
      backdropFilter: 'blur(12px) saturate(180%)',
      WebkitBackdropFilter: 'blur(12px) saturate(180%)',
      background: dark ? 'rgba(120,120,128,0.14)' : 'rgba(255,255,255,0.25)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      inset: 0,
      borderRadius: 27,
      boxShadow: dark ? 'inset 1.5px 1.5px 1px rgba(255,255,255,0.15)' : 'inset 1.5px 1.5px 1px rgba(255,255,255,0.7), inset -1px -1px 1px rgba(255,255,255,0.4)',
      border: dark ? '0.5px solid rgba(255,255,255,0.15)' : '0.5px solid rgba(0,0,0,0.06)',
      pointerEvents: 'none'
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 20,
      alignItems: 'center',
      padding: '8px 22px 13px',
      width: '100%',
      boxSizing: 'border-box',
      position: 'relative'
    }
  }, ['"The"', 'the', 'to'].map((w, i) => /*#__PURE__*/React.createElement(React.Fragment, {
    key: i
  }, i > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      width: 1,
      height: 25,
      background: '#ccc',
      opacity: 0.3
    }
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      textAlign: 'center',
      fontFamily: '-apple-system, system-ui',
      fontSize: 17,
      color: sugg,
      letterSpacing: -0.43,
      lineHeight: '22px'
    }
  }, w)))), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      flexDirection: 'column',
      gap: 13,
      padding: '0 6.5px',
      width: '100%',
      boxSizing: 'border-box',
      position: 'relative'
    }
  }, row(['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p']), row(['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], 20), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 14.25,
      alignItems: 'center'
    }
  }, key(icons.shift, {
    w: 45,
    k: 'shift'
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6.5,
      flex: 1
    }
  }, ['z', 'x', 'c', 'v', 'b', 'n', 'm'].map(l => key(l, {
    flex: true,
    k: l
  }))), key(icons.del, {
    w: 45,
    k: 'del'
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      alignItems: 'center'
    }
  }, key('ABC', {
    w: 92.25,
    fs: 18,
    k: 'abc'
  }), key('', {
    flex: true,
    k: 'space'
  }), key(icons.ret, {
    w: 92.25,
    ret: true,
    k: 'ret'
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 56,
      width: '100%',
      position: 'relative'
    }
  }));
}
Object.assign(window, {
  IOSDevice,
  IOSStatusBar,
  IOSNavBar,
  IOSGlassPill,
  IOSList,
  IOSListRow,
  IOSKeyboard
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/pwa/ios-frame.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/PostActions.jsx
try { (() => {
// PostActions.jsx — the reply/boost/like/bookmark/share action row, shared by Toot & Thread.

function PostActions({
  stats = {},
  liked,
  boosted,
  onReply,
  compact
}) {
  const [isLiked, setLiked] = React.useState(!!liked);
  const [isBoosted, setBoosted] = React.useState(!!boosted);
  const gap = compact ? 18 : 28;
  return /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      display: 'flex',
      gap,
      color: 'var(--fg3)',
      fontSize: 13,
      fontVariantNumeric: 'tabular-nums'
    }
  }, /*#__PURE__*/React.createElement(ActionBtn, {
    icon: "ph-chat-circle",
    count: stats.replies,
    onClick: onReply,
    label: "Reply"
  }), /*#__PURE__*/React.createElement(ActionBtn, {
    icon: "ph-repeat",
    count: (stats.boosts || 0) + (isBoosted ? 1 : 0),
    active: isBoosted,
    activeColor: "var(--sage-500)",
    onClick: () => setBoosted(b => !b),
    label: "Boost"
  }), /*#__PURE__*/React.createElement(ActionBtn, {
    icon: isLiked ? 'ph-fill ph-heart' : 'ph-heart',
    count: (stats.likes || 0) + (isLiked ? 1 : 0),
    active: isLiked,
    activeColor: "var(--spine-500)",
    onClick: () => setLiked(l => !l),
    label: "Like"
  }), /*#__PURE__*/React.createElement(ActionBtn, {
    icon: "ph-bookmark-simple",
    onClick: () => {},
    label: "Bookmark",
    style: {
      marginLeft: 'auto'
    }
  }), !compact && /*#__PURE__*/React.createElement(ActionBtn, {
    icon: "ph-share-network",
    onClick: () => {},
    label: "Share"
  }));
}
function ActionBtn({
  icon,
  count,
  active,
  activeColor,
  onClick,
  label,
  style = {}
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    "aria-label": label,
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      color: active ? activeColor : 'var(--fg3)',
      font: '500 13px/1 var(--font-sans)',
      fontVariantNumeric: 'tabular-nums',
      padding: 0,
      ...style
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`,
    style: {
      fontSize: 17
    }
  }), count != null && count > 0 ? count : null);
}
Object.assign(window, {
  PostActions,
  ActionBtn
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/PostActions.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/PostMedia.jsx
try { (() => {
// PostMedia.jsx — media attachments for feed posts:
// single image, image carousel, GIF, video, video carousel, link preview.
// All carousels share one swipeable track with dot indicators + alt-text badge.

// ── Generic swipeable media carousel ─────────────────────────
function MediaCarousel({
  items,
  renderItem,
  aspect = '16 / 10'
}) {
  const [idx, setIdx] = React.useState(0);
  const trackRef = React.useRef(null);
  function go(n) {
    const next = Math.max(0, Math.min(items.length - 1, n));
    setIdx(next);
    const el = trackRef.current;
    if (el) el.scrollTo({
      left: el.clientWidth * next,
      behavior: 'smooth'
    });
  }
  function onScroll() {
    const el = trackRef.current;
    if (!el) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== idx) setIdx(i);
  }
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      marginTop: 12,
      borderRadius: 16,
      overflow: 'hidden',
      border: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    ref: trackRef,
    onScroll: onScroll,
    style: {
      display: 'flex',
      overflowX: 'auto',
      scrollSnapType: 'x mandatory',
      aspectRatio: aspect,
      scrollbarWidth: 'none'
    }
  }, items.map((it, i) => /*#__PURE__*/React.createElement("div", {
    key: i,
    style: {
      flex: '0 0 100%',
      scrollSnapAlign: 'start',
      position: 'relative'
    }
  }, renderItem(it, i)))), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      top: 10,
      right: 10,
      padding: '3px 9px',
      borderRadius: 999,
      background: 'rgba(16,16,19,0.62)',
      color: '#F5F4F1',
      font: '600 12px/1 var(--font-sans)',
      fontVariantNumeric: 'tabular-nums',
      backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)'
    }
  }, idx + 1, "/", items.length), idx > 0 && /*#__PURE__*/React.createElement("button", {
    onClick: () => go(idx - 1),
    "aria-label": "previous",
    style: carouselArrow('left')
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-left"
  })), idx < items.length - 1 && /*#__PURE__*/React.createElement("button", {
    onClick: () => go(idx + 1),
    "aria-label": "next",
    style: carouselArrow('right')
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-right"
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      bottom: 10,
      left: 0,
      right: 0,
      display: 'flex',
      justifyContent: 'center',
      gap: 6
    }
  }, items.map((_, i) => /*#__PURE__*/React.createElement("span", {
    key: i,
    style: {
      width: i === idx ? 7 : 6,
      height: i === idx ? 7 : 6,
      borderRadius: 999,
      background: i === idx ? '#F5F4F1' : 'rgba(245,244,241,0.5)',
      transition: 'all var(--dur-quick) var(--ease-standard)',
      boxShadow: '0 1px 2px rgba(0,0,0,0.3)'
    }
  }))));
}
function carouselArrow(side) {
  return {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    [side]: 8,
    width: 32,
    height: 32,
    borderRadius: 999,
    border: 'none',
    background: 'rgba(16,16,19,0.55)',
    color: '#F5F4F1',
    cursor: 'pointer',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 18,
    backdropFilter: 'blur(8px)',
    WebkitBackdropFilter: 'blur(8px)'
  };
}

// ── ALT badge (shown when an image has alt text) ─────────────
function AltBadge({
  alt
}) {
  const [open, setOpen] = React.useState(false);
  if (!alt) return null;
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("button", {
    onClick: () => setOpen(o => !o),
    style: {
      position: 'absolute',
      bottom: 10,
      left: 10,
      padding: '3px 8px',
      borderRadius: 6,
      border: 'none',
      cursor: 'pointer',
      background: 'rgba(16,16,19,0.62)',
      color: '#F5F4F1',
      font: '600 11px/1 var(--font-sans)',
      letterSpacing: '0.04em',
      backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)'
    }
  }, "ALT"), open && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      bottom: 40,
      left: 10,
      right: 10,
      padding: '10px 12px',
      borderRadius: 10,
      background: 'rgba(16,16,19,0.86)',
      color: '#F5F4F1',
      font: '400 12px/1.4 var(--font-sans)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)'
    }
  }, alt));
}
function Img({
  src,
  alt
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: '100%',
      height: '100%'
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: src,
    alt: alt || '',
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      display: 'block'
    }
  }), /*#__PURE__*/React.createElement(AltBadge, {
    alt: alt
  }));
}

// ── Single image ─────────────────────────────────────────────
function ImagePost({
  src,
  alt
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      marginTop: 12,
      borderRadius: 16,
      overflow: 'hidden',
      border: '1px solid var(--hairline)',
      aspectRatio: '16 / 10'
    }
  }, /*#__PURE__*/React.createElement(Img, {
    src: src,
    alt: alt
  }));
}

// ── Image carousel ───────────────────────────────────────────
function ImageCarousel({
  images
}) {
  return /*#__PURE__*/React.createElement(MediaCarousel, {
    items: images,
    renderItem: it => /*#__PURE__*/React.createElement(Img, {
      src: it.src,
      alt: it.alt
    })
  });
}

// ── GIF (autoplay loop, GIF badge) ───────────────────────────
function GifPost({
  src,
  alt
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      marginTop: 12,
      borderRadius: 16,
      overflow: 'hidden',
      border: '1px solid var(--hairline)',
      aspectRatio: '16 / 10'
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: src,
    alt: alt || '',
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      display: 'block'
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 10,
      left: 10,
      padding: '3px 8px',
      borderRadius: 6,
      background: 'rgba(16,16,19,0.62)',
      color: '#F5F4F1',
      font: '700 11px/1 var(--font-sans)',
      letterSpacing: '0.06em',
      backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)'
    }
  }, "GIF"), /*#__PURE__*/React.createElement(AltBadge, {
    alt: alt
  }));
}

// ── Video player (poster + controls chrome, not a real <video>) ─
function VideoFrame({
  poster,
  alt,
  duration = '2:14'
}) {
  const [playing, setPlaying] = React.useState(false);
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: '100%',
      height: '100%',
      background: 'var(--ink-900)'
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: poster,
    alt: alt || '',
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      display: 'block',
      opacity: playing ? 0.9 : 1
    }
  }), !playing && /*#__PURE__*/React.createElement("button", {
    onClick: () => setPlaying(true),
    "aria-label": "play",
    style: {
      position: 'absolute',
      inset: 0,
      margin: 'auto',
      width: 60,
      height: 60,
      borderRadius: 999,
      border: 'none',
      cursor: 'pointer',
      background: 'rgba(16,16,19,0.55)',
      color: '#F5F4F1',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: 26,
      backdropFilter: 'blur(8px)',
      WebkitBackdropFilter: 'blur(8px)'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph-fill ph-play",
    style: {
      marginLeft: 3
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      padding: '20px 12px 10px',
      background: 'linear-gradient(transparent, rgba(16,16,19,0.6))',
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph-fill ${playing ? 'ph-pause' : 'ph-play'}`,
    style: {
      color: '#F5F4F1',
      fontSize: 16,
      cursor: 'pointer'
    },
    onClick: () => setPlaying(p => !p)
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      height: 3,
      background: 'rgba(245,244,241,0.35)',
      borderRadius: 999,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      width: playing ? '34%' : '0%',
      background: '#F5F4F1',
      transition: 'width var(--dur-base) linear'
    }
  })), /*#__PURE__*/React.createElement("span", {
    style: {
      color: '#F5F4F1',
      font: '500 11px/1 var(--font-sans)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, duration), /*#__PURE__*/React.createElement("i", {
    className: "ph ph-speaker-simple-high",
    style: {
      color: '#F5F4F1',
      fontSize: 15
    }
  })), /*#__PURE__*/React.createElement(AltBadge, {
    alt: alt
  }));
}
function VideoPost({
  poster,
  alt,
  duration
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      marginTop: 12,
      borderRadius: 16,
      overflow: 'hidden',
      border: '1px solid var(--hairline)',
      aspectRatio: '16 / 10'
    }
  }, /*#__PURE__*/React.createElement(VideoFrame, {
    poster: poster,
    alt: alt,
    duration: duration
  }));
}

// ── Video carousel ───────────────────────────────────────────
function VideoCarousel({
  videos
}) {
  return /*#__PURE__*/React.createElement(MediaCarousel, {
    items: videos,
    renderItem: v => /*#__PURE__*/React.createElement(VideoFrame, {
      poster: v.poster,
      alt: v.alt,
      duration: v.duration
    })
  });
}

// ── Link preview card ────────────────────────────────────────
function LinkPreview({
  url,
  title,
  description,
  site,
  image,
  compact
}) {
  const host = (url || '').replace(/^https?:\/\//, '').split('/')[0];
  return /*#__PURE__*/React.createElement("a", {
    href: url,
    onClick: e => e.preventDefault(),
    style: {
      display: 'block',
      marginTop: 12,
      borderRadius: 14,
      overflow: 'hidden',
      border: '1px solid var(--hairline)',
      background: 'var(--bg-card)',
      textDecoration: 'none',
      color: 'inherit'
    }
  }, image && !compact && /*#__PURE__*/React.createElement("div", {
    style: {
      aspectRatio: '16 / 8',
      overflow: 'hidden',
      borderBottom: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: image,
    alt: "",
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      display: 'block'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: compact ? 12 : 0,
      padding: compact ? 0 : 14,
      alignItems: 'stretch'
    }
  }, image && compact && /*#__PURE__*/React.createElement("div", {
    style: {
      width: 88,
      flexShrink: 0,
      overflow: 'hidden'
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: image,
    alt: "",
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      display: 'block'
    }
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0,
      padding: compact ? '12px 14px 12px 0' : 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--fg3)',
      letterSpacing: '0.04em',
      textTransform: 'uppercase',
      marginBottom: 4
    }
  }, site || host), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 14,
      fontWeight: 600,
      color: 'var(--fg1)',
      lineHeight: 1.25,
      display: '-webkit-box',
      WebkitLineClamp: 2,
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden'
    }
  }, title), description && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg2)',
      lineHeight: 1.4,
      marginTop: 4,
      display: '-webkit-box',
      WebkitLineClamp: 2,
      WebkitBoxOrient: 'vertical',
      overflow: 'hidden'
    }
  }, description))));
}
Object.assign(window, {
  MediaCarousel,
  ImagePost,
  ImageCarousel,
  GifPost,
  VideoPost,
  VideoCarousel,
  LinkPreview,
  AltBadge,
  VideoFrame
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/PostMedia.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/PostMediaRouter.jsx
try { (() => {
// PostMediaRouter.jsx — given a post's `media` descriptor, render the right media block.

function PostMediaBlock({
  media,
  book,
  action
}) {
  if (book) return /*#__PURE__*/React.createElement(BookEmbed, {
    book: book,
    action: action
  });
  if (!media) return null;
  switch (media.type) {
    case 'image':
      return /*#__PURE__*/React.createElement(ImagePost, {
        src: media.src,
        alt: media.alt
      });
    case 'image-carousel':
      return /*#__PURE__*/React.createElement(ImageCarousel, {
        images: media.images
      });
    case 'gif':
      return /*#__PURE__*/React.createElement(GifPost, {
        src: media.src,
        alt: media.alt
      });
    case 'video':
      return /*#__PURE__*/React.createElement(VideoPost, {
        poster: media.poster,
        alt: media.alt,
        duration: media.duration
      });
    case 'video-carousel':
      return /*#__PURE__*/React.createElement(VideoCarousel, {
        videos: media.videos
      });
    case 'link':
      return /*#__PURE__*/React.createElement(LinkPreview, media);
    default:
      return null;
  }
}
Object.assign(window, {
  PostMediaBlock
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/PostMediaRouter.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/RichText.jsx
try { (() => {
// RichText.jsx — renders post body text with linkified @mentions, #hashtags, URLs,
// and inline custom emoji (:shortcode:). Real unicode emoji pass through untouched.

// A tiny custom-emoji registry — in production these resolve to the home/remote
// instance's emoji PNGs. Here we stand them in with a styled glyph.
const CUSTOM_EMOJI = {
  bookwyrm: {
    glyph: '🐛',
    label: 'bookwyrm'
  },
  reading: {
    glyph: '📖',
    label: 'reading'
  },
  tea: {
    glyph: '🍵',
    label: 'tea'
  },
  fedi: {
    glyph: '🐘',
    label: 'fediverse'
  }
};
function MentionLink({
  handle
}) {
  return /*#__PURE__*/React.createElement("a", {
    href: "#",
    onClick: e => e.preventDefault(),
    style: {
      color: 'var(--fg-link)',
      fontWeight: 500,
      textDecoration: 'none'
    }
  }, handle);
}
function HashtagLink({
  tag
}) {
  return /*#__PURE__*/React.createElement("a", {
    href: "#",
    onClick: e => e.preventDefault(),
    style: {
      color: 'var(--fg-link)',
      fontWeight: 500,
      textDecoration: 'none'
    }
  }, tag);
}
function UrlLink({
  url
}) {
  // Display without protocol, like Mastodon.
  const display = url.replace(/^https?:\/\//, '').replace(/\/$/, '');
  return /*#__PURE__*/React.createElement("a", {
    href: url,
    onClick: e => e.preventDefault(),
    style: {
      color: 'var(--fg-link)',
      textDecoration: 'none'
    }
  }, display);
}
function CustomEmoji({
  code
}) {
  const e = CUSTOM_EMOJI[code];
  if (!e) return /*#__PURE__*/React.createElement("span", null, ":", code, ":");
  return /*#__PURE__*/React.createElement("span", {
    role: "img",
    "aria-label": e.label,
    title: `:${code}:`,
    style: {
      display: 'inline-block',
      verticalAlign: '-0.15em',
      fontSize: '1.15em',
      lineHeight: 1,
      margin: '0 0.08em'
    }
  }, e.glyph);
}

// Tokenizer: splits text into plain runs + mention/hashtag/url/emoji tokens.
function tokenizeRich(text) {
  // Order matters: emoji shortcodes first (colon-delimited), then mentions, tags, urls.
  const pattern = /(:[a-z0-9_]+:)|(@[a-zA-Z0-9_]+(?:@[a-zA-Z0-9_.-]+)?)|(#[\p{L}0-9_]+)|(https?:\/\/[^\s]+)/gu;
  const out = [];
  let last = 0,
    m,
    key = 0;
  while ((m = pattern.exec(text)) !== null) {
    if (m.index > last) out.push(/*#__PURE__*/React.createElement(React.Fragment, {
      key: key++
    }, text.slice(last, m.index)));
    if (m[1]) out.push(/*#__PURE__*/React.createElement(CustomEmoji, {
      key: key++,
      code: m[1].slice(1, -1)
    }));else if (m[2]) out.push(/*#__PURE__*/React.createElement(MentionLink, {
      key: key++,
      handle: m[2]
    }));else if (m[3]) out.push(/*#__PURE__*/React.createElement(HashtagLink, {
      key: key++,
      tag: m[3]
    }));else if (m[4]) out.push(/*#__PURE__*/React.createElement(UrlLink, {
      key: key++,
      url: m[4]
    }));
    last = pattern.lastIndex;
  }
  if (last < text.length) out.push(/*#__PURE__*/React.createElement(React.Fragment, {
    key: key++
  }, text.slice(last)));
  return out;
}
function RichText({
  children,
  style = {},
  className = 'body-reading'
}) {
  const text = typeof children === 'string' ? children : '';
  return /*#__PURE__*/React.createElement("p", {
    className: className,
    style: {
      fontSize: 15,
      margin: '8px 0 0',
      ...style
    }
  }, tokenizeRich(text));
}
Object.assign(window, {
  RichText,
  tokenizeRich,
  MentionLink,
  HashtagLink,
  UrlLink,
  CustomEmoji,
  CUSTOM_EMOJI
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/RichText.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/SocialAside.jsx
try { (() => {
// SocialAside.jsx — The right column on the social view: who's reading what, trends, what your friends finished.

function ReadingTrend({
  rank,
  title,
  author,
  count,
  cover
}) {
  return /*#__PURE__*/React.createElement("a", {
    href: "#",
    style: {
      display: 'flex',
      gap: 12,
      padding: '10px 0',
      textDecoration: 'none',
      borderBottom: '1px solid var(--hairline)',
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement("span", {
    style: {
      width: 22,
      fontFamily: 'var(--font-display)',
      fontWeight: 900,
      fontSize: 22,
      color: 'var(--ink-300)',
      textAlign: 'center'
    }
  }, rank), /*#__PURE__*/React.createElement(BookCover, {
    src: cover,
    w: 32
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: 14,
      lineHeight: 1.2,
      color: 'var(--fg1)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--fg3)'
    }
  }, author, " \xB7 ", count, " reading")));
}
function SocialAside() {
  return /*#__PURE__*/React.createElement("aside", {
    style: {
      width: 300,
      padding: '20px 18px',
      borderLeft: '1px solid var(--hairline)',
      flexShrink: 0,
      background: 'var(--bg)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      marginBottom: 18
    }
  }, /*#__PURE__*/React.createElement("input", {
    className: "input",
    placeholder: "Search posts, books, people\u2026",
    style: {
      width: '100%',
      boxSizing: 'border-box',
      padding: '10px 14px 10px 36px',
      background: 'var(--paper-200)',
      border: 'none',
      borderRadius: 12,
      font: '400 14px/1 var(--font-sans)',
      color: 'var(--fg1)'
    }
  }), /*#__PURE__*/React.createElement("i", {
    className: "ph ph-magnifying-glass",
    style: {
      position: 'absolute',
      left: 12,
      top: '50%',
      transform: 'translateY(-50%)',
      color: 'var(--fg3)',
      fontSize: 16
    }
  })), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 8
    }
  }, "What people are reading"), /*#__PURE__*/React.createElement("div", {
    style: {
      marginBottom: 22
    }
  }, /*#__PURE__*/React.createElement(ReadingTrend, {
    rank: "01",
    title: "The Left Hand of Darkness",
    author: "Le Guin",
    cover: "../../assets/cover-sage.svg",
    count: "1,284"
  }), /*#__PURE__*/React.createElement(ReadingTrend, {
    rank: "02",
    title: "Concentric",
    author: "\xC5hlberg",
    cover: "../../assets/cover-ink.svg",
    count: "412"
  }), /*#__PURE__*/React.createElement(ReadingTrend, {
    rank: "03",
    title: "All the Bright Mornings",
    author: "Davenport",
    cover: "../../assets/cover-paper.svg",
    count: "287"
  }), /*#__PURE__*/React.createElement(ReadingTrend, {
    rank: "04",
    title: "Piranesi",
    author: "Clarke",
    cover: "../../assets/cover-placeholder.svg",
    count: "201"
  })), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 8
    }
  }, "Just finished by people you follow"), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 8
    }
  }, /*#__PURE__*/React.createElement(BookCover, {
    src: "../../assets/cover-paper.svg",
    w: 58
  }), /*#__PURE__*/React.createElement(BookCover, {
    src: "../../assets/cover-ink.svg",
    w: 58
  }), /*#__PURE__*/React.createElement(BookCover, {
    src: "../../assets/cover-placeholder.svg",
    w: 58
  }), /*#__PURE__*/React.createElement(BookCover, {
    src: "../../assets/cover-sage.svg",
    w: 58
  })), /*#__PURE__*/React.createElement("p", {
    className: "footnote",
    style: {
      marginTop: 20
    }
  }, "Federation via ActivityPub. Posts are public on the fediverse unless restricted."));
}
Object.assign(window, {
  SocialAside,
  ReadingTrend
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/SocialAside.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/SocialCompose.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
// SocialCompose.jsx — composer with book attach, multi-image carousel + alt text,
// and automatic link-preview generation when a URL is typed.

function SocialCompose() {
  const [book, setBook] = React.useState({
    title: 'The Left Hand of Darkness',
    author: 'Ursula K. Le Guin',
    cover: '../../assets/cover-sage.svg'
  });
  const [action, setAction] = React.useState('reading');
  const [text, setText] = React.useState("Starting this tonight. The cold opening is one of my favourites in the genre. cc @inez #leguinclub");
  // Attached images (each with optional alt text). Pre-seeded to demo the carousel + alt UI.
  const [images, setImages] = React.useState([{
    src: '../../assets/photo-books.svg',
    alt: 'A stack of four cloth-bound hardcovers.'
  }, {
    src: '../../assets/photo-coffee.svg',
    alt: ''
  }]);
  const [activeImg, setActiveImg] = React.useState(0);
  const [editingAlt, setEditingAlt] = React.useState(false);

  // Auto-generated link preview when the text contains a URL.
  const urlMatch = text.match(/https?:\/\/[^\s]+/);
  const linkPreview = urlMatch ? {
    url: urlMatch[0],
    site: urlMatch[0].replace(/^https?:\/\//, '').split('/')[0],
    title: 'A quieter feed — notes on attention',
    description: 'Why the home timeline stays chronological, and what For You does with your shelves.',
    image: '../../assets/photo-desk.svg'
  } : null;
  const left = 500 - text.length;
  function setAlt(val) {
    setImages(imgs => imgs.map((im, i) => i === activeImg ? {
      ...im,
      alt: val
    } : im));
  }
  function removeImg(i) {
    setImages(imgs => imgs.filter((_, j) => j !== i));
    setActiveImg(a => Math.max(0, a - (i <= a ? 1 : 0)));
  }
  function addImg() {
    const pool = ['../../assets/photo-nook.svg', '../../assets/photo-shelf.svg', '../../assets/photo-window.svg', '../../assets/photo-desk.svg'];
    setImages(imgs => imgs.length >= 4 ? imgs : [...imgs, {
      src: pool[imgs.length % pool.length],
      alt: ''
    }]);
  }
  const cur = images[activeImg];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      padding: 20,
      borderBottom: '1px solid var(--hairline)',
      background: 'var(--bg-card)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: "Morgan Halloran",
    size: 44,
    color: "var(--accent-300)"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)',
      marginBottom: 6
    }
  }, "@morgan@mastodon.social"), /*#__PURE__*/React.createElement("textarea", {
    value: text,
    onChange: e => setText(e.target.value),
    placeholder: "What are you reading?",
    style: {
      width: '100%',
      minHeight: 54,
      border: 'none',
      outline: 'none',
      resize: 'none',
      background: 'transparent',
      color: 'var(--fg1)',
      font: '400 16px/1.45 var(--font-body)'
    }
  }), book && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 4,
      padding: 10,
      borderRadius: 12,
      background: 'var(--bg-elevated)',
      border: '1px solid var(--line)',
      display: 'flex',
      gap: 10,
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(BookCover, {
    src: book.cover,
    w: 32
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: 14,
      lineHeight: 1.2
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--fg3)'
    }
  }, book.author)), /*#__PURE__*/React.createElement("button", {
    onClick: () => setBook(null),
    style: removeBtn,
    "aria-label": "remove book"
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-x"
  }))), images.length > 0 && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      borderRadius: 14,
      overflow: 'hidden',
      border: '1px solid var(--line)',
      aspectRatio: '16 / 10',
      background: 'var(--ink-900)'
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: cur.src,
    alt: cur.alt,
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      display: 'block'
    }
  }), /*#__PURE__*/React.createElement("button", {
    onClick: () => removeImg(activeImg),
    "aria-label": "remove image",
    style: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 28,
      height: 28,
      borderRadius: 999,
      border: 'none',
      background: 'rgba(16,16,19,0.6)',
      color: '#F5F4F1',
      cursor: 'pointer',
      backdropFilter: 'blur(8px)'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-x"
  })), images.length > 1 && /*#__PURE__*/React.createElement("span", {
    style: {
      position: 'absolute',
      top: 8,
      left: 8,
      padding: '3px 8px',
      borderRadius: 999,
      background: 'rgba(16,16,19,0.6)',
      color: '#F5F4F1',
      font: '600 11px/1 var(--font-sans)',
      fontVariantNumeric: 'tabular-nums',
      backdropFilter: 'blur(8px)'
    }
  }, activeImg + 1, "/", images.length), /*#__PURE__*/React.createElement("button", {
    onClick: () => setEditingAlt(v => !v),
    style: {
      position: 'absolute',
      bottom: 8,
      left: 8,
      padding: '4px 9px',
      borderRadius: 6,
      border: 'none',
      cursor: 'pointer',
      font: '600 11px/1 var(--font-sans)',
      letterSpacing: '0.04em',
      background: cur.alt ? 'var(--sage-500)' : 'rgba(16,16,19,0.6)',
      color: '#F5F4F1',
      backdropFilter: 'blur(8px)'
    }
  }, cur.alt ? '✓ ALT' : '+ ALT'), images.length > 1 && activeImg > 0 && /*#__PURE__*/React.createElement("button", {
    onClick: () => setActiveImg(a => a - 1),
    "aria-label": "prev",
    style: composerArrow('left')
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-left"
  })), images.length > 1 && activeImg < images.length - 1 && /*#__PURE__*/React.createElement("button", {
    onClick: () => setActiveImg(a => a + 1),
    "aria-label": "next",
    style: composerArrow('right')
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-caret-right"
  }))), editingAlt && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 8
    }
  }, /*#__PURE__*/React.createElement("textarea", {
    value: cur.alt,
    onChange: e => setAlt(e.target.value),
    placeholder: "Describe this image for people who can't see it\u2026",
    style: {
      width: '100%',
      boxSizing: 'border-box',
      minHeight: 54,
      padding: '10px 12px',
      border: '1px solid var(--line)',
      borderRadius: 10,
      resize: 'none',
      outline: 'none',
      background: 'var(--bg-elevated)',
      color: 'var(--fg1)',
      font: '400 13px/1.4 var(--font-sans)'
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "meta",
    style: {
      fontSize: 11,
      marginTop: 4
    }
  }, "Alt text helps screen-reader users. ", cur.alt.length, "/1500")), images.length > 1 && /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 6,
      marginTop: 8
    }
  }, images.map((im, i) => /*#__PURE__*/React.createElement("button", {
    key: i,
    onClick: () => setActiveImg(i),
    style: {
      width: 44,
      height: 44,
      borderRadius: 8,
      padding: 0,
      overflow: 'hidden',
      cursor: 'pointer',
      border: i === activeImg ? '2px solid var(--fg1)' : '1px solid var(--line)'
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: im.src,
    alt: "",
    style: {
      width: '100%',
      height: '100%',
      objectFit: 'cover',
      display: 'block'
    }
  }))), images.length < 4 && /*#__PURE__*/React.createElement("button", {
    onClick: addImg,
    "aria-label": "add image",
    style: {
      width: 44,
      height: 44,
      borderRadius: 8,
      cursor: 'pointer',
      border: '1px dashed var(--line)',
      background: 'var(--bg-elevated)',
      color: 'var(--fg3)',
      fontSize: 18
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-plus"
  })))), linkPreview && /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      marginTop: 10
    }
  }, /*#__PURE__*/React.createElement(LinkPreview, _extends({}, linkPreview, {
    compact: true
  })), /*#__PURE__*/React.createElement("button", {
    "aria-label": "remove link preview",
    style: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 26,
      height: 26,
      borderRadius: 999,
      border: 'none',
      background: 'rgba(16,16,19,0.6)',
      color: '#F5F4F1',
      cursor: 'pointer',
      backdropFilter: 'blur(8px)',
      fontSize: 13
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-x"
  }))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      display: 'flex',
      gap: 6,
      flexWrap: 'wrap'
    }
  }, [['reading', 'Currently reading'], ['finished', 'Finished'], ['want', 'Want to read'], ['noted', 'Noted']].map(([k, l]) => /*#__PURE__*/React.createElement("button", {
    key: k,
    onClick: () => setAction(k),
    style: {
      border: '1px solid var(--line)',
      background: action === k ? 'var(--fg1)' : 'var(--bg-elevated)',
      color: action === k ? 'var(--bg)' : 'var(--fg2)',
      borderColor: action === k ? 'var(--fg1)' : 'var(--line)',
      padding: '6px 10px',
      borderRadius: 999,
      font: '500 12px/1 var(--font-sans)',
      cursor: 'pointer'
    }
  }, l))), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 12,
      display: 'flex',
      alignItems: 'center',
      gap: 4
    }
  }, /*#__PURE__*/React.createElement(ToolIcon, {
    icon: "ph-image",
    onClick: addImg
  }), /*#__PURE__*/React.createElement(ToolIcon, {
    icon: "ph-gif"
  }), /*#__PURE__*/React.createElement(ToolIcon, {
    icon: "ph-smiley"
  }), /*#__PURE__*/React.createElement(ToolIcon, {
    icon: "ph-warning-circle"
  }), /*#__PURE__*/React.createElement(ToolIcon, {
    icon: "ph-globe-simple"
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      fontSize: 13,
      color: left < 50 ? 'var(--sys-orange)' : 'var(--fg3)',
      fontVariantNumeric: 'tabular-nums',
      marginRight: 10
    }
  }, left), /*#__PURE__*/React.createElement(Btn, {
    size: "sm",
    variant: "primary"
  }, "Post")))));
}
const removeBtn = {
  border: 'none',
  background: 'transparent',
  cursor: 'pointer',
  color: 'var(--fg3)',
  padding: 6
};
function composerArrow(side) {
  return {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    [side]: 8,
    width: 30,
    height: 30,
    borderRadius: 999,
    border: 'none',
    cursor: 'pointer',
    background: 'rgba(16,16,19,0.55)',
    color: '#F5F4F1',
    fontSize: 16,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    backdropFilter: 'blur(8px)'
  };
}
function ToolIcon({
  icon,
  onClick
}) {
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      width: 32,
      height: 32,
      borderRadius: 999,
      color: 'var(--accent-500)',
      fontSize: 18
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`
  }));
}
Object.assign(window, {
  SocialCompose,
  ToolIcon
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/SocialCompose.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/SocialFeedSwitcher.jsx
try { (() => {
// SocialFeedSwitcher.jsx — Twitter/Mastodon-style segmented switch between Home & For You.

function SocialFeedSwitcher({
  feed = 'home',
  onChange = () => {}
}) {
  const tabs = [{
    id: 'home',
    label: 'Home',
    sub: 'People you follow'
  }, {
    id: 'foryou',
    label: 'For You',
    sub: 'Tuned to your reading'
  }];
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'sticky',
      top: 0,
      zIndex: 4,
      display: 'grid',
      gridTemplateColumns: '1fr 1fr',
      borderBottom: '1px solid var(--hairline)',
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)'
    }
  }, tabs.map(t => {
    const active = feed === t.id;
    return /*#__PURE__*/React.createElement("button", {
      key: t.id,
      onClick: () => onChange(t.id),
      style: {
        position: 'relative',
        border: 'none',
        background: 'transparent',
        cursor: 'pointer',
        padding: '14px 12px 12px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        color: active ? 'var(--ink-900)' : 'var(--fg3)',
        font: `${active ? 600 : 500} 14px/1 var(--font-sans)`
      }
    }, /*#__PURE__*/React.createElement("span", null, t.label), /*#__PURE__*/React.createElement("span", {
      style: {
        fontSize: 11,
        fontWeight: 400,
        color: 'var(--fg3)'
      }
    }, t.sub), /*#__PURE__*/React.createElement("span", {
      style: {
        position: 'absolute',
        bottom: -1,
        left: '50%',
        transform: 'translateX(-50%)',
        width: 40,
        height: 3,
        borderRadius: '3px 3px 0 0',
        background: active ? 'var(--ink-900)' : 'transparent',
        transition: 'background var(--dur-base) var(--ease-standard)'
      }
    }));
  }));
}
Object.assign(window, {
  SocialFeedSwitcher
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/SocialFeedSwitcher.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/SocialPrimitives.jsx
try { (() => {
// Primitives.jsx — shared building blocks for the RYU. PWA UI kit.
// Read colors_and_type.css for tokens; everything here is composed from them.

const M_COVERS = ['../../assets/cover-sage.svg', '../../assets/cover-paper.svg', '../../assets/cover-ink.svg', '../../assets/cover-placeholder.svg'];

// ── BookCover ────────────────────────────────────────────────
function BookCover({
  src,
  w = 72,
  h,
  alt = '',
  tilt = 0,
  style = {}
}) {
  const height = h || Math.round(w * 1.5);
  return /*#__PURE__*/React.createElement("div", {
    role: "img",
    "aria-label": alt,
    style: {
      width: w,
      height,
      backgroundImage: `url("${src}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      borderRadius: 4,
      boxShadow: 'var(--shadow-book)',
      flexShrink: 0,
      transform: tilt ? `rotate(${tilt}deg)` : undefined,
      ...style
    }
  });
}

// ── Avatar ───────────────────────────────────────────────────
function Avatar({
  name = 'M',
  size = 32,
  color = 'var(--accent-300)'
}) {
  const initials = name.split(' ').map(s => s[0]).slice(0, 2).join('').toUpperCase();
  return /*#__PURE__*/React.createElement("div", {
    style: {
      width: size,
      height: size,
      borderRadius: 999,
      background: color,
      color: 'var(--ink-900)',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontWeight: 600,
      fontSize: size * 0.42,
      flexShrink: 0,
      fontFamily: 'var(--font-sans)'
    }
  }, initials);
}

// ── Chip ─────────────────────────────────────────────────────
function Chip({
  children,
  tone = 'neutral',
  icon,
  onClick,
  style = {}
}) {
  const tones = {
    neutral: {
      bg: 'var(--bg-elevated)',
      fg: 'var(--fg1)',
      bd: 'var(--line)'
    },
    tag: {
      bg: 'var(--paper-200)',
      fg: 'var(--fg2)',
      bd: 'transparent'
    },
    reading: {
      bg: 'var(--spine-500)',
      fg: '#FBF8F3',
      bd: 'transparent'
    },
    finished: {
      bg: 'var(--sage-500)',
      fg: '#FBF8F3',
      bd: 'transparent'
    },
    want: {
      bg: 'var(--accent-500)',
      fg: '#FBF8F3',
      bd: 'transparent'
    },
    ghost: {
      bg: 'transparent',
      fg: 'var(--fg2)',
      bd: 'var(--line)'
    }
  };
  const t = tones[tone] || tones.neutral;
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      gap: 6,
      padding: '6px 12px',
      borderRadius: 999,
      background: t.bg,
      color: t.fg,
      border: `1px solid ${t.bd}`,
      font: '500 13px/1 var(--font-sans)',
      letterSpacing: '-0.001em',
      cursor: onClick ? 'pointer' : 'default',
      ...style
    }
  }, icon ? /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`,
    style: {
      fontSize: 14
    }
  }) : null, children);
}

// ── Button ───────────────────────────────────────────────────
function Btn({
  children,
  variant = 'primary',
  size = 'md',
  icon,
  onClick,
  full,
  style = {}
}) {
  const variants = {
    primary: {
      bg: 'var(--ink-900)',
      fg: 'var(--paper-50)'
    },
    accent: {
      bg: 'var(--accent-500)',
      fg: '#FBF8F3'
    },
    secondary: {
      bg: 'var(--paper-200)',
      fg: 'var(--fg1)'
    },
    ghost: {
      bg: 'transparent',
      fg: 'var(--fg1)'
    },
    destructive: {
      bg: 'transparent',
      fg: 'var(--sys-red)',
      bd: '1px solid rgba(255,69,58,0.3)'
    }
  };
  const sizes = {
    sm: {
      pad: '6px 12px',
      fs: 13,
      r: 10
    },
    md: {
      pad: '10px 16px',
      fs: 15,
      r: 12
    },
    lg: {
      pad: '14px 22px',
      fs: 17,
      r: 14
    }
  };
  const v = variants[variant],
    s = sizes[size];
  return /*#__PURE__*/React.createElement("button", {
    onClick: onClick,
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      padding: s.pad,
      borderRadius: s.r,
      background: v.bg,
      color: v.fg,
      border: v.bd || 'none',
      font: `500 ${s.fs}px/1 var(--font-sans)`,
      letterSpacing: '-0.003em',
      cursor: 'pointer',
      width: full ? '100%' : undefined,
      transition: 'opacity var(--dur-quick) var(--ease-standard), transform var(--dur-quick)',
      ...style
    }
  }, icon ? /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`,
    style: {
      fontSize: s.fs + 3
    }
  }) : null, children);
}

// ── Stars (rating) ───────────────────────────────────────────
function Stars({
  value = 0,
  size = 14
}) {
  return /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--accent-500)',
      fontSize: size,
      letterSpacing: 1,
      fontVariantNumeric: 'tabular-nums'
    }
  }, '★★★★★'.slice(0, Math.round(value)), /*#__PURE__*/React.createElement("span", {
    style: {
      color: 'var(--paper-300)'
    }
  }, '★★★★★'.slice(Math.round(value))));
}

// ── Section header ───────────────────────────────────────────
function SectionHeader({
  eyebrow,
  title,
  action
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      padding: '24px 20px 8px'
    }
  }, /*#__PURE__*/React.createElement("div", null, eyebrow && /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      marginBottom: 4
    }
  }, eyebrow), /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      fontSize: 22,
      fontWeight: 600,
      letterSpacing: '-0.014em'
    }
  }, title)), action && /*#__PURE__*/React.createElement("button", {
    style: {
      background: 'none',
      border: 'none',
      color: 'var(--fg-link)',
      font: '500 14px/1 var(--font-sans)',
      cursor: 'pointer'
    }
  }, action));
}
Object.assign(window, {
  BookCover,
  Avatar,
  Chip,
  Btn,
  Stars,
  SectionHeader,
  M_COVERS
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/SocialPrimitives.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/SocialSidebar.jsx
try { (() => {
// SocialSidebar.jsx — Mastodon-style left nav with extra "Books" sections.

function NavItem({
  icon,
  label,
  count,
  active
}) {
  return /*#__PURE__*/React.createElement("a", {
    href: "#",
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 14,
      padding: '10px 14px',
      borderRadius: 12,
      background: active ? 'var(--paper-200)' : 'transparent',
      color: active ? 'var(--ink-900)' : 'var(--fg2)',
      fontWeight: active ? 600 : 500,
      fontSize: 15,
      textDecoration: 'none'
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${active ? 'ph-fill' : ''} ${icon}`,
    style: {
      fontSize: 20
    }
  }), /*#__PURE__*/React.createElement("span", {
    style: {
      flex: 1
    }
  }, label), count != null && /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      fontVariantNumeric: 'tabular-nums',
      background: 'var(--paper-200)',
      padding: '2px 8px',
      borderRadius: 999
    }
  }, count));
}
function SocialSidebar() {
  return /*#__PURE__*/React.createElement("aside", {
    style: {
      width: 240,
      padding: '24px 16px',
      borderRight: '1px solid var(--hairline)',
      display: 'flex',
      flexDirection: 'column',
      gap: 4,
      background: 'var(--bg)',
      flexShrink: 0
    }
  }, /*#__PURE__*/React.createElement("img", {
    src: "../../assets/wordmark.svg",
    alt: "RYU.",
    style: {
      height: 28,
      marginBottom: 22,
      marginLeft: 10
    }
  }), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '8px 14px 6px'
    }
  }, "Feeds"), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-house",
    label: "Home",
    count: "248",
    active: true
  }), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-sparkle",
    label: "For You",
    count: "42"
  }), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-magnifying-glass",
    label: "Explore"
  }), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '20px 14px 6px'
    }
  }, "Books"), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-bookmark-simple",
    label: "Reading",
    count: "2"
  }), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-check-circle",
    label: "Finished",
    count: "14"
  }), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-plus",
    label: "Want to read",
    count: "11"
  }), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-books",
    label: "All shelves"
  }), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '20px 14px 6px'
    }
  }, "You"), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-bell",
    label: "Notifications",
    count: "3"
  }), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-envelope",
    label: "Messages"
  }), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-user-circle",
    label: "Profile"
  }), /*#__PURE__*/React.createElement(NavItem, {
    icon: "ph-gear-six",
    label: "Settings"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 'auto',
      padding: '20px 8px 0'
    }
  }, /*#__PURE__*/React.createElement(Btn, {
    variant: "accent",
    icon: "ph-pencil-simple",
    full: true
  }, "New post"), /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 16,
      padding: '10px 8px',
      display: 'flex',
      alignItems: 'center',
      gap: 10
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: "Morgan Halloran",
    size: 36,
    color: "var(--accent-300)"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0,
      flex: 1
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      fontWeight: 500
    }
  }, "Morgan Halloran"), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)',
      overflow: 'hidden',
      textOverflow: 'ellipsis',
      whiteSpace: 'nowrap'
    }
  }, "@morgan@mastodon.social")))));
}
Object.assign(window, {
  SocialSidebar,
  NavItem
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/SocialSidebar.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/SocialTimeline.jsx
try { (() => {
function _extends() { return _extends = Object.assign ? Object.assign.bind() : function (n) { for (var e = 1; e < arguments.length; e++) { var t = arguments[e]; for (var r in t) ({}).hasOwnProperty.call(t, r) && (n[r] = t[r]); } return n; }, _extends.apply(null, arguments); }
// SocialTimeline.jsx — Mastodon-style federated timeline with native book-share embeds.

function BookEmbed({
  book,
  action = 'finished',
  size = 'lg'
}) {
  return /*#__PURE__*/React.createElement("a", {
    href: "#",
    style: {
      display: 'flex',
      gap: 14,
      padding: 14,
      borderRadius: 14,
      background: 'var(--paper-100)',
      border: '1px solid var(--hairline)',
      textDecoration: 'none',
      marginTop: 12
    }
  }, /*#__PURE__*/React.createElement(BookCover, {
    src: book.cover,
    w: size === 'lg' ? 64 : 48
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      color: tonalAction(action),
      marginBottom: 4
    }
  }, actionLabel(action)), /*#__PURE__*/React.createElement("div", {
    className: "title-book",
    style: {
      fontSize: size === 'lg' ? 17 : 15,
      lineHeight: 1.2,
      marginBottom: 4
    }
  }, book.title), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--fg2)'
    }
  }, book.author), book.rating != null && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 6
    }
  }, /*#__PURE__*/React.createElement(Stars, {
    value: book.rating,
    size: 13
  })), book.progress != null && /*#__PURE__*/React.createElement("div", {
    style: {
      marginTop: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 11,
      color: 'var(--fg3)',
      fontVariantNumeric: 'tabular-nums',
      marginBottom: 4
    }
  }, "p. ", book.page, " of ", book.pages), /*#__PURE__*/React.createElement("div", {
    style: {
      height: 3,
      background: 'var(--paper-300)',
      borderRadius: 999
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      height: '100%',
      background: 'var(--spine-500)',
      width: `${book.progress}%`,
      borderRadius: 999
    }
  })))));
}
function actionLabel(a) {
  return {
    reading: 'Currently reading',
    finished: 'Finished',
    want: 'Want to read',
    noted: 'Noted',
    set_down: 'Set down'
  }[a] || a;
}
function tonalAction(a) {
  return {
    reading: 'var(--spine-500)',
    finished: 'var(--sage-500)',
    want: 'var(--accent-700)',
    noted: 'var(--ink-700)',
    set_down: 'var(--fg3)'
  }[a] || 'var(--fg3)';
}
function Toot({
  author,
  handle,
  avatarColor,
  time,
  body,
  book,
  action,
  media,
  stats,
  onOpenThread,
  replyingTo
}) {
  return /*#__PURE__*/React.createElement("article", {
    style: {
      padding: '16px 20px',
      borderBottom: '1px solid var(--hairline)',
      display: 'flex',
      gap: 12
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: author,
    size: 44,
    color: avatarColor
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 8,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("b", {
    style: {
      fontWeight: 600
    }
  }, author), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, handle), /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      fontSize: 13,
      color: 'var(--fg3)',
      fontVariantNumeric: 'tabular-nums'
    }
  }, time)), replyingTo && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      marginTop: 2
    }
  }, "Replying to ", /*#__PURE__*/React.createElement(MentionLink, {
    handle: replyingTo
  })), body && /*#__PURE__*/React.createElement(RichText, null, body), /*#__PURE__*/React.createElement(PostMediaBlock, {
    media: media,
    book: book,
    action: action
  }), /*#__PURE__*/React.createElement(PostActions, {
    stats: stats,
    onReply: onOpenThread
  })));
}
function ColumnHeader({
  icon,
  title,
  sub
}) {
  return /*#__PURE__*/React.createElement("header", {
    style: {
      padding: '20px 20px 16px',
      borderBottom: '1px solid var(--hairline)',
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      position: 'sticky',
      top: 0,
      zIndex: 4
    }
  }, /*#__PURE__*/React.createElement("div", {
    className: "eyebrow"
  }, sub), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 8,
      marginTop: 4
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: `ph ${icon}`,
    style: {
      fontSize: 24,
      color: 'var(--accent-500)'
    }
  }), /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      fontSize: 22,
      fontWeight: 600,
      letterSpacing: '-0.014em'
    }
  }, title)));
}
function SocialTimeline({
  onOpenThread
}) {
  // The FeedSwitcher above is the column header.
  const feed = [{
    author: 'Theo Marlow',
    handle: '@theo@bookwyrm.social',
    avatarColor: 'var(--sage-500)',
    time: '2h',
    body: "p. 184 — \"I'm a man,\" said Estraven. The whole novel held in seven words. :reading: Anyone else underline this one? #leguinclub",
    book: {
      title: 'The Left Hand of Darkness',
      author: 'Ursula K. Le Guin',
      cover: '../../assets/cover-sage.svg'
    },
    stats: {
      replies: 3,
      boosts: 12,
      likes: 84
    }
  }, {
    author: 'Inez Bramble',
    handle: '@inez@bookwyrm.social',
    avatarColor: 'var(--accent-300)',
    time: '3h',
    body: "Today's haul from the secondhand shop on Råberg street. Three for the price of one and I regret nothing 📚",
    media: {
      type: 'image-carousel',
      images: [{
        src: '../../assets/photo-books.svg',
        alt: 'A stack of four hardcover books in red, navy, sage and ochre cloth bindings.'
      }, {
        src: '../../assets/photo-shelf.svg',
        alt: 'A full bookshelf shot straight on, spines in mixed colours.'
      }, {
        src: '../../assets/photo-desk.svg',
        alt: 'An open notebook and a paperback on a wooden desk by a window.'
      }]
    },
    stats: {
      replies: 6,
      boosts: 4,
      likes: 41
    }
  }, {
    author: 'Saoirse Conway',
    handle: '@saoirse@mastodon.online',
    avatarColor: 'var(--paper-300)',
    time: '5h',
    body: "when you finally reach the chapter everyone warned you about :tea:",
    media: {
      type: 'gif',
      src: '../../assets/photo-nook.svg',
      alt: 'Animated: a reading lamp flicking on over a cosy armchair, looping.'
    },
    stats: {
      replies: 9,
      boosts: 7,
      likes: 63
    }
  }, {
    author: 'Petros K.',
    handle: '@petros@mastodon.online',
    avatarColor: 'var(--spine-500)',
    time: '8h',
    body: "Filmed a quick walk-through of my reread setup for spring. Slow books, slower mornings. cc @inez",
    media: {
      type: 'video',
      poster: '../../assets/photo-window.svg',
      duration: '2:14',
      alt: 'A panning video across a windowsill lined with paperbacks in morning light.'
    },
    stats: {
      replies: 2,
      boosts: 9,
      likes: 52
    }
  }, {
    author: 'RYU.',
    handle: '@ryu@bookwyrm.social',
    avatarColor: 'var(--sage-700)',
    time: '11h',
    body: "New on the blog: how we think about a calmer reading feed, and why there's no algorithm chasing your attention. https://ryu.club/blog/a-quieter-feed",
    media: {
      type: 'link',
      url: 'https://ryu.club/blog/a-quieter-feed',
      site: 'ryu.club',
      title: 'A quieter feed — notes on attention',
      description: 'Why the home timeline stays chronological, and what For You actually does with your shelves.',
      image: '../../assets/photo-desk.svg'
    },
    stats: {
      replies: 5,
      boosts: 22,
      likes: 96
    }
  }, {
    author: "Bookbinders' Guild",
    handle: '@guild@mastodon.art',
    avatarColor: 'var(--accent-500)',
    time: '1d',
    body: "Two short clips from this weekend's repair workshop — re-sewing a textblock and a fresh quarter-cloth case. :bookwyrm:",
    media: {
      type: 'video-carousel',
      videos: [{
        poster: '../../assets/photo-books.svg',
        duration: '0:48',
        alt: 'Hands re-sewing the textblock of an old hardcover.'
      }, {
        poster: '../../assets/photo-shelf.svg',
        duration: '1:30',
        alt: 'Casing-in a book with fresh sage quarter-cloth.'
      }]
    },
    stats: {
      replies: 11,
      boosts: 31,
      likes: 140
    }
  }, {
    author: 'Saoirse Conway',
    handle: '@saoirse@mastodon.online',
    avatarColor: 'var(--paper-300)',
    time: '1d',
    body: "Starting this one tonight — recommended by three different friends in three different weeks, which I'm taking as a sign.",
    action: 'reading',
    book: {
      title: 'Concentric',
      author: 'R. Åhlberg',
      cover: '../../assets/cover-ink.svg',
      progress: 4,
      page: 12,
      pages: 280
    },
    stats: {
      replies: 0,
      boosts: 0,
      likes: 3
    }
  }];
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("div", null, feed.map((t, i) => /*#__PURE__*/React.createElement(Toot, _extends({
    key: i
  }, t, {
    onOpenThread: onOpenThread
  })))));
}
Object.assign(window, {
  SocialTimeline,
  BookEmbed,
  Toot,
  ColumnHeader
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/SocialTimeline.jsx", error: String((e && e.message) || e) }); }

// ui_kits/social/Thread.jsx
try { (() => {
// Thread.jsx — a threaded conversation: a focused post, then nested replies with
// connector rails (Mastodon/Twitter style). Mentions are linkified via RichText.

function ThreadAvatarRail({
  children,
  hasRail
}) {
  return /*#__PURE__*/React.createElement("div", {
    style: {
      position: 'relative',
      width: 44,
      flexShrink: 0,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center'
    }
  }, children, hasRail && /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      width: 2,
      background: 'var(--line)',
      marginTop: 6,
      borderRadius: 999
    }
  }));
}

// Top of a thread — the post everyone is replying to.
function ThreadRoot({
  post
}) {
  return /*#__PURE__*/React.createElement("article", {
    style: {
      padding: '18px 20px 14px',
      borderBottom: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 12,
      alignItems: 'center'
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: post.author,
    size: 48,
    color: post.color
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      minWidth: 0
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      fontWeight: 600,
      fontSize: 15
    }
  }, post.author), /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 13,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, post.handle)), /*#__PURE__*/React.createElement("button", {
    style: {
      marginLeft: 'auto',
      border: '1px solid var(--line)',
      background: 'transparent',
      color: 'var(--fg1)',
      borderRadius: 999,
      padding: '6px 14px',
      font: '500 13px/1 var(--font-sans)',
      cursor: 'pointer'
    }
  }, "Follow")), /*#__PURE__*/React.createElement(RichText, {
    style: {
      fontSize: 18,
      lineHeight: 1.5,
      marginTop: 12
    }
  }, post.body), /*#__PURE__*/React.createElement(PostMediaBlock, {
    media: post.media,
    book: post.book,
    action: post.action
  }), /*#__PURE__*/React.createElement("div", {
    className: "meta",
    style: {
      marginTop: 14,
      paddingTop: 14,
      borderTop: '1px solid var(--hairline)',
      fontSize: 12
    }
  }, post.time, " \xB7 ", post.client || 'RYU. for iOS'), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 20,
      marginTop: 10,
      fontSize: 13,
      color: 'var(--fg2)'
    }
  }, /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", {
    style: {
      color: 'var(--fg1)'
    }
  }, post.stats.boosts), " Boosts"), /*#__PURE__*/React.createElement("span", null, /*#__PURE__*/React.createElement("b", {
    style: {
      color: 'var(--fg1)'
    }
  }, post.stats.likes), " Likes")), /*#__PURE__*/React.createElement("div", {
    style: {
      borderTop: '1px solid var(--hairline)',
      marginTop: 12,
      paddingTop: 6
    }
  }, /*#__PURE__*/React.createElement(PostActions, {
    stats: post.stats
  })));
}

// A reply node, optionally with its own nested children.
function ReplyNode({
  reply,
  depth = 0,
  isLastChild
}) {
  const hasChildren = reply.replies && reply.replies.length > 0;
  return /*#__PURE__*/React.createElement("div", null, /*#__PURE__*/React.createElement("article", {
    style: {
      display: 'flex',
      gap: 12,
      padding: '14px 20px 6px'
    }
  }, /*#__PURE__*/React.createElement(ThreadAvatarRail, {
    hasRail: hasChildren
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: reply.author,
    size: 40,
    color: reply.color
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      minWidth: 0,
      paddingBottom: 8
    }
  }, /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      alignItems: 'baseline',
      gap: 8,
      flexWrap: 'wrap'
    }
  }, /*#__PURE__*/React.createElement("b", {
    style: {
      fontWeight: 600,
      fontSize: 14
    }
  }, reply.author), /*#__PURE__*/React.createElement("span", {
    style: {
      fontSize: 13,
      color: 'var(--fg3)',
      fontFamily: 'var(--font-mono)'
    }
  }, reply.handle), /*#__PURE__*/React.createElement("span", {
    style: {
      marginLeft: 'auto',
      fontSize: 12,
      color: 'var(--fg3)'
    }
  }, reply.time)), reply.replyingTo && /*#__PURE__*/React.createElement("div", {
    style: {
      fontSize: 12,
      color: 'var(--fg3)',
      marginTop: 2
    }
  }, "Replying to ", /*#__PURE__*/React.createElement(MentionLink, {
    handle: reply.replyingTo
  })), /*#__PURE__*/React.createElement(RichText, {
    style: {
      fontSize: 14,
      marginTop: 6
    }
  }, reply.body), /*#__PURE__*/React.createElement(PostMediaBlock, {
    media: reply.media
  }), /*#__PURE__*/React.createElement(PostActions, {
    stats: reply.stats,
    compact: true
  }))), hasChildren && /*#__PURE__*/React.createElement("div", {
    style: {
      paddingLeft: 28
    }
  }, reply.replies.map((child, i) => /*#__PURE__*/React.createElement(ReplyNode, {
    key: i,
    reply: child,
    depth: depth + 1,
    isLastChild: i === reply.replies.length - 1
  }))));
}
function Thread({
  onBack
}) {
  const root = {
    author: 'Theo Marlow',
    handle: '@theo@bookwyrm.social',
    color: 'var(--sage-500)',
    time: '10:24 AM · May 14, 2026',
    body: "p. 184 — \"I'm a man,\" said Estraven. The whole novel held in seven words. :reading: Anyone else underline this one? #leguinclub",
    book: {
      title: 'The Left Hand of Darkness',
      author: 'Ursula K. Le Guin',
      cover: '../../assets/cover-sage.svg'
    },
    stats: {
      replies: 3,
      boosts: 12,
      likes: 84
    }
  };
  const replies = [{
    author: 'Inez Bramble',
    handle: '@inez@bookwyrm.social',
    color: 'var(--accent-300)',
    time: '2h',
    replyingTo: '@theo',
    body: "Yes — and the fact that it lands in the middle, not the end. @theo you can feel Le Guin trusting the reader to carry it the rest of the way.",
    stats: {
      replies: 1,
      boosts: 2,
      likes: 31
    },
    replies: [{
      author: 'Theo Marlow',
      handle: '@theo@bookwyrm.social',
      color: 'var(--sage-500)',
      time: '1h',
      replyingTo: '@inez',
      body: "@inez exactly. The whole back half is just earning a sentence you already read.",
      stats: {
        replies: 0,
        boosts: 0,
        likes: 14
      }
    }]
  }, {
    author: 'Petros K.',
    handle: '@petros@mastodon.online',
    color: 'var(--spine-500)',
    time: '3h',
    replyingTo: '@theo',
    body: "Saving this thread. Reread incoming this weekend ☕ :tea:",
    media: {
      type: 'image',
      src: '../../assets/photo-coffee.svg',
      alt: 'A cup of coffee beside an open paperback on a wooden table.'
    },
    stats: {
      replies: 0,
      boosts: 1,
      likes: 9
    }
  }];
  return /*#__PURE__*/React.createElement(React.Fragment, null, /*#__PURE__*/React.createElement("header", {
    style: {
      position: 'sticky',
      top: 0,
      zIndex: 4,
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      padding: '12px 16px',
      minHeight: 44,
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)',
      borderBottom: '1px solid var(--hairline)'
    }
  }, /*#__PURE__*/React.createElement("button", {
    onClick: onBack,
    style: {
      border: 'none',
      background: 'transparent',
      cursor: 'pointer',
      color: 'var(--fg1)',
      fontSize: 20,
      padding: 4
    }
  }, /*#__PURE__*/React.createElement("i", {
    className: "ph ph-arrow-left"
  })), /*#__PURE__*/React.createElement("h2", {
    style: {
      margin: 0,
      fontSize: 18,
      fontWeight: 600
    }
  }, "Thread")), /*#__PURE__*/React.createElement(ThreadRoot, {
    post: root
  }), /*#__PURE__*/React.createElement("div", {
    className: "eyebrow",
    style: {
      padding: '14px 20px 0'
    }
  }, root.stats.replies, " replies"), replies.map((r, i) => /*#__PURE__*/React.createElement(ReplyNode, {
    key: i,
    reply: r
  })), /*#__PURE__*/React.createElement("div", {
    style: {
      display: 'flex',
      gap: 10,
      alignItems: 'center',
      padding: '14px 20px',
      borderTop: '1px solid var(--hairline)',
      position: 'sticky',
      bottom: 0,
      background: 'var(--material-thick)',
      backdropFilter: 'var(--material-blur)',
      WebkitBackdropFilter: 'var(--material-blur)'
    }
  }, /*#__PURE__*/React.createElement(Avatar, {
    name: "Morgan Halloran",
    size: 32,
    color: "var(--accent-300)"
  }), /*#__PURE__*/React.createElement("div", {
    style: {
      flex: 1,
      padding: '10px 14px',
      borderRadius: 999,
      background: 'var(--paper-200)',
      color: 'var(--fg3)',
      fontSize: 14
    }
  }, "Reply to ", /*#__PURE__*/React.createElement(MentionLink, {
    handle: "@theo"
  }), "\u2026"), /*#__PURE__*/React.createElement("i", {
    className: "ph ph-image",
    style: {
      color: 'var(--fg3)',
      fontSize: 20
    }
  })));
}
Object.assign(window, {
  Thread,
  ThreadRoot,
  ReplyNode
});
})(); } catch (e) { __ds_ns.__errors.push({ path: "ui_kits/social/Thread.jsx", error: String((e && e.message) || e) }); }

})();
